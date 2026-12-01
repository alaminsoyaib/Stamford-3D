import { addLocalCollider, sign, standard } from './buildingFactory.js';
import { academicBuildingOptions } from './academicBuilding.js';
import { buildCampusBus } from './campusBus.js';
import { createCseExterior, cseStoryHeight } from './cseExterior.js';
import { createCseMonument } from './cseMonument.js';
import { box, canvasTexture, groupAt, part, unitPlane } from './sceneKit.js';

const muralMaterials = new Map();

function mural(parent, position, width, palette, title) {
  let material = muralMaterials.get(title);
  if (!material) {
    const texture = canvasTexture(640, 360, (context, w, h) => {
      context.fillStyle = palette[0];
      context.fillRect(0, 0, w, h);
      context.fillStyle = palette[1];
      context.beginPath();
      context.arc(w * 0.68, h * 0.42, h * 0.28, 0, Math.PI * 2);
      context.fill();
      for (let layer = 0; layer < 3; layer++) {
        context.beginPath();
        context.moveTo(0, h);
        for (let x = 0; x <= w; x += 8) {
          context.lineTo(x, h * (0.55 + layer * 0.125) + Math.sin(x * 0.01 + layer) * 28);
        }
        context.lineTo(w, h);
        context.fillStyle = palette[layer + 2];
        context.fill();
      }
      context.fillStyle = palette[4];
      context.font = 'bold 35px Georgia';
      context.fillText(title, 30, 73);
      context.lineWidth = 3;
      context.strokeStyle = palette[4];
      for (let bird = 0; bird < 4; bird++) {
        const x = 310 + bird * 56;
        const y = 71 - 19 * Math.cos(bird * 1.7);
        context.beginPath();
        context.moveTo(x - 9, y - 3);
        context.quadraticCurveTo(x - 4, y - 8, x, y);
        context.quadraticCurveTo(x + 4, y - 8, x + 9, y - 3);
        context.stroke();
      }
    });
    material = standard('#ffffff', { map: texture });
    muralMaterials.set(title, material);
  }
  const mesh = part(parent, unitPlane, material, position, [width, width * 0.5625, 1]);
  mesh.castShadow = false;
}

// DEMO CSE Building and Admission Wing
export async function buildCSEAdmission(scene, kit) {
  const { map, materials: m } = kit;
  const zone = groupAt(scene, 'Zone B · CSE and Admission', [0, 0, 0]);
  const [cseExterior, cseMonument] = await Promise.all([createCseExterior(kit), createCseMonument(kit)]);
  kit.building(zone, 'cse', 'cse', {
    story: cseStoryHeight,
    ...cseExterior,
    details: cseMonument
  });

  kit.building(zone, 'official', 'official', {
    academicWing: academicBuildingOptions(kit),
    title: 'OFFICIAL BUILDING', subtitle: 'ADMISSION & CAMPUS SERVICES', signWidth: 7.05,
    doors: [
      { x: -4.8, title: 'Admission Office', subtitle: 'ADMISSIONS WELCOME CENTER', width: 2.8, signWidth: 3.92, glass: true },
      { x: 5.6, title: 'Academic Gate 01', width: 2.15, signWidth: 3.0, glass: true }
    ],
    windows: [{ x: -9.5, width: 2.1 }, { x: 0.13, width: 2.14 }, { x: 9.4, width: 2.3 }],
    details({ root, facade, fixtureX }) {
      box(root, m.blue, [4.54, 0.21, 1.21], [fixtureX(-4.8), 2.89, facade + 0.34]).rotation.x = 0.08;
      addLocalCollider(kit.colliders, root, fixtureX(-4.8), facade + 0.34, 4.54, 1.21, true, 3.05, 2.74);
    }
  });
  const garage = {
    awning: true, title: 'CAMPUS PARKING',
    details({ root, face, width }) {
      const bays = Math.max(1, Math.floor(width / 5.12));
      for (let bay = 0; bay < bays; bay++) {
        const px = (bay - (bays - 1) / 2) * (width - 0.64) / bays;
        box(root, m.steel, [4.65, 2.32, 0.09], [px, 1.18, face + 0.07]);
        for (let bar = 0; bar < 14; bar++) {
          box(root, m.black, [4.56, 0.038, 0.048], [px, 0.17 + bar * 0.153, face + 0.128]);
        }
      }
    }
  };
  for (const id of ['garage', 'parkingAnnex', 'parkingAnnexNorth']) {
    kit.building(zone, id, 'garage', garage);
  }
  buildCampusBus(zone, map.buildings.bus, kit.colliders);

  // DEMO Laboratories and libraries
  const corridor = groupAt(scene, 'Zone C · Libraries and Law Corridor', [0, 0, 0]);
  const lab = {
    awning: true, doors: [{ x: -0.75, title: 'High Voltage Lab', width: 1.52, material: m.concrete }],
    windows: [{ x: 1.49, width: 1.22, shade: true }]
  };
  for (const id of ['lab', 'labWest', 'labFarWest']) kit.building(corridor, id, 'utility', lab);

  kit.building(corridor, 'cseLibrary', 'utility', {
    awning: true, title: 'CSE LIBRARY', subtitle: 'STAMFORD UNIVERSITY BANGLADESH', signWidth: 4.25,
    doors: [{ x: -3.71, title: 'Library Entrance', width: 1.78, signWidth: 2.35, glass: true }],
    windows: [{ x: 3.2, width: 1.8, height: 0.98, counter: true }],
    details({ root, face, fixtureX, placeX }) {
      sign(root, { title: 'Bag Counter', position: [fixtureX(3.2), 2.35, face + 0.082], width: 1.87, height: 0.3 });
      mural(root, [placeX(-0.24), 1.32, face + 0.063], 3.2,
        ['#e9cb83', '#c9604e', '#ecaa5d', '#41666d', '#283f43'], 'READ • LEARN');
    }
  });

  kit.building(corridor, 'law', 'utility', {
    title: 'LAW BUILDING', signWidth: 4.23, doors: [{ x: -0.9, title: 'Faculty of Law', width: 1.78, glass: true }],
    windows: [{ x: 2.43, width: 1.55 }]
  });

  kit.building(corridor, 'pharmacyLibrary', 'utility', {
    title: 'PHARMACY LIBRARY', subtitle: 'DEPARTMENT OF PHARMACY', signWidth: 4.88,
    doors: [{ x: 1.94, title: 'Pharmacy Library', width: 1.38, signWidth: 2.2, material: m.concrete }],
    windows: [{ x: -2.18, y: 2.26, width: 2.99, height: 0.39 }],
    details({ root, face, fixtureX }) {
      mural(root, [fixtureX(-2.18), 1.17, face + 0.072], 3.39,
        ['#c4d9cd', '#e47e73', '#8fb6af', '#d9a374', '#345e79'], 'STUDY');
    }
  });
  for (const id of ['utilityByCseLibrary', 'utilityByPharmacyLibrary']) kit.building(corridor, id, 'utility');
}
