import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { closestOnEdge, insideLand, perimeterWalls, validLandOutline } from '../src/campusBoundary.js';
import { buildingOutline, worldOutline } from '../src/campusFootprints.js';
import { stamfordLandOutline } from '../src/campusLandPresets.js';
import { validateCampusLayout, layoutKey, readCampusLayout } from '../src/campusLayout.js';

test('validateCampusLayout rejects non-object inputs', () => {
  assert.equal(validateCampusLayout(null).valid, false);
  assert.equal(validateCampusLayout('string').valid, false);
  assert.equal(validateCampusLayout([]).valid, false);
});

test('validateCampusLayout rejects objects missing boundary', () => {
  const result = validateCampusLayout({ campus: 'Test' });
  assert.equal(result.valid, false);
  assert.match(result.error, /boundary/i);
});

test('validateCampusLayout rejects invalid boundaries', () => {
  const badPoints = validateCampusLayout({ boundary: { points: [[0, 0], [1, 1]] } });
  assert.equal(badPoints.valid, false);
  assert.match(badPoints.error, /points/i);

  const missingExtents = validateCampusLayout({ boundary: { minX: 0 } });
  assert.equal(missingExtents.valid, false);
  assert.match(missingExtents.error, /boundary/i);
});

test('validateCampusLayout accepts valid boundary with rectangular extents or polygon points', () => {
  const rect = validateCampusLayout({
    boundary: { minX: -50, maxX: 50, minZ: -80, maxZ: 30 }
  });
  assert.equal(rect.valid, true);

  const poly = validateCampusLayout({
    boundary: { points: [[0, 0], [10, 0], [10, 10], [0, 10]] }
  });
  assert.equal(poly.valid, true);
});

test('layoutKey generates consistent hash key', () => {
  const key1 = layoutKey('test-source');
  const key2 = layoutKey('test-source');
  assert.equal(key1, key2);
  assert.match(key1, /^stamford-layout-v1-\d+$/);
});

test('the four street buildings face campus and matching browser saves inherit their poses', () => {
  const source = readFileSync(new URL('../CAMPUS_MAP.json', import.meta.url), 'utf8');
  const saved = JSON.parse(source);
  const previous = {
    lab: [19.7424, 56.8529, -13.5831],
    'added-building-9': [9, 59, -13.9389],
    'added-building-10': [-2, 62, -16.0115],
    law: [44.8285, 50, -2.2026]
  };
  for (const [id, [x, z, yaw]] of Object.entries(previous)) {
    Object.assign(saved.buildings[id], { x, z, yaw });
  }
  saved.buildings.law.floors = 6;
  const storage = {
    getItem: (key) => key === 'stamford-layout-v1-3871421645' ? JSON.stringify(saved) : null
  };
  globalThis.window = { sessionStorage: storage, localStorage: storage };
  try {
    const { map } = readCampusLayout(source);
    assert.equal(map.buildings.law.floors, 6);
    for (const id of Object.keys(previous)) {
      const building = map.buildings[id];
      const { a, b } = map.boundary.walls.find((wall) => wall.id === (id === 'law' ? 'wall-5' : 'wall-street-a'));
      const corners = worldOutline(buildingOutline(building), building);
      const wallDistance = ([x, z]) => Math.hypot(
        ...closestOnEdge(x, z, a, b).map((value, index) => value - [x, z][index])
      );
      assert.ok(corners.every(([x, z]) => insideLand(map.boundary, x, z)));
      assert.ok(corners.slice(0, 2).every((point) => Math.abs(wallDistance(point) - 0.32) < 0.001));
      assert.ok(corners.slice(2).every((point) => wallDistance(point) > building.depth));
    }
  } finally {
    delete globalThis.window;
  }
});

test('the room and bus update carries forward old saves and moves only stock poses', () => {
  const source = readFileSync(new URL('../CAMPUS_MAP.json', import.meta.url), 'utf8').replaceAll('\r\n', '\n');
  const saved = JSON.parse(source);
  Object.assign(saved.buildings.guard, { x: -13.3, z: 27.2, width: 4.6, depth: 4.5, yaw: 90 });
  Object.assign(saved.buildings.guardian, { x: -29.3, z: 17.25, width: 4.6, depth: 4.5, yaw: 90 });
  Object.assign(saved.buildings.bus, { x: 0, z: 0, yaw: 0 });
  saved.elements = { 'bus-parking': { x: 0, z: 0, yaw: 0 } };
  saved.deck = ['guardian'];
  globalThis.window = {
    sessionStorage: { getItem: () => null },
    localStorage: { getItem: key => key === 'stamford-layout-v1-58594549' ? JSON.stringify(saved) : null }
  };
  try {
    for (const lineEnding of ['\n', '\r\n']) {
      const { map } = readCampusLayout(source.replaceAll('\n', lineEnding));
      assert.equal(map.buildings.guard.x, -6.35);
      assert.equal(map.buildings.guardian.z, 21.8);
      assert.equal(map.buildings.guardian.depth, 3.8);
      assert.deepEqual(map.elements['bus-parking'], { x: 24.2, z: 9.3, yaw: 33 });
      assert.deepEqual(map.deck, ['guardian']);
    }
    saved.buildings.guard.x += 1;
    saved.buildings.bus.z += 1;
    const { map } = readCampusLayout(source);
    assert.deepEqual(map.buildings.guardian, saved.buildings.guardian);
    assert.deepEqual(map.buildings.bus, saved.buildings.bus);
  } finally {
    delete globalThis.window;
  }
});

test('the compact entry compound update upgrades prior stock boundary and guard poses while keeping edits', () => {
  const source = readFileSync(new URL('../CAMPUS_MAP.json', import.meta.url), 'utf8').replaceAll('\r\n', '\n');
  const saved = JSON.parse(source);
  saved.boundary.points = [
    [-16.551, -90.0758], [55.2345, -82.3091], [65.0466, 40.5701], [44.8096, 45.7998], [39.7719, 32],
    [-45.7719, 32], [-46.1257, 33.5409], [-60.2507, 30.2979], [-51.2811, -8.7687], [-65.7838, -12.0984]
  ];
  saved.gate = { x: -3, z: 32, opening: 10.6, pillar: 1.2, height: 4.9 };
  Object.assign(saved.buildings.guard, { x: -13.3, z: 27.2, width: 4.6, depth: 4.5, yaw: 90 });
  Object.assign(saved.buildings.guardian, { x: -13.3, z: 22.6, width: 4.6, depth: 4.5, yaw: 90 });
  saved.buildings.cse.x += 2;
  globalThis.window = {
    sessionStorage: { getItem: () => null },
    localStorage: { getItem: (key) => key === 'stamford-layout-v1-2307194014' ? JSON.stringify(saved) : null }
  };
  try {
    const { map } = readCampusLayout(source);
    assert.deepEqual(map.boundary.points, stamfordLandOutline);
    assert.equal(map.gate.opening, 8.6);
    assert.equal(map.buildings.guard.x, -6.35);
    assert.equal(map.buildings.guardian.z, 21.8);
    assert.equal(map.buildings.cse.x, saved.buildings.cse.x);
  } finally {
    delete globalThis.window;
  }
});

test('the stock survey outline matches the editor preset and keeps the gate clear', () => {
  const map = JSON.parse(readFileSync(new URL('../CAMPUS_MAP.json', import.meta.url), 'utf8'));
  assert.deepEqual(map.boundary.points, stamfordLandOutline);
  assert.ok(validLandOutline(stamfordLandOutline));
  assert.ok(insideLand(map.boundary, map.gate.x, map.gate.z - 1));
  assert.ok(!insideLand(map.boundary, map.gate.x, map.gate.z + 1));
  const walls = perimeterWalls(map);
  assert.equal(walls.length, stamfordLandOutline.length + 1);
  assert.equal(walls.filter(({ id }) => id.includes('street')).length, 2);
  for (const { a, b } of walls) {
    const [x, z] = closestOnEdge(map.gate.x, map.gate.z, a, b);
    assert.ok(Math.hypot(x - map.gate.x, z - map.gate.z) >= map.gate.opening / 2);
  }
});

test('the survey updates old stock boundaries and carries forward edited layouts', () => {
  const source = readFileSync(new URL('../CAMPUS_MAP.json', import.meta.url), 'utf8').replaceAll('\r\n', '\n');
  const saved = JSON.parse(source);
  delete saved.boundary.points;
  saved.boundary.walls = perimeterWalls(saved);
  saved.buildings.cse.x += 1;
  globalThis.window = {
    sessionStorage: { getItem: () => null },
    localStorage: { getItem: (key) => key === 'stamford-layout-v1-2488626924' ? JSON.stringify(saved) : null }
  };
  try {
    for (const text of [source, source.replaceAll('\n', '\r\n')]) {
      const { map } = readCampusLayout(text);
      assert.deepEqual(map.boundary.points, stamfordLandOutline);
      assert.equal(map.buildings.cse.x, saved.buildings.cse.x);
    }
    saved.boundary.walls.pop();
    assert.deepEqual(readCampusLayout(source).map.boundary, saved.boundary);
    saved.boundary.points = [[-10, -2], [10, -2], [10, 5], [-10, 5]];
    assert.deepEqual(readCampusLayout(source).map.boundary, saved.boundary);
  } finally {
    delete globalThis.window;
  }
});
