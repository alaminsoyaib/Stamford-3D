import * as THREE from 'three';
import { addLocalCollider, floor, standard } from './buildingFactory.js';
import { box, canvasTexture, cylinder, groupAt, seededRandom } from './sceneKit.js';

let cachedMaterials = null;

function createBrickWalkwayMaterial() {
  if (typeof document === 'undefined') {
    return standard('#8c7a69', { roughness: 0.94 });
  }
  const rng = seededRandom(4301);
  const map = canvasTexture(256, 256, (ctx, w, h) => {
    // Weathered reddish-tan campus brick paver sidewalk (matching photo 43 & 52)
    ctx.fillStyle = '#5e554a';
    ctx.fillRect(0, 0, w, h);
    const rows = 12;
    const cols = 6;
    const rh = h / rows;
    const cw = w / cols;
    const gap = 2.4;
    for (let r = 0; r < rows; r++) {
      const shift = (r % 2) * (cw / 2);
      for (let c = -1; c <= cols; c++) {
        const x = c * cw + shift + gap / 2;
        const y = r * rh + gap / 2;
        const v = rng();
        const red = Math.round(128 + v * 34);
        const grn = Math.round(108 + v * 28);
        const blu = Math.round(92 + v * 24);
        ctx.fillStyle = `rgb(${red}, ${grn}, ${blu})`;
        ctx.fillRect(x, y, cw - gap, rh - gap);
        ctx.fillStyle = `rgba(38, 34, 28, ${(0.05 + rng() * 0.14).toFixed(2)})`;
        ctx.fillRect(x + 1, y + 1, cw - gap - 2, rh - gap - 2);
      }
    }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return standard('#ffffff', { map, roughness: 0.94 });
}

function createSeatingSideMaterial() {
  if (typeof document === 'undefined') {
    return standard('#a8a195', { roughness: 0.9 });
  }
  const rng = seededRandom(4302);
  const map = canvasTexture(512, 128, (ctx, w, h) => {
    // Alternating weathered cream concrete and charcoal-slate blocks matching photos 43, 51, 52
    const blocks = 4;
    const bw = w / blocks;
    for (let b = 0; b < blocks; b++) {
      const dark = b % 2 === 1;
      ctx.fillStyle = dark ? '#585652' : '#c6bfb2';
      ctx.fillRect(b * bw, 0, bw, h);
      // Weathering & lower splash grime along grade
      for (let i = 0; i < 160; i++) {
        ctx.fillStyle = rng() > 0.5
          ? `rgba(235, 228, 214, ${(0.04 + rng() * 0.08).toFixed(2)})`
          : `rgba(36, 33, 28, ${(0.06 + rng() * 0.14).toFixed(2)})`;
        ctx.fillRect(b * bw + rng() * bw, rng() * h, 4 + rng() * 18, 4 + rng() * 14);
      }
      ctx.fillStyle = '#3f3d39';
      ctx.fillRect(b * bw, 0, 2, h);
    }
    const baseGrime = ctx.createLinearGradient(0, h * 0.65, 0, h);
    baseGrime.addColorStop(0, 'rgba(42, 39, 34, 0)');
    baseGrime.addColorStop(1, 'rgba(42, 39, 34, 0.36)');
    ctx.fillStyle = baseGrime;
    ctx.fillRect(0, h * 0.65, w, h * 0.35);
  });
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  return standard('#ffffff', { map, roughness: 0.9 });
}

function createSeatTopTileMaterial() {
  if (typeof document === 'undefined') {
    return standard('#d8d2c6', { roughness: 0.72 });
  }
  const rng = seededRandom(4303);
  const map = canvasTexture(512, 128, (ctx, w, h) => {
    ctx.fillStyle = '#d6d0c3';
    ctx.fillRect(0, 0, w, h);
    const tiles = 8;
    const tw = w / tiles;
    for (let i = 0; i < tiles; i++) {
      const tint = rng() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(65,60,52,0.08)';
      ctx.fillStyle = tint;
      ctx.fillRect(i * tw + 2, 2, tw - 4, h - 4);
      ctx.fillStyle = '#8b8478';
      ctx.fillRect(i * tw, 0, 2.5, h);
    }
    ctx.strokeStyle = '#9a9387';
    ctx.lineWidth = 3;
    ctx.strokeRect(1.5, 1.5, w - 3, h - 3);
  });
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  return standard('#ffffff', { map, roughness: 0.74 });
}

function createManholeMaterial() {
  if (typeof document === 'undefined') {
    return standard('#5e5a54', { metalness: 0.35, roughness: 0.8 });
  }
  const map = canvasTexture(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#6c675f';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#3d3a35';
    ctx.lineWidth = 3;
    for (const r of [56, 42, 26]) {
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (let a = 0; a < 12; a++) {
      const ang = (a / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(w / 2 + Math.cos(ang) * 14, h / 2 + Math.sin(ang) * 14);
      ctx.lineTo(w / 2 + Math.cos(ang) * 56, h / 2 + Math.sin(ang) * 56);
      ctx.stroke();
    }
  });
  return standard('#ffffff', { map, metalness: 0.32, roughness: 0.78 });
}

function getMaterials() {
  if (cachedMaterials) return cachedMaterials;
  cachedMaterials = {
    brickWalkway: createBrickWalkwayMaterial(),
    wallSide: createSeatingSideMaterial(),
    seatTop: createSeatTopTileMaterial(),
    apronConcrete: standard('#aba59a', { roughness: 0.93 }),
    darkEndCap: standard('#3e3c38', { roughness: 0.9 }),
    manhole: createManholeMaterial()
  };
  return cachedMaterials;
}

function scaledTileMaterial(baseMat, repeatX) {
  if (!baseMat.map) return baseMat;
  const mat = baseMat.clone();
  mat.map = baseMat.map.clone();
  mat.map.repeat.set(Math.max(1, repeatX), 1);
  mat.map.needsUpdate = true;
  return mat;
}

// DEMO Civil Building courtyard seats
export function buildCivilSeatingWall(kit, { root, width, facade }) {
  if (width < 6) return null;
  const mat = getMaterials();
  const group = groupAt(root, 'Civil courtyard seating wall', [0, 0, 0]);

  const wallZ = facade + 3.15;
  const bodyW = 0.38;
  const bodyH = 0.45;
  const capW = 0.45;
  const capH = 0.055;
  const totalH = bodyH + capH;

  // Straight sitting curb runs from -X (Banyan tree end) to +X curve start (Auditorium stairs end)
  const xStart = -width / 2 + 0.55;
  const curveR = Math.min(1.45, Math.max(0.95, width * 0.065));
  const xCurveStart = Math.max(xStart + 2.5, width / 2 - curveR - 1.15);
  const straightLen = xCurveStart - xStart;
  const straightMidX = (xStart + xCurveStart) / 2;

  // 1. Weathered reddish-tan brick sidewalk between Civil colonnade and seating wall (photo 43 & 52)
  const walkDepth = wallZ - facade - 0.16;
  const walkWidth = straightLen + curveR * 0.45;
  const walkMidX = xStart + walkWidth / 2;
  const sidewalk = floor(group, mat.brickWalkway, walkMidX, facade + 0.04 + walkDepth / 2, walkWidth, walkDepth, 0.026, 2.1);
  sidewalk.name = 'Civil seating brick walkway';

  // 2. Concrete drainage apron slab + cast-iron round manhole cover at the curved +X bend (photo 43)
  const apronW = curveR * 2.15;
  const apronD = 2.75;
  const apronX = xCurveStart + curveR * 0.52;
  const apronZ = wallZ - apronD / 2 + 0.34;
  const apron = box(group, mat.apronConcrete, [apronW, 0.052, apronD], [apronX, 0.026, apronZ]);
  apron.name = 'Civil seating concrete apron';
  apron.userData.grade = true;
  const manhole = cylinder(group, mat.manhole, 0.34, 0.022, [xCurveStart + 0.28, 0.058, wallZ - 1.08], 18);
  manhole.name = 'Civil apron manhole cover';
  manhole.userData.grade = true;

  // 3. Straight tiled seating wall body + smooth overhanging tiled seat top + dark Banyan-end cap
  const sideMat = scaledTileMaterial(mat.wallSide, straightLen / 3.2);
  const topMat = scaledTileMaterial(mat.seatTop, straightLen / 2.6);
  box(group, sideMat, [straightLen, bodyH, bodyW], [straightMidX, bodyH / 2, wallZ]);
  box(group, topMat, [straightLen + 0.04, capH, capW], [straightMidX, bodyH + capH / 2, wallZ]);
  box(group, mat.darkEndCap, [0.05, bodyH, bodyW + 0.01], [xStart - 0.015, bodyH / 2, wallZ]);
  addLocalCollider(kit.colliders, group, straightMidX, wallZ, straightLen + 0.06, capW, true, totalH + 0.02, 0);

  // 4. Smooth 90° curved return turning inward toward the Civil colonnade (-Z) on the concrete apron (photo 43)
  const curveGroup = groupAt(group, 'Civil seating curved return', [0, 0, 0]);
  const centerX = xCurveStart;
  const centerZ = wallZ - curveR;
  const segments = 10;
  const segArc = (Math.PI / 2) / segments;
  const segLen = 2 * curveR * Math.sin(segArc / 2) + 0.05;
  const curveSideMat = scaledTileMaterial(mat.wallSide, 0.5);
  const curveTopMat = scaledTileMaterial(mat.seatTop, 0.5);

  for (let i = 0; i < segments; i++) {
    const theta = (i + 0.5) * segArc;
    const sx = centerX + curveR * Math.sin(theta);
    const sz = centerZ + curveR * Math.cos(theta);
    const seg = groupAt(curveGroup, 'Curved seating segment', [sx, 0, sz], theta);
    box(seg, curveSideMat, [segLen, bodyH, bodyW], [0, bodyH / 2, 0]);
    box(seg, curveTopMat, [segLen + 0.02, capH, capW], [0, bodyH + capH / 2, 0]);
    if (i % 2 === 0) {
      addLocalCollider(kit.colliders, seg, 0, 0, segLen * 1.9, capW, true, totalH + 0.02, 0);
    }
  }
  // Dark painted masonry end-cap closing the curved return tip cleanly above the apron (photo 43)
  const endTip = groupAt(curveGroup, 'Curved seating end cap', [centerX + curveR, 0, centerZ], Math.PI / 2);
  box(endTip, mat.darkEndCap, [0.055, bodyH, bodyW + 0.01], [0.02, bodyH / 2, 0]);
  box(endTip, mat.seatTop, [0.08, capH, capW], [0.01, bodyH + capH / 2, 0]);

  return group;
}
