import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  addEllipsoidCollider,
  addOceanObstacle,
  insideAnyObstacle,
  insideOceanCollider,
  minNormalizedObstacleDistance,
  resolveCreatureObstacles,
  resolveOceanMove,
  seafloorHeightAt,
  stepCreatureAroundObstacles
} from '../src/oceanCollision.js';
import { ABYSS_JELLYFISH_COUNT, buildUnderwaterWorld } from '../src/mainUnderwater.js';

function withFakeCanvas(fn) {
  const prevDoc = globalThis.document;
  const fakeCtx = new Proxy({}, {
    get(_target, prop) {
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') {
        return () => ({ addColorStop: () => {} });
      }
      return () => {};
    }
  });
  globalThis.document = {
    createElement(tag) {
      if (tag !== 'canvas') return {};
      return { width: 256, height: 256, getContext: () => fakeCtx };
    },
    createElementNS() {
      return { addEventListener: () => {}, removeEventListener: () => {} };
    }
  };
  try {
    return fn();
  } finally {
    if (prevDoc === undefined) delete globalThis.document;
    else globalThis.document = prevDoc;
  }
}

test('full 3D tilted stacked rock column resolves creatures and drone horizontally without oscillation or clipping', () => {
  const obstacles = [];
  const colliders = [];
  // Two heavily overlapping, X/Z-tilted column rocks matching rockColumn() geometry
  const rotA = [0.23, 1.1, -0.13];
  const rotB = [-0.21, 2.4, 0.12];
  addOceanObstacle(obstacles, [0, -36, 0], [4.8, 7.8, 4.2], rotA, { preferHorizontal: true, allowTopEscape: true });
  addOceanObstacle(obstacles, [0.3, -44.5, -0.2], [5.2, 8.0, 4.5], rotB, { preferHorizontal: true });
  addEllipsoidCollider(colliders, [0, -36, 0], [4.8, 7.8, 4.2], rotA, undefined, { preferHorizontal: true, allowTopEscape: true });
  addEllipsoidCollider(colliders, [0.3, -44.5, -0.2], [5.2, 8.0, 4.5], rotB, undefined, { preferHorizontal: true });

  // Point buried right in the vertical overlap seam between the two tilted rocks
  const seamPos = { x: 1.2, y: -40.2, z: 0.4 };
  resolveCreatureObstacles(seamPos, obstacles, 2.3, { marginY: 1.35 });
  assert.equal(insideAnyObstacle(seamPos.x, seamPos.y, seamPos.z, obstacles, 2.3, 1.35), false,
    'creature must escape overlapping tilted column seam cleanly');
  assert.ok(Math.abs(seamPos.y - (-40.2)) < 3.0,
    'column depenetration should escape sideways rather than ping-ponging vertically');

  // Creature steering dead-on into the column smoothly curves around it without entering or snapping
  const swimPos = { x: -12, y: -40, z: 0.1 };
  const target = { x: 12, y: -40, z: 0.1 };
  const state = { yaw: 0 };
  const dt = 1 / 30;
  let maxStep = 0;
  for (let i = 0; i < 180; i++) {
    const px = swimPos.x;
    const py = swimPos.y;
    const pz = swimPos.z;
    stepCreatureAroundObstacles(swimPos, target, obstacles, state, {
      margin: 2.3,
      marginY: 1.35,
      lookahead: 3.5,
      followRate: 2.8,
      maxSpeed: 5.0,
      dt
    });
    assert.equal(insideAnyObstacle(swimPos.x, swimPos.y, swimPos.z, obstacles, 2.3, 1.35), false,
      `step ${i} must never enter tilted rock column`);
    const dx = swimPos.x - px;
    const dz = swimPos.z - pz;
    maxStep = Math.max(maxStep, Math.hypot(dx, swimPos.y - py, dz));
    if (Math.hypot(dx, dz) > 1e-4) state.yaw = Math.atan2(-dz, dx);
  }
  assert.ok(swimPos.x > 8, `creature should steer cleanly around the column to the far side (got x=${swimPos.x.toFixed(2)})`);
  assert.ok(maxStep < 0.25, `creature motion must remain smooth without teleporting (maxStep=${maxStep.toFixed(3)})`);

  // Player drone collider also respects 3D X/Z rock tilt
  const drone = { x: -9, y: -40, z: 0 };
  resolveOceanMove(drone, 14, 0, 0, colliders);
  assert.equal(insideOceanCollider(drone.x, drone.y, drone.z, colliders), false);
});

test('all underwater fauna avoid tilted rocks, corals, vents, and seafloor across full orbits and deep jellyfish are reduced', () => {
  withFakeCanvas(() => {
    const scene = new THREE.Scene();
    const world = buildUnderwaterWorld(scene);
    const allVisible = { intersectsSphere: () => true };
    const obs = world.rockObstacles;

    // Deep-water / seafloor jellyfish count is reduced and kept well above the seafloor
    assert.equal(world.fauna.jellyfish.length, ABYSS_JELLYFISH_COUNT);
    assert.ok(ABYSS_JELLYFISH_COUNT <= 8, 'deep-water jellyfish count should be sparse');

    const dt = 0.2;
    const steps = 360; // 72 s: covers a full orbit of every manta ray, turtle, anglerfish, and fish school
    const v = new THREE.Vector3();
    const euler = new THREE.Euler();
    const turtlePts = [
      [2.06, 0.11, 0], [-1.54, -0.18, 0.73], [-1.54, -0.18, -0.73],
      [0.27, -0.16, 2.11], [0.27, -0.16, -2.11], [-0.14, 0.75, 0]
    ];
    const mantaPts = [
      [2.31, 0, 0], [-5.44, 0, 0], [-0.6, 0, 5.07],
      [-0.6, 0, -5.07], [-0.6, 2.0, 4.5], [-0.6, -2.0, -4.5]
    ];
    const anglerPts = [
      [1.4, -0.41, 0], [-1.69, 0, 0], [1.05, 1.2, 0], [0, 0.71, 0.63], [0, 0.71, -0.63]
    ];

    const turtleTravel = world.fauna.turtles.map(() => 0);
    const prevT = world.fauna.turtles.map(() => new THREE.Vector3());
    const prevM = world.fauna.mantas.map(() => new THREE.Vector3());
    let maxTurtleStep = 0;
    let maxMantaStep = 0;

    for (let frame = 0; frame < steps; frame++) {
      const time = frame * dt;
      // Move diver right beside a midwater school to verify scared fish also avoid rocks
      if (frame >= 60 && frame <= 110) {
        world.diver.set(1 + Math.sin(time) * 5, -35, -10 + Math.cos(time) * 5);
      } else {
        world.diver.set(0, 1e4, 0);
      }

      for (const animate of world.animations) animate(time, allVisible);

      // 1. All fish schools (reef + midwater): center margins and nose/tail/dorsal-fin extremities
      for (const school of world.fauna.schools) {
        for (const f of school.rig) {
          assert.equal(
            insideAnyObstacle(f.pos.x, f.pos.y, f.pos.z, obs, f.margin, f.marginY),
            false,
            `fish center entered obstacle margin at frame ${frame}`
          );
          euler.set(0, f.yaw, f.pitch, 'XYZ');
          for (const [lx, ly, lz] of [[0.71, 0, 0], [-1.12, 0, 0], [0, 0.57, 0]]) {
            v.set(lx * f.size, ly * f.size, lz * f.size).applyEuler(euler).add(f.pos);
            assert.equal(insideAnyObstacle(v.x, v.y, v.z, obs, 0, 0), false, `fish mesh clipped rock at frame ${frame}`);
            assert.ok(v.y > seafloorHeightAt(v.x, v.z) && v.y < 0);
          }
        }
      }

      // 2. All sea turtles: center margin, head/flipper/shell extremities, and smooth non-stalling motion
      for (let ti = 0; ti < world.fauna.turtles.length; ti++) {
        const t = world.fauna.turtles[ti];
        const p = t.root.position;
        if (frame > 0) {
          const step = p.distanceTo(prevT[ti]);
          turtleTravel[ti] += step;
          if (step > maxTurtleStep) maxTurtleStep = step;
        }
        prevT[ti].copy(p);
        assert.equal(
          insideAnyObstacle(p.x, p.y, p.z, obs, t.margin, t.marginY),
          false,
          `turtle ${ti} entered obstacle margin at frame ${frame}`
        );
        for (const [lx, ly, lz] of turtlePts) {
          v.set(lx, ly, lz).applyEuler(t.root.rotation).add(p);
          assert.equal(insideAnyObstacle(v.x, v.y, v.z, obs, 0, 0), false, `turtle ${ti} extremity clipped rock at frame ${frame}`);
        }
      }

      // 3. Both manta rays: center margin and wingtip/tail extremities
      for (let mi = 0; mi < world.fauna.mantas.length; mi++) {
        const m = world.fauna.mantas[mi];
        const p = m.root.position;
        if (frame > 0) {
          const step = p.distanceTo(prevM[mi]);
          if (step > maxMantaStep) maxMantaStep = step;
        }
        prevM[mi].copy(p);
        assert.equal(
          insideAnyObstacle(p.x, p.y, p.z, obs, m.margin, m.marginY),
          false,
          `manta ${mi} entered obstacle margin at frame ${frame}`
        );
        for (const [lx, ly, lz] of mantaPts) {
          v.set(lx, ly, lz).applyEuler(m.root.rotation).add(p);
          assert.equal(insideAnyObstacle(v.x, v.y, v.z, obs, 0, 0), false, `manta ${mi} wing/tail clipped rock at frame ${frame}`);
        }
      }

      // 4. All abyssal anglerfish: center margin and jaw/tail/lure extremities + seafloor clearance
      for (let ai = 0; ai < world.fauna.anglers.length; ai++) {
        const a = world.fauna.anglers[ai];
        const p = a.root.position;
        assert.equal(
          insideAnyObstacle(p.x, p.y, p.z, obs, a.margin, a.marginY),
          false,
          `anglerfish ${ai} entered obstacle margin at frame ${frame}`
        );
        for (const [lx, ly, lz] of anglerPts) {
          v.set(lx, ly, lz).applyEuler(a.root.rotation).add(p);
          assert.equal(insideAnyObstacle(v.x, v.y, v.z, obs, 0, 0), false, `anglerfish ${ai} extremity clipped rock at frame ${frame}`);
          assert.ok(v.y > seafloorHeightAt(v.x, v.z), `anglerfish ${ai} clipped seafloor`);
        }
      }

      // 5. All jellyfish: rock-free bell + hanging tendrils and well clear of the seafloor
      for (let ji = 0; ji < world.fauna.jellyfish.length; ji++) {
        const j = world.fauna.jellyfish[ji];
        const p = j.root.position;
        assert.equal(
          insideAnyObstacle(p.x, p.y, p.z, obs, j.margin, j.marginY),
          false,
          `jellyfish ${ji} penetrated obstacle at frame ${frame}`
        );
        assert.ok(p.y >= -105, `jellyfish ${ji} should stay well above the seafloor (y=${p.y.toFixed(1)})`);
        for (const [lx, ly, lz] of [[0, 0.76, 0], [1.04, 0, 0], [-1.04, 0, 0], [0, -2.61, 0]]) {
          v.set(p.x + lx * j.scale, p.y + ly * j.scale, p.z + lz * j.scale);
          assert.equal(insideAnyObstacle(v.x, v.y, v.z, obs, 0, 0), false, `jellyfish ${ji} tendril/bell clipped rock`);
          assert.ok(v.y > seafloorHeightAt(v.x, v.z));
        }
      }
    }

    assert.ok(maxTurtleStep < 1.2, `turtles must swim smoothly without teleporting (maxStep=${maxTurtleStep.toFixed(3)})`);
    assert.ok(maxMantaStep < 2.0, `manta rays must glide smoothly without teleporting (maxStep=${maxMantaStep.toFixed(3)})`);
    for (let ti = 0; ti < turtleTravel.length; ti++) {
      assert.ok(turtleTravel[ti] > 80, `turtle ${ti} should keep swimming smoothly around obstacles (traveled ${turtleTravel[ti].toFixed(1)} m)`);
    }
    assert.ok(minNormalizedObstacleDistance(
      world.fauna.jellyfish[0].root.position.x,
      world.fauna.jellyfish[0].root.position.y,
      world.fauna.jellyfish[0].root.position.z,
      obs,
      world.fauna.jellyfish[0].margin,
      world.fauna.jellyfish[0].marginY
    ) >= 1 - 1e-4);
  });
});
