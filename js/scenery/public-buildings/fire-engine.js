// The fire engine behind the open gate. It never moves and is only seen from the front, so the front
// has all the detail. Its nose is at NOSE, and "floor" is what it stands on.

import { BLACK, made, paint, shaded } from '../colors.js';

const NOSE = -0.75; // metres behind the front of the house
const HALF = 0.93; // of its width
const RED = made('metal', '#a51f18');
const CREAM = made('metal', '#d9cfb6');
const CHROME = made('metal', '#b9b6ab');
const RUBBER = paint('#1b1a19');
const LENS = made('metal', '#e8e6da');
const WOOD = made('wood', '#a98552');
const GLASS = made('metal', '#39454a');
const CORNER_STEPS = 4;

/**
 * The outline of a body with round corners at one distance from the street, as [along, up]. "size" is
 * { half, low, high, round }.
 */
function outline(middle, floor, { half, high, low, round }) {
  const points = [];
  for (const [side, up, start] of [
    [1, high, 0],
    [-1, high, 1],
    [-1, low, 2],
    [1, low, 3],
  ]) {
    const isLow = up === low;
    const radius = isLow ? 0.05 : round;
    const x = middle + side * (half - radius);
    const y = floor + up + (isLow ? radius : -radius);
    for (let i = 0; i <= CORNER_STEPS; i++) {
      const angle = ((start + i / CORNER_STEPS) * Math.PI) / 2;
      points.push([x + Math.cos(angle) * radius, y + Math.sin(angle) * radius]);
    }
  }

  return points;
}

/** A body through several outlines from back to front, closed at the front. */
function addBody({ front }, middle, floor, sizes, color) {
  const rings = sizes.map((size) => ({ out: size.out, points: outline(middle, floor, size) }));
  for (let ring = 0; ring + 1 < rings.length; ring++) {
    const [far, near] = [rings[ring], rings[ring + 1]];
    far.points.forEach((_, i) => {
      const next = (i + 1) % far.points.length;
      const [a, b] = [near.points[i], near.points[next]];
      const [c, d] = [far.points[next], far.points[i]];
      const normal = [b[1] - a[1], a[0] - b[0], 0.25 * Math.hypot(b[0] - a[0], b[1] - a[1])];
      if (Math.hypot(...normal) > 0.001) {
        const places = [
          [...b, near.out],
          [...a, near.out],
          [...d, far.out],
          [...c, far.out],
        ];
        front.sheet('trim', places, normal, color);
      }
    });
  }

  const { out, points } = rings.at(-1);
  const heart = [middle, points.reduce((sum, [, up]) => sum + up, 0) / points.length, out];
  points.forEach((point, i) => {
    const next = points[(i + 1) % points.length];
    front.sheet('trim', [heart, heart, [...next, out], [...point, out]], [0, 0, 1], color);
  });
}

function addFireEngine(front, middle, floor) {
  const at = (along) => middle + along;
  const box = (across, [low, high], [back, near], color, sides) =>
    front.box(across.map(at), [floor + low, floor + high], [back, near], color, sides);
  addBody(
    front,
    middle,
    floor,
    [
      { out: NOSE - 5.4, half: HALF, low: 0.5, high: 2.25, round: 0.12 },
      { out: NOSE - 0.62, half: HALF, low: 0.5, high: 2.25, round: 0.22 },
      { out: NOSE - 0.34, half: HALF - 0.02, low: 0.45, high: 2.12, round: 0.3 },
    ],
    RED,
  );
  // the rounded nose below the windscreen
  addBody(
    front,
    middle,
    floor,
    [
      { out: NOSE - 0.62, half: HALF + 0.01, low: 0.42, high: 1.3, round: 0.2 },
      { out: NOSE - 0.2, half: HALF - 0.01, low: 0.42, high: 1.28, round: 0.24 },
      { out: NOSE - 0.06, half: HALF - 0.09, low: 0.46, high: 1.2, round: 0.3 },
      { out: NOSE, half: HALF - 0.26, low: 0.52, high: 1.08, round: 0.3 },
    ],
    RED,
  );
  addWindscreen(box);
  addNose(front, middle, floor, box);
  addRoofLoad(front, middle, floor, box);
  for (const side of [-1, 1]) {
    const wheel = [side * HALF - (side > 0 ? 0.26 : 0), side * HALF + (side > 0 ? 0 : 0.26)];
    box(wheel, [0, 0.78], [NOSE - 1.5, NOSE - 0.72], RUBBER, 'lrtbf');
    const mirror = [side * (HALF + 0.12) - 0.06, side * (HALF + 0.12) + 0.06];
    box(mirror, [1.62, 1.84], [NOSE - 0.42, NOSE - 0.38], CHROME);
    const arm = [
      Math.min(side * HALF, side * (HALF + 0.1)),
      Math.max(side * HALF, side * (HALF + 0.1)),
    ];
    box(arm, [1.7, 1.73], [NOSE - 0.42, NOSE - 0.4], CHROME);
  }
}

/** Two flat panes with a post between them. */
function addWindscreen(box) {
  const out = NOSE - 0.34;
  for (const across of [
    [-0.74, -0.04],
    [0.04, 0.74],
  ]) {
    box([across[0] - 0.035, across[1] + 0.035], [1.33, 1.98], [out, out + 0.012], BLACK);
    box(across, [1.365, 1.945], [out + 0.012, out + 0.018], GLASS);
    const wiper = across[0] + 0.33;
    box([wiper, wiper + 0.012], [1.36, 1.72], [out + 0.02, out + 0.03], BLACK);
  }
}

function addNose(front, middle, floor, box) {
  const ribs = Array.from({ length: 7 }, (_, i) => 0.62 + i * 0.062);
  box([-0.4, 0.4], [0.58, 1.06], [NOSE, NOSE + 0.012], BLACK);
  for (const up of ribs) {
    box([-0.42, 0.42], [up, up + 0.026], [NOSE + 0.01, NOSE + 0.035], CHROME);
  }

  for (const side of [-1, 1]) {
    const place = [middle + side * 0.66, floor + 0.83, NOSE - 0.045];
    front.dome(place, 0.15, CHROME);
    front.dome([place[0], place[1], place[2] + 0.055], 0.118, LENS);
  }

  box([-0.95, 0.95], [0.36, 0.52], [NOSE - 0.15, NOSE + 0.1], CREAM);
  box([-0.93, 0.93], [1.21, 1.25], [NOSE - 0.12, NOSE - 0.035], CREAM, 'tbf');
  // the number plate of the fire brigade: VF in red on white
  box([-0.26, 0.26], [0.375, 0.505], [NOSE + 0.1, NOSE + 0.11], made('metal', '#e9e6da'));
  for (const [left, right] of [
    [-0.21, -0.13],
    [-0.09, -0.05],
    [0.02, 0.06],
    [0.09, 0.13],
    [0.16, 0.2],
  ]) {
    const color = left < 0 ? RED : BLACK;
    box([left, right], [0.405, 0.475], [NOSE + 0.11, NOSE + 0.113], color, 'f');
  }
}

/** The blue lamp, and a wooden ladder on a rack. */
function addRoofLoad(front, middle, floor, box) {
  const blue = made('metal', '#2456a6');
  const top = floor + 2.25;
  box([-0.12, 0.12], [2.2, 2.28], [NOSE - 0.95, NOSE - 0.71], CHROME);
  front.front.tube(
    [middle, top + 0.02, NOSE - 0.83],
    [middle, top + 0.2, NOSE - 0.83],
    0.09,
    blue,
    10,
  );
  const lamp = [
    [middle - 0.08, top + 0.2, NOSE - 0.75],
    [middle + 0.08, top + 0.2, NOSE - 0.75],
    [middle + 0.08, top + 0.2, NOSE - 0.91],
    [middle - 0.08, top + 0.2, NOSE - 0.91],
  ];
  front.front.sheet('trim', lamp, [0, 1, 0], shaded(blue, 1.3));
  for (const side of [-1, 1]) {
    for (const lift of [0.42, 0.6]) {
      const along = side * (0.3 + (lift - 0.42) * 0.5);
      box([along - 0.03, along + 0.03], [2.2 + lift, 2.29 + lift], [NOSE - 5.2, NOSE - 0.55], WOOD);
    }

    box([side * 0.5 - 0.02, side * 0.5 + 0.02], [2.2, 2.6], [NOSE - 1.6, NOSE - 1.55], CHROME);
  }

  for (let i = 0; i < 14; i++) {
    const out = NOSE - 0.8 - i * 0.32;
    box([-0.3, 0.3], [2.65, 2.69], [out - 0.03, out], shaded(WOOD, 0.9));
  }

  box([-0.55, 0.55], [2.58, 2.62], [NOSE - 1.6, NOSE - 1.55], CHROME);
}

export { addFireEngine };
