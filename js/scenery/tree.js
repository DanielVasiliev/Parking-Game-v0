// A tree with a leaning trunk that forks into boughs, each with its own cloud of leaves, and the
// round stone bed with flowers in which one stands in the middle of a small square.

import { anyOf } from '../numbers.js';

const T = THREE;
const BARK = '#6d5a49';
const GREENS = ['#5d7a45', '#688750', '#56723f', '#759459'];
const FULL_TURN = 6.283;
const TRUNK = [
  [0, -0.15, 0],
  [0.05, 0.5, 0.02],
  [0.12, 1.3, 0.05],
  [0.02, 2.2, 0.12],
  [0.1, 3.1, 0.08],
  [0.22, 4.1, 0.02],
  [0.15, 4.9, -0.06],
].map((point) => new T.Vector3(...point));
const BOUGHS = 11;
const ROOTS = 6;
// The edge of the bed as [radius, height], from the inside to the outside.
const BED_RIM = [
  [1.62, 0.3],
  [1.62, 0.44],
  [1.66, 0.47],
  [1.88, 0.47],
  [1.92, 0.44],
  [1.9, 0.36],
  [1.84, 0.33],
  [1.86, -0.3],
];

/** A knotty piece of wood along some points, "thick" at the start and "thin" at the end. */
function addBough(shapes, points, thick, thin, sides) {
  const curve = new T.CatmullRomCurve3(points);
  const steps = Math.max(4, Math.round(curve.getLength() * 4));
  const bough = new T.TubeGeometry(curve, steps, 1, sides);
  const { position } = bough.attributes;
  const ring = sides + 1;
  for (let i = 0; i < position.count; i++) {
    const along = Math.floor(i / ring) / steps;
    const middle = curve.getPointAt(along);
    const angle = ((i % ring) / sides) * FULL_TURN;
    const knots =
      1 + 0.13 * Math.sin(angle * 3 + along * 9) + 0.07 * Math.sin(angle * 5 - along * 17);
    const radius = (thick + (thin - thick) * along) * knots;
    position.setXYZ(
      i,
      middle.x + (position.getX(i) - middle.x) * radius,
      middle.y + (position.getY(i) - middle.y) * radius,
      middle.z + (position.getZ(i) - middle.z) * radius,
    );
  }

  bough.computeVertexNormals();
  shapes.add(bough, BARK, new T.Matrix4());
}

/** They spread at the foot. */
function addRoots(shapes, random) {
  for (let i = 0; i < ROOTS; i++) {
    const angle = i * 1.05 + 0.4;
    const pointAt = (out, y) => new T.Vector3(Math.cos(angle) * out, y, Math.sin(angle) * out);
    const points = [
      pointAt(0.06, 0.55 + random() * 0.2),
      pointAt(0.19, 0.16),
      pointAt(0.42, -0.12),
    ];
    addBough(shapes, points, 0.09, 0.04, 7);
  }
}

function addLeafCloud(leaves, { x, y, z }, random) {
  const middleOfTree = new T.Vector3(0.1, 3.9, 0);
  const radius = 0.5 + random() * 0.28;
  const green = anyOf(GREENS, random);
  for (let i = 0; i < 13; i++) {
    const offset = new T.Vector3(random() - 0.5, (random() - 0.45) * 0.75, random() - 0.5)
      .normalize()
      .multiplyScalar(radius * (0.35 + random() * 0.7));
    leaves.add(
      x + offset.x,
      y + offset.y,
      z + offset.z,
      0.24 + random() * 0.13,
      random() < 0.25 ? anyOf(GREENS, random) : green,
      'tree',
      1,
      offset.clone().normalize(),
      middleOfTree,
    );
  }
}

/** Bough number "i" with three twigs. They go round the trunk, the highest are short. */
function addCrownBough(shapes, leaves, i, random) {
  const angle = i * 2.4 + 0.3;
  const start = new T.CatmullRomCurve3(TRUNK).getPointAt(0.52 + (0.44 * i) / BOUGHS);
  const out = i > 8 ? 0.5 : 1.15 + random() * 1.05;
  const end = new T.Vector3(
    start.x + Math.cos(angle) * out,
    start.y + 0.75 + random() * 0.9,
    start.z + Math.sin(angle) * out,
  );
  const middle = start.clone().lerp(end, 0.5);
  middle.add(new T.Vector3(0, -0.14 + random() * 0.1, 0));
  addBough(shapes, [start, middle, end], 0.062, 0.018, 6);
  for (const turn of [-1, 0, 1]) {
    const twigAngle = angle + turn * 1.1;
    const tip = new T.Vector3(
      end.x + Math.cos(twigAngle) * (0.25 + random() * 0.5),
      end.y + (random() - 0.3) * 0.6,
      end.z + Math.sin(twigAngle) * (0.25 + random() * 0.5),
    );
    const points = [middle.clone().lerp(end, 0.6), end.clone().lerp(tip, 0.4), tip];
    addBough(shapes, points, 0.022, 0.008, 5);
    addLeafCloud(leaves, tip, random);
  }
}

function tree(shapes, { leaves, townDice: random }) {
  shapes.madeOf('bark');
  addBough(shapes, TRUNK, 0.2, 0.06, 12);
  addRoots(shapes, random);
  for (let i = 0; i < BOUGHS; i++) {
    addCrownBough(shapes, leaves, i, random);
  }

  shapes.madeOf();
}

function bed(shapes, options) {
  const { leaves, townDice: random } = options;
  const rim = BED_RIM.map(([radius, height]) => new T.Vector2(radius, height)).reverse();
  shapes.madeOf('stone').add(new T.LatheGeometry(rim, 36), '#b3a88f').madeOf();
  shapes.disc(0, 0.33, 0, 1.64, 0.1, '#5a4a36', 'y', 30);
  tree(shapes, options);
  for (let i = 0; i < 90; i++) {
    const angle = random() * FULL_TURN;
    const radius = Math.sqrt(random()) * 1.5;
    if (radius > 0.3) {
      leaves.add(
        Math.cos(angle) * radius,
        0.42 + random() * 0.12,
        Math.sin(angle) * radius,
        0.1 + random() * 0.08,
        anyOf(['#6b8349', '#7a8f52', '#5d7741'], random),
        'grass',
        2,
      );
    }
  }

  for (let i = 0; i < 26; i++) {
    const angle = random() * FULL_TURN;
    const radius = 1.05 + random() * 0.42;
    leaves.add(
      Math.cos(angle) * radius,
      0.5 + random() * 0.12,
      Math.sin(angle) * radius,
      0.07 + random() * 0.03,
      anyOf(['#d8505a', '#e0b83a', '#e8e0d0'], random),
      'bloom',
      2,
    );
  }
}

export { bed, tree };
