import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { createCampusKit } from '../src/buildingFactory.js';
import { perimeterWalls, snapPoseToPerimeterWall } from '../src/campusBoundary.js';
import { blockedAt } from '../src/campusCollision.js';
import { buildGatePlantingBed } from '../src/gatePlantingBed.js';
import { buildGatePlatform } from '../src/gatePlatform.js';
import { createGateRoomModels } from '../src/gateRooms.js';
import { buildMainGate } from '../src/mainGate.js';

function withFakeCanvas(fn) {
  const prevDoc = globalThis.document;
  const fakeCtx = new Proxy({}, {
    get(_target, prop) {
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') {
        return () => ({ addColorStop: () => {} });
      }
      if (prop === 'createImageData') {
        return (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) });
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

test('guard and guardian rooms plus open guard shelter seal flush against their sloped corrugated roofs', () => {
  const map = JSON.parse(readFileSync(new URL('../CAMPUS_MAP.json', import.meta.url), 'utf8'));
  withFakeCanvas(() => {
    const kit = createCampusKit(map);
    const parent = new THREE.Group();
    const rooms = createGateRoomModels(kit);
    const guardRoot = kit.building(parent, 'guard', 'guard', rooms.guard);
    const guardianRoot = kit.building(parent, 'guardian', 'guard', rooms.guardian);
    parent.updateMatrixWorld(true);

    for (const [label, root, expectedEave] of [
      ['guard', guardRoot, 123 * 0.0254],
      ['guardian', guardianRoot, 123 * 0.0254 - 0.14]
    ]) {
      const cap = root.getObjectByName('Sloped roof wall cap');
      assert.ok(cap, `${label} must include Sloped roof wall cap sealing walls to corrugated roof`);
      const capBox = new THREE.Box3().setFromObject(cap);
      assert.ok(Math.abs(capBox.min.y - 2.8) < 0.02, `${label} wall cap must start flush at story height 2.8 m`);
      // Back edge rises +0.13 m from front eave; underside trough is expectedEave + ~0.126 - 0.054
      assert.ok(capBox.max.y >= expectedEave + 0.06 && capBox.max.y <= expectedEave + 0.11,
        `${label} wall cap top (${capBox.max.y.toFixed(3)}) must seat into corrugated roof underside without poking through`);
    }

    // Open guard shelter backing wall must reach up to its sloped roof underside (~2.93 m, above flat 2.86 m crest)
    const shelter = guardRoot.getObjectByName('Open guard shelter');
    assert.ok(shelter, 'guard room must include Open guard shelter');
    assert.ok(shelter.getObjectByName('Guard shelter ceiling fan'), 'open guard shelter must include hanging ceiling fan');
    assert.ok(guardRoot.getObjectByName('Guard suggestion box stand'), 'guard room frontage must include suggestion box stand');
    const backingMesh = shelter.children.find((child) => {
      if (!child.isMesh) return false;
      const box = new THREE.Box3().setFromObject(child);
      return box.min.y <= 0.01 && box.max.y > 2.90 && box.max.y < 2.98;
    });
    assert.ok(backingMesh, 'open guard shelter rear backing wall must extend flush up to the sloped corrugated roof underside');

    // L-corner alignment: Guard & Guardian back walls seal flush to west entry boundary (-8.25 m) and nook bridges flush to Main Gate back face (31.31 m)
    const guardBox = new THREE.Box3().setFromObject(guardRoot);
    const guardianBox = new THREE.Box3().setFromObject(guardianRoot);
    const shelterBox = new THREE.Box3().setFromObject(shelter);
    assert.ok(Math.abs(map.buildings.guard.x - map.buildings.guard.depth / 2 - (-8.25)) < 0.02,
      'guard room back wall must sit flush against the compact west entry perimeter wall');
    assert.ok(Math.abs(map.buildings.guardian.x - map.buildings.guardian.depth / 2 - (-8.25)) < 0.02,
      'guardian room back wall must sit flush against the compact west entry perimeter wall');
    assert.ok(shelterBox.max.z >= 31.25 && shelterBox.max.z <= 31.55,
      `open guard shelter must bridge wall-to-wall to the inside back face of the main gate (got max.z=${shelterBox.max.z.toFixed(3)})`);
    assert.ok(guardBox.min.z <= guardianBox.max.z + 0.05, 'guard and guardian rooms must remain flush end-to-end');
  });
});

test('main campus entry gate matches photo architecture and keeps driveway open at y = 1.7 m', () => {
  const map = JSON.parse(readFileSync(new URL('../CAMPUS_MAP.json', import.meta.url), 'utf8'));
  withFakeCanvas(() => {
    const kit = createCampusKit(map);
    const zone = new THREE.Group();
    const gate = buildMainGate(zone, kit);
    kit.layout.add('entry-gate', gate);
    kit.refreshColliders(gate);
    zone.updateMatrixWorld(true);

    // Architectural landmarks matching both exterior close-up and interior entry gate photos
    assert.ok(gate.getObjectByName('Bilingual university marble plaque'));
    assert.ok(gate.getObjectByName('Bangla plaque crest'));
    assert.ok(gate.getObjectByName('English plaque crest'));
    assert.ok(gate.getObjectByName('Pedestrian security doorway'));
    assert.ok(gate.getObjectByName('Open pedestrian steel door'));
    assert.ok(gate.getObjectByName('Please stop and show your ID plaque'));
    assert.ok(gate.getObjectByName('Show ID plaque crest'));
    assert.ok(gate.getObjectByName('Security vent mesh cage'));
    assert.ok(gate.getObjectByName('Campus rules notice board'));
    assert.ok(gate.getObjectByName('Rules plaque crest'));
    assert.ok(gate.getObjectByName('Inside gate security cabinet'));
    assert.ok(gate.getObjectByName('Inside gate utility plinth'));
    assert.ok(gate.getObjectByName('Inside pier mesh box'));
    assert.ok(gate.getObjectByName('Top security picket spikes'));
    assert.ok(gate.getObjectByName('Blue sliding vehicle gate'));
    assert.ok(gate.getObjectByName('Main gate overhead signboard'));
    assert.ok(gate.getObjectByName('Stamford gate crest'));
    assert.ok(gate.getObjectByName('Signboard galvanized backing'));
    assert.ok(gate.getObjectByName('Gate overhead floodlight'));

    const runtimeBoundary = { ...map.boundary, walls: perimeterWalls(map) };
    const getRawTop = ({ group, local }) => {
      const m = group.matrixWorld.elements;
      return m[13] + local.top * m[5];
    };

    // Straight-ahead center from Checkpoint 1 (gate.x, gate.z) must be wide open at y = 1.7 m
    assert.equal(blockedAt(map.gate.x, map.gate.z, 1.7, kit.colliders, runtimeBoundary, getRawTop), false,
      'main driveway opening at gate center must remain open at y = 1.7 m');
    // Overhead signboard header must block clipping at y = 4.2 m
    assert.equal(blockedAt(map.gate.x, map.gate.z, 4.2, kit.colliders, runtimeBoundary, getRawTop), true,
      'overhead blue signboard header must block collision at y = 4.2 m');
    // Closed right half sliding blue vehicle gate leaf must block at y = 1.7 m
    assert.equal(blockedAt(map.gate.x + 3.0, map.gate.z, 1.7, kit.colliders, runtimeBoundary, getRawTop), true,
      'sliding blue steel vehicle gate panel must block horizontal clipping');
    // Checkpoint 1 (Gate & garden) must stay unblocked
    const stop1 = map.stops.find((s) => s.key === '1');
    assert.equal(blockedAt(stop1.position[0], stop1.position[2], stop1.position[1], kit.colliders, runtimeBoundary, getRawTop), false,
      'checkpoint 1 must remain clear');
  });
});

test('gate platform and planting bed snap flush and parallel to straight and angled perimeter walls', () => {
  const map = JSON.parse(readFileSync(new URL('../CAMPUS_MAP.json', import.meta.url), 'utf8'));

  // 1. Angled diagonal wall snap check (east wall of surveyed polygon from [55.2345, -82.3091] to [63, 20.5])
  const diagBackOffset = 1.12;
  const diagSnap = snapPoseToPerimeterWall(map, 59.5, -10.0, diagBackOffset);
  assert.equal(diagSnap.snapped, true, 'must snap to nearby diagonal perimeter wall');
  // Verify the snapped back edge sits exactly 0.195 m inside the diagonal wall line
  const backX = diagSnap.x + Math.sin(diagSnap.yaw) * diagBackOffset;
  const backZ = diagSnap.z + Math.cos(diagSnap.yaw) * diagBackOffset;
  const [ax, az] = [55.2345, -82.3091];
  const [bx, bz] = [63, 20.5];
  const len = Math.hypot(bx - ax, bz - az);
  const perpToWall = Math.abs((backX - ax) * (bz - az) - (backZ - az) * (bx - ax)) / len;
  assert.ok(Math.abs(perpToWall - 0.195) < 0.005,
    `snapped back face must sit 0.195 m from diagonal wall centerline (got ${perpToWall.toFixed(4)})`);

  // 2. Far from any wall: must NOT force-snap
  const farCheck = snapPoseToPerimeterWall(map, 0, -20, 1.12);
  assert.equal(farCheck.snapped, false, 'objects placed far from perimeter walls must move freely without snapping');

  // 3. Saved off-aligned gate-platform and gate-planting-bed auto-snap flush to z=32 street wall on load
  map.elements = {
    'gate-platform': { width: 6.1468, depth: 3.8862, height: 0.5588, x: 16.5, z: 29.1, yaw: 6.5 },
    'gate-planting-bed': { width: 5.2, depth: 2.6, x: 8.65, z: 29.8, yaw: -8.2 }
  };
  withFakeCanvas(() => {
    const kit = createCampusKit(map);
    const zone = new THREE.Group();
    const gate = buildMainGate(zone, kit);
    kit.layout.add('entry-gate', gate);
    buildGatePlatform(zone, kit, gate);
    buildGatePlantingBed(zone, kit, gate);

    const plat = kit.layout.objects.get('gate-platform').root;
    const bed = kit.layout.objects.get('gate-planting-bed').root;
    assert.ok(Math.abs(plat.position.z - (32 - 0.195 - 3.8862 / 2)) < 0.005,
      `gate-platform must snap flush to street wall (z=${plat.position.z})`);
    assert.ok(Math.abs(plat.rotation.y) < 0.005,
      `gate-platform yaw must align parallel to street wall (yaw=${plat.rotation.y})`);
    assert.ok(Math.abs(bed.position.z - (32 - 0.195 - 1.12)) < 0.005,
      `gate-planting-bed must snap flush to street wall (z=${bed.position.z})`);
    assert.ok(Math.abs(bed.rotation.y) < 0.005,
      `gate-planting-bed yaw must align parallel to street wall (yaw=${bed.rotation.y})`);
  });
});
