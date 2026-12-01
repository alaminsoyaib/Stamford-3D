import * as THREE from 'three';
import { addLocalCollider, standard } from './buildingFactory.js';
import { box, canvasTexture, cylinder, groupAt, part, rod, seededRandom, unitPlane } from './sceneKit.js';

export const canteenStoryHeight = 3.28;

let cachedAssets = null;

function loadPhotoMaterial(filename, fallbackColor, roughness = 0.56, extra = {}) {
  const mat = standard('#ffffff', { roughness, ...extra });
  if (typeof document === 'undefined') {
    mat.color.set(fallbackColor);
    return mat;
  }
  const url = new URL(`../assets/${filename}`, import.meta.url);
  const map = new THREE.TextureLoader().load(url.href);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  mat.map = map;
  return mat;
}

function createWeatheredConcreteMaterial() {
  if (typeof document === 'undefined') {
    return standard('#b6afa1', { roughness: 0.94 });
  }
  const rng = seededRandom(4901);
  const map = canvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#b9b2a2';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 600; i++) {
      const dark = rng() > 0.42;
      ctx.fillStyle = dark
        ? `rgba(68, 63, 52, ${(0.04 + rng() * 0.12).toFixed(2)})`
        : `rgba(235, 230, 218, ${(0.04 + rng() * 0.08).toFixed(2)})`;
      ctx.fillRect(rng() * w, rng() * h, 4 + rng() * 24, 3 + rng() * 14);
    }
    // Subtle monsoon rain streaks near top edge
    for (let x = 0; x < w; x += 12) {
      const grad = ctx.createLinearGradient(0, 0, 0, 70 + rng() * 110);
      grad.addColorStop(0, `rgba(64, 58, 46, ${(0.12 + rng() * 0.14).toFixed(2)})`);
      grad.addColorStop(1, 'rgba(64, 58, 46, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(x, 0, 4 + rng() * 7, 180);
    }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return standard('#ffffff', { map, roughness: 0.95 });
}

function createRedStuccoMaterial() {
  if (typeof document === 'undefined') {
    return standard('#c62520', { roughness: 0.88 });
  }
  const rng = seededRandom(4902);
  const map = canvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#c92520';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 420; i++) {
      ctx.fillStyle = rng() > 0.5
        ? `rgba(255, 195, 185, ${(0.02 + rng() * 0.04).toFixed(2)})`
        : `rgba(72, 12, 10, ${(0.03 + rng() * 0.07).toFixed(2)})`;
      ctx.fillRect(rng() * w, rng() * h, 6 + rng() * 28, 6 + rng() * 28);
    }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return standard('#ffffff', { map, roughness: 0.88 });
}

function createUtilityDoorMaterial() {
  if (typeof document === 'undefined') {
    return standard('#a7acaf', { roughness: 0.72 });
  }
  const map = canvasTexture(256, 512, (ctx, w, h) => {
    ctx.fillStyle = '#aeb3b6';
    ctx.fillRect(0, 0, w, h);
    // Vertical plank tongue-and-groove joints matching photo 49
    const planks = 5;
    const pw = w / planks;
    for (let i = 0; i < planks; i++) {
      const shade = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(25,30,34,0.04)';
      ctx.fillStyle = shade;
      ctx.fillRect(i * pw, 0, pw, h);
      if (i > 0) {
        ctx.fillStyle = '#757b7f';
        ctx.fillRect(i * pw - 1.5, 0, 3, h);
      }
    }
    // Perimeter door stile frame & subtle bottom weathering
    ctx.strokeStyle = '#7c8286';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    const bot = ctx.createLinearGradient(0, h * 0.84, 0, h);
    bot.addColorStop(0, 'rgba(65, 58, 50, 0)');
    bot.addColorStop(1, 'rgba(65, 58, 50, 0.28)');
    ctx.fillStyle = bot;
    ctx.fillRect(0, h * 0.84, w, h * 0.16);
  });
  return standard('#ffffff', { map, roughness: 0.74 });
}

function createInteriorBackMaterial() {
  if (typeof document === 'undefined') {
    return standard('#3b1818', { roughness: 0.9 });
  }
  const map = canvasTexture(512, 384, (ctx, w, h) => {
    // Warm shadowed deep cafe interior visible through open entrance
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#441d1c');
    grad.addColorStop(0.55, '#2b1313');
    grad.addColorStop(1, '#1d1010');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle interior glowing menu board & serving counter in the background
    ctx.fillStyle = '#5c2824';
    ctx.fillRect(w * 0.14, h * 0.18, w * 0.72, h * 0.24);
    ctx.strokeStyle = '#c8b498';
    ctx.lineWidth = 4;
    ctx.strokeRect(w * 0.14, h * 0.18, w * 0.72, h * 0.24);
    ctx.fillStyle = '#f2e4c9';
    ctx.font = 'bold 26px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('THE STAMFORD CAFE', w * 0.5, h * 0.28);
    ctx.fillStyle = '#d4aa72';
    ctx.font = '600 16px Arial';
    ctx.fillText('SNACKS  •  MEALS  •  COLD DRINKS  •  COFFEE', w * 0.5, h * 0.36);

    // Interior counter bar & glass snack showcase
    ctx.fillStyle = '#382a26';
    ctx.fillRect(w * 0.08, h * 0.62, w * 0.84, h * 0.38);
    ctx.fillStyle = '#b4a38a';
    ctx.fillRect(w * 0.06, h * 0.59, w * 0.88, h * 0.045);
    ctx.fillStyle = 'rgba(220, 236, 240, 0.20)';
    ctx.fillRect(w * 0.18, h * 0.45, w * 0.34, h * 0.14);
    ctx.strokeStyle = '#9aa8ad';
    ctx.lineWidth = 2;
    ctx.strokeRect(w * 0.18, h * 0.45, w * 0.34, h * 0.14);
  });
  return standard('#ffffff', { map, roughness: 0.88 });
}

function createWastebasketMaterial() {
  if (typeof document === 'undefined') {
    return standard('#c71d1d', { roughness: 0.55 });
  }
  const map = canvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#d11e1d';
    ctx.fillRect(0, 0, w, h);
    // Molded plastic basket lattice holes matching the red bin outside the cafe
    ctx.fillStyle = '#3b1514';
    const cols = 12;
    const rows = 6;
    const cw = w / cols;
    const ch = (h * 0.76) / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.fillRect(c * cw + 5, h * 0.14 + r * ch + 5, cw - 10, ch - 9);
      }
    }
    ctx.fillStyle = '#df2926';
    ctx.fillRect(0, 0, w, h * 0.13);
    ctx.fillRect(0, h * 0.90, w, h * 0.10);
  });
  return standard('#ffffff', { map, roughness: 0.52 });
}

function createAirtelParasolMaterial() {
  if (typeof document === 'undefined') {
    return standard('#b62c2b', { roughness: 0.76, side: THREE.DoubleSide });
  }
  const map = canvasTexture(512, 256, (ctx, w, h) => {
    // Weathered crimson-red campus patio umbrella (photo 50 & 52)
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#c63b38');
    grad.addColorStop(0.7, '#ae2d2c');
    grad.addColorStop(1, '#8c2222');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    // Subtle dark panel seams
    ctx.strokeStyle = 'rgba(40, 12, 12, 0.35)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 8; i++) {
      const x = (i / 8) * w;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    // Crisp white lowercase brand mark on alternate panels (matching photo 50 & 52)
    ctx.fillStyle = 'rgba(248, 242, 240, 0.88)';
    ctx.font = 'bold 28px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const i of [1, 3, 5, 7]) {
      ctx.fillText('airtel', ((i + 0.5) / 8) * w, h * 0.62);
    }
  });
  return standard('#ffffff', { map, roughness: 0.78, side: THREE.DoubleSide });
}

function getAssets() {
  if (cachedAssets) return cachedAssets;
  cachedAssets = {
    mainBillboard: loadPhotoMaterial('canteen-main-billboard.webp', '#d8211f', 0.44),
    leftBillboard: loadPhotoMaterial('canteen-left-billboard.webp', '#d8211f', 0.46),
    midBanner: loadPhotoMaterial('canteen-mid-banner.webp', '#d8211f', 0.42),
    awning: loadPhotoMaterial('canteen-awning.webp', '#d62421', 0.56),
    stallFront: loadPhotoMaterial('canteen-stall-front.webp', '#c9221f', 0.48),
    pillar: loadPhotoMaterial('canteen-pillar.webp', '#cf201e', 0.48),
    studioWorks: loadPhotoMaterial('canteen-studio-works.webp', '#2a4173', 0.58),
    interiorMenu: loadPhotoMaterial('canteen-interior-menu.webp', '#6d1817', 0.65),
    redStucco: createRedStuccoMaterial(),
    deepRedInterior: standard('#6e1717', { roughness: 0.88 }),
    weatheredConcrete: createWeatheredConcreteMaterial(),
    darkPlinth: standard('#3b3c39', { roughness: 0.96 }),
    concreteBench: standard('#9a968b', { roughness: 0.92 }),
    utilityDoor: createUtilityDoorMaterial(),
    doorFrame: standard('#cfcac0', { roughness: 0.88 }),
    signFrame: standard('#3c4146', { metalness: 0.52, roughness: 0.48 }),
    galvanizedBack: standard('#8a9095', { metalness: 0.45, roughness: 0.55 }),
    grilleIron: standard('#4c3d35', { metalness: 0.58, roughness: 0.46 }),
    easelBlack: standard('#1d2023', { metalness: 0.45, roughness: 0.44 }),
    awningRedSide: standard('#cb2421', { roughness: 0.62, side: THREE.DoubleSide }),
    vestibuleFloor: standard('#cfc5b2', { roughness: 0.76 }),
    doormat: standard('#785c3f', { roughness: 0.98 }),
    interiorBack: createInteriorBackMaterial(),
    curtainTeal: standard('#245a61', { roughness: 0.88, side: THREE.DoubleSide }),
    tubeGlow: standard('#fff8eb', { emissive: '#fff1d4', emissiveIntensity: 0.95, roughness: 0.2 }),
    wastebasket: createWastebasketMaterial(),
    trashLiner: standard('#d4cfc4', { roughness: 0.92 }),
    roofDeck: standard('#847e72', { roughness: 0.95 }),
    ventDark: standard('#1d1716', { roughness: 0.95 }),
    airtelParasol: createAirtelParasolMaterial(),
    umbrellaPole: standard('#a82d2b', { metalness: 0.35, roughness: 0.52 })
  };
  return cachedAssets;
}

export function getCanteenPatioMaterials() {
  const assets = getAssets();
  return { canopy: assets.airtelParasol, pole: assets.umbrellaPole };
}

function makeCurvedAwningGeometry(width, height, projection, segments = 10) {
  // Convex bullnose quarter-arch profile + crisp bottom valance lip with clean 0..1 UVs
  const valance = Math.min(0.12, height * 0.22);
  const curveDrop = height - valance;
  const profile = [];
  for (let i = 0; i <= segments; i++) {
    const theta = (i / segments) * (Math.PI / 2);
    const z = Math.sin(theta) * projection;
    const y = valance + Math.cos(theta) * curveDrop;
    const ny = Math.cos(theta);
    const nz = Math.sin(theta);
    profile.push({ y, z, ny, nz, v: 1 - (i / segments) * 0.82 });
  }
  // Bottom vertical valance skirt
  profile.push({ y: 0, z: projection, ny: 0, nz: 1, v: 0 });

  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];
  const halfW = width / 2;

  for (let r = 0; r < profile.length; r++) {
    const { y, z, ny, nz, v } = profile[r];
    positions.push(-halfW, y, z, halfW, y, z);
    normals.push(0, ny, nz, 0, ny, nz);
    uvs.push(0, v, 1, v);
  }
  for (let r = 0; r < profile.length - 1; r++) {
    const a = r * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, c, b, b, c, d);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  return geometry;
}

function makeAwningSideCheekGeometry(height, projection, segments = 10) {
  const valance = Math.min(0.12, height * 0.22);
  const curveDrop = height - valance;
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(0, height);
  for (let i = 1; i <= segments; i++) {
    const theta = (i / segments) * (Math.PI / 2);
    shape.lineTo(Math.sin(theta) * projection, valance + Math.cos(theta) * curveDrop);
  }
  shape.lineTo(projection, 0);
  shape.closePath();
  // Shape lies in XY (x = projection along +Z, y = height along +Y); rotateY(-PI/2) aligns X -> +Z
  const geom = new THREE.ShapeGeometry(shape);
  geom.rotateY(-Math.PI / 2);
  return geom;
}

function buildPerforatedBrickScreen(parent, assets, x, y, z, width, height) {
  const screen = groupAt(parent, 'Perforated brick screen', [x, y, z]);
  const cols = 4;
  const rows = 6;
  const slotW = Math.min(0.10, (width * 0.62) / cols);
  const slotH = Math.min(0.13, (height * 0.64) / rows);
  const stepX = width / cols;
  const stepY = height / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const px = -width / 2 + (c + 0.5) * stepX;
      const py = -height / 2 + (r + 0.5) * stepY;
      box(screen, assets.ventDark, [slotW, slotH, 0.045], [px, py, 0.014]);
    }
  }
  return screen;
}

function buildStudioWorksStandee(parent, colliders, assets, x, z) {
  const standee = groupAt(parent, 'Studio Works standee', [x, 0, z], 0.26);
  const w = 0.84;
  const h = 1.82;
  const d = 0.34;
  // Welded slim black tubular steel rectangular frame (photo 49)
  for (const sx of [-w / 2, w / 2]) {
    box(standee, assets.easelBlack, [0.028, h, 0.028], [sx, h / 2, 0]);
    box(standee, assets.easelBlack, [0.026, h, 0.026], [sx, h / 2, -d]);
    box(standee, assets.easelBlack, [0.026, 0.026, d], [sx, 0.02, -d / 2]);
    box(standee, assets.easelBlack, [0.026, 0.026, d], [sx, h - 0.015, -d / 2]);
  }
  for (const sy of [0.04, h - 0.015]) {
    box(standee, assets.easelBlack, [w, 0.026, 0.026], [0, sy, 0]);
    box(standee, assets.easelBlack, [w, 0.026, 0.026], [0, sy, -d]);
  }
  // Poster board backing + photographic STUDIO WORKS poster face
  box(standee, assets.easelBlack, [w - 0.04, h - 0.08, 0.022], [0, h / 2, 0]);
  const face = part(standee, unitPlane, assets.studioWorks, [0, h / 2, 0.014], [w - 0.05, h - 0.09, 1]);
  face.castShadow = false;
  addLocalCollider(colliders, standee, 0, -d / 2, w + 0.06, d + 0.1, true, h + 0.04, 0);
  return standee;
}

function buildUtilityDoor(parent, assets, x, z, doorW, doorH) {
  const door = groupAt(parent, 'Canteen utility door', [x, 0, z]);
  // Concrete step threshold
  box(door, assets.concreteBench, [doorW + 0.34, 0.14, 0.36], [0, 0.07, 0.16]);
  // Recessed off-white plaster surround jamb
  box(door, assets.doorFrame, [doorW + 0.18, doorH + 0.12, 0.14], [0, 0.14 + doorH / 2, 0.02]);
  // Recessed vertical-planked cool-grey door leaf
  box(door, assets.utilityDoor, [doorW, doorH, 0.06], [0, 0.14 + doorH / 2, 0.055]);
  // Horizontal iron locking bar & padlock hasp on left stile (matching photo 49)
  box(door, assets.signFrame, [0.22, 0.035, 0.03], [-doorW * 0.34, 0.14 + doorH * 0.56, 0.095]);
  box(door, assets.signFrame, [0.05, 0.11, 0.035], [-doorW * 0.42, 0.14 + doorH * 0.53, 0.10]);
  return door;
}

function buildSlidingSecurityGrille(parent, assets, x, z, trackSpan, height) {
  const grille = groupAt(parent, 'Canteen sliding steel grille', [x, 0, z]);
  const barMat = assets.grilleIron;
  // Overhead & floor continuous horizontal slide tracks spanning the full stall width
  box(grille, barMat, [trackSpan + 0.12, 0.058, 0.055], [0, height + 0.03, 0]);
  box(grille, barMat, [trackSpan + 0.12, 0.032, 0.055], [0, 0.025, 0]);

  // Sliding steel bar gate leaf (covering ~76% of the stall like photo 49, leaving left food-doodle strip clear)
  const leafW = trackSpan * 0.78;
  const leafX = (trackSpan - leafW) / 2 - 0.04;
  const leafBottom = 0.08;
  const leafTop = height - 0.01;
  const leafH = leafTop - leafBottom;
  const leafMidY = (leafBottom + leafTop) / 2;

  // Outer perimeter box-section frame + 1 center vertical reinforcement stile
  for (const sx of [-leafW / 2, 0, leafW / 2]) {
    box(grille, barMat, [0.04, leafH, 0.038], [leafX + sx, leafMidY, 0]);
  }
  box(grille, barMat, [leafW + 0.04, 0.044, 0.04], [leafX, leafTop, 0]);
  box(grille, barMat, [leafW + 0.04, 0.044, 0.04], [leafX, leafBottom, 0]);

  // 8 evenly spaced horizontal steel security bars casting real shadows onto the red Mojo stall behind
  const bars = 8;
  for (let i = 1; i <= bars; i++) {
    const by = leafBottom + (leafH * i) / (bars + 1);
    box(grille, barMat, [leafW, 0.022, 0.024], [leafX, by, 0]);
  }

  // 2 small steel rolling caster wheels riding on the bottom floor track
  for (const sx of [-leafW * 0.36, leafW * 0.36]) {
    const wheel = cylinder(grille, assets.signFrame, 0.034, 0.026, [leafX + sx, 0.055, 0], 10);
    wheel.rotation.x = Math.PI / 2;
  }
  return grille;
}

function buildBillboardBox(parent, colliders, assets, name, material, x, bottomY, z, width, height, depth = 0.15) {
  const board = groupAt(parent, name, [x, bottomY + height / 2, z]);
  // Structural dark steel sign cabinet
  box(board, assets.signFrame, [width + 0.05, height + 0.05, depth], [0, 0, -depth / 2]);
  // Galvanized rear metal sheet facing campus rooftop behind
  const back = part(board, unitPlane, assets.galvanizedBack, [0, 0, -depth - 0.004], [width, height, 1]);
  back.rotation.y = Math.PI;
  back.castShadow = false;
  // Crisp front photo graphic face
  const face = part(board, unitPlane, material, [0, 0, 0.005], [width, height, 1]);
  face.castShadow = false;
  // Diagonal steel rooftop support struts anchoring the sign cabinet to the roof slab behind
  const strutCount = Math.max(2, Math.round(width / 2.2));
  for (let i = 0; i < strutCount; i++) {
    const sx = -width / 2 + ((i + 0.5) * width) / strutCount;
    rod(board, assets.signFrame, [sx, height * 0.32, -depth], [sx, -height * 0.48, -depth - 0.72], 0.026);
    rod(board, assets.signFrame, [sx, -height * 0.48, -depth], [sx, -height * 0.48, -depth - 0.72], 0.024);
  }
  addLocalCollider(colliders, parent, x, z - depth / 2, width + 0.06, depth + 0.12, true, bottomY + height + 0.04, bottomY - 0.04);
  return board;
}

function buildWastebasketAndBroom(parent, assets, x, z) {
  const props = groupAt(parent, 'Canteen red wastebasket', [x, 0, z]);
  // Tapered perforated bright-red plastic wastebasket (photo 49 & front shot)
  const binGeom = new THREE.CylinderGeometry(0.20, 0.145, 0.42, 14);
  part(props, binGeom, assets.wastebasket, [0, 0.21, 0]);
  // Inner crumpled paper/liner top
  cylinder(props, assets.trashLiner, 0.165, 0.08, [0, 0.36, 0], 10);
  // Subtle leaning broom tucked beside the pillar
  rod(props, assets.doormat, [-0.22, 0.18, -0.14], [-0.14, 1.32, -0.22], 0.016);
  box(props, assets.grilleIron, [0.16, 0.16, 0.06], [-0.22, 0.09, -0.13]);
  return props;
}

export function canteenBuildingOptions(kit) {
  const assets = getAssets();
  const colliders = kit.colliders;

  return {
    story: canteenStoryHeight,
    minWidth: 7.2,
    facadePad: 0.06,
    roofTop: ({ height }) => height + 0.22,
    groundExterior({ root, width, depth, story, facade }) {
      // Exact two-wing proportions from photos 49 & front shot:
      // Left wing = 36% width (red storage/jaali/utility door bay); Main cafe wing = 64% width (entrance + Mojo stall)
      const splitX = -width * 0.14;
      const leftW = splitX - (-width / 2);
      const leftCenterX = -width / 2 + leftW / 2;
      const mainW = width / 2 - splitX;
      const mainCenterX = splitX + mainW / 2;

      const leftStory = Math.min(story - 0.18, 3.06);
      const entrancePillarW = Math.min(0.56, mainW * 0.068);
      const doorW = Math.max(1.8, Math.min(3.15, mainW * 0.335));
      const doorLeftX = splitX + entrancePillarW;
      const doorRightX = doorLeftX + doorW;
      const doorCenterX = (doorLeftX + doorRightX) / 2;
      const doorH = 2.48;
      const stallW = width / 2 - doorRightX;
      const stallCenterX = doorRightX + stallW / 2;
      const cavityD = Math.min(2.45, Math.max(1.3, depth * 0.42));

      // 1. Left Wing solid red masonry volume + concrete plinth + overhanging concrete roof slab
      box(root, assets.redStucco, [leftW, leftStory, depth], [leftCenterX, leftStory / 2, 0]);
      box(root, assets.darkPlinth, [leftW + 0.04, 0.15, depth + 0.04], [leftCenterX, 0.075, 0]);
      // Subtle vertical pilasters on left red facade matching photo 49
      for (const px of [-width / 2 + 0.14, leftCenterX - 0.14, splitX - 0.14]) {
        box(root, assets.redStucco, [0.22, leftStory - 0.14, 0.08], [px, leftStory / 2, facade + 0.03]);
      }
      // Left wing concrete roof slab overhang (projects slightly forward and left, visibly stepped below main wing)
      box(root, assets.weatheredConcrete, [leftW + 0.24, 0.18, depth + 0.34], [leftCenterX - 0.08, leftStory + 0.09, 0.12]);

      // Far-left low grey concrete L-bench tucked beside left wall (photo 49 & 51)
      const bench = groupAt(root, 'Canteen corner concrete bench', [-width / 2 - 0.24, 0, facade - 0.55]);
      box(bench, assets.concreteBench, [0.54, 0.44, 1.45], [0, 0.22, 0]);
      box(bench, assets.darkPlinth, [0.46, 0.10, 1.38], [0, 0.05, 0]);
      addLocalCollider(colliders, bench, 0, 0, 0.58, 1.48, true, 0.48, 0);

      // Perforated red brick ventilation jaali on left-front wall panel (behind Studio Works standee)
      const jaaliX = -width / 2 + leftW * 0.27;
      buildPerforatedBrickScreen(root, assets, jaaliX, 1.56, facade, Math.min(1.05, leftW * 0.28), 1.38);

      // Blue "STUDIO WORKS" architecture exhibition standee on slim black easel frame
      buildStudioWorksStandee(root, colliders, assets, jaaliX - 0.32, facade + 0.44);

      // Grey vertical-panelled utility door + concrete entry step
      const utilityDoorX = leftCenterX + leftW * 0.18;
      buildUtilityDoor(root, assets, utilityDoorX, facade, Math.min(1.08, leftW * 0.26), 2.12);

      // 2. Main Cafe Wing masonry core AROUND the genuine 3D recessed walk-in entrance vestibule:
      // 2a. Rear core behind vestibule spanning full mainW
      const rearCoreD = Math.max(0.8, depth - cavityD);
      box(root, assets.redStucco, [mainW, story, rearCoreD], [mainCenterX, story / 2, -depth / 2 + rearCoreD / 2]);
      box(root, assets.darkPlinth, [mainW + 0.04, 0.15, rearCoreD + 0.04], [mainCenterX, 0.075, -depth / 2 + rearCoreD / 2]);

      // 2b. Left entrance jamb masonry pier (wrapped in Mojo red pillar vinyl on front)
      box(root, assets.redStucco, [entrancePillarW, doorH + 0.06, cavityD],
        [splitX + entrancePillarW / 2, (doorH + 0.06) / 2, facade - cavityD / 2]);
      const pillarFace = part(root, unitPlane, assets.pillar,
        [splitX + entrancePillarW / 2, 0.04 + (doorH - 0.04) / 2, facade + 0.012],
        [entrancePillarW - 0.02, doorH - 0.04, 1]);
      pillarFace.name = 'Mojo entrance pillar';
      pillarFace.castShadow = false;

      // 2c. Right serving stall solid masonry block (flush to facade)
      box(root, assets.redStucco, [stallW, story, cavityD], [stallCenterX, story / 2, facade - cavityD / 2]);
      box(root, assets.concreteBench, [stallW + 0.06, 0.10, 0.20], [stallCenterX, 0.05, facade + 0.04]);

      // 2d. Main wing concrete lintel & upper header beam across doorway + stall (y = doorH .. story)
      const lintelH = story - doorH;
      box(root, assets.weatheredConcrete, [mainW, lintelH, cavityD],
        [mainCenterX, doorH + lintelH / 2, facade - cavityD / 2]);

      // 3. Genuine 3D Recessed Walk-In Cafe Entrance Vestibule (exterior-visible depth!)
      const vestibule = groupAt(root, 'Canteen interior vestibule', [doorCenterX, 0, facade - cavityD / 2]);
      // Warm beige tiled floor & slightly raised entry threshold
      box(vestibule, assets.vestibuleFloor, [doorW + 0.04, 0.06, cavityD + 0.28], [0, 0.03, 0.10]);
      // Textured brown coir doormat right inside threshold
      const mat = box(vestibule, assets.doormat, [Math.min(1.65, doorW * 0.58), 0.018, 0.62], [0, 0.068, cavityD / 2 - 0.42]);
      mat.name = 'Canteen doormat';
      // Deep crimson interior left & right vestibule walls
      const leftWallFace = part(vestibule, unitPlane, assets.deepRedInterior, [-doorW / 2 + 0.008, doorH / 2, 0], [cavityD, doorH, 1]);
      leftWallFace.rotation.y = Math.PI / 2;
      leftWallFace.castShadow = false;
      // 4 real framed food menu posters on left interior crimson wall (photo 49)
      const menuW = Math.min(1.42, cavityD * 0.62);
      const menuFace = part(vestibule, unitPlane, assets.interiorMenu,
        [-doorW / 2 + 0.016, 1.48, cavityD / 2 - menuW / 2 - 0.18], [menuW, 1.68, 1]);
      menuFace.rotation.y = Math.PI / 2;
      menuFace.castShadow = false;

      const rightWallFace = part(vestibule, unitPlane, assets.deepRedInterior, [doorW / 2 - 0.008, doorH / 2, 0], [cavityD, doorH, 1]);
      rightWallFace.rotation.y = -Math.PI / 2;
      rightWallFace.castShadow = false;
      // Interior cafe back wall (counter + glowing menu board silhouette visible from courtyard)
      const backFace = part(vestibule, unitPlane, assets.interiorBack, [0, doorH / 2, -cavityD / 2 + 0.015], [doorW, doorH, 1]);
      backFace.castShadow = false;
      // Subtle teal doorway curtain tucked along right rear interior
      box(vestibule, assets.curtainTeal, [doorW * 0.30, doorH - 0.14, 0.04], [doorW * 0.34, doorH / 2, -cavityD * 0.28]);
      // Vestibule ceiling + glowing white LED tube light fixture
      const ceiling = part(vestibule, unitPlane, assets.doorFrame, [0, doorH - 0.01, 0], [doorW, cavityD, 1]);
      ceiling.rotation.x = Math.PI / 2;
      ceiling.castShadow = false;
      const tube = box(vestibule, assets.tubeGlow, [Math.min(1.2, doorW * 0.45), 0.045, 0.065], [0, doorH - 0.04, -0.15]);
      tube.name = 'Canteen vestibule light';

      // Red perforated plastic wastebasket + leaning broom beside the Mojo entrance pillar
      buildWastebasketAndBroom(root, assets, splitX + entrancePillarW * 0.32, facade + 0.36);

      // 4. Curved Bullnose Red-and-White Entrance Awning (real 3D curved profile + closed red side cheeks)
      const awningW = entrancePillarW + doorW + 0.18;
      const awningH = 0.54;
      const awningProj = 0.62;
      const awningX = splitX + (entrancePillarW + doorW) / 2;
      const awningY = doorH - 0.02;
      const awningGroup = groupAt(root, 'Canteen curved awning', [awningX, awningY, facade]);
      const curvedMesh = part(awningGroup, makeCurvedAwningGeometry(awningW, awningH, awningProj, 10), assets.awning, [0, 0, 0]);
      curvedMesh.castShadow = true;
      const cheekGeom = makeAwningSideCheekGeometry(awningH, awningProj, 10);
      for (const side of [-1, 1]) {
        part(awningGroup, cheekGeom, assets.awningRedSide, [side * (awningW / 2 - 0.004), 0, 0]);
      }
      // Slim dark iron support bar under awning edge
      box(awningGroup, assets.signFrame, [awningW, 0.03, 0.03], [0, 0.015, awningProj - 0.02]);
      addLocalCollider(colliders, root, awningX, facade + awningProj / 2, awningW, awningProj, true, awningY + awningH, awningY - 0.04);

      // 5. Right Serving Stall: Upper 3-Panel Mid-Banner + Lower Branded Mojo/Cafe Facade + 3D Sliding Steel Grille
      const midBannerH = 0.56;
      const midBannerY = doorH + 0.02 + midBannerH / 2;
      const midBannerBox = groupAt(root, 'Right stall mid banner', [stallCenterX, midBannerY, facade + 0.08]);
      box(midBannerBox, assets.signFrame, [stallW + 0.04, midBannerH + 0.04, 0.14], [0, 0, -0.07]);
      const midFace = part(midBannerBox, unitPlane, assets.midBanner, [0, 0, 0.006], [stallW, midBannerH, 1]);
      midFace.castShadow = false;

      // Lower full-height branded red stall wrap (bar-free texture directly behind our 3D steel sliding bars!)
      const stallFaceH = doorH - 0.10;
      const stallFace = part(root, unitPlane, assets.stallFront,
        [stallCenterX, 0.10 + stallFaceH / 2, facade + 0.015], [stallW - 0.02, stallFaceH, 1]);
      stallFace.name = 'Right stall branded facade';
      stallFace.castShadow = false;

      // Real 3D sliding tubular steel bar security grille proud of the stall face (+0.14 m)
      buildSlidingSecurityGrille(root, assets, stallCenterX, facade + 0.14, stallW - 0.06, doorH - 0.04);
      addLocalCollider(colliders, root, stallCenterX, facade + 0.14, stallW, 0.14, true, doorH + midBannerH + 0.06, 0);

      // Subtle back-kitchen utility exhaust louvre on rear (-Z) facade for 360° drone detail
      box(root, assets.signFrame, [0.92, 0.62, 0.12], [mainCenterX, 2.25, -facade - 0.04]);
      for (let i = -2; i <= 2; i++) {
        box(root, assets.galvanizedBack, [0.82, 0.04, 0.14], [mainCenterX, 2.25 + i * 0.10, -facade - 0.06]);
      }
    },

    exterior({ root, width, depth, floors, story, height, facade }) {
      const splitX = -width * 0.14;
      const leftW = splitX - (-width / 2);
      const leftCenterX = -width / 2 + leftW / 2;
      const mainW = width / 2 - splitX;
      const mainCenterX = splitX + mainW / 2;
      const leftRoofY = floors === 1 ? Math.min(story - 0.18, 3.06) + 0.18 : height + 0.14;
      const mainRoofY = height;

      // Concrete roof slab & low rear/side perimeter parapet across the main wing (and full roof for floors > 1)
      box(root, assets.weatheredConcrete, [floors === 1 ? mainW + 0.16 : width + 0.24, 0.20, depth + 0.26],
        [floors === 1 ? mainCenterX + 0.04 : 0, mainRoofY + 0.10, 0.04]);
      box(root, assets.roofDeck, [width - 0.24, 0.04, depth - 0.24], [0, mainRoofY + 0.21, 0]);

      // Low concrete rear/side rooftop parapet curb
      box(root, assets.weatheredConcrete, [width, 0.34, 0.16], [0, mainRoofY + 0.35, -facade + 0.08]);
      for (const side of [-1, 1]) {
        const sideTopY = side < 0 && floors === 1 ? leftRoofY : mainRoofY + 0.20;
        box(root, assets.weatheredConcrete, [0.16, 0.28, depth - 0.2], [side * (width / 2 - 0.08), sideTopY + 0.14, 0]);
      }

      // Rooftop kitchen exhaust hood & AC condenser unit behind the tall billboards (realistic drone-overflight detail)
      const rooftop = groupAt(root, 'Canteen rooftop utilities', [0, mainRoofY + 0.22, -depth * 0.18]);
      box(rooftop, assets.galvanizedBack, [1.15, 0.72, 0.56], [mainCenterX + mainW * 0.15, 0.36, 0]);
      cylinder(rooftop, assets.signFrame, 0.24, 0.06, [mainCenterX + mainW * 0.15 - 0.15, 0.38, 0.29], 14).rotation.x = Math.PI / 2;
      box(rooftop, assets.weatheredConcrete, [0.76, 0.52, 0.76], [mainCenterX - mainW * 0.22, 0.26, -0.35]);

      // Stepped Upper Facia Billboards (exact photo proportions):
      // 1. Left wing upper billboard (lower step: y = leftRoofY .. leftRoofY + 1.16)
      const leftBbH = Math.min(1.22, Math.max(0.86, leftW * 0.245));
      buildBillboardBox(root, colliders, assets, 'Left cafe billboard', assets.leftBillboard,
        leftCenterX, leftRoofY, facade + 0.18, leftW - 0.06, leftBbH, 0.14);

      // 2. Main right iconic giant "MOJO / THE STAMFORD CAFE" billboard (taller stepped-up main header!)
      const mainBbBottom = mainRoofY + 0.08;
      const mainBbH = Math.min(1.62, Math.max(1.12, mainW * 0.175));
      buildBillboardBox(root, colliders, assets, 'Main cafe billboard', assets.mainBillboard,
        mainCenterX, mainBbBottom, facade + 0.20, mainW - 0.04, mainBbH, 0.16);
    }
  };
}
