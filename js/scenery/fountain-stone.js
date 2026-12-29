// The stone of the round fountain: a moulded basin on two steps, a baluster and an upper bowl. The
// water is in fountain-water.js.

import { placeAt } from '../picture/shapes.js';
import { waves } from '../town/unevenness.js';

const T = THREE;
const STONE = '#b8ad97';
// Each part as [radius, height] from the bottom up or from the top down, turned round the middle.
const LOWER_STEP = [
  [0, 0.13],
  [1.78, 0.13],
  [1.8, 0.115],
  [1.8, -0.3],
];
const UPPER_STEP = [
  [1.2, 0.25],
  [1.52, 0.25],
  [1.54, 0.235],
  [1.54, 0.12],
];
const BASIN = [
  [1.02, 0.56],
  [1.05, 0.7],
  [1.1, 0.735],
  [1.21, 0.735],
  [1.255, 0.71],
  [1.265, 0.67],
  [1.24, 0.635],
  [1.19, 0.62],
  [1.215, 0.56],
  [1.2, 0.47],
  [1.12, 0.37],
  [1.06, 0.32],
  [1.1, 0.29],
  [1.16, 0.28],
  [1.17, 0.24],
];
const BALUSTER = [
  [0.0, 0.6],
  [0.3, 0.6],
  [0.31, 0.66],
  [0.26, 0.7],
  [0.17, 0.75],
  [0.145, 0.84],
  [0.175, 0.95],
  [0.205, 1.02],
  [0.19, 1.09],
  [0.14, 1.13],
  [0.16, 1.17],
  [0.22, 1.19],
];
const BOWL = [
  [0.1, 1.345],
  [0.4, 1.355],
  [0.55, 1.425],
  [0.585, 1.44],
  [0.62, 1.425],
  [0.625, 1.39],
  [0.58, 1.35],
  [0.5, 1.28],
  [0.34, 1.215],
  [0.2, 1.18],
];
const JET = [
  [0.1, 1.35],
  [0.075, 1.45],
  [0.07, 1.56],
  [0.105, 1.62],
  [0.12, 1.67],
  [0.085, 1.72],
  [0.0, 1.735],
];

/** "isDownwards": the list goes from the top to the bottom and has to be turned round. */
function addTurned(shapes, outline, sides, isDownwards = false) {
  const points = outline.map(([radius, height]) => new T.Vector2(radius, height));
  if (isDownwards) {
    points.reverse();
  }

  shapes.add(new T.LatheGeometry(points, sides), STONE);
}

/** How wet the stone is at a place, from 0 to 1. "underJet" is 1 where a jet of the bowl lands. */
function wetnessAt(radius, y, underJet, unevenness) {
  if (radius < 1.13 && y < 0.735 && y > 0.5) {
    return 1; // in the water of the basin
  }

  if (radius < 0.3 && y < 1.2) {
    return 0.55; // the baluster
  }

  if (radius > 0.28 && radius < 0.63 && y > 1.15 && y < 1.4) {
    return 0.35 + 0.5 * underJet; // under the bowl
  }

  if (radius > 1 && radius < 1.27 && y < 0.72) {
    return 0.15 + 0.55 * underJet * unevenness; // the outside of the basin
  }

  return 0;
}

/** Slime where the water stands and runs, soot under the rims and dirt near the ground. */
function addDirt(shapes) {
  const { colors, normals, positions } = shapes;
  for (let i = 0; i < positions.length; i += 3) {
    const [x, y, z] = [positions[i], positions[i + 1], positions[i + 2]];
    const angle = Math.atan2(z, x);
    const unevenness = waves(angle * 3 + 20, y * 5);
    const nearJets = [0, 1, 2, 3].map((n) => Math.cos(angle - 0.4 - (n * Math.PI) / 2));
    const underJet = Math.max(...nearJets) ** 24;
    const wetness = wetnessAt(Math.hypot(x, z), y, underJet, unevenness);
    const isUnderside = normals[i + 1] < -0.2;
    const dirt = (y < 0.3 ? 0.32 * unevenness : 0) + (isUnderside ? 0.3 : 0) + 0.12 * unevenness;
    const light = 1 - Math.min(0.6, dirt + wetness * 0.45);
    colors[i] *= light * (1 - 0.28 * wetness);
    colors[i + 1] *= light * (1 - 0.1 * wetness);
    colors[i + 2] *= light * (1 - 0.3 * wetness);
  }
}

/** The gaps between the blocks of the steps. */
function addJoints(shapes) {
  for (const { count, height, radius, y } of [
    { radius: 1.8, y: 0 + 0.02, height: 0.225, count: 14 },
    { radius: 1.54, y: 0.19, height: 0.125, count: 12 },
  ]) {
    for (let i = 0; i < count; i++) {
      const angle = ((i + 0.5) / count) * Math.PI * 2;
      const x = Math.cos(angle) * (radius - 0.06);
      const z = Math.sin(angle) * (radius - 0.06);
      shapes.box(x, y, z, 0.13, height, 0.006, '#6d6455', -angle);
    }
  }
}

function fountain(shapes) {
  shapes.madeOf('stone');
  addTurned(shapes, LOWER_STEP, 40, true);
  addTurned(shapes, UPPER_STEP, 40, true);
  addTurned(shapes, BASIN, 40, true);
  addTurned(shapes, BALUSTER, 24, true);
  addTurned(shapes, BOWL, 36, true);
  addTurned(shapes, JET, 18);
  addDirt(shapes);
  addJoints(shapes);
  shapes.madeOf();
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2 + 0.4;
    const place = placeAt(Math.cos(angle) * 0.61, 1.4, Math.sin(angle) * 0.61);
    shapes.add(new T.SphereGeometry(0.05, 10, 8), '#a89d86', place); // the mouths of the jets
  }
}

export { fountain };
