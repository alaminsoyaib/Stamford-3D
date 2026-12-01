import * as THREE from 'three';
import { addLocalCollider, campusGroup, standard } from './buildingFactory.js';
import { box, canvasTexture, cylinder, groupAt, part, rod, seededRandom, unitPlane } from './sceneKit.js';

let cachedAssets = null;

function createRedBrickMaterial() {
  if (typeof document === 'undefined') {
    return standard('#8f3129', { roughness: 0.86 });
  }
  const rng = seededRandom(511217);
  const map = canvasTexture(512, 512, (ctx, w, h) => {
    // Crisp bright mortar joints matching the exposed red brickwork of the main gate
    ctx.fillStyle = '#e5ded2';
    ctx.fillRect(0, 0, w, h);
    const rows = 12;
    const cols = 4;
    const rowH = h / rows;
    const colW = w / cols;
    const mortar = 4.2;
    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (colW / 2);
      for (let c = -1; c <= cols; c++) {
        const bx = c * colW + offset + mortar / 2;
        const by = r * rowH + mortar / 2;
        const bw = colW - mortar;
        const bh = rowH - mortar;
        const tone = rng();
        const red = Math.round(134 + tone * 34);
        const green = Math.round(38 + tone * 18);
        const blue = Math.round(32 + tone * 14);
        ctx.fillStyle = `rgb(${red}, ${green}, ${blue})`;
        ctx.fillRect(bx, by, bw, bh);
        ctx.fillStyle = `rgba(38, 12, 10, ${(0.06 + rng() * 0.14).toFixed(2)})`;
        ctx.fillRect(bx, by + bh * 0.65, bw, bh * 0.35);
        ctx.fillStyle = 'rgba(255, 224, 210, 0.08)';
        ctx.fillRect(bx + 1, by + 1, bw - 2, 2.5);
      }
    }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return standard('#ffffff', { map, roughness: 0.86 });
}

function createGateSignboardMaterial() {
  if (typeof document === 'undefined') {
    return standard('#26548e', { roughness: 0.52 });
  }
  const map = canvasTexture(1536, 224, (ctx, w, h) => {
    // Full-bleed weathered Stamford royal-cobalt blue signboard (street-facing front)
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#366ba9');
    grad.addColorStop(0.55, '#285893');
    grad.addColorStop(1, '#1e4679');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    const rng = seededRandom(5101);
    for (let i = 0; i < 420; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.025)' : 'rgba(10,25,48,0.03)';
      ctx.fillRect(rng() * w, rng() * h, 4 + rng() * 34, 2 + rng() * 14);
    }

    const textLeft = w * 0.095;
    const textRight = w * 0.98;
    const textCenter = (textLeft + textRight) / 2;
    const maxTitleW = textRight - textLeft;

    ctx.fillStyle = '#eff3f8';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 92px Georgia, "Times New Roman", serif';
    ctx.fillText('STAMFORD UNIVERSITY BANGLADESH', textCenter, h * 0.45, maxTitleW);

    ctx.fillStyle = '#e4ecf5';
    ctx.font = '600 34px Georgia, "Times New Roman", serif';
    ctx.fillText('51, Siddeswari Road, Dhaka-1217', textCenter, h * 0.81, maxTitleW * 0.72);
  });
  return standard('#ffffff', { map, roughness: 0.56, metalness: 0.08, emissive: '#1e4473', emissiveIntensity: 0.08 });
}

function createGalvanizedBackMaterial() {
  if (typeof document === 'undefined') {
    return standard('#b6babd', { roughness: 0.62, metalness: 0.34 });
  }
  const rng = seededRandom(5109);
  const map = canvasTexture(512, 160, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#c6cacd');
    grad.addColorStop(0.5, '#b6bbc0');
    grad.addColorStop(1, '#a2a7ac');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Sheet-metal vertical panel seams & weathering matching the inside view of the gate signboard
    for (let s = 1; s < 4; s++) {
      const sx = (s / 4) * w;
      ctx.fillStyle = 'rgba(54, 58, 62, 0.45)';
      ctx.fillRect(sx - 1, 0, 2, h);
      ctx.fillStyle = 'rgba(245, 248, 250, 0.28)';
      ctx.fillRect(sx + 1, 0, 1.5, h);
    }
    for (let i = 0; i < 320; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.06)' : 'rgba(65,68,72,0.07)';
      ctx.fillRect(rng() * w, rng() * h, 4 + rng() * 26, 2 + rng() * 14);
    }
  });
  return standard('#ffffff', { map, roughness: 0.6, metalness: 0.32 });
}

function createBilingualPlaqueMaterial() {
  if (typeof document === 'undefined') {
    return standard('#e2ded6', { roughness: 0.45 });
  }
  const map = canvasTexture(512, 480, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#e5e2da');
    grad.addColorStop(0.5, '#dad6ce');
    grad.addColorStop(1, '#d2cec6');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    const rng = seededRandom(1217);
    for (let i = 0; i < 320; i++) {
      ctx.fillStyle = `rgba(110, 106, 98, ${(0.03 + rng() * 0.05).toFixed(3)})`;
      ctx.fillRect(rng() * w, rng() * h, 2 + rng() * 18, 1 + rng() * 4);
    }

    // Text sits cleanly to the right of the two genuine Stamford crest overlays (left 34%)
    const textCenter = w * 0.64;
    const textMaxW = w * 0.58;
    ctx.fillStyle = '#20314c';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Top section: Bangla title + address
    ctx.font = 'bold 42px "Nirmala UI", "Segoe UI", sans-serif';
    ctx.fillText('স্ট্যামফোর্ড', textCenter, h * 0.145, textMaxW);
    ctx.font = 'bold 34px "Nirmala UI", "Segoe UI", sans-serif';
    ctx.fillText('ইউনিভার্সিটি', textCenter, h * 0.245, textMaxW);
    ctx.fillText('বাংলাদেশ', textCenter, h * 0.335, textMaxW);
    ctx.font = 'bold 21px "Nirmala UI", "Segoe UI", sans-serif';
    ctx.fillText('৫১, সিদ্ধেশ্বরী রোড, ঢাকা-১২১৭', w * 0.50, h * 0.445, w * 0.88);

    // Bottom section: English title + address
    ctx.fillStyle = '#1e3252';
    ctx.font = 'bold 42px Arial, "Helvetica Neue", sans-serif';
    ctx.fillText('STAMFORD', textCenter, h * 0.65, textMaxW);
    ctx.font = 'bold 34px Arial, "Helvetica Neue", sans-serif';
    ctx.fillText('UNIVERSITY', textCenter, h * 0.735, textMaxW);
    ctx.font = 'bold 31px Arial, "Helvetica Neue", sans-serif';
    ctx.fillText('BANGLADESH', textCenter, h * 0.815, textMaxW);
    ctx.font = 'bold 20px Arial, "Helvetica Neue", sans-serif';
    ctx.fillText('51, Siddeswari Road, Dhaka-1217', w * 0.50, h * 0.915, w * 0.88);
  });
  return standard('#ffffff', { map, roughness: 0.46, metalness: 0.05 });
}

function createShowIdPlaqueMaterial() {
  if (typeof document === 'undefined') {
    return standard('#393660', { roughness: 0.48 });
  }
  const map = canvasTexture(512, 224, (ctx, w, h) => {
    // Borderless deep indigo-navy plaque matching close-up photo
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#3e3b68');
    grad.addColorStop(0.55, '#34325c');
    grad.addColorStop(1, '#2c2a4f');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Crisp off-white serif lettering below the centered Stamford crest overlay
    ctx.fillStyle = '#ecebf4';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 34px Georgia, "Times New Roman", serif';
    ctx.fillText('PLEASE STOP AND SHOW YOUR ID', w / 2, h * 0.80, w - 30);
  });
  return standard('#ffffff', { map, roughness: 0.48 });
}

function createRulesNoticeMaterial() {
  if (typeof document === 'undefined') {
    return standard('#dedad1', { roughness: 0.5 });
  }
  const map = canvasTexture(640, 560, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#e3e0d9');
    grad.addColorStop(0.5, '#d9d6cf');
    grad.addColorStop(1, '#d1cec6');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    const rng = seededRandom(5104);
    for (let i = 0; i < 360; i++) {
      ctx.fillStyle = `rgba(105, 102, 95, ${(0.025 + rng() * 0.045).toFixed(3)})`;
      ctx.fillRect(rng() * w, rng() * h, 2 + rng() * 16, 1 + rng() * 4);
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Top bold heading matching exact wording from photo
    ctx.fillStyle = '#1e2022';
    ctx.font = 'bold 26px "Arial Narrow", Arial, sans-serif';
    ctx.fillText('WELCOME TO SIDDESWARI CAMPUS', w * 0.51, h * 0.095, w * 0.86);

    // Subtle single-line "Stamford University Bangladesh" to the right of the faded crest overlay
    ctx.fillStyle = 'rgba(116, 114, 108, 0.56)';
    ctx.textAlign = 'left';
    ctx.font = '600 32px Georgia, "Times New Roman", serif';
    ctx.fillText('Stamford University Bangladesh', w * 0.255, h * 0.295, w * 0.67);

    // Exact campus security & ID card rules paragraph from close-up photo
    ctx.fillStyle = '#242524';
    ctx.textAlign = 'left';
    const lines = [
      'Management and security reserve the right to refuse entrance to this',
      'campus. Only valid ID cards of Stamford University Bangladesh are',
      'accepted to gain entrance to this campus. Visitors and guests are',
      'cordially requested to reveal their identity to the security.',
      'Identification Card (ID) is non-transferable and must be worn visibly',
      'and clearly at all times while inside the campus premises. Students',
      'are responsible for the actions of their guests. Management also',
      'reserves the right to change the opening and closing times without',
      'prior notice. Please respect the discipline of campus environment.'
    ];
    ctx.font = '600 17px Georgia, "Times New Roman", serif';
    const leftX = w * 0.055;
    const maxLineW = w * 0.89;
    lines.forEach((line, idx) => {
      ctx.fillText(line, leftX, h * 0.495 + idx * 27.5, maxLineW);
    });
  });
  return standard('#ffffff', { map, roughness: 0.52 });
}

function createTopWireMeshMaterial() {
  if (typeof document === 'undefined') {
    return new THREE.MeshStandardMaterial({
      color: '#3f767b', transparent: true, opacity: 0.45, side: THREE.DoubleSide, roughness: 0.65, metalness: 0.35
    });
  }
  const map = canvasTexture(128, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(42, 102, 108, 0.78)';
    ctx.lineWidth = 2.6;
    const step = 16;
    for (let offset = -h; offset < w + h; offset += step) {
      ctx.beginPath();
      ctx.moveTo(offset, 0);
      ctx.lineTo(offset + h, h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(offset, h);
      ctx.lineTo(offset + h, 0);
      ctx.stroke();
    }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map,
    transparent: true,
    alphaTest: 0.12,
    side: THREE.DoubleSide,
    roughness: 0.62,
    metalness: 0.32
  });
}

function loadSharedCrestTexture() {
  if (typeof document === 'undefined' || typeof document.createElementNS !== 'function') {
    return null;
  }
  const map = new THREE.TextureLoader().load(new URL('../assets/stamford-bus-crest.webp', import.meta.url).href);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

function getGateAssets() {
  if (cachedAssets) return cachedAssets;
  const crestMap = loadSharedCrestTexture();
  cachedAssets = {
    brick: createRedBrickMaterial(),
    brickCap: standard('#7a2822', { roughness: 0.88 }),
    signFace: createGateSignboardMaterial(),
    signBack: createGalvanizedBackMaterial(),
    crestLight: standard('#eef3f8', { map: crestMap, transparent: true, alphaTest: 0.08, depthWrite: false, roughness: 0.48 }),
    crestDark: standard('#373a3e', { map: crestMap, transparent: true, alphaTest: 0.08, depthWrite: false, roughness: 0.56 }),
    crestFaded: standard('#8a8882', { map: crestMap, transparent: true, opacity: 0.38, depthWrite: false, roughness: 0.6 }),
    signHousing: standard('#1d3557', { metalness: 0.35, roughness: 0.55 }),
    gateBlue: standard('#1d4484', { metalness: 0.32, roughness: 0.48 }),
    gateBlueRib: standard('#225099', { metalness: 0.34, roughness: 0.46 }),
    gateBlueDark: standard('#142f5e', { metalness: 0.36, roughness: 0.54 }),
    spikeBlue: standard('#5492c6', { metalness: 0.32, roughness: 0.54 }),
    plinthBlue: standard('#5b99c4', { roughness: 0.84 }),
    steelDark: standard('#1e242b', { metalness: 0.48, roughness: 0.52 }),
    steelPole: standard('#5b6166', { metalness: 0.42, roughness: 0.58 }),
    cabinetMetal: standard('#9ba0a3', { metalness: 0.45, roughness: 0.42 }),
    cabinetGlass: standard('#3e4749', { metalness: 0.25, roughness: 0.25 }),
    lampShade: standard('#676d72', { metalness: 0.36, roughness: 0.52 }),
    lampLens: new THREE.MeshStandardMaterial({
      color: '#f5f2e6', emissive: '#ffe9be', emissiveIntensity: 0.45, roughness: 0.3
    }),
    marblePlaque: createBilingualPlaqueMaterial(),
    marbleEdge: standard('#cbc6bc', { roughness: 0.55 }),
    showIdPlaque: createShowIdPlaqueMaterial(),
    rulesBoard: createRulesNoticeMaterial(),
    whitePlate: standard('#eae6dc', { roughness: 0.55 }),
    vestibuleWall: standard('#c8c5bd', { roughness: 0.86 }),
    vestibuleFloor: standard('#7c7870', { roughness: 0.9 }),
    vestibuleShadow: standard('#2e3133', { roughness: 0.9 }),
    plumbingWhite: standard('#eceae4', { roughness: 0.3 }),
    topWireMesh: createTopWireMeshMaterial()
  };
  return cachedAssets;
}

function tiledBrickBox(parent, material, [w, h, d], position, tileW = 0.88, tileH = 0.84) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const uv = geo.attributes.uv;
  const norm = geo.attributes.normal;
  for (let i = 0; i < uv.count; i++) {
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    const u = uv.getX(i);
    const v = uv.getY(i);
    if (nx > 0.5) {
      uv.setXY(i, u * (d / tileW), v * (h / tileH));
    } else if (ny > 0.5) {
      uv.setXY(i, u * (w / tileW), v * (d / tileW));
    } else {
      uv.setXY(i, u * (w / tileW), v * (h / tileH));
    }
  }
  const mesh = part(parent, geo, material, position);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function addSecurityMeshCage(parent, assets, name, position) {
  const cage = groupAt(parent, name, position);
  box(cage, assets.vestibuleShadow, [0.58, 0.42, 0.06], [0, 0, -0.02]);
  for (const vx of [-0.29, -0.145, 0, 0.145, 0.29]) {
    box(cage, assets.steelDark, [0.018, 0.44, 0.018], [vx, 0, 0.065]);
  }
  for (const vy of [-0.21, -0.07, 0.07, 0.21]) {
    box(cage, assets.steelDark, [0.60, 0.018, 0.018], [0, vy, 0.065]);
    for (const sx of [-0.29, 0.29]) {
      box(cage, assets.steelDark, [0.018, 0.018, 0.13], [sx, vy, 0]);
    }
  }
  return cage;
}

// DEMO Main gate
// The driveway, pedestrian doorway and sign are built in the gate's local coordinates.
export function buildMainGate(zone, kit) {
  const { map, colliders } = kit;
  const { opening, pillar, height } = map.gate;
  const assets = getGateAssets();
  const gate = campusGroup(zone, 'Main Campus Entry Gate', map.gate);

  const span = opening + pillar * 2; // 13.0 m stock
  const halfSpan = span / 2;
  const wallH = Math.max(3.35, height - 1.22); // 3.68 m stock
  const wallD = 1.38;
  const frontZ = wallD / 2;

  // Asymmetric compact horizontal layout matching the real Siddeswari Road main entrance photo:
  const rightPierW = Math.max(0.95, pillar);
  const driveRight = halfSpan - rightPierW;
  const leftMassW = Math.min(span * 0.43, Math.max(4.15, halfSpan - 0.85));
  const driveLeft = -halfSpan + leftMassW; // Keeps local x = 0 cleanly inside the open driveway!
  const doorW = 1.15;
  const midPierW = Math.min(1.52, Math.max(1.22, leftMassW * 0.32));
  const doorRight = driveLeft - midPierW;
  const doorLeft = doorRight - doorW;
  const doorCenterX = (doorLeft + doorRight) / 2;
  const doorH = 2.18;
  const leftWingW = Math.max(1.2, doorLeft - (-halfSpan));

  // --- 1. LEFT BRICK GUARDHOUSE WALL SECTION ---
  const leftWingCenterX = -halfSpan + leftWingW / 2;
  tiledBrickBox(gate, assets.brick, [leftWingW, wallH, wallD], [leftWingCenterX, wallH / 2, 0]);
  box(gate, assets.brickCap, [leftWingW + 0.06, 0.08, wallD + 0.08], [leftWingCenterX, wallH + 0.02, 0]);
  addLocalCollider(colliders, gate, leftWingCenterX, 0, leftWingW + 0.04, wallD + 0.08, true, wallH + 0.12, 0);

  // White bilingual marble university plaque with genuine Stamford crests beside both Bangla and English text
  const plaqueX = Math.min(doorLeft - 0.72, leftWingCenterX + leftWingW * 0.22);
  const plaqueGroup = groupAt(gate, 'Bilingual university marble plaque', [plaqueX, 2.02, frontZ + 0.022]);
  box(plaqueGroup, assets.marbleEdge, [1.14, 1.08, 0.036], [0, 0, 0]);
  part(plaqueGroup, unitPlane, assets.marblePlaque, [0, 0, 0.021], [1.12, 1.06, 1]).castShadow = false;
  for (const [cy, label] of [[0.27, 'Bangla plaque crest'], [-0.23, 'English plaque crest']]) {
    const cMesh = part(plaqueGroup, unitPlane, assets.crestDark, [-0.33, cy, 0.026], [0.25, 0.32, 1]);
    cMesh.name = label;
    cMesh.castShadow = false;
  }
  // Small dark wall-mounted spotlight directly above the left marble tile
  const tileLamp = box(gate, assets.steelDark, [0.26, 0.16, 0.14], [plaqueX - 0.14, 2.74, frontZ + 0.08]);
  tileLamp.rotation.x = 0.26;

  // --- 2. RECESSED PEDESTRIAN SECURITY DOORWAY ---
  const headerH = wallH - doorH;
  tiledBrickBox(gate, assets.brick, [doorW, headerH, wallD], [doorCenterX, doorH + headerH / 2, 0]);
  box(gate, assets.brickCap, [doorW + 0.02, 0.08, wallD + 0.08], [doorCenterX, wallH + 0.02, 0]);
  addLocalCollider(colliders, gate, doorCenterX, 0, doorW, wallD + 0.08, true, wallH + 0.12, doorH);

  // Guard vestibule ceiling soffit, smooth inner reveals, inward-open navy steel door, and inner washbasin
  const pedGroup = groupAt(gate, 'Pedestrian security doorway', [doorCenterX, 0, 0]);
  box(pedGroup, assets.vestibuleFloor, [doorW, 0.03, wallD], [0, 0.015, 0]);
  box(pedGroup, assets.vestibuleWall, [doorW, 0.05, wallD], [0, doorH - 0.025, 0]);
  for (const side of [-1, 1]) {
    box(pedGroup, assets.vestibuleWall, [0.04, doorH, wallD - 0.08], [side * (doorW / 2 - 0.02), doorH / 2, 0]);
  }
  const openDoor = groupAt(pedGroup, 'Open pedestrian steel door', [-doorW / 2 + 0.05, 0, frontZ - 0.10], 1.36);
  box(openDoor, assets.gateBlue, [1.06, doorH - 0.06, 0.055], [0.53, (doorH - 0.06) / 2, 0]);
  box(openDoor, assets.gateBlueDark, [0.06, doorH - 0.06, 0.07], [0.03, (doorH - 0.06) / 2, 0]);

  // "PLEASE STOP AND SHOW YOUR ID" borderless indigo-navy plaque with centered genuine Stamford crest
  box(pedGroup, assets.steelDark, [0.96, 0.44, 0.025], [0, doorH + 0.28, frontZ + 0.014]);
  const showIdFace = part(pedGroup, unitPlane, assets.showIdPlaque, [0, doorH + 0.28, frontZ + 0.029], [0.94, 0.42, 1]);
  showIdFace.name = 'Please stop and show your ID plaque';
  showIdFace.castShadow = false;
  const showIdCrest = part(pedGroup, unitPlane, assets.crestLight, [0, doorH + 0.34, frontZ + 0.034], [0.16, 0.21, 1]);
  showIdCrest.name = 'Show ID plaque crest';
  showIdCrest.castShadow = false;

  addSecurityMeshCage(pedGroup, assets, 'Security vent mesh cage', [0, doorH + 0.90, frontZ + 0.05]);

  // --- 3. MIDDLE-LEFT BRICK GATE PIER + "WELCOME TO SIDDESWARI CAMPUS" MARBLE NOTICE + INSIDE CABINET ---
  const midPierCenterX = (doorRight + driveLeft) / 2;
  tiledBrickBox(gate, assets.brick, [midPierW, wallH, wallD + 0.08], [midPierCenterX, wallH / 2, 0.04]);
  box(gate, assets.brickCap, [midPierW + 0.08, 0.08, wallD + 0.14], [midPierCenterX, wallH + 0.02, 0.04]);
  addLocalCollider(colliders, gate, midPierCenterX, 0.04, midPierW + 0.06, wallD + 0.14, true, wallH + 0.12, 0);

  // Street-facing (+Z) marble campus rules tile with faded Stamford crest + single-line "Stamford University Bangladesh"
  const rulesGroup = groupAt(gate, 'Campus rules notice board', [midPierCenterX - 0.04, 2.12, frontZ + 0.095]);
  box(rulesGroup, assets.marbleEdge, [1.10, 0.96, 0.032], [0, 0, 0]);
  part(rulesGroup, unitPlane, assets.rulesBoard, [0, 0, 0.019], [1.08, 0.94, 1]).castShadow = false;
  const rulesCrest = part(rulesGroup, unitPlane, assets.crestFaded, [-0.36, 0.19, 0.024], [0.16, 0.20, 1]);
  rulesCrest.name = 'Rules plaque crest';
  rulesCrest.castShadow = false;

  // Campus-facing (-Z) wall-mounted stainless steel security cabinet on inside of middle brick pier
  const insideCabinet = groupAt(gate, 'Inside gate security cabinet', [midPierCenterX + 0.06, 1.56, -frontZ - 0.045]);
  box(insideCabinet, assets.cabinetMetal, [0.42, 0.52, 0.09], [0, 0, 0]);
  box(insideCabinet, assets.cabinetGlass, [0.34, 0.44, 0.02], [0, 0, -0.046]);

  // --- 4. RIGHT RED BRICK GATE PIER + INSIDE BLUE UTILITY PLINTH & UPPER MESH BOX ---
  const rightPierCenterX = driveRight + rightPierW / 2;
  const rightPierH = wallH + 0.08;
  tiledBrickBox(gate, assets.brick, [rightPierW, rightPierH, wallD + 0.08], [rightPierCenterX, rightPierH / 2, 0.04]);
  box(gate, assets.brickCap, [rightPierW + 0.10, 0.09, wallD + 0.16], [rightPierCenterX, rightPierH + 0.02, 0.04]);
  addLocalCollider(colliders, gate, rightPierCenterX, 0.04, rightPierW + 0.08, wallD + 0.16, true, height + 0.18, 0);
  rod(gate, assets.steelDark, [halfSpan - 0.04, 2.25, frontZ + 0.04], [halfSpan + 0.14, 2.95, frontZ + 0.10], 0.025);

  // Inside (-Z) view details at the +X pier matching interior photo: low sky-blue concrete utility plinth & upper mesh cage
  const plinth = groupAt(gate, 'Inside gate utility plinth', [rightPierCenterX + 0.10, 0, -frontZ - 0.34]);
  box(plinth, assets.plinthBlue, [1.04, 0.56, 0.62], [0, 0.28, 0]);
  box(plinth, assets.vestibuleShadow, [0.24, 0.34, 0.08], [0.24, 0.20, -0.28]);
  addLocalCollider(colliders, gate, rightPierCenterX + 0.10, -frontZ - 0.34, 1.04, 0.62, true, 0.58, 0);
  const insideCage = addSecurityMeshCage(gate, assets, 'Inside pier mesh box', [rightPierCenterX - 0.12, 3.36, -frontZ - 0.04]);
  insideCage.rotation.y = Math.PI;

  // --- 5. VEHICLE DRIVEWAY: OVERHEAD TRACK + LIGHT-BLUE SPEAR PICKETS + RIBBED BLUE SLIDING GATE ---
  const driveSpan = driveRight - driveLeft;
  const driveCenterX = (driveLeft + driveRight) / 2;
  const trackY = 3.24;
  box(gate, assets.steelDark, [driveSpan + 0.12, 0.09, 0.11], [driveCenterX, trackY, 0]);
  box(gate, assets.steelDark, [driveSpan, 0.022, 0.07], [driveCenterX, 0.011, 0]);

  // Light-blue painted top security spear pickets & mesh between track beam and overhead signboard (visible in interior photo)
  const meshH = Math.max(0.28, wallH - trackY - 0.02);
  const topMeshGeo = unitPlane.clone();
  const topUv = topMeshGeo.attributes.uv;
  for (let i = 0; i < topUv.count; i++) {
    topUv.setXY(i, topUv.getX(i) * driveSpan * 1.4, topUv.getY(i) * meshH * 2.2);
  }
  const topMesh = part(gate, topMeshGeo, assets.topWireMesh, [driveCenterX, trackY + 0.04 + meshH / 2, 0.02], [driveSpan, meshH, 1]);
  topMesh.castShadow = false;
  const spikeCount = Math.max(18, Math.round(driveSpan / 0.16));
  const spikesGroup = groupAt(gate, 'Top security picket spikes', [driveCenterX, trackY + 0.04, -0.02]);
  for (let s = 0; s <= spikeCount; s++) {
    const sx = (s / spikeCount - 0.5) * (driveSpan - 0.12);
    box(spikesGroup, assets.spikeBlue, [0.018, meshH, 0.018], [sx, meshH / 2, 0]);
  }
  box(spikesGroup, assets.spikeBlue, [driveSpan, 0.022, 0.022], [0, meshH * 0.45, 0]);

  // Sliding deep-blue steel vehicle gate leaf rolled neatly to the right half so left ~3.1 m driveway (and local x=0!) stays open
  const leafWidth = Math.min(3.05, driveSpan * 0.50);
  const leafRight = driveRight - 0.04;
  const leafLeft = leafRight - leafWidth;
  const leafCenterX = (leafLeft + leafRight) / 2;
  const solidBottom = 0.11;
  const solidTop = 2.24;
  const grilleTop = trackY - 0.04;
  const slidingGate = groupAt(gate, 'Blue sliding vehicle gate', [leafCenterX, 0, 0]);

  // Bottom steel caster wheel blocks sitting on ground track
  for (const wx of [-leafWidth / 2 + 0.24, leafWidth / 2 - 0.24]) {
    box(slidingGate, assets.steelDark, [0.18, solidBottom + 0.02, 0.13], [wx, (solidBottom + 0.02) / 2, 0]);
  }
  // Street-facing (+Z) smooth matte navy steel sheet + crisp perimeter trim + white notice/pull plate
  const solidH = solidTop - solidBottom;
  const solidMidY = (solidBottom + solidTop) / 2;
  box(slidingGate, assets.gateBlue, [leafWidth, solidH, 0.055], [0, solidMidY, 0.016]);
  box(slidingGate, assets.whitePlate, [0.34, 0.11, 0.014], [-leafWidth / 2 + 0.34, 1.46, 0.05]);

  // Campus-facing (-Z) ribbed structural royal-blue steel frame, mitered corner braces, vertical ribs, & side ladder rungs
  const innerZ = -0.032;
  const frameT = 0.085;
  box(slidingGate, assets.gateBlueRib, [leafWidth, frameT, 0.06], [0, solidTop - frameT / 2, innerZ]);
  box(slidingGate, assets.gateBlueRib, [leafWidth, frameT, 0.06], [0, solidBottom + frameT / 2, innerZ]);
  for (const sx of [-leafWidth / 2 + frameT / 2, leafWidth / 2 - frameT / 2]) {
    box(slidingGate, assets.gateBlueRib, [frameT, solidH, 0.06], [sx, solidMidY, innerZ]);
  }
  // Inner recessed panel frame + vertical structural channel ribs (matching interior photo)
  const sideBayW = 0.38;
  const ribAreaLeft = -leafWidth / 2 + frameT;
  const ribAreaRight = leafWidth / 2 - sideBayW;
  const ribAreaW = ribAreaRight - ribAreaLeft;
  const ribAreaMidX = (ribAreaLeft + ribAreaRight) / 2;
  const innerFrameInset = 0.22;
  box(slidingGate, assets.gateBlueRib, [ribAreaW, 0.055, 0.05], [ribAreaMidX, solidTop - innerFrameInset, innerZ]);
  box(slidingGate, assets.gateBlueRib, [ribAreaW, 0.055, 0.05], [ribAreaMidX, solidBottom + innerFrameInset, innerZ]);
  box(slidingGate, assets.gateBlueRib, [0.055, solidH - frameT * 2, 0.05], [ribAreaRight, solidMidY, innerZ]);
  const ribCount = Math.max(10, Math.round(ribAreaW / 0.17));
  for (let r = 1; r < ribCount; r++) {
    const rx = ribAreaLeft + (r / ribCount) * ribAreaW;
    box(slidingGate, assets.gateBlueRib, [0.032, solidH - frameT * 2, 0.038], [rx, solidMidY, innerZ + 0.004]);
  }
  // Horizontal ladder rungs inside the outer +X bay on the inside face (matches left edge of gate in interior photo)
  const ladderCenterX = (ribAreaRight + leafWidth / 2 - frameT / 2) / 2;
  for (let rung = 1; rung <= 7; rung++) {
    const ry = solidBottom + (rung / 8) * solidH;
    box(slidingGate, assets.gateBlueRib, [sideBayW - frameT, 0.036, 0.045], [ladderCenterX, ry, innerZ]);
  }
  // Mitered diagonal corner gusset bars at top/bottom corners of inside face
  for (const [cx, cy, tx, ty] of [
    [leafWidth / 2 - 0.06, solidTop - 0.06, ribAreaRight, solidTop - innerFrameInset],
    [leafWidth / 2 - 0.06, solidBottom + 0.06, ribAreaRight, solidBottom + innerFrameInset]
  ]) {
    rod(slidingGate, assets.gateBlueRib, [cx, cy, innerZ - 0.005], [tx, ty, innerZ - 0.005], 0.028);
  }

  // Upper open decorative royal-blue steel grille transom (vertical bars + staggered brick-bond short crossbars)
  const grilleH = grilleTop - solidTop;
  const grilleMidY = (solidTop + grilleTop) / 2;
  box(slidingGate, assets.gateBlueDark, [leafWidth, 0.055, 0.07], [0, grilleTop - 0.028, 0]);
  const cols = Math.max(8, Math.round(leafWidth / 0.24));
  const colPitch = leafWidth / cols;
  for (let c = 0; c <= cols; c++) {
    const bx = -leafWidth / 2 + c * colPitch;
    box(slidingGate, assets.gateBlueRib, [c === 0 || c === cols ? 0.055 : 0.03, grilleH, 0.045], [bx, grilleMidY, 0]);
    if (c < cols) {
      const midX = bx + colPitch / 2;
      const tierFracs = c % 2 === 0 ? [0.28, 0.72] : [0.50];
      for (const f of tierFracs) {
        box(slidingGate, assets.gateBlueRib, [colPitch, 0.028, 0.036], [midX, solidTop + grilleH * f, 0]);
      }
    }
  }
  addLocalCollider(colliders, gate, leafCenterX, 0, leafWidth, 0.22, true, trackY + 0.06, 0);

  // --- 6. ICONIC OVERHEAD SIGNBOARD (BLUE STAMFORD FRONT + GALVANIZED METAL BACK) + POLE FLOODLIGHT ---
  const signLeft = doorLeft - 0.10;
  const signRight = Math.min(halfSpan - 0.18, rightPierCenterX + rightPierW * 0.38);
  const signW = signRight - signLeft;
  const signH = 1.18;
  const signCenterX = (signLeft + signRight) / 2;
  const signCenterY = wallH + signH / 2 - 0.02;
  const signDepth = 0.26;
  const signZ = frontZ - signDepth / 2 + 0.14;
  const signGroup = groupAt(gate, 'Main gate overhead signboard', [signCenterX, signCenterY, signZ]);

  box(signGroup, assets.signHousing, [signW + 0.04, signH + 0.04, signDepth], [0, 0, 0]);
  const crestW = signH * 0.58;
  const crestH = signH * 0.76;
  const crestOffsetX = -signW / 2 + crestW * 0.72;

  // Street-facing (+Z) blue signboard with genuine Stamford crest on left
  const frontFace = part(signGroup, unitPlane, assets.signFace, [0, 0, signDepth / 2 + 0.004], [signW, signH, 1]);
  frontFace.castShadow = false;
  const frontCrest = part(signGroup, unitPlane, assets.crestLight,
    [crestOffsetX, signH * 0.02, signDepth / 2 + 0.009], [crestW, crestH, 1]);
  frontCrest.name = 'Stamford gate crest';
  frontCrest.castShadow = false;

  // Campus-facing (-Z) weathered galvanized sheet-metal backing (matches interior reference photo)
  const backFace = part(signGroup, unitPlane, assets.signBack, [0, 0, -(signDepth / 2 + 0.004)], [signW, signH, 1]);
  backFace.rotation.y = Math.PI;
  backFace.name = 'Signboard galvanized backing';
  backFace.castShadow = false;

  // Structural rear steel truss support beam linking signboard over the driveway between piers
  box(gate, assets.steelDark, [driveSpan + 0.6, 0.18, 0.24], [driveCenterX, wallH + 0.12, 0.12]);
  addLocalCollider(colliders, gate, signCenterX, signZ * 0.45, signW + 0.16, Math.max(wallD * 0.85, 1.15),
    true, signCenterY + signH / 2 + 0.06, trackY - 0.06);

  // Overhead pole floodlight peeking above the signboard over "STAMFORD" (matching both exterior & interior photos)
  const lampX = signLeft + signW * 0.22;
  const lampGroup = groupAt(gate, 'Gate overhead floodlight', [lampX, wallH, 0.24]);
  cylinder(lampGroup, assets.steelPole, 0.042, 1.72, [0, 0.86, 0]);
  rod(lampGroup, assets.steelPole, [0, 1.66, 0], [0, 1.78, 0.22], 0.03);
  const head = cylinder(lampGroup, assets.lampShade, 0.18, 0.14, [0, 1.76, 0.26]);
  head.rotation.x = 0.28;
  const lens = cylinder(lampGroup, assets.lampLens, 0.14, 0.03, [0, 1.70, 0.28]);
  lens.rotation.x = 0.28;

  return gate;
}
