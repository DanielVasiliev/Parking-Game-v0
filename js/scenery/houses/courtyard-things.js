// What people keep in a courtyard: terracotta pots, a tree in a tub, a well.

import { YARD_END } from '../../town/courtyards.js';
import { shaded } from '../colors.js';

const FAR_WALL = -YARD_END;
const GREENS = ['#5f8449', '#4f7340', '#729456'];

const clay = ({ chances }) => chances.made('stone', '#a8603f', 0.08);

/** A round pot with a rim and earth in it. */
function addPot({ front, greyStone }, [along, foot, out], height, [low, high], color, sides = 10) {
  const top = foot + height;
  const inside = high * 0.8;
  for (let i = 0; i < sides; i++) {
    const from = (i / sides) * 6.2832;
    const to = ((i + 1) / sides) * 6.2832;
    const place = (angle, radius, up) => [
      along + Math.cos(angle) * radius,
      up,
      out + Math.sin(angle) * radius,
    ];
    const normal = (angle) => [Math.cos(angle), 0, Math.sin(angle)];
    const side = [
      place(to, low, foot),
      place(from, low, foot),
      place(from, high, top),
      place(to, high, top),
    ];
    const rim = [
      place(to, high, top),
      place(from, high, top),
      place(from, inside, top),
      place(to, inside, top),
    ];
    const middle = [along, top - 0.04, out];
    const earth = [place(to, inside, top - 0.04), place(from, inside, top - 0.04), middle, middle];
    front.sheet('trim', side, [normal(to), normal(from), normal(from), normal(to)], color);
    front.sheet('trim', rim, [0, 1, 0], color);
    front.sheet('trim', earth, [0, 1, 0], shaded(greyStone, 0.35));
  }
}

function addBush(house, [along, up, out], radius, count) {
  const { chances } = house;
  for (let i = 0; i < count; i++) {
    const angle = chances.random() * 6.283;
    const high = chances.random() * 2 - 1;
    const reach = Math.sqrt(1 - high * high) * radius * (0.5 + chances.random() * 0.5);
    const place = [
      along + Math.cos(angle) * reach,
      up + high * radius * 0.8,
      out + Math.sin(angle) * reach,
    ];
    house.addLeaf(place, 0.13 + chances.random() * 0.08, chances.pick(GREENS), 'small', 3);
  }
}

function addPots({ floor, house, middle }, side) {
  for (const [offset, out] of [
    [-0.75, FAR_WALL + 1.75],
    [0.05, FAR_WALL + 1.6],
    [1.15, FAR_WALL + 0.55],
    [-side * 2.9, FAR_WALL + 2.3],
  ]) {
    const along = middle + offset;
    const radius = 0.17 + house.chances.random() * 0.08;
    const radii = [radius * 0.72, radius];
    addPot(house, [along, floor, out], radius * 2, radii, clay(house));
    addBush(house, [along, floor + radius * 2 + 0.2, out], radius * 1.35, 14);
  }
}

/** An orange or a lemon tree, or one without fruit. */
function addTreeInTub({ floor, house }, along) {
  const { chances, front } = house;
  const out = FAR_WALL + 3.4;
  const top = [along + 0.05, floor + 1.5, out + 0.03];
  addPot(house, [along, floor, out], 0.5, [0.3, 0.4], clay(house), 12);
  front.tube([along, floor + 0.45, out], top, 0.035, chances.made('bark', '#6a5644', 0), 6);
  addBush(house, [along + 0.05, floor + 1.9, out], 0.62, 60);
  const fruit = chances.pick(['#e0b23c', '#d9823a', null]);
  for (let i = 0; fruit && i < 9; i++) {
    const angle = chances.random() * 6.28;
    const place = [
      along + Math.cos(angle) * 0.52,
      floor + 1.6 + chances.random() * 0.6,
      out + Math.sin(angle) * 0.52,
    ];
    house.addLeaf(place, 0.055, fruit, 'small', 2);
  }
}

function addWell({ floor, house }, along) {
  const { front, iron, stone } = house;
  const out = FAR_WALL + 3.7;
  const bar = floor + 1.75;
  addPot(house, [along, floor, out], 0.78, [0.55, 0.52], shaded(stone, 0.9), 14);
  for (const side of [-1, 1]) {
    const foot = [along + side * 0.47, floor + 0.75, out];
    front.tube(foot, [along + side * 0.42, bar, out], 0.02, iron, 5);
  }

  front.tube([along - 0.42, bar, out], [along + 0.42, bar, out], 0.02, iron, 5);
}

export { addPots, addTreeInTub, addWell };
