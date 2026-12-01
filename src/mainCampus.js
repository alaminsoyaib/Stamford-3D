import * as THREE from 'three';
import { createCampusKit, floor, standard } from './buildingFactory.js';
import { createDroneAudio } from './campusDroneAudio.js';
import { PLAYER_RADIUS, blockedAt, outerWorldBounds, poolMinAltitude, resolveHorizontalMove, resolveVerticalMove } from './campusCollision.js';
import { landExtent } from './campusBoundary.js';
import { batchStaticMeshes, box, createPortal, groupAt } from './sceneKit.js';
import { createRuntime, makeMinimap, setLocation } from './sceneRuntime.js';
import { buildGateGarden } from './zoneA_GateGarden.js';
import { createWeather } from './weatherAndLighting.js';
import { buildCSEAdmission } from './zoneB_CSEAdmission.js';
import { buildGroundPool, createPoolOpening } from './zoneC_GroundPool.js';

const droneSpeed = 9.0;
const droneBoost = 1.9;
const droneCeiling = 80;
const droneClimbSpeed = 12;
const headingNames = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

function buildWall(root, m, length, height) {
  box(root, m.library, [length, height, 0.38], [0, height / 2, 0]);
  box(root, m.brick, [length, 0.38, 0.43], [0, 0.19, 0]);
  box(root, m.concrete, [length, 0.15, 0.49], [0, height + 0.065, 0]);
  const bays = Math.ceil(length / 6.8);
  for (let index = 0; index <= bays; index++) {
    const px = Math.max(0, length - 0.36) * (index / bays - 0.5);
    box(root, m.brick, [0.41, height + 0.21, 0.54], [px, (height + 0.21) / 2, 0]);
    box(root, m.concrete, [0.54, 0.12, 0.64], [px, height + 0.19, 0]);
  }
}

// DEMO Campus terrain and boundary walls
// The polygon gives us the ground shape. Each wall uses the endpoints in the map.
function buildLandSurface(scene, map, opening, materials) {
  const { boundary, gate } = map;
  const { minX, maxX, minZ, maxZ } = landExtent(boundary);
  const points = boundary.points.map(([x, z]) => new THREE.Vector2(x, -z));
  const geometry = new THREE.ShapeGeometry(new THREE.Shape(points));
  const positions = geometry.attributes.position;
  for (let index = 0; index < positions.count; index++) {
    geometry.attributes.uv.setXY(index, positions.getX(index) / 4.4, positions.getY(index) / 4.4);
  }
  const paving = opening.terrain(materials.paving);
  const terrain = new THREE.Mesh(geometry, paving);
  terrain.rotation.x = -Math.PI / 2;
  terrain.receiveShadow = true;

  const surround = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), opening.terrain(standard('#596459')));
  surround.rotation.x = -Math.PI / 2;
  surround.position.set((minX + maxX) / 2, -0.045, (minZ + maxZ) / 2);
  surround.scale.set(maxX - minX + 280, maxZ - minZ + 280, 1);
  surround.receiveShadow = true;
  scene.add(surround, terrain);

  const approach = groupAt(scene, 'Main gate street approach', [gate.x, 0, gate.z], THREE.MathUtils.degToRad(gate.yaw));
  floor(approach, paving, 0, 5.9, gate.opening + 1, 14, -0.02);
  const perimeter = groupAt(scene, 'Campus boundary walls', [0, 0, 0]);
  for (const { id, a: [x, z], b: [nextX, nextZ] } of boundary.walls) {
    const length = Math.hypot(nextX - x, nextZ - z);
    const yaw = Math.atan2(z - nextZ, nextX - x);
    const root = groupAt(perimeter, id, [(x + nextX) / 2, 0, (z + nextZ) / 2], yaw);
    buildWall(root, materials, length, id.includes('street') ? 2.83 : 2.42);
  }
  batchStaticMeshes(perimeter);
}

// DEMO Campus scene setup
// X and Z run along the ground. Y is height in metres.
export async function startCampus() {
  const response = await fetch(new URL('../CAMPUS_MAP.json', import.meta.url));
  if (!response.ok) throw new Error(`Campus map request failed (${response.status})`);
  const map = await response.json();
  const runtime = createRuntime({ fov: 63, far: 220, shadows: true, shiftStrafe: true, resumeLabel: 'Resume flight' });
  const { scene, camera } = runtime;
  const kit = createCampusKit(map);
  const campus = groupAt(scene, 'Campus models', [0, 0, 0]);
  buildGateGarden(campus, kit);
  await buildCSEAdmission(campus, kit);
  const { poolRoot, updateWater } = buildGroundPool(campus, kit);
  const { colliders } = kit;
  const modelTops = new Map();
  const modelBounds = new THREE.Box3();
  // Measure trees and gate-side props before their parts move into shared mesh batches.
  for (const { group, local } of colliders) {
    if (local.top === undefined && !modelTops.has(group)) {
      modelTops.set(group, modelBounds.setFromObject(group).max.y);
    }
  }
  const pool = map.pool;
  const opening = createPoolOpening(pool, poolRoot);
  campus.traverse((object) => {
    if (!object.userData.grade) return;
    for (let parent = object.parent; parent; parent = parent.parent) {
      if (parent === poolRoot) return;
    }
    object.material = opening.terrain(object.material);
  });
  batchStaticMeshes(campus, 64);
  buildLandSurface(scene, map, opening, kit.materials);
  const portal = createPortal(scene, { name: 'Doraemon Underwater Portal', position: pool.ring, tilt: -Math.PI / 2 });
  const weather = createWeather(runtime, kit);
  const plotMap = makeMinimap(map);
  const forward = new THREE.Vector3();
  const right = new THREE.Vector3();
  const movement = new THREE.Vector3();
  const poolLocal = new THREE.Vector3();
  const poolClampTarget = new THREE.Vector3();
  const checkpoints = [...document.querySelectorAll('.checkpoints button')];
  const bearing = document.getElementById('bearing');
  const eyeHeight = map.coordinateSystem.eyeHeight;
  const droneAudio = createDroneAudio();
  const muteButton = document.querySelector('[data-action="KeyM"]');
  const droneAltitude = document.getElementById('drone-altitude');
  const flightOrigin = new THREE.Vector3();
  let lastArea;
  let activeStop = null;
  let highlightedStop;
  let nextHud = 0;

  // DEMO Campus to deep sea portal
  // Swimming close to the ring calls the same scene switch as the P key.
  function dive() {
    const roaming = runtime.active || document.body.dataset.briefing === 'compact';
    runtime.travel(() => {
      window.location.href = roaming ? 'underwater.html?roam=1' : 'underwater.html';
    });
  }

  function updateHud() {
    opening.local(camera.position, poolLocal);
    const submerged = insidePool(poolLocal) && camera.position.y < pool.waterY;
    droneAltitude.value = submerged
      ? `Underwater Drone · ${(pool.waterY - camera.position.y).toFixed(1)} m depth`
      : `Drone · ${camera.position.y.toFixed(1)} m`;
    const { x, z } = camera.position;
    const area = map.areas.find((region) => x >= region.minX && x <= region.maxX && z >= region.minZ && z <= region.maxZ);
    if (area !== lastArea) {
      lastArea = area;
      setLocation(area ? `ZONE ${area.code}` : 'CAMPUS', area?.name ?? 'Campus grounds');
    }
    const stop = activeStop ?? area?.stop;
    if (stop !== highlightedStop) {
      highlightedStop = stop;
      for (const button of checkpoints) {
        if (button.dataset.action === `Digit${stop}`) button.setAttribute('aria-current', 'location');
        else button.removeAttribute('aria-current');
      }
    }
    const direction = runtime.controls.getDirection(forward);
    const heading = (THREE.MathUtils.radToDeg(Math.atan2(direction.x, -direction.z)) + 360) % 360;
    const cardinal = headingNames[Math.round(heading / 45) % headingNames.length];
    bearing.textContent = `${cardinal} · ${String(Math.round(heading) % 360).padStart(3, '0')}°`;
    plotMap(camera.position, heading, stop);
  }

  function walkableNear(x, z, y = eyeHeight) {
    const bounds = map.boundary;
    // The starting point is on the paved approach outside the campus wall.
    const { minX, maxX, minZ, maxZ } = outerWorldBounds(bounds);
    x = THREE.MathUtils.clamp(x, minX, maxX);
    z = THREE.MathUtils.clamp(z, minZ, maxZ);
    if (!blockedAt(x, z, y, colliders, bounds, obstacleRawTop)) return [x, z];
    const maxRadius = Math.max(12, Math.hypot(maxX - minX, maxZ - minZ));
    for (let radius = 0.4; radius < maxRadius; radius += radius < 4 ? 0.4 : 1) {
      for (let index = 0; index < 24; index++) {
        const angle = index * Math.PI / 12;
        const px = x + radius * Math.cos(angle);
        const pz = z + radius * Math.sin(angle);
        if (!blockedAt(px, pz, y, colliders, bounds, obstacleRawTop)) return [px, pz];
      }
    }
    return null;
  }

  // DEMO Campus checkpoints
  // Each stop gives the camera a position and a point to look at.
  function teleport(stop, { resetAltitude = false } = {}) {
    const currentY = camera.position.y;
    const altitude = resetAltitude || currentY <= 0 ? (stop.position[1] ?? eyeHeight) : Math.max(eyeHeight, currentY);
    const position = walkableNear(stop.position[0], stop.position[2], altitude);
    if (!position) {
      runtime.announce('No clear position near this checkpoint.');
      return;
    }
    camera.position.set(position[0], altitude, position[1]);
    camera.lookAt(...stop.lookAt);
    activeStop = stop.key;
    updateHud();
  }
  const fromOcean = new URLSearchParams(location.search).get('arrival') === 'pool';
  if (fromOcean) document.body.dataset.briefing = 'compact';
  teleport(map.stops[fromOcean ? 3 : 0], { resetAltitude: true });
  addEventListener('pageshow', (event) => {
    if (event.persisted && opening.local(camera.position, poolLocal).y < pool.waterY) {
      teleport(map.stops[3], { resetAltitude: true });
    }
  });

  function toggleMute() {
    const isMuted = droneAudio.toggleMute();
    if (muteButton) {
      muteButton.setAttribute('aria-pressed', String(isMuted));
      muteButton.innerHTML = isMuted ? 'Muted <kbd>M</kbd>' : 'Sound <kbd>M</kbd>';
    }
    runtime.announce(isMuted ? 'Drone sound muted' : 'Drone sound active');
  }

  document.getElementById('start').addEventListener('click', () => {
    if (!droneAudio.muted) droneAudio.start();
  });
  runtime.controls.addEventListener('lock', () => {
    if (!droneAudio.muted) droneAudio.start();
  });

  function obstacleRawTop({ group, local }) {
    if (local.top === undefined) return modelTops.get(group);
    const matrix = group.matrixWorld.elements;
    return matrix[13] + local.top * matrix[5];
  }

  function insidePool(point, margin = 0) {
    return Math.abs(point.x) < pool.width / 2 - margin && Math.abs(point.z) < pool.depth / 2 - margin;
  }

  const poolMargin = PLAYER_RADIUS + 0.15;

  function clampToPoolBasin(x, z) {
    poolClampTarget.set(x, camera.position.y, z);
    opening.local(poolClampTarget, poolLocal);
    const halfWidth = pool.width / 2 - poolMargin;
    const halfDepth = pool.depth / 2 - poolMargin;
    poolLocal.x = THREE.MathUtils.clamp(poolLocal.x, -halfWidth, halfWidth);
    poolLocal.z = THREE.MathUtils.clamp(poolLocal.z, -halfDepth, halfDepth);
    poolClampTarget.copy(poolLocal).applyMatrix4(poolRoot.matrixWorld);
    return [poolClampTarget.x, poolClampTarget.z];
  }

  // DEMO Drone flight on campus
  // We use the camera's heading for horizontal motion. Climbing is a separate Y step.
  function fly(dt, boosted) {
    if (dt <= 0) return;
    const moveRight = runtime.down('KeyD', 'ArrowRight') || (boosted && runtime.down('KeyE'));
    const moveLeft = runtime.down('KeyA', 'ArrowLeft') || (boosted && runtime.down('KeyQ'));
    const x = Number(moveRight) - Number(moveLeft);
    const z = Number(runtime.down('KeyW')) - Number(runtime.down('KeyS'));
    const climb = Number(runtime.down('ArrowUp', 'PointerLeft')) - Number(runtime.down('ArrowDown', 'PointerRight'));
    const speed = boosted ? droneBoost : 1;
    const pos = camera.position;
    flightOrigin.copy(pos);
    if (x || z || climb) activeStop = null;

    opening.local(pos, poolLocal);
    const insidePoolRaw = insidePool(poolLocal);
    const insidePoolBasin = insidePool(poolLocal, poolMargin);
    const lipClearY = 0.13 + PLAYER_RADIUS;
    const floorY = pool.bottomY + 0.3;
    const minY = poolMinAltitude({ insidePoolBasin, insidePoolRaw, currentY: pos.y, floorY, lipClearY, eyeHeight });

    if (climb) {
      const desiredY = THREE.MathUtils.clamp(pos.y + climb * droneClimbSpeed * speed * dt, minY, droneCeiling);
      pos.y = resolveVerticalMove(pos.x, pos.z, pos.y, desiredY, colliders, map.boundary, obstacleRawTop);
    }
    if (x || z) {
      runtime.controls.getDirection(forward);
      forward.y = 0;
      forward.normalize();
      right.set(-forward.z, 0, forward.x);
      movement.copy(forward).multiplyScalar(z).addScaledVector(right, x).normalize().multiplyScalar(droneSpeed * speed * dt);
      if (pos.y < lipClearY && insidePoolRaw) {
        resolveHorizontalMove(pos, movement.x, movement.z, colliders, map.boundary, obstacleRawTop, PLAYER_RADIUS, clampToPoolBasin);
      } else {
        resolveHorizontalMove(pos, movement.x, movement.z, colliders, map.boundary, obstacleRawTop);
      }
    }

    opening.local(pos, poolLocal);
    const currentlyInPool = insidePool(poolLocal);
    if (!currentlyInPool && pos.y < eyeHeight) {
      pos.y = resolveVerticalMove(pos.x, pos.z, pos.y, eyeHeight, colliders, map.boundary, obstacleRawTop);
    }
    const isUnderwater = currentlyInPool && pos.y < pool.waterY;
    if (isUnderwater && pos.distanceTo(portal.position) <= pool.triggerRadius) {
      dive();
    }

    // Use the displacement after collision and altitude limits, in camera-relative axes.
    const displacement = movement.subVectors(pos, flightOrigin);
    const maxStep = droneSpeed * droneBoost * dt;
    droneAudio.update(
      document.hasFocus(),
      displacement.dot(right) / maxStep,
      displacement.dot(forward) / maxStep,
      displacement.y / (droneClimbSpeed * droneBoost * dt),
      isUnderwater
    );
  }

  const stopActions = Object.fromEntries(map.stops.map((stop) => [`Digit${stop.key}`, () => {
    document.body.dataset.briefing = 'compact';
    teleport(stop, { resetAltitude: stop.key === '1' });
  }]));

  function exitCampus() {
    teleport(map.stops[0], { resetAltitude: true });
    runtime.exitToStart(() => {
      if (location.search) history.replaceState(null, '', location.pathname);
    });
  }

  document.getElementById('exit-briefing')?.addEventListener('click', exitCampus);

  runtime.ready({
    ...weather.actions,
    ...stopActions,
    KeyP: dive,
    KeyO: dive,
    KeyM: toggleMute,
    KeyX: exitCampus,
    Escape: exitCampus
  });
  runtime.loop((dt, time) => {
    const roaming = runtime.active && !runtime.leaving;
    if (roaming) {
      fly(dt, runtime.down('ShiftLeft', 'ShiftRight'));
    } else {
      droneAudio.update(false);
    }
    updateWater(time, weather.update(dt));
    portal.update(time);
    opening.syncMaterials();
    if (time >= nextHud) {
      updateHud();
      nextHud = time + 0.095;
    }
  });
}
