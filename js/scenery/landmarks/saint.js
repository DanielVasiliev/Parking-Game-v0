// A weathered saint for the niches of the church: a robe in folds, a cloak over one shoulder, a
// hood and a book.

import { STONE, made, shaded } from '../colors.js';

const T = THREE;
const BODY = made('stone', '#cfc5ae');
const FULL_TURN = 6.283;
const OUT = -0.17; // the middle of the body, inside the niche
const FACES_ROUND = 22;
const FACES_ROUND_ARM = 7;
// [radius, height] from the hem to the top of the hood.
const OUTLINE = [
  [0.25, 0],
  [0.235, 0.06],
  [0.2, 0.35],
  [0.18, 0.7],
  [0.185, 0.95],
  [0.215, 1.18],
  [0.2, 1.27],
  [0.155, 1.33],
  [0.128, 1.4],
  [0.124, 1.48],
  [0.122, 1.56],
  [0.104, 1.64],
  [0.06, 1.7],
  [0.012, 1.715],
];
const NECK = 1.36;
// The upper and lower arms, from [along, up, out] to [along, up, out].
const ARMS = [
  [
    [-0.2, 1.16, 0.02],
    [-0.21, 0.9, 0.1],
  ],
  [
    [-0.21, 0.9, 0.1],
    [-0.04, 0.9, 0.2],
  ],
  [
    [0.2, 1.16, 0.02],
    [0.22, 0.92, 0.1],
  ],
  [
    [0.22, 0.92, 0.1],
    [0.06, 1.0, 0.2],
  ],
];

const minus = (a, b) => a.map((value, i) => value - b[i]);

/** "side" is -1 or 1: the two saints lean and fold a little differently. */
function addSaint(house, along, up, side) {
  addRobe(house, along, up, side);
  house.box('trim', [along - 0.3, along + 0.3], [up, up + 0.05], [-0.4, 0.06], STONE);
  const book = along - side * 0.02;
  house.box(
    'trim',
    [book - 0.09, book + 0.09],
    [up + 0.86, up + 1.08],
    [OUT + 0.15, OUT + 0.21],
    shaded(BODY, 0.9),
  );
  for (const [from, to] of ARMS) {
    addArm(house, [along, up, OUT], from, to);
  }
}

function addRobe(house, along, up, side) {
  const pointAt = (ring, angle) => {
    const [radius, height] = OUTLINE[ring];
    const low = Math.max(0, 1 - height / 1.25); // the folds are deeper towards the hem
    const wide =
      radius *
      (1 +
        low * 0.09 * Math.cos(angle * 7 + height * 2.4) +
        (height < 1.3 ? 0.07 * Math.cos(angle * 3 + height * 5 + side) : 0));
    return [
      along + Math.cos(angle) * wide + (height > 0.5 ? side * 0.018 : 0),
      up + height,
      OUT + Math.sin(angle) * wide * (height > NECK ? 1.05 : 0.78),
    ];
  };

  const normalAt = (ring, angle) => {
    const round = minus(pointAt(ring, angle + 0.08), pointAt(ring, angle - 0.08));
    const above = pointAt(Math.min(OUTLINE.length - 1, ring + 1), angle);
    const upwards = minus(above, pointAt(Math.max(0, ring - 1), angle));
    return house.dir(
      -(round[1] * upwards[2] - round[2] * upwards[1]),
      -(round[2] * upwards[0] - round[0] * upwards[2]),
      -(round[0] * upwards[1] - round[1] * upwards[0]),
    );
  };

  // Only the front of it, from a little behind one shoulder to the other.
  const angleOf = (i) => -0.6 + (i / FACES_ROUND) * (Math.PI + 1.2);
  for (let ring = 0; ring + 1 < OUTLINE.length; ring++) {
    for (let i = 0; i < FACES_ROUND; i++) {
      const corners = [
        [ring, angleOf(i)],
        [ring, angleOf(i + 1)],
        [ring + 1, angleOf(i + 1)],
        [ring + 1, angleOf(i)],
      ];
      house.quad(
        'trim',
        corners.map((corner) => house.at(...pointAt(...corner))),
        corners.map((corner) => normalAt(...corner)),
        BODY,
      );
    }
  }
}

/** A round sleeve between two points, a little thinner towards the hand. */
function addArm(house, [along, up, out], from, to) {
  const start = new T.Vector3(...from);
  const reach = new T.Vector3(...to).sub(start);
  const [dx, dy, dz] = reach.toArray().map((value) => value / reach.length());
  const direction = [dx, dy, dz];
  const other = Math.abs(dy) > 0.8 ? [1, 0, 0] : [0, 1, 0];
  const share = other.reduce((total, value, i) => total + value * direction[i], 0);
  const straight = other.map((value, i) => value - share * direction[i]);
  const p = straight.map((value) => value / Math.hypot(...straight));
  const q = [dy * p[2] - dz * p[1], dz * p[0] - dx * p[2], dx * p[1] - dy * p[0]];
  const around = (angle) => p.map((value, i) => value * Math.cos(angle) + q[i] * Math.sin(angle));
  const pointAt = ([x, y, z], radius, angle) => {
    const [a, b, c] = around(angle);
    return house.at(along + x + a * radius, up + y + b * radius, out + z + c * radius);
  };

  for (let i = 0; i < FACES_ROUND_ARM; i++) {
    const a = (i / FACES_ROUND_ARM) * FULL_TURN;
    const b = ((i + 1) / FACES_ROUND_ARM) * FULL_TURN;
    house.quad(
      'trim',
      [
        pointAt(from, 0.058, a),
        pointAt(from, 0.058, b),
        pointAt(to, 0.046, b),
        pointAt(to, 0.046, a),
      ],
      [a, b, b, a].map((angle) => house.dir(...around(angle))),
      BODY,
    );
  }
}

export { addSaint };
