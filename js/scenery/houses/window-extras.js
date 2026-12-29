// What hangs outside the windows: flower boxes, washing, railings and balconies.

import { made } from '../colors.js';
import { spread } from './front.js';

const T = THREE;

/** A box with leaves and most often blossoms; some of it hangs over the edge. */
function addFlowerBox(house, { bottom, left, right }) {
  const { chances, front } = house;
  const up = bottom + 0.02;
  const clay = chances.made('stone', '#a5603f', 0.05);
  const alongAt = (i, count) => left + ((right - left) * i) / count;
  front.box('trim', [left + 0.02, right - 0.02], [up - 0.02, up + 0.16], [0.0, 0.2], clay);
  for (let i = 0; i < 7; i++) {
    const place = [
      alongAt(i + 0.5, 7),
      up + 0.22 + chances.random() * 0.05,
      0.12 + chances.random() * 0.06,
    ];
    const size = 0.11 + chances.random() * 0.05;
    house.addLeaf(place, size, chances.pick(['#5a7f48', '#6b8f55', '#4e713f']), 'small', 3);
  }

  const color = chances.pick(['#c43d44', '#d9727c', '#e9ddd2', '#c7484a']);
  if (chances.chance(0.8)) {
    for (let i = 0; i < 6; i++) {
      const place = [
        alongAt(i + 0.3 + chances.random() * 0.4, 6),
        up + 0.26 + chances.random() * 0.12,
        0.16 + chances.random() * 0.07,
      ];
      house.addLeaf(place, 0.055 + chances.random() * 0.03, color, 'bloom', 2);
    }
  }

  if (chances.chance(0.5)) {
    const outwards = new T.Vector3(...front.dir(0, 0, 1));
    for (let i = 0; i < 5; i++) {
      const place = [alongAt(i + 0.5, 5), up + 0.02 - chances.random() * 0.22, 0.23];
      house.addLeaf(place, 0.09, '#5f8450', 'small', 2, outwards);
    }
  }
}

/** Two cords on iron arms. The washing itself comes later, see washing-lines.js. */
function addWashingLine({ front, iron, town, wall }, { bottom, left, right }) {
  const up = bottom - 0.2;
  const ends = [left - 0.32, right + 0.32];
  for (const along of ends) {
    front.tube([along, up - 0.02, 0], [along, up, 0.56], 0.011, iron, 4);
  }

  const [a, b] = ends.map((along) => front.at(along, up, 0.5));
  const line = { a, b, n: wall.n };
  town.washing.push(line);
  const cord = made('cloth', '#cfc8b8');
  for (const out of [0.5, 0.3]) {
    front.tube([ends[0], up, out], [ends[1], up, out], 0.004, cord, 3);
  }

  return line;
}

/** In front of a window that reaches down to the floor. */
function addRailing({ front, iron, stone }, opening) {
  const left = opening.left - 0.1;
  const right = opening.right + 0.1;
  const out = 0.17;
  const foot = opening.bottom;
  const bars = [out - 0.014, out];
  front.box('trim', [left - 0.03, right + 0.03], [foot - 0.09, foot], [0, 0.2], stone);
  for (let i = 0; i <= 9; i++) {
    const along = left + ((right - left) * i) / 9;
    front.posts([along], 0.007, [foot, foot + 0.95], bars, iron, 'lrf');
  }

  const top = [foot + 0.95, foot + 0.98];
  front.box('trim', [left - 0.01, right + 0.01], top, [0, out + 0.012], iron, 'tflrb');
  front.box('trim', [left, right], [foot + 0.06, foot + 0.08], bars, iron, 'tf');
}

function addBalcony(house, opening) {
  const { chances, front, iron, stone } = house;
  const left = opening.left - 0.45;
  const right = opening.right + 0.45;
  const floor = opening.bottom - 0.02;
  const depth = 0.72;
  const bars = [floor, floor + 0.92];
  const rail = [floor + 0.92, floor + 0.95];
  front.box('trim', [left, right], [floor - 0.14, floor], [0, depth], stone);
  for (const along of [left + 0.12, right - 0.24]) {
    front.box('trim', [along, along + 0.12], [floor - 0.36, floor - 0.14], [0, 0.42], stone);
  }

  const inFront = spread(left + 0.04, right, 0.115);
  front.posts(inFront, 0.007, bars, [depth - 0.05, depth - 0.036], iron, 'lrf');
  for (const along of [left + 0.03, right - 0.045]) {
    for (const out of spread(0.1, depth - 0.05, 0.115)) {
      front.box('trim', [along, along + 0.014], bars, [out, out + 0.014], iron, 'lrf');
    }
  }

  front.box('trim', [left + 0.02, right - 0.02], rail, [depth - 0.06, depth - 0.02], iron);
  for (const along of [left + 0.02, right - 0.055]) {
    front.box('trim', [along, along + 0.035], rail, [0, depth - 0.03], iron);
  }

  const low = [floor + 0.08, floor + 0.1];
  front.box('trim', [left + 0.02, right - 0.02], low, [depth - 0.052, depth - 0.032], iron);
  for (let i = 0; i < 14; i++) {
    const place = [
      left + 0.15 + chances.random() * (right - left - 0.3),
      floor + 0.12 + chances.random() * 0.5,
      depth - 0.14 + chances.random() * 0.16,
    ];
    const size = 0.12 + chances.random() * 0.06;
    house.addLeaf(place, size, chances.pick(['#58794a', '#6b8c56']), 'small', 3);
  }
}

export { addBalcony, addFlowerBox, addRailing, addWashingLine };
