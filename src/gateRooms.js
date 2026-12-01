import * as THREE from 'three';
import { addLocalCollider, standard } from './buildingFactory.js';
import { box, canvasTexture, groupAt, part, rod, seededRandom, unitPlane } from './sceneKit.js';

const measuredEave = 123 * 0.0254; // IMG_3142.JPG, paving to the crest of the blue front eave.
const wallThickness = 0.32;
const skirting = 0.25;
const ribHeight = 0.027;
const roofProfiles = new Map();

function sheetUndersideY(frontZ, sheetDepth, crest, rise, z) {
  return crest + rise * ((frontZ - z) / sheetDepth) - ribHeight * 2;
}

function slopedWallCap(parent, material, width, depth, bottomY, frontTopY, backTopY) {
  const hx = width / 2;
  const hz = depth / 2;
  const positions = [];
  const uvs = [];
  const quad = (a, b, c, d) => {
    positions.push(...a, ...b, ...c, ...a, ...c, ...d);
    uvs.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
  };
  // Outward-wound solid sloped prism sealing the flat wall top cleanly up to the pitched corrugated roof underside.
  quad([-hx, bottomY, hz], [hx, bottomY, hz], [hx, frontTopY, hz], [-hx, frontTopY, hz]);
  quad([hx, bottomY, -hz], [-hx, bottomY, -hz], [-hx, backTopY, -hz], [hx, backTopY, -hz]);
  quad([hx, bottomY, hz], [hx, bottomY, -hz], [hx, backTopY, -hz], [hx, frontTopY, hz]);
  quad([-hx, bottomY, -hz], [-hx, bottomY, hz], [-hx, frontTopY, hz], [-hx, backTopY, -hz]);
  quad([-hx, frontTopY, hz], [hx, frontTopY, hz], [hx, backTopY, -hz], [-hx, backTopY, -hz]);
  quad([-hx, bottomY, -hz], [hx, bottomY, -hz], [hx, bottomY, hz], [-hx, bottomY, hz]);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.computeVertexNormals();
  const mesh = part(parent, geometry, material, [0, 0, 0]);
  mesh.name = 'Sloped roof wall cap';
  return mesh;
}

function corrugatedSheet(parent, material, width, depth, x, frontZ, crest, rise) {
  const ribs = Math.max(1, Math.round(width / 0.16));
  const steps = ribs * 8;
  const key = `${ribs}/${rise}`;
  let geometry = roofProfiles.get(key);
  if (!geometry) {
    const positions = [];
    const indices = [];
    for (let i = 0; i <= steps; i++) {
      const u = i / steps - 0.5;
      const wave = ribHeight * (Math.cos(i * Math.PI / 4) - 1);
      positions.push(u, wave, 0, u, wave + rise, -1);
      const a = i * 2;
      if (i < steps) indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
    geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    roofProfiles.set(key, geometry);
  }
  return part(parent, geometry, material, [x, crest, frontZ], [width, 1, depth]);
}

function paintedPlaster() {
  const random = seededRandom(3142);
  const map = canvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#f1efea';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 1800; i++) {
      ctx.fillStyle = i % 4 === 0 ? '#fffaf04d' : '#6d665915';
      ctx.fillRect(random() * w, random() * h, 0.4 + random() * 2, 1 + random() * 3);
    }
  });
  return standard('#ffffff', { map });
}

function wallBand(parent, material, left, right, bottom, top) {
  if (right > left && top > bottom) {
    box(parent, material, [right - left, top - bottom, wallThickness],
      [(left + right) / 2, (bottom + top) / 2, -wallThickness / 2]);
  }
}

function facadeWall(parent, material, span, story, openings) {
  let left = -span / 2;
  for (const { x, width, bottom, top } of openings) {
    wallBand(parent, material, left, x - width / 2, 0, story);
    wallBand(parent, material, x - width / 2, x + width / 2, 0, bottom);
    wallBand(parent, material, x - width / 2, x + width / 2, top, story);
    left = x + width / 2;
  }
  wallBand(parent, material, left, span / 2, 0, story);
}

export function createGateRoomModels({ materials, colliders }) {
  const plaster = paintedPlaster();
  const base = standard('#222627');
  const fascia = standard('#145099');
  const blueSheet = standard('#128ad7', {
    side: THREE.DoubleSide, roughness: 0.44, metalness: 0.18, emissive: '#0a4a7a', emissiveIntensity: 0.12
  });
  const graySheet = standard('#656662', { side: THREE.DoubleSide, roughness: 0.66, metalness: 0.27 });
  const steel = standard('#423d36', { metalness: 0.22 });
  const aluminum = standard('#b9b9ab', { metalness: 0.29, roughness: 0.49 });
  const glazing = standard('#a1b6b6', { transparent: true, opacity: 0.28, depthWrite: false, roughness: 0.26 });
  const transom = standard('#7f908d', { roughness: 0.67 });
  const backing = standard('#8ea6b0', { roughness: 0.88 });
  const galvPipe = standard('#b8bdbb', { metalness: 0.52, roughness: 0.42 });
  const fanGreen = standard('#4b665c', { metalness: 0.35, roughness: 0.52 });
  const deskWood = standard('#7b4c30', { roughness: 0.62 });
  const lockerWood = standard('#a47a52', { roughness: 0.72 });
  const noSmoking = standard('#ffffff', {
    map: canvasTexture(256, 84, (ctx, w, h) => {
      ctx.fillStyle = '#c84b3e';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#f5ebe4';
      ctx.lineWidth = 4;
      ctx.strokeRect(4, 4, w - 8, h - 8);
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = 'bold 26px "Nirmala UI", Arial, sans-serif';
      ctx.fillText('ধূমপান মুক্ত এলাকা', w / 2, h / 2, w - 20);
    })
  });
  const interiorWall = standard('#ffffff', {
    map: canvasTexture(64, 64, (ctx, w, h) => {
      const shade = ctx.createLinearGradient(0, 0, w * 0.4, h);
      shade.addColorStop(0, '#666052');
      shade.addColorStop(0.36, '#96896f');
      shade.addColorStop(1, '#7e7560');
      ctx.fillStyle = shade;
      ctx.fillRect(0, 0, w, h);
    })
  });
  const shadow = standard('#34342d');
  const enamel = standard('#d3cdb6');
  const notice = standard('#ffffff', {
    map: canvasTexture(384, 132, (ctx, w, h) => {
      ctx.fillStyle = '#213b6e';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#e5e2d7';
      ctx.lineWidth = 4;
      ctx.strokeRect(6, 6, w - 12, h - 12);
      ctx.fillStyle = '#f4efdc';
      ctx.textAlign = 'center';
      ctx.font = 'bold 30px Arial';
      ctx.fillText('HANGING POSTER ON', w / 2, 54, w - 24);
      ctx.fillText('THE WALL IS PROHIBITED', w / 2, 99, w - 24);
    })
  });

  function slidingWindow(wall, opening, { panes = 2, grille = false, open = false } = {}) {
    const { x, width, bottom, top } = opening;
    const height = top - bottom;
    const center = (top + bottom) / 2;
    const frame = 0.036;
    for (const y of [bottom, top]) box(wall, aluminum, [width + frame, frame, 0.066], [x, y, -0.018]);
    for (let i = 0; i <= panes; i++) {
      box(wall, aluminum, [frame, height, 0.065], [x + width * (i / panes - 0.5), center, -0.019]);
    }
    const glassTop = grille ? top - 0.36 : top;
    for (let i = Number(open); i < panes; i++) {
      const paneX = x + width * ((i + 0.5) / panes - 0.5);
      const glass = part(wall, unitPlane, glazing, [paneX, (bottom + glassTop) / 2, -0.039],
        [width / panes - frame, glassTop - bottom - frame, 1]);
      glass.castShadow = false;
    }
    if (grille) {
      box(wall, transom, [width - frame, top - glassTop, 0.025], [x, (top + glassTop) / 2, -0.053]);
      box(wall, aluminum, [width, frame, 0.065], [x, glassTop, -0.018]);
      for (let y = bottom + 0.13; y < glassTop - 0.05; y += 0.14) {
        box(wall, aluminum, [width - frame, 0.013, 0.015], [x, y, 0.006]);
      }
    }
    part(wall, unitPlane, interiorWall, [x, center, -wallThickness + 0.004], [width, height, 1]).castShadow = false;
    box(wall, shadow, [width - 0.04, 0.09, 0.23], [x, bottom + 0.065, -0.17]);
  }

  function guardNook(root, width, depth, story, facade) {
    // Wall-to-wall open guard shelter bridging directly from the Guard Room south wall to the red brick Main Gate
    const nookWidth = 2.62;
    const x = -width / 2 - nookWidth / 2;
    const rear = -depth / 2;
    const edge = facade + 0.16;
    const crest = story + 0.06;
    const nookRise = 0.12;
    const nookSheetDepth = edge - rear + 0.08;
    const rearTop = sheetUndersideY(edge, nookSheetDepth, crest, nookRise, rear) + 0.006;
    const frontPurlinY = sheetUndersideY(edge, nookSheetDepth, crest, nookRise, facade + 0.04) - 0.028;
    const rearPurlinY = sheetUndersideY(edge, nookSheetDepth, crest, nookRise, rear + 0.10) - 0.028;
    const group = groupAt(root, 'Open guard shelter', [x, 0, 0]);
    corrugatedSheet(group, graySheet, nookWidth + 0.08, nookSheetDepth, 0, edge, crest, nookRise);
    box(group, materials.concrete, [nookWidth, 0.036, edge - rear], [0, 0.018, (edge + rear) / 2]);
    // Weathered pale blue-grey plastered back wall flush with the Guard Room rear & west entry boundary
    box(group, backing, [nookWidth + 0.04, rearTop, 0.14], [0, rearTop / 2, rear + 0.07]);
    addLocalCollider(colliders, root, x, rear + 0.07, nookWidth + 0.04, 0.18, true, rearTop, 0);

    // 3 prominent horizontal galvanized steel pipe purlins along the open front edge (matching 2-Gurad Room.jpg)
    for (const [pz, pyOff] of [[facade + 0.06, 0], [facade + 0.06, -0.14], [facade + 0.06, -0.28]]) {
      const py = frontPurlinY + pyOff;
      rod(group, galvPipe, [-nookWidth / 2 - 0.04, py, pz], [nookWidth / 2 + 0.16, py, pz], 0.024);
    }
    for (const z of [rear + 0.12, (rear + facade) / 2]) {
      const py = sheetUndersideY(edge, nookSheetDepth, crest, nookRise, z) - 0.025;
      rod(group, steel, [-nookWidth / 2, py, z], [nookWidth / 2, py, z], 0.024);
    }
    for (const sideX of [-nookWidth / 2 + 0.06, nookWidth / 2 - 0.06]) {
      rod(group, steel, [sideX, rearPurlinY, rear + 0.10], [sideX, frontPurlinY, facade + 0.04], 0.024);
    }

    // Hanging ceiling fan centered beneath the corrugated roof
    const fanZ = (rear + facade) / 2 + 0.15;
    const fanTopY = sheetUndersideY(edge, nookSheetDepth, crest, nookRise, fanZ) - 0.02;
    const fan = groupAt(group, 'Guard shelter ceiling fan', [0.05, fanTopY - 0.42, fanZ]);
    rod(fan, fanGreen, [0, 0.42, 0], [0, 0.02, 0], 0.014);
    box(fan, fanGreen, [0.18, 0.07, 0.18], [0, 0, 0]);
    for (let b = 0; b < 3; b++) {
      const angle = (b * Math.PI * 2) / 3 + 0.4;
      const blade = box(fan, fanGreen, [0.46, 0.014, 0.10], [Math.cos(angle) * 0.28, -0.01, Math.sin(angle) * 0.28]);
      blade.rotation.y = -angle;
    }

    // Polished wooden guard desk tucked flush against the Guard Room side window + 2 guard chairs + back-left locker
    const deskX = nookWidth / 2 - 0.62;
    const deskZ = facade - 0.42;
    box(group, deskWood, [1.18, 0.055, 0.68], [deskX, 0.76, deskZ]);
    box(group, deskWood, [1.10, 0.68, 0.56], [deskX, 0.37, deskZ]);
    addLocalCollider(colliders, root, x + deskX, deskZ, 1.18, 0.68, true, 0.80, 0);

    for (const [cx, cz] of [[0.18, rear + 1.05], [-0.48, rear + 1.05]]) {
      box(group, steel, [0.44, 0.045, 0.44], [cx, 0.46, cz]);
      box(group, steel, [0.44, 0.42, 0.045], [cx, 0.68, cz - 0.20]);
      for (const lx of [-0.19, 0.19]) {
        for (const lz of [-0.19, 0.19]) {
          box(group, steel, [0.03, 0.46, 0.03], [cx + lx, 0.23, cz + lz]);
        }
      }
    }
    box(group, lockerWood, [0.46, 0.76, 0.58], [-nookWidth / 2 + 0.30, 0.38, rear + 0.44]);
    addLocalCollider(colliders, root, x, (edge + rear) / 2, nookWidth + 0.08, nookSheetDepth, true, crest + nookRise + 0.02, crest - 0.14);
  }

  function meterCage(front, x) {
    const cage = groupAt(front, 'Guard room meter cage', [x, 2.47, 0]);
    box(cage, enamel, [0.28, 0.24, 0.11], [0, -0.025, 0.06]);
    box(cage, shadow, [0.12, 0.083, 0.027], [0, 0.004, 0.123]);
    for (let i = 0; i <= 6; i++) {
      box(cage, steel, [0.012, 0.40, 0.012], [(i - 3) * 0.078, 0, 0.306]);
    }
    for (let i = 0; i <= 5; i++) {
      const y = (i - 2.5) * 0.077;
      box(cage, steel, [0.48, 0.012, 0.012], [0, y, 0.306]);
      for (const side of [-1, 1]) box(cage, steel, [0.012, 0.012, 0.30], [side * 0.234, y, 0.156]);
    }
    for (const side of [-1, 1]) {
      for (const z of [0.06, 0.14, 0.22]) box(cage, steel, [0.012, 0.40, 0.012], [side * 0.234, 0, z]);
    }
  }

  const room = (guardian) => ({
    wall: plaster,
    minWidth: guardian ? 2.9 : 4.3,
    roofTop: ({ story, height }) => height - story + measuredEave - (guardian ? 0.14 : 0) + 0.14,
    groundExterior({ root, width, depth, story, facade }) {
      const front = groupAt(root, guardian ? 'Guardian room frontage' : 'Guard room frontage', [0, 0, facade]);
      const sideInset = guardian ? 0 : wallThickness;
      box(root, plaster, [width - sideInset, story, depth - wallThickness],
        [sideInset / 2, story / 2, -wallThickness / 2]);
      const windowBottom = 1.16;
      if (guardian) {
        const door = { x: -width / 2 + 0.51, width: 0.94, bottom: 0.13, top: 2.43 };
        const window = { x: 0.52, width: width - 1.19, bottom: 1.08, top: 2.66 };
        facadeWall(front, plaster, width, story, [door, window]);
        slidingWindow(front, window, { panes: Math.max(2, Math.round(window.width / 1.04)), grille: true });
        box(front, aluminum, [door.width + 0.03, door.top - door.bottom + 0.05, 0.09],
          [door.x, (door.bottom + door.top) / 2, -0.028]);
        box(front, enamel, [door.width - 0.065, door.top - door.bottom - 0.05, 0.035],
          [door.x, (door.bottom + door.top) / 2, 0.024]);
        box(front, steel, [0.11, 0.026, 0.035], [door.x + 0.33, 1.16, 0.056]);
        box(front, materials.concrete, [door.width + 0.16, 0.135, 0.35], [door.x, 0.068, 0.11]);
        const skirtStart = door.x + door.width / 2;
        box(front, base, [width / 2 - skirtStart, skirting, 0.038],
          [(width / 2 + skirtStart) / 2, skirting / 2, 0.004]);
      } else {
        const first = { x: -width * 0.22, width: 1.48, bottom: windowBottom, top: 2.38 };
        const second = { x: width * 0.22, width: 1.29, bottom: windowBottom, top: 2.29 };
        facadeWall(front, plaster, width, story, [first, second]);
        slidingWindow(front, first, { open: true });
        slidingWindow(front, second);
        box(front, shadow, [0.33, 0.34, 0.11], [first.x - 0.38, first.bottom + 0.18, -0.18]).rotation.z = -0.08;
        meterCage(front, second.x - 0.27);
        box(front, base, [width + 0.039, skirting, 0.039], [0, skirting / 2, 0.004]);
        part(front, unitPlane, notice, [-width / 2 + 0.28, 1.62, 0.009], [0.46, 0.16, 1]).castShadow = false;
        // Small red "No Smoking" sign & wooden suggestion-box stand between the two guard windows (4- Guard room.jpg)
        part(front, unitPlane, noSmoking, [0, 1.54, 0.009], [0.34, 0.11, 1]).castShadow = false;
        const stand = groupAt(front, 'Guard suggestion box stand', [0, 0, 0.24]);
        box(stand, deskWood, [0.46, 0.035, 0.36], [0, 0.72, 0]);
        for (const sx of [-0.19, 0.19]) {
          for (const sz of [-0.14, 0.14]) box(stand, steel, [0.024, 0.72, 0.024], [sx, 0.36, sz]);
        }
        box(stand, enamel, [0.38, 0.34, 0.28], [0, 0.91, 0]);
        const side = groupAt(root, 'Shelter-facing guard window', [-width / 2, 0, -wallThickness / 2], -Math.PI / 2);
        const sideWindow = { x: (depth - wallThickness) * 0.22, width: 1.25, bottom: 1.12, top: 2.31 };
        facadeWall(side, plaster, depth - wallThickness, story, [sideWindow]);
        slidingWindow(side, sideWindow, { open: true });
        guardNook(root, width, depth, story, facade);
      }
      box(root, base, [0.035, skirting, depth], [width / 2, skirting / 2, 0]);
      box(root, base, [0.035, skirting, depth], [-width / 2, skirting / 2, 0]);
      box(root, base, [width, skirting, 0.035], [0, skirting / 2, -depth / 2]);
    },
    roof({ root, width, depth, story, height, facade }) {
      const eave = facade + (guardian ? 0.37 : 0.78);
      const crest = height - story + measuredEave - (guardian ? 0.14 : 0);
      const overhang = guardian ? 0.06 : 0.19;
      const roofRise = 0.13;
      const sheetDepth = depth + eave - facade + 0.13;
      const frontTopY = sheetUndersideY(eave, sheetDepth, crest, roofRise, facade) + 0.005;
      const backTopY = sheetUndersideY(eave, sheetDepth, crest, roofRise, -depth / 2) + 0.005;
      slopedWallCap(root, plaster, width, depth, height, frontTopY, backTopY);
      // Guard room bright blue corrugated sheet overlaps +0.62 m over the open guard shelter roof (2-Gurad Room.jpg)
      const nookOverlap = guardian ? 0 : 0.62;
      const sheetW = width + overhang * 2 + nookOverlap;
      const sheetX = -nookOverlap / 2;
      corrugatedSheet(root, guardian ? graySheet : blueSheet, sheetW, sheetDepth,
        sheetX, eave, crest, roofRise);
      addLocalCollider(colliders, root, sheetX, eave - sheetDepth / 2, sheetW, sheetDepth, true, crest + roofRise + 0.02, crest - 0.14);
      const fasciaBottom = height;
      const fasciaTop = frontTopY + 0.004;
      box(root, guardian ? steel : fascia, [width + 0.035, fasciaTop - fasciaBottom, 0.16],
        [0, (fasciaBottom + fasciaTop) / 2, facade + 0.012]);
      const frontRailY = crest - ribHeight * 2 - 0.026;
      box(root, steel, [sheetW, 0.05, 0.048], [sheetX, frontRailY, eave - 0.09]);
      for (const fraction of [-0.43, 0.02, 0.43]) {
        const x = width * fraction;
        rod(root, steel, [x, height - 0.53, facade + 0.027], [x, frontRailY, eave - 0.09], 0.025);
      }
      // Rear overhang purlin tucked cleanly beneath the trailing corrugated sheet edge
      const backRailZ = -depth / 2 - 0.06;
      const backRailY = sheetUndersideY(eave, sheetDepth, crest, roofRise, backRailZ) - 0.024;
      box(root, steel, [sheetW, 0.045, 0.045], [sheetX, backRailY, backRailZ]);
    }
  });
  return { guard: room(false), guardian: room(true) };
}
