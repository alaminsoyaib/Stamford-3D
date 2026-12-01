import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import * as THREE from 'three';
import { createCampusKit } from '../src/buildingFactory.js';
import { perimeterWalls } from '../src/campusBoundary.js';
import { blockedAt } from '../src/campusCollision.js';
import { worldOutline } from '../src/campusFootprints.js';
import { canteenBuildingOptions } from '../src/canteenBuilding.js';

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

test('all perspective-rectified Stamford Cafe texture assets exist and are non-empty', () => {
  const files = [
    'canteen-main-billboard.webp',
    'canteen-left-billboard.webp',
    'canteen-mid-banner.webp',
    'canteen-awning.webp',
    'canteen-stall-front.webp',
    'canteen-pillar.webp',
    'canteen-studio-works.webp',
    'canteen-interior-menu.webp'
  ];
  for (const file of files) {
    const url = new URL(`../assets/${file}`, import.meta.url);
    assert.ok(existsSync(url), `missing canteen texture asset: ${file}`);
    assert.ok(statSync(url).size > 2000, `canteen texture asset ${file} must be a valid non-empty WebP`);
  }
});

test('Stamford Canteen builds photo-accurate landmarks, stepped billboards, solid colliders, and resizes cleanly', () => {
  const map = JSON.parse(readFileSync(new URL('../CAMPUS_MAP.json', import.meta.url), 'utf8'));
  withFakeCanvas(() => {
    const kit = createCampusKit(map);
    const parent = new THREE.Group();
    const root = kit.building(parent, 'canteen', 'cafe', canteenBuildingOptions(kit));
    parent.updateMatrixWorld(true);

    const requiredParts = [
      'Main cafe billboard',
      'Left cafe billboard',
      'Canteen curved awning',
      'Mojo entrance pillar',
      'Canteen interior vestibule',
      'Canteen doormat',
      'Canteen vestibule light',
      'Right stall mid banner',
      'Right stall branded facade',
      'Canteen sliding steel grille',
      'Canteen utility door',
      'Perforated brick screen',
      'Studio Works standee',
      'Canteen red wastebasket',
      'Canteen corner concrete bench',
      'Canteen rooftop utilities'
    ];
    for (const name of requiredParts) {
      assert.ok(root.getObjectByName(name), `canteen must include "${name}"`);
    }

    // Main cafe billboard must step clearly higher than the left wing billboard
    const mainBbBox = new THREE.Box3().setFromObject(root.getObjectByName('Main cafe billboard'));
    const leftBbBox = new THREE.Box3().setFromObject(root.getObjectByName('Left cafe billboard'));
    assert.ok(mainBbBox.max.y > leftBbBox.max.y + 0.35,
      `Main cafe billboard top (${mainBbBox.max.y.toFixed(2)}) must step higher than left billboard (${leftBbBox.max.y.toFixed(2)})`);
    assert.ok(mainBbBox.min.y > 3.25 && mainBbBox.max.y < 5.1,
      `Main cafe billboard vertical band (${mainBbBox.min.y.toFixed(2)}..${mainBbBox.max.y.toFixed(2)}) must sit above roof slab`);

    // Exterior-only collision: vestibule opening stays solid while courtyard in front stays open
    const runtimeBoundary = { ...map.boundary, walls: perimeterWalls(map) };
    const getRawTop = ({ group, local }) => {
      const m = group.matrixWorld.elements;
      return m[13] + local.top * m[5];
    };
    const spec = map.buildings.canteen;
    const [[insideX, insideZ]] = worldOutline([[0, spec.depth / 2 - 0.8]], spec);
    const [[frontX, frontZ]] = worldOutline([[0, spec.depth / 2 + 1.5]], spec);
    const [[billboardX, billboardZ]] = worldOutline([[2.0, spec.depth / 2 + 0.12]], spec);

    assert.equal(blockedAt(insideX, insideZ, 1.7, kit.colliders, runtimeBoundary, getRawTop), true,
      'canteen exterior footprint must stay solid at eye height');
    assert.equal(blockedAt(frontX, frontZ, 1.7, kit.colliders, runtimeBoundary, getRawTop), false,
      'courtyard in front of canteen entrance must remain clear at y = 1.7 m');
    assert.equal(blockedAt(billboardX, billboardZ, 4.2, kit.colliders, runtimeBoundary, getRawTop), true,
      'tall main cafe billboard must block horizontal drone clipping at y = 4.2 m');
    assert.equal(blockedAt(insideX, insideZ, 5.6, kit.colliders, runtimeBoundary, getRawTop), false,
      'drone flight must pass freely above canteen roof and billboards at y = 5.6 m');

    // Layout editor resize check: widening and raising floors rebuilds cleanly
    const entry = kit.layout.objects.get('canteen');
    assert.equal(entry.building.resize(16.5, 7.2, 2), true);
    assert.ok(root.getObjectByName('Main cafe billboard'));
    assert.ok(root.getObjectByName('Canteen sliding steel grille'));
  });
});
