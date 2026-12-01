import * as THREE from 'three';
import { addLocalCollider, campusGroup } from './buildingFactory.js';
import { buildGatePlatform } from './gatePlatform.js';
import { buildGatePlantingBed } from './gatePlantingBed.js';
import { createGateRoomModels } from './gateRooms.js';
import { buildMainGate } from './mainGate.js';
import { box, cylinder, groupAt } from './sceneKit.js';

function buildSurveyCurb(lawn, rim, height, materials) {
  // Keep the outside face on the survey trace. Join the inside corners with mitres.
  const area = rim.reduce((sum, [x, z], i) => {
    const [nx, nz] = rim[(i + 1) % rim.length];
    return sum + x * nz - z * nx;
  }, 0);
  const winding = Math.sign(area) || 1;
  const normals = rim.map(([x, z], i) => {
    const [nx, nz] = rim[(i + 1) % rim.length];
    const length = Math.hypot(nx - x, nz - z) || 1;
    return [winding * (z - nz) / length, winding * (nx - x) / length];
  });
  const inside = rim.map(([x, z], i) => {
    const [px, pz] = normals[(i + rim.length - 1) % rim.length];
    const [nx, nz] = normals[i];
    const offset = 0.28 / Math.max(0.25, 1 + px * nx + pz * nz);
    return [x + (px + nx) * offset, z + (pz + nz) * offset];
  });
  const surfaces = [[], []];
  const vertex = ([x, z], y) => [x, y, z];
  for (const [i, a] of rim.entries()) {
    const next = (i + 1) % rim.length;
    const b = rim[next], c = inside[i], d = inside[next];
    const triangles = surfaces[Math.floor(i / 2) % 2];
    const quad = (p, q, r, s) => {
      if (winding > 0) triangles.push(...p, ...q, ...r, ...p, ...r, ...s);
      else triangles.push(...p, ...r, ...q, ...p, ...s, ...r);
    };
    quad(vertex(a, height), vertex(c, height), vertex(d, height), vertex(b, height));
    quad(vertex(a, 0), vertex(a, height), vertex(b, height), vertex(b, 0));
    quad(vertex(c, height), vertex(c, 0), vertex(d, 0), vertex(d, height));
  }
  for (const [i, positions] of surfaces.entries()) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, i ? materials.white : materials.black);
    mesh.castShadow = mesh.receiveShadow = true;
    lawn.add(mesh);
  }
}

// DEMO Gate and front garden
export function buildGateGarden(scene, kit) {
  const { map, materials: m, colliders } = kit;
  const zone = groupAt(scene, 'Zone A · Gate and Front Garden', [0, 0, 0]);
  buildMainGate(zone, kit);
  buildGatePlatform(zone, kit);
  buildGatePlantingBed(zone, kit);

  const rooms = createGateRoomModels(kit);
  kit.building(zone, 'guard', 'guard', rooms.guard);
  kit.building(zone, 'guardian', 'guard', rooms.guardian);
  kit.planter(zone, -4.0, 19.6, 0.37, 91);

  const garden = map.garden;
  const lawn = campusGroup(zone, 'Front garden lawn and curb', garden);
  const rim = garden.points;
  const geometry = new THREE.ShapeGeometry(new THREE.Shape(rim.map(([x, z]) => new THREE.Vector2(x, -z))));
  const positions = geometry.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    geometry.attributes.uv.setXY(i, positions.getX(i) / 4, positions.getY(i) / 4);
  }
  const disk = new THREE.Mesh(geometry, m.grass);
  disk.userData.grade = true;
  disk.rotation.x = -Math.PI / 2;
  disk.position.y = 0.037;
  disk.receiveShadow = true;
  lawn.add(disk);
  const curbHeight = 16 * 0.0254; // IMG_3141.JPG measures from paving to the top of the curb.
  buildSurveyCurb(lawn, rim, curbHeight, m);
  kit.flowerBed(zone, garden.flowers, 3.3, 400, 52);

  const barrier = groupAt(zone, 'Raised driveway barrier', [1.8, 0, 24.4]);
  cylinder(barrier, m.black, 0.13, 0.87, [0, 0.435, 0]);
  addLocalCollider(colliders, barrier, 0, 0, 0.30, 0.30, true, 0.92, 0);
  const beam = groupAt(barrier, 'Striped barrier arm', [0, 0.83, 0]);
  const beamAngle = Math.PI - 1.24;
  beam.rotation.z = beamAngle;
  for (let index = 0; index < 12; index++) {
    box(beam, index % 2 ? m.white : m.black, [0.36, 0.093, 0.078], [index * 0.36, 0, 0]);
  }
  const beamSpan = 4.14;
  const beamCos = Math.cos(beamAngle);
  const beamSin = Math.sin(beamAngle);
  for (let seg = 0; seg < 4; seg++) {
    const s0 = seg * (beamSpan / 4);
    const s1 = (seg + 1) * (beamSpan / 4);
    const segCenterX = ((s0 + s1) / 2) * beamCos;
    const segWidth = Math.max(0.24, Math.abs(s1 - s0) * Math.abs(beamCos) + 0.12);
    addLocalCollider(colliders, barrier, segCenterX, 0, segWidth, 0.14, true,
      0.83 + s1 * beamSin + 0.06, 0.83 + s0 * beamSin - 0.06);
  }
}
