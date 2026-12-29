// Who walks and stands in the streets when a drive starts. "look" is the number of their clothes
// and hair, "face" the heading of somebody who stands, "act" what they do. Who has a "path" walks
// to and fro on it, or "once". People with "day" are gone at
// night, and so are those with "sells", behind the market stalls.

import { beside, lengthOf, partOf } from './curves.js';
import { EAST, SOUTH } from './directions.js';
import { landmarks, path, ways } from './street-plan.js';
import { outsideTables } from './tables.js';

/** A walk along a way between two parts of it (0 to 1), "offset" metres to its right. */
function walkAlong(way, from, to, offset) {
  const line = path[way];
  const length = lengthOf(line);
  const piece = partOf(line, Math.min(from, to) * length, Math.max(from, to) * length);
  const walk = beside(piece, offset);
  return to < from ? walk.reverse() : walk;
}

const wholeWay = (way) => partOf(path[way], 3, lengthOf(path[way]) - 3);

const people = [
  {
    path: [
      [131.4, 181],
      [123.4, 181],
      [122.6, 184],
      [123.6, 196],
    ],
    once: true,
    look: 0,
    speed: 1.55,
  },
  {
    path: [
      [122.8, 180.8],
      [131.6, 180.7],
      [132, 184],
      [132.2, 204],
    ],
    once: true,
    look: 2,
    speed: 1.55,
  },
  { path: walkAlong('sarti', 0.32, 0.1, 4.8), look: 3 },
  { path: walkAlong('sarti', 0.12, 0.3, -4.8), look: 6 },
  { path: walkAlong('corso', 0.5, 0.64, -4.5), look: 5 },
  { path: walkAlong('corso', 0.1, 0.22, 4.5), look: 4 },
  { path: walkAlong('corso', 0.66, 0.8, 4.5), look: 7 },
  { path: walkAlong('corso', 0.72, 0.88, -4.5), look: 2 },
  { path: walkAlong('campana', 0.38, 0.52, 2.2), look: 9 },
  { x: 121.6, z: 124.6, face: 1.9, look: 8 },
  {
    path: [
      [120.4, 92.6],
      [113.4, 97.4],
    ],
    when: [117, 95, 20],
    once: true,
    look: 7,
    speed: 1.7,
  },
  {
    path: [
      [86, 95.4],
      [106, 96.6],
    ],
    look: 4,
  },
  {
    path: [
      [82, 84],
      [92, 70],
    ],
    look: 5,
  },
  {
    path: [
      [105, 66],
      [88, 68.4],
    ],
    look: 0,
  },
  { path: walkAlong('nord', 0.3, 0.5, -2.7), look: 1 },
  { path: walkAlong('nord', 0.75, 0.6, 2.7), look: 9 },
  {
    path: [
      [241, 66.4],
      [251, 70],
    ],
    look: 6,
  },
  { path: walkAlong('casa', 0.75, 0.5, 2.7), look: 3 },
  { path: walkAlong('casa', 0.15, 0.35, -2.7), look: 5 },
  { x: 178.9, z: 91.1, face: -EAST, look: 3, act: 'dig' },
  { x: 178.8, z: 88.8, face: -0.5 + SOUTH, look: 8, act: 'lean' },
  {
    path: [
      [172, 118],
      [181, 115],
      [192, 119],
    ],
    look: 1,
  },
  { path: walkAlong('fontana', 0.2, 0.8, 2.9), look: 7 },
  { path: walkAlong('vino', 0.1, 0.3, 3.2), look: 2 },
  { path: walkAlong('vino', 0.7, 0.5, 3.2), look: 4 },
  {
    path: [
      [271, 196],
      [283, 191.6],
      [305, 191.6],
      [316, 190],
    ],
    look: 3,
  },
  {
    path: [
      [291.6, 180],
      [291.6, 203],
    ],
    look: 6,
  },
  {
    path: [
      [296.4, 203],
      [296.4, 180],
    ],
    look: 1,
  },
  { x: 285.5, z: 186.5, face: SOUTH, look: 5, act: 'talk', sells: true },
  { x: 302.5, z: 186.5, face: SOUTH, look: 4, act: 'talk', sells: true },
  { x: 289.2, z: 197.7, face: SOUTH, look: 7, act: 'talk', sells: true },
  {
    path: [
      [271, 214],
      [290, 214.6],
    ],
    look: 9,
  },
  {
    path: [
      [316, 157.4],
      [299, 158],
    ],
    look: 2,
  },
  {
    path: [
      [96, 263],
      [128, 263.4],
    ],
    look: 8,
  },
  { path: walkAlong('cardatori', 0.2, 0.8, -2.7), look: 6 },
  { path: walkAlong('officine', 0.2, 0.4, 2.8), look: 3 },
  { path: walkAlong('stazione', 0.2, 0.8, 3.8), look: 5 },
  { path: walkAlong('stazione', 0.8, 0.3, -3.8), look: 7 },
  { path: walkAlong('ponte', 0.15, 0.4, 2.8), look: 0 },
  { path: walkAlong('tintori', 0.3, 0.55, -2.6), look: 4 },
  { path: walkAlong('mura', 0.3, 0.55, 2.7), look: 9 },
  { path: walkAlong('colle', 0.4, 0.2, 2.7), look: 2 },
  ...Object.keys(ways)
    .filter((way) => ways[way].foot)
    .map((way, i) => ({ path: wholeWay(way), look: [7, 2, 0, 5, 1, 6][i] })),
  {
    path: [
      [147, 185],
      [162, 185.6],
    ],
    look: 2,
  },
  {
    path: [
      [64, 170],
      [70, 152],
    ],
    look: 8,
  },
  ...outsideTables.flatMap(({ people }) => people),
  // the masons: one with the trowel on the first deck, one mixing mortar, one having a look
  // around from the second deck
  { x: 110.4, z: 60.02, face: 0.1, look: 3, act: 'trowel', deck: 2.04, day: true },
  { x: 106.5, z: 62.15, face: 0.1, look: 8, act: 'dig', day: true },
  { x: 108.5, z: 60.2, face: SOUTH + 0.25, look: 8, deck: 4.04, day: true },
];

const bank = landmarks.find((landmark) => landmark.kind === 'bank');
const beforeBank = (x, z) => [bank.x + x, bank.z + z];
const protester = (right, out, face, look, holds) => {
  const [x, z] = beforeBank(right, out);
  return { x, z, face, look, holds };
};

/**
 * In front of the bank: who stands where with what, a ring that the others walk, and what they
 * call. The words on the signs are made up.
 */
const rally = {
  stand: [
    protester(0.1, 4.4, SOUTH, 5, { kind: 'horn' }),
    protester(-1.8, 8.4, SOUTH, 0, { kind: 'banner', text: 'IL CREDITO A CHI LAVORA', side: 0 }),
    protester(1.8, 8.4, SOUTH, 4, { kind: 'banner', side: 1 }),
    protester(-3.1, 6.7, SOUTH - 0.25, 9, { kind: 'flag' }),
    protester(3.2, 6.5, SOUTH + 0.2, 7, { kind: 'flag' }),
    protester(-1.4, 6, SOUTH - 0.1, 3, { kind: 'sign', text: 'PANE\nE LAVORO' }),
    protester(1.5, 5.9, SOUTH + 0.12, 1, { kind: 'sign', text: 'CASE\nPER TUTTI' }),
  ],
  ring: Array.from({ length: 33 }, (_, i) => {
    const angle = (i * SOUTH) / 16;
    return beforeBank(Math.sin(angle) * 4.6, 10.9 - Math.cos(angle) * 1.1);
  }),
  walk: [
    [8, 'SALARI\nGIUSTI'],
    [2, 'PACE'],
    [6, 'TERRA\nE LAVORO'],
    [4, 'SCUOLE\nNON BANCHE'],
  ].map(([look, text]) => ({ look, holds: { kind: 'sign', text } })),
  songs: [
    { call: 'pane', answer: 'lavoro', times: 4 },
    { call: 'pace', answer: 'pace', times: 3 },
    { call: 'lavoro', answer: 'diritti', times: 4 },
    { call: 'unità', answer: 'unità', times: 3 },
  ],
};

export { people, rally, walkAlong };
