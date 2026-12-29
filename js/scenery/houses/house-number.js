// A house number: a small marble plate with the figures cut in and painted dark.

import { made, plain } from '../colors.js';

const SIZE = 0.034; // metres: the width of a figure, and a little less than half its height
const HALF_STROKE = 0.0048;
const INK = plain('#2b2a2c');
const MARBLE = made('stone', '#d9d2c2');
// The line that draws each figure, as [across, up], from 0 to 1 and from 0 to 2.
const FIGURES = [
  [
    [0, 0],
    [1, 0],
    [1, 2],
    [0, 2],
    [0, 0],
  ],
  [
    [0.2, 1.6],
    [0.6, 2],
    [0.6, 0],
  ],
  [
    [0, 1.6],
    [0.3, 2],
    [0.8, 2],
    [1, 1.6],
    [1, 1.2],
    [0, 0],
    [1, 0],
  ],
  [
    [0, 2],
    [1, 2],
    [0.45, 1.2],
    [0.9, 1],
    [1, 0.5],
    [0.7, 0],
    [0, 0.1],
  ],
  [
    [0.75, 0],
    [0.75, 2],
    [0, 0.6],
    [1, 0.6],
  ],
  [
    [1, 2],
    [0.1, 2],
    [0, 1.1],
    [0.7, 1.2],
    [1, 0.7],
    [0.8, 0.1],
    [0, 0],
  ],
  [
    [0.9, 2],
    [0.2, 1.2],
    [0, 0.5],
    [0.3, 0],
    [0.8, 0],
    [1, 0.5],
    [0.8, 1],
    [0.1, 0.8],
  ],
  [
    [0, 2],
    [1, 2],
    [0.4, 0],
  ],
  [
    ...[
      [0.5, 1.1],
      [0.1, 1.5],
      [0.3, 2],
      [0.7, 2],
      [0.9, 1.5],
    ],
    ...[
      [0.5, 1.1],
      [0, 0.6],
      [0.2, 0],
      [0.8, 0],
      [1, 0.6],
      [0.5, 1.1],
    ],
  ],
  [
    [0.1, 0],
    [0.8, 0.8],
    [1, 1.5],
    [0.7, 2],
    [0.2, 2],
    [0, 1.5],
    [0.2, 1],
    [0.9, 1.2],
  ],
];

/** One stroke of a brush between two places [along, up]; it is seen from both sides. */
function addStroke(front, [fromAlong, fromUp], [toAlong, toUp]) {
  const length = Math.hypot(toAlong - fromAlong, toUp - fromUp) || 1;
  const along = (-(toUp - fromUp) / length) * HALF_STROKE;
  const up = ((toAlong - fromAlong) / length) * HALF_STROKE;
  const out = 0.0172;
  const [a, b, c, d] = [
    [fromAlong - along, fromUp - up, out],
    [toAlong - along, toUp - up, out],
    [toAlong + along, toUp + up, out],
    [fromAlong + along, fromUp + up, out],
  ];
  front.sheet('trim', [a, b, c, d], [0, 0, 1], INK);
  front.sheet('trim', [b, a, d, c], [0, 0, 1], INK);
}

function addHouseNumber({ front }, along, up, number) {
  const figures = [...String(number)];
  const half = (0.085 + figures.length * 0.05) / 2;
  const rightwards = front.isMirrored ? -1 : 1; // as one reads it
  front.box('trim', [along - half, along + half], [up - 0.075, up + 0.075], [0, 0.016], MARBLE);
  figures.forEach((figure, i) => {
    const start = along + rightwards * ((i - (figures.length - 1) / 2) * 0.055 - 0.017);
    const points = FIGURES[figure].map(([x, y]) => [
      start + rightwards * x * SIZE,
      up - 0.04 + y * 0.04,
    ]);
    for (let k = 1; k < points.length; k++) {
      addStroke(front, points[k - 1], points[k]);
    }
  });
}

export { addHouseNumber };
