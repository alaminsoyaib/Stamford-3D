import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { createCampusKit } from '../src/buildingFactory.js';
import { buildCampusBus } from '../src/campusBus.js';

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

test('awning building title signs mount above the awning and clear of roof trim without clipping', () => {
  const map = JSON.parse(readFileSync(new URL('../CAMPUS_MAP.json', import.meta.url), 'utf8'));
  withFakeCanvas(() => {
    const kit = createCampusKit(map);
    const parent = new THREE.Group();

    // 1-storey awning buildings: Campus Parking (garage) and CSE Library
    const garage = kit.building(parent, 'garage', 'garage', {
      awning: true, title: 'CAMPUS PARKING', minWidth: 5.15
    });
    const cseLib = kit.building(parent, 'cseLibrary', 'utility', {
      awning: true, title: 'CSE LIBRARY', subtitle: 'STAMFORD UNIVERSITY BANGLADESH', signWidth: 4.25
    });
    // Non-awning building: Pharmacy Library
    const pharmLib = kit.building(parent, 'pharmacyLibrary', 'utility', {
      title: 'PHARMACY LIBRARY', subtitle: 'DEPARTMENT OF PHARMACY', signWidth: 4.88
    });

    for (const [label, root, spec, story, hasAwning] of [
      ['garage', garage, map.buildings.garage, 3.03, true],
      ['cseLibrary', cseLib, map.buildings.cseLibrary, 3.13, true],
      ['pharmacyLibrary', pharmLib, map.buildings.pharmacyLibrary, 3.13, false]
    ]) {
      const signMesh = root.getObjectByName('Building title sign');
      assert.ok(signMesh, `${label} must build a named Building title sign`);
      // Check in building-local space
      const facade = spec.depth / 2;
      assert.ok(signMesh.position.z > facade + 0.22,
        `${label} sign z (${signMesh.position.z.toFixed(3)}) must sit cleanly in front of roof trim (${(facade + 0.2).toFixed(3)})`);
      if (hasAwning) {
        const signBottomY = signMesh.position.y - signMesh.scale.y / 2;
        const awningTopY = story - 0.22;
        assert.ok(signBottomY > awningTopY + 0.2,
          `${label} sign bottom (${signBottomY.toFixed(3)}) must clear awning top (${awningTopY.toFixed(3)}) without clipping`);
      }
    }
  });
});

test('varsity bus crest stays cleanly above the front wheel arch and below the window beltline', () => {
  const map = JSON.parse(readFileSync(new URL('../CAMPUS_MAP.json', import.meta.url), 'utf8'));
  withFakeCanvas(() => {
    const parent = new THREE.Group();
    const colliders = [];
    const busRoot = buildCampusBus(parent, map.buildings.bus, colliders);
    busRoot.updateMatrixWorld(true);

    const crests = [];
    busRoot.traverse((obj) => {
      if (obj.name === 'Varsity bus crest') crests.push(obj);
    });
    assert.equal(crests.length, 2, 'expected crest logo on both sides of the varsity bus');

    const wheelArchTop = 0.394 * 2 + 0.085; // 0.873 m
    const beltlineBottom = 1.46 - 0.02;     // 1.44 m
    for (const crest of crests) {
      const bottomY = crest.position.y - crest.scale.y / 2;
      const topY = crest.position.y + crest.scale.y / 2;
      assert.ok(bottomY >= wheelArchTop + 0.06,
        `bus crest bottom (${bottomY.toFixed(3)}) must sit cleanly above wheel arch (${wheelArchTop.toFixed(3)})`);
      assert.ok(topY <= beltlineBottom - 0.03,
        `bus crest top (${topY.toFixed(3)}) must sit cleanly below beltline trim (${beltlineBottom.toFixed(3)})`);
    }
  });
});
