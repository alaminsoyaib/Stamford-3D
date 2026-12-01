import * as THREE from 'three';
import { addLocalCollider, campusGroup, floor, standard } from './buildingFactory.js';
import { canteenBuildingOptions } from './canteenBuilding.js';
import { buildCivilSeatingWall } from './civilSeatingWall.js';
import { buildFieldShelter } from './fieldShelter.js';
import { buildGroundEnclosure } from './groundEnclosure.js';
import { box, groupAt, part, rod } from './sceneKit.js';

// DEMO Central ground and sports court
function buildGroundDetails(parent, kit) {
  const { ground } = kit.map;
  const m = kit.materials;
  const lawn = campusGroup(parent, 'Central lawn', ground);
  floor(lawn, m.field, 0, 0, ground.width, ground.depth, 0.022, 2.4);
  const court = campusGroup(parent, 'Sports court', ground.court);
  const courtX = 0;
  const courtZ = 0;
  const courtW = 14;
  const courtD = 20;
  floor(court, standard('#8b9a7d', { map: m.paving.map }), courtX, courtZ, courtW + 0.72, courtD + 0.7, 0.035, 5);
  floor(court, standard('#698b7c'), courtX, courtZ, courtW, courtD, 0.039);
  const markings = standard('#e0d8b7');
  const courtMark = (size, position) => {
    const mesh = box(court, markings, size, position);
    mesh.userData.grade = true;
    mesh.castShadow = false;
    return mesh;
  };
  for (const edge of [-1, 1]) {
    courtMark([0.075, 0.006, courtD], [courtX + edge * courtW / 2, 0.046, courtZ]);
    courtMark([courtW, 0.006, 0.075], [courtX, 0.046, courtZ + edge * courtD / 2]);
    floor(court, standard('#8eaa9b'), courtX, courtZ + edge * 7.3, 4.4, 5.24, 0.042);
    for (const side of [-1, 1]) {
      courtMark([0.064, 0.007, 5.18], [courtX + side * 2.2, 0.049, courtZ + edge * 7.38]);
    }
    courtMark([4.4, 0.007, 0.065], [courtX, 0.049, courtZ + edge * 4.79]);
  }
  courtMark([courtW, 0.006, 0.075], [courtX, 0.046, courtZ]);
  const circle = part(court, new THREE.TorusGeometry(1.68, 0.029, 5, 64), markings, [courtX, 0.044, courtZ]);
  circle.rotation.x = -Math.PI / 2;
  circle.castShadow = false;
  circle.userData.grade = true;

  const shelter = campusGroup(parent, 'Field shelter', ground.shelter);
  buildFieldShelter(shelter, kit);
  buildGroundEnclosure(parent, kit, {
    lawn,
    courtSite: court,
    courtHalfW: (courtW + 0.72) / 2,
    courtHalfD: (courtD + 0.7) / 2,
    shelter
  });
  const banyan = kit.tree(parent, ground.banyan, 1.08, 'banyan', 792);
  addLocalCollider(kit.colliders, banyan, 0, 0, 1.65, 1.65);
  addLocalCollider(kit.colliders, banyan, 0, 0, 3.6, 3.6, true, 0.56, 0);
}

// DEMO Pool waves and caustics
// Wave height = .048 sin(1.65x + 1.7t) + .032 cos(1.9z - 1.31t) in pool coordinates.
// The second shader uses the same moving ripple pattern to draw light on the pool floor.
function poolWater(scene, pool) {
  const geometry = new THREE.PlaneGeometry(pool.width, pool.depth, 26, 42);
  geometry.computeBoundingSphere();
  geometry.boundingSphere.radius += 0.08;
  const timeUniform = { value: 0 };
  const dayUniform = { value: 1 };
  const vertex = (wave) => `
    varying vec3 vWorld;
    uniform float uTime;
    void main() {
      vec3 p = position;
      ${wave ? 'p.z = .048 * sin(1.65 * p.x + 1.7 * uTime) + .032 * cos(-1.9 * p.y - 1.31 * uTime);' : ''}
      vWorld = (modelMatrix * vec4(p, 1.0)).xyz;
      gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
    }`;
  const rippleFunctions = `
    uniform float uTime;
    uniform float uDay;
    varying vec3 vWorld;
    float ripple(vec2 p) {
      float a = sin(p.x * 2.6 + sin(p.y * 1.8 + uTime * 1.21) * 1.4 + uTime * 1.62);
      float b = cos(p.y * 3.7 - sin(p.x * 1.5 - uTime * .8) * 2.0 - uTime * 1.28);
      return pow(1.0 - abs(a * .65 + b * .35), 14.0);
    }`;
  const surface = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms: { uTime: timeUniform, uDay: dayUniform },
    vertexShader: vertex(true),
    fragmentShader: `${rippleFunctions}
      void main() {
        vec3 toEye = normalize(cameraPosition - vWorld);
        vec3 normal = normalize(vec3(-.12 * cos(vWorld.x * 1.65 + uTime * 1.7), 1.0, .11 * sin(vWorld.z * 1.9 - uTime)));
        float fresnel = pow(1.0 - abs(dot(toEye, normal)), 2.5);
        float glint = ripple(vWorld.xz);
        vec3 blue = mix(vec3(.018,.075,.145), vec3(.041,.46,.52), uDay);
        vec3 bright = mix(vec3(.07,.39,.65), vec3(.58,.89,.83), uDay);
        gl_FragColor = vec4(mix(blue, bright, min(.82, fresnel * .65 + glint * .36)), .21 + fresnel * .52 + glint * .11);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide
  }));
  surface.position.y = pool.waterY;
  surface.rotation.x = -Math.PI / 2;
  surface.renderOrder = 3;
  scene.add(surface);

  const caustics = new THREE.Mesh(new THREE.PlaneGeometry(pool.width, pool.depth), new THREE.ShaderMaterial({
    uniforms: { uTime: timeUniform, uDay: dayUniform },
    vertexShader: vertex(false),
    fragmentShader: `${rippleFunctions}
      void main() {
        float light = ripple(vWorld.xz * 1.3) + .42 * ripple(vWorld.zx * .94);
        gl_FragColor = vec4(.31, .89, .84, light * (.12 + uDay * .32));
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
  }));
  caustics.position.y = pool.bottomY + 0.016;
  caustics.rotation.x = -Math.PI / 2;
  scene.add(caustics);
  return (time, daylight) => {
    timeUniform.value = time;
    dayUniform.value = daylight;
  };
}

export function addPoolBasinColliders(colliders, parent, pool) {
  const { width, depth, bottomY } = pool;
  for (let step = 0; step < 5; step++) {
    const top = -0.28 - step * 0.37;
    const pz = depth / 2 - (step + 0.5) * 0.52;
    addLocalCollider(colliders, parent, 0, pz, 3.65, 0.54, true, top + 0.04, bottomY);
  }
  const ladderX = -width / 2 + 0.59;
  const ladderZ = -depth / 2 + 2.6;
  addLocalCollider(colliders, parent, ladderX, ladderZ, 0.14, 0.80, true, 0.63, -2.14);
  addLocalCollider(colliders, parent, ladderX - 0.42, ladderZ, 0.90, 0.80, true, 0.63, 0);
}

// DEMO Pool opening in the ground
// The shader uses the pool's local X and Z to hide paving directly over the basin.
export function createPoolOpening(pool, root) {
  const halfSize = new THREE.Vector2(pool.width / 2, pool.depth / 2);
  const materials = new Map();
  root.updateWorldMatrix(true, false);
  const worldToPool = root.matrixWorld.clone().invert();
  return {
    local(position, target) { return target.copy(position).applyMatrix4(worldToPool); },
    terrain(material) {
      if (materials.has(material)) return materials.get(material);
      const clipped = material.clone();
      clipped.onBeforeCompile = (shader) => {
        shader.uniforms.campusPoolInverse = { value: worldToPool };
        shader.uniforms.campusPoolHalfSize = { value: halfSize };
        shader.vertexShader = `uniform mat4 campusPoolInverse;
          varying vec2 campusPoolXZ;
          ${shader.vertexShader.replace('#include <project_vertex>', `
            vec4 poolVertex = vec4(transformed, 1.0);
            #ifdef USE_INSTANCING
              poolVertex = instanceMatrix * poolVertex;
            #endif
            campusPoolXZ = (campusPoolInverse * modelMatrix * poolVertex).xz;
            #include <project_vertex>`)}`;
        shader.fragmentShader = `uniform vec2 campusPoolHalfSize;
          varying vec2 campusPoolXZ;
          ${shader.fragmentShader.replace('#include <clipping_planes_fragment>', `
            #include <clipping_planes_fragment>
            if (all(lessThan(abs(campusPoolXZ), campusPoolHalfSize))) discard;`)}`;
      };
      materials.set(material, clipped);
      return clipped;
    },
    syncMaterials() {
      for (const [source, target] of materials) {
        target.color.copy(source.color);
        target.roughness = source.roughness;
        if (source.isMeshPhysicalMaterial) {
          target.clearcoat = source.clearcoat;
          target.specularIntensity = source.specularIntensity;
        }
      }
    }
  };
}

// DEMO Pool basin, steps and ladder
function buildPoolBasin(parent, kit) {
  const { pool } = kit.map;
  const { width, depth, bottomY } = pool;
  const x = 0;
  const z = 0;
  const m = kit.materials;
  const tileTrim = standard('#287b8d');
  const lip = standard('#e5dec0', { map: m.deck.map, roughness: 0.71 });
  floor(parent, m.tile, x, z, width, depth, bottomY, 1.9);
  const deep = -bottomY;
  for (const side of [-1, 1]) {
    const px = x + side * width / 2;
    const pz = z + side * depth / 2;
    box(parent, m.tile, [0.15, deep, depth], [px + side * 0.075, bottomY / 2, z]);
    box(parent, m.tile, [width + 0.3, deep, 0.15], [x, bottomY / 2, pz + side * 0.075]);
    box(parent, lip, [0.36, 0.16, depth + 0.39], [px + side * 0.18, 0.046, z]);
    box(parent, lip, [width + 0.36, 0.16, 0.34], [x, 0.046, pz + side * 0.17]);
    floor(parent, m.deck, px + side * 1.66, z, 3.32, depth + 6.1, 0.021, 2.05);
    floor(parent, m.deck, x, pz + side * 1.525, width, 3.05, 0.021, 2.05);
  }
  for (const offset of [-3.94, 0, 3.94]) floor(parent, tileTrim, x + offset, z, 0.11, depth - 1.8, bottomY + 0.007);
  for (let step = 0; step < 5; step++) {
    const top = -0.28 - step * 0.37;
    const pz = z + depth / 2 - (step + 0.5) * 0.52;
    box(parent, m.tile, [3.63, top - bottomY, 0.52], [x, (bottomY + top) / 2, pz]);
    box(parent, lip, [3.65, 0.045, 0.075], [x, top + 0.017, pz - 0.225]);
  }
  const ladderX = x - width / 2 + 0.59;
  const ladderZ = z - depth / 2 + 2.6;
  for (const pz of [ladderZ - 0.36, ladderZ + 0.36]) {
    const metal = m.steel;
    rod(parent, metal, [ladderX, -2.14, pz], [ladderX, 0.59, pz], 0.038);
    rod(parent, metal, [ladderX, 0.59, pz], [ladderX - 0.84, 0.59, pz], 0.038);
    rod(parent, metal, [ladderX - 0.84, 0.59, pz], [ladderX - 0.84, 0, pz], 0.038);
  }
  for (let rung = 0; rung < 6; rung++) {
    const y = -1.99 + rung * 0.39;
    rod(parent, m.steel, [ladderX, y, ladderZ - 0.36], [ladderX, y, ladderZ + 0.36], 0.029);
  }
  addPoolBasinColliders(kit.colliders, parent, pool);
}

function buildPoolSurroundings(parent, kit) {
  const m = kit.materials;
  kit.building(parent, 'poolHouse', 'pool', {
    doors: [{ x: -2.23, title: 'Pool House', width: 1.38, material: m.blue }],
    windows: [{ x: 0.71, width: 2.41, height: 1.01 }],
    details({ root, width, face }) {
      const slats = Math.floor((width - 0.3) / 0.276);
      for (let slat = 0; slat < slats; slat++) {
        const px = (slat - (slats - 1) / 2) * 0.276;
        box(root, m.blue, [0.045, 2.75, 0.049], [px, 1.41, face + 0.026]);
      }
    }
  });
}

export function buildGroundPool(scene, kit) {
  const m = kit.materials;
  const zone = groupAt(scene, 'Zone D · Central Ground and Swimming Pool', [0, 0, 0]);
  buildGroundDetails(zone, kit);
  kit.building(zone, 'civil', 'civil', {
    title: 'CIVIL BUILDING', subtitle: 'DEPARTMENT OF CIVIL ENGINEERING',
    doors: [{ x: 2.13, title: 'Civil Engineering', width: 2.6, glass: true }],
    windows: [{ x: -4.65, width: 2.55 }, { x: 7.2, width: 2.9 }],
    details: (params) => buildCivilSeatingWall(kit, params)
  });
  kit.building(zone, 'canteen', 'cafe', canteenBuildingOptions(kit));
  kit.building(zone, 'utilityByCanteen', 'utility');
  const pool = kit.map.pool;
  const poolRoot = campusGroup(zone, 'Swimming pool', pool);
  buildPoolBasin(poolRoot, kit);
  buildPoolSurroundings(zone, kit);
  return { poolRoot, updateWater: poolWater(poolRoot, pool) };
}
