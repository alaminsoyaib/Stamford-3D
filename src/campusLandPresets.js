import { landArea, landCorners } from './campusBoundary.js';

// Compact Siddeswari Road campus perimeter relative to the Main Entry Gate [x: -3, z: 32, yaw: 0].
// Forms the tight L-corner directly behind the Open Guard Shelter, Guard Room, and Guardian Room (-5.45 m)
// and closes cleanly past the gate-side planting bed and tiled platform (+24.5 m).
const gateRelativeOutline = [
  [-13.551, -122.0758],
  [58.2345, -114.3091],
  [66.0, -11.5],
  [36.5, -10.0],
  [24.5, -10.0],
  [24.5, 0.0],
  [-5.45, 0.0],
  [-5.45, -12.8],
  [-13.0, -8.2],
  [-43.0, -8.2],
  [-51.5, -21.5],
  [-48.2811, -40.7687],
  [-62.7838, -44.0984]
];
const baseArea = landArea(gateRelativeOutline);

function placeSurvey(gate, scaleFactor = 1, slideX = 0) {
  const yaw = (gate.yaw ?? 0) * Math.PI / 180;
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  return gateRelativeOutline.map(([rx, rz]) => {
    const dx = (rx + slideX) * scaleFactor;
    const dz = rz * scaleFactor;
    return [
      Number((gate.x + dx * cos + dz * sin).toFixed(4)),
      Number((gate.z - dx * sin + dz * cos).toFixed(4))
    ];
  });
}

export const stamfordLandOutline = placeSurvey({ x: -3, z: 32 }, 1, 0);

export function fitStamfordSurvey(boundary, gate, score) {
  const initialScale = Math.sqrt(landArea(landCorners(boundary)) / baseArea) || 1;
  const clampedScale = Math.min(1.4, Math.max(0.85, initialScale));
  const preferredSlides = [0, -1.5, 1.5, -3, 3, -5, 5];
  let best = placeSurvey(gate, clampedScale, 0);
  let bestScore = -Infinity;
  for (const factor of [1, 1.05, 1.1, 1.15, 1.2, 1.3, 1.4]) {
    for (const offset of [0, -1.5, 1.5, -3, 3]) {
      const alignment = { ...gate, yaw: (gate.yaw ?? 0) + offset };
      for (const slide of preferredSlides) {
        const points = placeSurvey(alignment, clampedScale * factor, slide);
        const rank = score({ points });
        if (rank === Infinity) return points;
        if (rank > bestScore) {
          best = points;
          bestScore = rank;
        }
      }
    }
  }
  return best;
}
