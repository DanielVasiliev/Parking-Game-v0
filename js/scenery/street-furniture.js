// Small things that stand in the street: pots, cafe tables, crates, bicycles, benches and so on.
// Each function builds one thing around its own middle, with the front to the north (-z). "prop"
// is its line in js/town/town.js.

import { anyOf } from '../numbers.js';
import { modelParts } from '../picture/cars/car-files.js';
import { placeAt } from '../picture/shapes.js';
import { aperitif, bottle, layTable, chair as makeChair, table as makeTable } from './furniture.js';

const T = THREE;
const SIDES = [-1, 1];
const CRATE_WOOD = '#a8834f';
const BENCH_WOOD = '#7d5a36';
const BENCH_IRON = '#2f302c';
const PARASOL_WOOD = '#8a6a48';
const BIN = '#77807a';
const BASIN_IRON = '#4a5049';
const STONE = '#b7ab93';

/** A clay pot with a plant, some with flowers. */
function pot(shapes, { leaves, townDice: random }) {
  shapes
    .madeOf('stone')
    .add(new T.CylinderGeometry(0.24, 0.17, 0.42, 14), '#b0623f', placeAt(0, 0.21, 0))
    .add(new T.CylinderGeometry(0.255, 0.25, 0.06, 14), '#b86a46', placeAt(0, 0.4, 0))
    .madeOf();
  const hasFlowers = random() < 0.4;
  for (let i = 0; i < 15; i++) {
    leaves.add(
      (random() - 0.5) * 0.36,
      0.52 + random() * 0.5,
      (random() - 0.5) * 0.36,
      0.15 + random() * 0.09,
      anyOf(['#5f8f4e', '#6f9d58', '#507d44'], random),
      'broad',
      3,
    );
  }

  for (let i = 0; hasFlowers && i < 7; i++) {
    leaves.add(
      (random() - 0.5) * 0.44,
      0.7 + random() * 0.42,
      (random() - 0.5) * 0.44,
      0.08,
      '#d8505a',
      'bloom',
      2,
    );
  }
}

/**
 * A table of a cafe or trattoria. With "toast" there is wine on ice on it, "cloth" is the color of
 * the tablecloth, and "local" ones have no parasol.
 */
function table(shapes, { conditions, prop }) {
  makeTable(shapes, 0, 0, prop.cloth || null, 0.74);
  if (prop.toast) {
    aperitif(shapes);
  } else if (prop.cloth) {
    layTable(shapes, 0, 0);
  } else {
    shapes
      .disc(-0.12, 0.765, 0.05, 0.055, 0.012, '#f2ede0', 'y', 10)
      .disc(-0.12, 0.79, 0.05, 0.032, 0.05, '#f2ede0', 'y', 8)
      .disc(0.16, 0.79, -0.1, 0.03, 0.1, '#c9863a', 'y', 8);
  }

  const isDry = !conditions.isSnowy && !conditions.isWet;
  const isInTheWay = prop.toast && isDry; // glasses meet where the pole would be
  if (!isInTheWay && !prop.local) {
    addParasol(shapes, conditions.isSnowy ? '#eef0ee' : '#e9dcbb');
  }
}

/** Four sides, each with a short hanging edge. */
function addParasol(shapes, color) {
  const RADIUS = 1.18;
  const EDGE = 2.2;
  const TOP = 2.62;
  shapes.disc(0, 1.35, 0, 0.024, 2.5, PARASOL_WOOD, 'y', 8).madeOf('cloth');
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2;
    const cornerAt = (x, z, y = EDGE) => [
      x * Math.cos(angle) - z * Math.sin(angle),
      y,
      x * Math.sin(angle) + z * Math.cos(angle),
    ];
    const left = cornerAt(-RADIUS, -RADIUS);
    const right = cornerAt(RADIUS, -RADIUS);
    const leftHem = cornerAt(-RADIUS, -RADIUS, EDGE - 0.13);
    const rightHem = cornerAt(RADIUS, -RADIUS, EDGE - 0.13);
    const upper = [[0, TOP, 0], right, left, left, right, rightHem, left, rightHem, leftHem];
    const cloth = new T.BufferGeometry();
    const points = [...upper, ...undersideOf(upper)].flat();
    cloth.setAttribute('position', new T.Float32BufferAttribute(points, 3));
    cloth.computeVertexNormals();
    shapes.add(cloth, color);

    const outwards = angle + Math.PI / 4;
    const slope = Math.atan2(TOP - EDGE, RADIUS * 1.414);
    const rib = new T.Matrix4()
      .makeRotationFromEuler(new T.Euler(slope, outwards, 0, 'YXZ'))
      .setPosition(
        Math.sin(outwards) * RADIUS * 0.7,
        (TOP + EDGE) / 2 - 0.05,
        Math.cos(outwards) * RADIUS * 0.7,
      );
    shapes.add(new T.BoxGeometry(0.018, 0.018, RADIUS * 1.38), PARASOL_WOOD, rib);
  }

  shapes.madeOf().disc(0, 2.66, 0, 0.035, 0.09, PARASOL_WOOD, 'y', 8);
}

/** The same triangles seen from below, 12 mm lower. */
const undersideOf = (points) =>
  points.map((_, i) => {
    const [x, y, z] = points[i - (i % 3) + [0, 2, 1][i % 3]];
    return [x, y - 0.012, z];
  });

function chair(shapes) {
  makeChair(shapes, 0, 0, 0, '#84592f');
}

/** A crate of fruit, "bottles" or "plants" in the color "fill". */
function crate(shapes, { isEmpty, leaves, prop, townDice: random }) {
  shapes.box(0, 0.1, 0, 0.58, 0.03, 0.42, '#8a6a42');
  for (const side of SIDES) {
    for (const y of [0.12, 0.24]) {
      shapes
        .box(0, y, side * 0.2, 0.6, 0.09, 0.02, CRATE_WOOD)
        .box(side * 0.29, y, 0, 0.02, 0.09, 0.42, CRATE_WOOD);
    }
  }

  for (let i = isEmpty ? 7 : 0; i < 12; i++) {
    const x = ((i % 4) - 1.5) * 0.13;
    const z = (Math.floor(i / 4) - 1) * 0.12;
    if (prop.bottles) {
      bottle(shapes, x, 0.12, z, i % 3 ? prop.fill : '#3a4f2c', 0.3);
    } else if (prop.plant) {
      const picture = i % 2 ? 'posy' : 'bloom';
      leaves.add(x, 0.33 + random() * 0.05, z, 0.1, '#6d8a52', 'broad', 2);
      leaves.add(x + 0.02, 0.42 + random() * 0.1, z, 0.06 + random() * 0.03, prop.fill, picture, 2);
    } else {
      shapes.ball(x, 0.29 + random() * 0.03, z, 0.065, prop.fill);
    }
  }
}

/** A folding blackboard with the menu. */
function board(shapes) {
  for (const side of SIDES) {
    const tilt = -side * 0.28;
    shapes
      .add(new T.BoxGeometry(0.52, 0.86, 0.025), '#6b4a2e', placeAt(0, 0.43, side * 0.13, tilt))
      .add(new T.BoxGeometry(0.44, 0.7, 0.03), '#262a28', placeAt(0, 0.46, side * 0.132, tilt));
    for (let i = 0; i < 5; i++) {
      const line = new T.BoxGeometry(0.2 + ((i * 7) % 3) * 0.06, 0.018, 0.034);
      const place = placeAt(-0.03, 0.68 - i * 0.1, side * (0.066 + i * 0.03), tilt);
      shapes.add(line, '#cfcab8', place);
    }
  }
}

function bicycle(shapes, { prop }) {
  const CHROME = '#a8a8a2';
  const GRIP = '#2a211c';
  for (const z of [-0.54, 0.54]) {
    const tyre = new T.TorusGeometry(0.32, 0.017, 6, 24);
    shapes.add(tyre, '#201e1c', placeAt(0, 0.34, z, 0, Math.PI / 2));
    for (let i = 0; i < 6; i++) {
      const spokes = new T.BoxGeometry(0.005, 0.62, 0.005);
      shapes.add(spokes, CHROME, placeAt(0, 0.34, z, (i * Math.PI) / 6));
    }

    shapes.disc(0, 0.34, z, 0.03, 0.08, '#8f8f88', 'x', 8);
  }

  // the frame, as [height, z] of both ends of each tube
  for (const [[y0, z0], [y1, z1]] of [
    [
      [0.34, -0.54],
      [0.9, -0.38],
    ],
    [
      [0.86, -0.4],
      [0.32, 0.06],
    ],
    [
      [0.82, -0.38],
      [0.82, 0.22],
    ],
    [
      [0.32, 0.06],
      [0.92, 0.26],
    ],
    [
      [0.34, 0.54],
      [0.32, 0.06],
    ],
    [
      [0.34, 0.54],
      [0.82, 0.22],
    ],
  ]) {
    const tube = new T.CylinderGeometry(0.016, 0.016, Math.hypot(y1 - y0, z1 - z0), 6);
    const tilt = Math.atan2(z1 - z0, y1 - y0);
    shapes.add(tube, prop.paint, placeAt(0, (y0 + y1) / 2, (z0 + z1) / 2, tilt));
  }

  shapes
    .box(0, 0.96, 0.27, 0.15, 0.06, 0.25, '#4a2c1c')
    .box(0, 0.98, -0.38, 0.5, 0.025, 0.025, CHROME)
    .box(0.24, 0.98, -0.32, 0.03, 0.03, 0.12, GRIP)
    .box(-0.24, 0.98, -0.32, 0.03, 0.03, 0.12, GRIP)
    .disc(0.04, 0.32, 0.06, 0.09, 0.02, '#77766f', 'x', 12);
}

function bench(shapes) {
  for (let i = 0; i < 3; i++) {
    shapes
      .box(0, 0.45, -0.14 + i * 0.13, 1.5, 0.035, 0.11, BENCH_WOOD)
      .box(0, 0.62 + i * 0.13, 0.2 + i * 0.02, 1.5, 0.1, 0.03, BENCH_WOOD);
  }

  for (const x of [-0.6, 0.6]) {
    shapes
      .box(x, 0.22, -0.12, 0.05, 0.44, 0.05, BENCH_IRON)
      .box(x, 0.45, 0.2, 0.05, 0.9, 0.05, BENCH_IRON);
  }
}

function bin(shapes) {
  shapes
    .add(new T.CylinderGeometry(0.2, 0.16, 0.66, 12), BIN, placeAt(0, 0.35, 0))
    .disc(0, 0.69, 0, 0.215, 0.04, '#8d958e', 'y', 12)
    .disc(0, 0.74, 0, 0.03, 0.06, '#5d645f', 'y', 6);
}

/** A cast iron drinking fountain with a stone to stand a bucket on. */
function basin(shapes) {
  const cap = new T.SphereGeometry(0.16, 12, 6, 0, 6.3, 0, 1.6);
  const spout = new T.CylinderGeometry(0.018, 0.018, 0.2, 6);
  shapes
    .disc(0, 0.5, 0, 0.17, 1, BASIN_IRON, 'y', 12)
    .disc(0, 1.03, 0, 0.2, 0.06, BASIN_IRON, 'y', 12)
    .add(cap, BASIN_IRON, placeAt(0, 1.05, 0))
    .add(spout, '#8d8264', placeAt(0, 0.84, 0.24, 1.2))
    .disc(0, 0.02, 0.3, 0.24, 0.06, '#a0957f', 'y', 14)
    .disc(0, 0.055, 0.3, 0.15, 0.01, '#4b5a5c', 'y', 12);
}

function cat(shapes, { prop }) {
  const fur = prop.paint || '#4a4640';
  shapes
    .ball(0, 0.1, 0.02, 0.12, fur, [0.9, 0.8, 1.6], 2)
    .ball(0, 0.16, -0.2, 0.068, fur, [1, 1, 1], 2);
  for (const side of SIDES) {
    shapes
      .add(new T.ConeGeometry(0.022, 0.05, 4), fur, placeAt(side * 0.035, 0.235, -0.2))
      .ball(side * 0.05, 0.035, -0.15, 0.03, fur, [1, 0.8, 2.4], 2);
  }

  shapes.ball(0.1, 0.035, 0.17, 0.022, fur, [1.2, 1, 5], 2);
}

function bollard(shapes) {
  shapes
    .madeOf('stone')
    .disc(0, 0.4, 0, 0.13, 0.8, STONE, 'y', 12)
    .add(new T.SphereGeometry(0.14, 12, 8), STONE, placeAt(0, 0.82, 0));
}

/** "level" is how simple it may be: 0 near by, more for those that drive past far away. */
function scooter(shapes, { prop }, level = 0) {
  const model = modelParts('scooter', level);
  if (model) {
    shapes.join(model.paint, prop.paint).join(model.rest);
    return;
  }

  const TYRE = '#18181a';
  shapes
    .disc(0, 0.2, -0.6, 0.2, 0.09, TYRE, 'x')
    .disc(0, 0.2, 0.55, 0.2, 0.1, TYRE, 'x')
    .box(0, 0.3, 0, 0.3, 0.06, 0.75, prop.paint)
    .box(0, 0.6, -0.42, 0.42, 0.62, 0.05, prop.paint)
    .box(0, 0.48, 0.5, 0.4, 0.4, 0.62, prop.paint)
    .box(0, 0.74, 0.42, 0.27, 0.1, 0.62, '#3a2a20')
    .box(0, 0.98, -0.42, 0.6, 0.035, 0.035, '#b9bcc0')
    .disc(0, 0.96, -0.48, 0.08, 0.08, '#e8e2cc')
    .box(0, 0.33, -0.6, 0.16, 0.16, 0.34, prop.paint);
}

export { basin, bench, bicycle, bin, board, bollard, cat, chair, crate, pot, scooter, table };
