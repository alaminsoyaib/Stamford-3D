export const OCEAN_DRONE_RADIUS = 0.45;
export const SEAFLOOR_Y = -121.55;

export function seafloorHeightAt(x, z) {
  const localY = -z;
  const elevation = Math.sin(x * 0.19) * Math.cos(localY * 0.24) + 0.34 * Math.sin((x + localY) * 0.53);
  return SEAFLOOR_Y + elevation * 0.49;
}

// Three.js Euler('XYZ') 3x3 rotation matrix R = Rx(rx) * Ry(ry) * Rz(rz).
// Accepts a scalar yaw (radians around Y), an [rx, ry, rz] array, or an { x, y, z } Euler object.
function rotationMatrixXYZ(rotation = 0) {
  let rx = 0;
  let ry = 0;
  let rz = 0;
  if (typeof rotation === 'number') {
    ry = rotation;
  } else if (Array.isArray(rotation)) {
    rx = rotation[0] ?? 0;
    ry = rotation[1] ?? 0;
    rz = rotation[2] ?? 0;
  } else if (rotation && typeof rotation === 'object') {
    rx = rotation.x ?? 0;
    ry = rotation.y ?? 0;
    rz = rotation.z ?? 0;
  }
  const c1 = Math.cos(rx);
  const s1 = Math.sin(rx);
  const c2 = Math.cos(ry);
  const s2 = Math.sin(ry);
  const c3 = Math.cos(rz);
  const s3 = Math.sin(rz);
  return {
    r00: c2 * c3,
    r01: -c2 * s3,
    r02: s2,
    r10: c1 * s3 + s1 * s2 * c3,
    r11: c1 * c3 - s1 * s2 * s3,
    r12: -s1 * c2,
    r20: s1 * s3 - c1 * s2 * c3,
    r21: s1 * c3 + c1 * s2 * s3,
    r22: c1 * c2
  };
}

// Create a full-3D-oriented ellipsoid obstacle matching a mesh transformed by T * R(rx, ry, rz) * S(sx, sy, sz).
// Because DodecahedronGeometry(1, 0) vertices lie on the unit sphere |v| = 1, the ellipsoid with semi-axes
// (sx, sy, sz) tightly encloses the rock mesh in all three dimensions, including X/Z tilt.
export function createOceanObstacle([x, y, z], [sx, sy, sz], rotation = 0, options = {}) {
  const rot = rotationMatrixXYZ(rotation);
  return {
    x,
    y,
    z,
    sx,
    sy,
    sz,
    maxS: Math.max(sx, sy, sz),
    preferHorizontal: Boolean(options.preferHorizontal),
    allowTopEscape: Boolean(options.allowTopEscape),
    r00: rot.r00,
    r01: rot.r01,
    r02: rot.r02,
    r10: rot.r10,
    r11: rot.r11,
    r12: rot.r12,
    r20: rot.r20,
    r21: rot.r21,
    r22: rot.r22
  };
}

export function addOceanObstacle(obstacles, position, scale, rotation = 0, options = {}) {
  const record = createOceanObstacle(position, scale, rotation, options);
  obstacles.push(record);
  return record;
}

export function filterNearbyObstacles(obstacles, [cx, cy, cz], reach) {
  const nearby = [];
  for (let i = 0; i < obstacles.length; i++) {
    const o = obstacles[i];
    const maxDist = reach + o.maxS;
    const dx = o.x - cx;
    const dy = o.y - cy;
    const dz = o.z - cz;
    if (dx * dx + dy * dy + dz * dz < maxDist * maxDist) {
      nearby.push(o);
    }
  }
  return nearby;
}

export function addEllipsoidCollider(
  colliders,
  [x, y, z],
  [sx, sy, sz],
  rotation = 0,
  radius = OCEAN_DRONE_RADIUS,
  options = {}
) {
  const rx = sx + radius;
  const ry = sy + radius;
  const rz = sz + radius;
  const rot = rotationMatrixXYZ(rotation);
  const record = {
    x,
    y,
    z,
    rx,
    ry,
    rz,
    maxR: Math.max(rx, ry, rz),
    preferHorizontal: Boolean(options.preferHorizontal),
    allowTopEscape: Boolean(options.allowTopEscape),
    r00: rot.r00,
    r01: rot.r01,
    r02: rot.r02,
    r10: rot.r10,
    r11: rot.r11,
    r12: rot.r12,
    r20: rot.r20,
    r21: rot.r21,
    r22: rot.r22
  };
  colliders.push(record);
  return record;
}

function ellipsoidEval(px, py, pz, c) {
  const dx = px - c.x;
  const dy = py - c.y;
  const dz = pz - c.z;
  if (Math.abs(dx) >= c.maxR || Math.abs(dy) >= c.maxR || Math.abs(dz) >= c.maxR) return null;
  const lx = c.r00 * dx + c.r10 * dy + c.r20 * dz;
  const ly = c.r01 * dx + c.r11 * dy + c.r21 * dz;
  const lz = c.r02 * dx + c.r12 * dy + c.r22 * dz;
  const nx = lx / c.rx;
  const ny = ly / c.ry;
  const nz = lz / c.rz;
  const q = nx * nx + ny * ny + nz * nz;
  if (q >= 1) return null;
  return { q, nx, ny, nz, lx, ly, lz };
}

// Push a point (pos.x, pos.y, pos.z) onto the outside of one 3D-oriented ellipsoid (c.x..c.z, ax, ay, az)
// along its outward surface gradient (preferring sideways escape on tall rock columns and strict world-XZ
// horizontal escape when forceHorizontal is true to eliminate vertical oscillation in stacked columns).
function projectOutOfOrientedEllipsoid(pos, c, ax, ay, az, maxR, forceHorizontal) {
  const dx = pos.x - c.x;
  const dy = pos.y - c.y;
  const dz = pos.z - c.z;
  if (Math.abs(dx) >= maxR || Math.abs(dy) >= maxR || Math.abs(dz) >= maxR) return false;

  const lx = c.r00 * dx + c.r10 * dy + c.r20 * dz;
  const ly = c.r01 * dx + c.r11 * dy + c.r21 * dz;
  const lz = c.r02 * dx + c.r12 * dy + c.r22 * dz;
  const nx = lx / ax;
  const ny = ly / ay;
  const nz = lz / az;
  const q = nx * nx + ny * ny + nz * nz;
  if (q >= 1) return false;

  // Outward gradient of F(l) = (lx/ax)^2 + (ly/ay)^2 + (lz/az)^2 in local space: (nx/ax, ny/ay, nz/az).
  let gx = nx / ax;
  let gy = ny / ay;
  let gz = nz / az;

  // Convert gradient to world space when applying horizontal column preference so tilted rocks still push
  // cleanly sideways in world XZ rather than up/down into adjacent stacked column segments.
  if (forceHorizontal || c.preferHorizontal) {
    let wgx = c.r00 * gx + c.r01 * gy + c.r02 * gz;
    let wgy = c.r10 * gx + c.r11 * gy + c.r12 * gz;
    let wgz = c.r20 * gx + c.r21 * gy + c.r22 * gz;
    const hLen = Math.hypot(wgx, wgz);
    if (forceHorizontal) {
      if (hLen > 1e-6) {
        wgy = 0;
      } else {
        // Directly on the column axis: break symmetry horizontally outward from origin/default +X
        const radLen = Math.hypot(pos.x, pos.z);
        if (radLen > 1e-4) {
          wgx = pos.x / radLen;
          wgz = pos.z / radLen;
        } else {
          wgx = 1;
          wgz = 0;
        }
        wgy = 0;
      }
    } else if (hLen > 1e-5 && !(c.allowTopEscape && wgy > 0)) {
      wgy *= 0.12;
    }
    gx = c.r00 * wgx + c.r10 * wgy + c.r20 * wgz;
    gy = c.r01 * wgx + c.r11 * wgy + c.r21 * wgz;
    gz = c.r02 * wgx + c.r12 * wgy + c.r22 * wgz;
  }

  const targetQ = 1.0005;
  const gLen = Math.hypot(gx, gy, gz);
  let nlx;
  let nly;
  let nlz;
  if (gLen < 1e-7) {
    // Point is dead-center inside the ellipsoid: escape along shortest safe axis.
    if (forceHorizontal || c.preferHorizontal || ay >= Math.max(ax, az)) {
      const rem = Math.max(0.01, targetQ - ny * ny);
      if (ax <= az) {
        nlx = ax * Math.sqrt(rem);
        nly = ly;
        nlz = lz;
      } else {
        nlx = lx;
        nly = ly;
        nlz = az * Math.sqrt(rem);
      }
    } else {
      const rem = Math.max(0.01, targetQ - nx * nx - nz * nz);
      nlx = lx;
      nly = ay * Math.sqrt(rem);
      nlz = lz;
    }
  } else {
    const ux = gx / ax;
    const uy = gy / ay;
    const uz = gz / az;
    const A = ux * ux + uy * uy + uz * uz;
    const B = 2 * (nx * ux + ny * uy + nz * uz);
    const C = q - targetQ;
    const disc = Math.max(0, B * B - 4 * A * C);
    const t = (-B + Math.sqrt(disc)) / (2 * A);
    nlx = lx + t * gx;
    nly = ly + t * gy;
    nlz = lz + t * gz;
  }

  pos.x = c.x + c.r00 * nlx + c.r01 * nly + c.r02 * nlz;
  pos.y = c.y + c.r10 * nlx + c.r11 * nly + c.r12 * nlz;
  pos.z = c.z + c.r20 * nlx + c.r21 * nly + c.r22 * nlz;
  return true;
}

export function insideOceanCollider(px, py, pz, colliders) {
  for (let i = 0; i < colliders.length; i++) {
    const evalResult = ellipsoidEval(px, py, pz, colliders[i]);
    if (evalResult && evalResult.q < 1 - 1e-4) return true;
  }
  return false;
}

export function insideAnyObstacle(px, py, pz, obstacles, margin = 0, marginY = margin) {
  for (let i = 0; i < obstacles.length; i++) {
    const o = obstacles[i];
    const ax = o.sx + margin;
    const ay = o.sy + marginY;
    const az = o.sz + margin;
    const maxR = Math.max(ax, ay, az);
    const dx = px - o.x;
    const dy = py - o.y;
    const dz = pz - o.z;
    if (Math.abs(dx) >= maxR || Math.abs(dy) >= maxR || Math.abs(dz) >= maxR) continue;
    const lx = o.r00 * dx + o.r10 * dy + o.r20 * dz;
    const ly = o.r01 * dx + o.r11 * dy + o.r21 * dz;
    const lz = o.r02 * dx + o.r12 * dy + o.r22 * dz;
    const nx = lx / ax;
    const ny = ly / ay;
    const nz = lz / az;
    if (nx * nx + ny * ny + nz * nz < 1 - 1e-4) return true;
  }
  return false;
}

export function minNormalizedObstacleDistance(px, py, pz, obstacles, margin = 0, marginY = margin) {
  let minDist = Infinity;
  for (let i = 0; i < obstacles.length; i++) {
    const o = obstacles[i];
    const ax = o.sx + margin;
    const ay = o.sy + marginY;
    const az = o.sz + margin;
    const dx = px - o.x;
    const dy = py - o.y;
    const dz = pz - o.z;
    const lx = o.r00 * dx + o.r10 * dy + o.r20 * dz;
    const ly = o.r01 * dx + o.r11 * dy + o.r21 * dz;
    const lz = o.r02 * dx + o.r12 * dy + o.r22 * dz;
    const n = Math.hypot(lx / ax, ly / ay, lz / az);
    if (n < minDist) minDist = n;
  }
  return minDist;
}

const droneProbe = { x: 0, y: 0, z: 0 };

export function resolveOceanMove(position, dx, dy, dz, colliders, {
  limit = 55,
  maxDepth = 120,
  radius = OCEAN_DRONE_RADIUS
} = {}) {
  const dist = Math.hypot(dx, dy, dz);
  const steps = Math.max(1, Math.ceil(dist / 0.25));
  const stepX = dx / steps;
  const stepY = dy / steps;
  const stepZ = dz / steps;

  droneProbe.x = position.x;
  droneProbe.y = position.y;
  droneProbe.z = position.z;
  for (let step = 0; step < steps; step++) {
    droneProbe.x += stepX;
    droneProbe.y += stepY;
    droneProbe.z += stepZ;

    for (let pass = 0; pass < 8; pass++) {
      let pushed = false;
      const forceHorizontal = pass >= 4;
      for (let i = 0; i < colliders.length; i++) {
        const c = colliders[i];
        if (projectOutOfOrientedEllipsoid(droneProbe, c, c.rx, c.ry, c.rz, c.maxR, forceHorizontal)) {
          pushed = true;
        }
      }
      const minY = Math.max(-maxDepth, seafloorHeightAt(droneProbe.x, droneProbe.z) + radius);
      if (droneProbe.y < minY) {
        droneProbe.y = minY;
        pushed = true;
      } else if (droneProbe.y > 0) {
        droneProbe.y = 0;
        pushed = true;
      }
      if (!pushed) break;
    }

    droneProbe.x = Math.max(-limit, Math.min(limit, droneProbe.x));
    droneProbe.z = Math.max(-limit, Math.min(limit, droneProbe.z));
    const minY = Math.max(-maxDepth, seafloorHeightAt(droneProbe.x, droneProbe.z) + radius);
    droneProbe.y = Math.max(minY, Math.min(0, droneProbe.y));

    position.x = droneProbe.x;
    position.y = droneProbe.y;
    position.z = droneProbe.z;
  }
}

function resolveCreatureObstaclesCore(
  pos,
  obstacles,
  margin,
  marginY,
  limit,
  maxDepth,
  surfaceClearance,
  seafloorClearance,
  maxPasses
) {
  const maxHoriz = Math.max(1, limit - margin);
  const maxY = -surfaceClearance;

  for (let pass = 0; pass < maxPasses; pass++) {
    let pushed = false;
    const forceHorizontal = pass >= 4;
    let sumX = 0;
    let sumZ = 0;
    let hits = 0;
    for (let i = 0; i < obstacles.length; i++) {
      const o = obstacles[i];
      const ax = o.sx + margin;
      const ay = o.sy + marginY;
      const az = o.sz + margin;
      const maxR = Math.max(ax, ay, az);
      const beforeX = pos.x;
      const beforeZ = pos.z;
      if (projectOutOfOrientedEllipsoid(pos, o, ax, ay, az, maxR, forceHorizontal)) {
        pushed = true;
        hits++;
        sumX += pos.x - beforeX;
        sumZ += pos.z - beforeZ;
      }
    }
    // If squeezed in a narrow pinch between 2+ overlapping columns, accelerate along the net escape vector
    // (where opposing pinch axes cancel out and the open-water direction reinforces).
    if (hits >= 2 && pass >= 2) {
      const netLen = Math.hypot(sumX, sumZ);
      if (netLen > 1e-5) {
        const boost = Math.min(0.6, 0.15 + pass * 0.04);
        pos.x += (sumX / netLen) * boost;
        pos.z += (sumZ / netLen) * boost;
      }
    }

    const minY = Math.max(-maxDepth + 0.5, seafloorHeightAt(pos.x, pos.z) + seafloorClearance);
    if (pos.y < minY) {
      pos.y = minY;
      pushed = true;
    } else if (pos.y > maxY) {
      pos.y = maxY;
      pushed = true;
    }
    if (pos.x < -maxHoriz) pos.x = -maxHoriz;
    else if (pos.x > maxHoriz) pos.x = maxHoriz;
    if (pos.z < -maxHoriz) pos.z = -maxHoriz;
    else if (pos.z > maxHoriz) pos.z = maxHoriz;

    if (!pushed) break;
  }
  return pos;
}

// Hard multi-pass depenetration guarantee for underwater fauna: resolves a creature's world position
// strictly outside every 3D-oriented rock/coral/vent obstacle and inside valid water bounds.
export function resolveCreatureObstacles(pos, obstacles, margin = 0, {
  marginY = margin,
  limit = 55,
  maxDepth = 120,
  surfaceClearance = Math.max(0.5, marginY + 0.35),
  seafloorClearance = Math.max(0.8, marginY + 0.5),
  maxPasses = 24
} = {}) {
  return resolveCreatureObstaclesCore(
    pos, obstacles, margin, marginY, limit, maxDepth, surfaceClearance, seafloorClearance, maxPasses
  );
}

// Smooth obstacle-avoiding swim step for marine fauna (fish, sea turtles, manta rays, anglerfish).
// Combines lookahead tangential steering (preserving side continuity around rock columns so creatures
// curve naturally without snapping through pillars) with substepped hard depenetration so no creature
// can ever penetrate a rock, coral, vent, seafloor, or water surface.
export function stepCreatureAroundObstacles(pos, target, obstacles, state, {
  margin = 1.0,
  marginY = margin,
  lookahead = Math.max(2.2, margin * 0.9),
  followRate = 4.0,
  maxSpeed = 8.0,
  dt = 1 / 60,
  reset = false,
  limit = 55,
  maxDepth = 120,
  surfaceClearance = Math.max(0.5, marginY + 0.35),
  seafloorClearance = Math.max(0.8, marginY + 0.5)
} = {}) {
  if (reset) {
    pos.x = target.x;
    pos.y = target.y;
    pos.z = target.z;
    // Start comfortably buffered away from rock surfaces, then guarantee strict hard clearance.
    resolveCreatureObstaclesCore(
      pos, obstacles, margin + lookahead * 0.35, marginY + lookahead * 0.2,
      limit, maxDepth, surfaceClearance, seafloorClearance, 24
    );
    resolveCreatureObstaclesCore(
      pos, obstacles, margin, marginY,
      limit, maxDepth, surfaceClearance, seafloorClearance, 24
    );
    return pos;
  }

  const alpha = 1 - Math.exp(-followRate * dt);
  let sx = (target.x - pos.x) * alpha;
  let sy = (target.y - pos.y) * alpha;
  let sz = (target.z - pos.z) * alpha;

  const maxStep = Math.max(0.01, maxSpeed * dt);
  const rawLen = Math.hypot(sx, sy, sz);
  if (rawLen > maxStep) {
    const k = maxStep / rawLen;
    sx *= k;
    sy *= k;
    sz *= k;
  }

  // Heading unit vector in XZ corresponding to Three.js yaw (nose along local +X).
  const yaw = state?.yaw ?? 0;
  const hx = Math.cos(yaw);
  const hz = -Math.sin(yaw);
  const lookY = lookahead * 0.65;

  // Soft lookahead deflection: steer smoothly around approaching obstacles along a consistent tangent.
  for (let i = 0; i < obstacles.length; i++) {
    const o = obstacles[i];
    const axSoft = o.sx + margin + lookahead;
    const aySoft = o.sy + marginY + lookY;
    const azSoft = o.sz + margin + lookahead;
    const maxSoftR = Math.max(axSoft, aySoft, azSoft);

    const dx = pos.x - o.x;
    const dy = pos.y - o.y;
    const dz = pos.z - o.z;
    if (Math.abs(dx) >= maxSoftR || Math.abs(dy) >= maxSoftR || Math.abs(dz) >= maxSoftR) continue;

    const lx = o.r00 * dx + o.r10 * dy + o.r20 * dz;
    const ly = o.r01 * dx + o.r11 * dy + o.r21 * dz;
    const lz = o.r02 * dx + o.r12 * dy + o.r22 * dz;

    const qSoft = (lx / axSoft) ** 2 + (ly / aySoft) ** 2 + (lz / azSoft) ** 2;
    if (qSoft >= 1) continue;

    const ax = o.sx + margin;
    const ay = o.sy + marginY;
    const az = o.sz + margin;
    const qHard = (lx / ax) ** 2 + (ly / ay) ** 2 + (lz / az) ** 2;

    // Smoothly ramps from 0 at outer soft boundary to 1 at hard surface regardless of aspect ratio.
    const dHard = Math.max(0, Math.sqrt(qHard) - 1);
    const dSoft = Math.max(0, 1 - Math.sqrt(qSoft));
    const w = dSoft / (dHard + dSoft + 1e-6);
    const smooth = w * w * (3 - 2 * w);

    // Outward ellipsoid surface normal in world space.
    const lgx = lx / (ax * ax);
    const lgy = ly / (ay * ay);
    const lgz = lz / (az * az);
    let wnx = o.r00 * lgx + o.r01 * lgy + o.r02 * lgz;
    let wny = o.r10 * lgx + o.r11 * lgy + o.r12 * lgz;
    let wnz = o.r20 * lgx + o.r21 * lgy + o.r22 * lgz;
    if (o.preferHorizontal && !(o.allowTopEscape && wny > 0) && Math.hypot(wnx, wnz) > 1e-4) {
      wny *= 0.15;
    }
    const wnLen = Math.hypot(wnx, wny, wnz);
    if (wnLen < 1e-6) continue;
    wnx /= wnLen;
    wny /= wnLen;
    wnz /= wnLen;

    const inward = -(sx * wnx + sy * wny + sz * wnz);
    if (inward > 0) {
      // Remove inward approach component and redirect smoothly along the side the creature is already heading.
      const cancel = Math.min(1, smooth * 1.6);
      sx += wnx * inward * cancel;
      sy += wny * inward * cancel;
      sz += wnz * inward * cancel;

      const hNormLen = Math.hypot(wnx, wnz);
      if (hNormLen > 0.08) {
        const tx = -wnz / hNormLen;
        const tz = wnx / hNormLen;
        const hDot = tx * hx + tz * hz;
        const tDot = tx * (target.x - pos.x) + tz * (target.z - pos.z);
        const sideSign = (Math.abs(hDot) > 0.15 ? hDot : tDot) >= 0 ? 1 : -1;
        const bypass = inward * smooth * 0.95;
        sx += tx * sideSign * bypass;
        sz += tz * sideSign * bypass;
      }
    }

    if (w > 0.35) {
      const cushion = ((w - 0.35) / 0.65) ** 2 * maxStep * 0.45;
      sx += wnx * cushion;
      sy += wny * cushion;
      sz += wnz * cushion;
    }
  }

  // Keep seafloor/surface gentle cushion in the steered step too.
  const minFloorY = Math.max(-maxDepth + 0.5, seafloorHeightAt(pos.x + sx, pos.z + sz) + seafloorClearance);
  if (pos.y + sy < minFloorY + 1.0 && sy < 0) {
    const floorW = Math.min(1, Math.max(0, 1 - (pos.y - minFloorY)));
    sy *= 1 - floorW * 0.8;
  }

  const steeredLen = Math.hypot(sx, sy, sz);
  if (steeredLen > maxStep) {
    const k = maxStep / steeredLen;
    sx *= k;
    sy *= k;
    sz *= k;
  }

  // Substepped advance + hard projection guarantees zero tunneling and zero overlap.
  const moveDist = Math.hypot(sx, sy, sz);
  const substeps = Math.max(1, Math.min(8, Math.ceil(moveDist / 0.45)));
  const dsx = sx / substeps;
  const dsy = sy / substeps;
  const dsz = sz / substeps;
  for (let s = 0; s < substeps; s++) {
    pos.x += dsx;
    pos.y += dsy;
    pos.z += dsz;
    resolveCreatureObstaclesCore(
      pos, obstacles, margin, marginY,
      limit, maxDepth, surfaceClearance, seafloorClearance, 24
    );
  }
  return pos;
}
