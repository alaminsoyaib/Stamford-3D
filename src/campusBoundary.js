const epsilon = 0.000001;

export function landExtent(boundary) {
  if (!boundary.points) return boundary;
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const [x, z] of boundary.points) {
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minZ = Math.min(minZ, z);
    maxZ = Math.max(maxZ, z);
  }
  return { minX, maxX, minZ, maxZ, streetZ: maxZ };
}

export function closestOnEdge(x, z, a, b) {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const length = dx * dx + dz * dz;
  const along = length ? ((x - a[0]) * dx + (z - a[1]) * dz) / length : 0;
  const t = Math.min(1, Math.max(0, along));
  return [a[0] + t * dx, a[1] + t * dz];
}

export function insideLand(boundary, x, z, inset = 0, includeStreet = false) {
  const { points, minX, maxX, minZ, maxZ, streetZ } = boundary;
  if (!points) {
    return x >= minX + inset && x <= maxX - inset
      && z >= minZ + inset && z <= (includeStreet ? streetZ : maxZ) - inset;
  }

  let inside = false;
  for (let index = 0; index < points.length; index++) {
    const a = points[index];
    const b = points[(index + 1) % points.length];
    const [edgeX, edgeZ] = closestOnEdge(x, z, a, b);
    const distanceSquared = (edgeX - x) ** 2 + (edgeZ - z) ** 2;
    if (distanceSquared < epsilon ** 2) return inset === 0;
    if (distanceSquared < inset * inset) return false;
    if ((a[1] > z) !== (b[1] > z) && x < a[0] + (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1])) {
      inside = !inside;
    }
  }
  return inside;
}
