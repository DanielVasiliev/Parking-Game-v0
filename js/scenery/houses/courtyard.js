// A courtyard: a carriage passage through a house, and the yard behind, open to the sky. Its size
// is in js/town/courtyards.js. "up" is measured from the floor of the passage here, unlike in the
// other parts of a house.

import {
  ARCH_RISE,
  ARCH_START,
  HALF_PASSAGE,
  HALF_YARD,
  PASSAGE_HEIGHT,
  PASSAGE_LENGTH,
  YARD_END,
} from '../../town/courtyards.js';
import { LAMPLIGHT, paint, shaded } from '../colors.js';
import { addGateLeaves } from './courtyard-gate.js';
import { addStairs, addYardWindow } from './courtyard-stairs.js';
import { addPots, addTreeInTub, addWell } from './courtyard-things.js';

const FAR_WALL = -YARD_END;
const WALL_TOP = 7.4; // above the foot of the house
const ARCH_STEPS = 12;
const STONE_DEPTH = 0.06; // of the stones round the arch
const PLASTER_SIZE = 6; // metres that the picture of plaster covers
const PASSAGE_WALLS = ['#c9a266', '#c58d5c', '#cdb58a', '#bf7f62'];

/** "place" is { along, floor, gate } from wall-surface.js. */
function addCourtyard(house, { along, floor, gate }) {
  const { chances, front, town, wall } = house;
  const plaster = chances.color(chances.pick(PASSAGE_WALLS), 0.05);
  const yard = { house, middle: along, floor, plaster };
  addArch(yard);
  for (const side of [-1, 1]) {
    addPassageSide(yard, side);
  }

  addFloor(yard);
  addYardWalls(yard);
  const side = chances.chance(0.5) ? 1 : -1; // the way the stairs go up
  const landing = addStairs(yard, side);
  addYardWindow(yard, along + side * 0.1, landing + 0.75, 1.3);
  addYardWindow(yard, along - side * 2.4, landing + 1.1, 1.2);
  addPots(yard, side);
  addTreeInTub(yard, along - side * 0.95);
  addWell(yard, along + side * 1.25);
  if (town.washing) {
    const [a, b] = [along - HALF_YARD + 0.1, along + HALF_YARD - 0.1].map((end) =>
      front.at(end, floor + 2.75, -PASSAGE_LENGTH - 2.6),
    );
    town.washing.push({ a, b, n: wall.n, cord: true });
  }

  if (gate !== 'none') {
    addGateLeaves(yard, gate);
  }

  if (town.isDark) {
    addYardLamp(yard, along - side * 1.1);
  }
}

// ---------- the passage

/** Wall above the arch, a ring of stones round it, and the vault behind it. */
function addArch({ floor, house, middle, plaster }) {
  const { front, stone } = house;
  const dirt = shaded(plaster, 0.8);
  const top = floor + PASSAGE_HEIGHT;
  const onArch = (i, wider, out) => {
    const angle = (Math.PI * i) / ARCH_STEPS;
    return [
      middle + Math.cos(angle) * (HALF_PASSAGE + wider),
      floor + ARCH_START + Math.sin(angle) * (ARCH_RISE + wider),
      out,
    ];
  };

  const inwards = (i) => {
    const angle = (Math.PI * i) / ARCH_STEPS;
    return [-Math.cos(angle), -Math.sin(angle), 0];
  };

  for (let i = 0; i < ARCH_STEPS; i++) {
    const [right] = onArch(i, 0, 0);
    const [left, leftUp] = onArch(i + 1, 0, 0);
    const block = shaded(stone, 0.9 + ((i * 37) % 5) * 0.045);
    const ring = (wider, out) => [onArch(i + 1, wider, out), onArch(i, wider, out)];
    const above = [...ring(0, 0), [right, top, 0], [left, top, 0]];
    const aboveUv = [left, leftUp, right, top].map((value) => value / PLASTER_SIZE);
    front.sheet('wall', above, [0, 0, 1], house.plaster, aboveUv);

    const stones = [...ring(0, STONE_DEPTH), ...ring(0.22, STONE_DEPTH).toReversed()];
    front.sheet('trim', stones, [0, 0, 1], block);
    const outside = [...ring(0.22, STONE_DEPTH), ...ring(0.22, 0).toReversed()];
    const outwards = [i + 1, i, i, i + 1].map((k) => inwards(k).map((value) => -value));
    front.sheet('trim', outside, outwards, block);

    const vault = [...ring(0, -PASSAGE_LENGTH), ...ring(0, STONE_DEPTH).toReversed()];
    const normals = [i + 1, i, i, i + 1].map(inwards);
    const vaultUv = [left / PLASTER_SIZE, 0, right / PLASTER_SIZE, PASSAGE_LENGTH / PLASTER_SIZE];
    front.sheet('wall', vault, normals, dirt, vaultUv);
  }
}

/** One side: stones at the entrance, a bare wall, and a round stone at the corner. */
function addPassageSide({ floor, house, middle, plaster }, side) {
  const { front, stone } = house;
  const along = middle + side * HALF_PASSAGE;
  const size = (ARCH_START + 0.3) / 7;
  for (let i = 0; i < 7; i++) {
    const bottom = floor - 0.3 + i * size;
    const width = i % 2 ? 0.32 : 0.22;
    const across = side < 0 ? [along - width, along] : [along, along + width];
    const color = shaded(stone, 0.9 + ((i * 53) % 5) * 0.04);
    front.box('trim', across, [bottom + 0.005, bottom + size], [0, STONE_DEPTH], color);
  }

  const [from, to] = side < 0 ? [STONE_DEPTH, -PASSAGE_LENGTH] : [-PASSAGE_LENGTH, STONE_DEPTH];
  const places = [
    [along, floor - 0.3, from],
    [along, floor - 0.3, to],
    [along, floor + ARCH_START, to],
    [along, floor + ARCH_START, from],
  ];
  const uv = front.plasterAt([0, PASSAGE_LENGTH], [floor, floor + ARCH_START]);
  front.sheet('wall', places, [-side, 0, 0], shaded(plaster, 0.8), uv);
  addWheelStone(house, along - side * 0.07, floor);
}

/** It keeps the wheels of carts off the corner. */
function addWheelStone({ front, greyStone }, along, floor) {
  for (let i = 0; i < 9; i++) {
    const from = (i / 9) * 6.2832;
    const to = ((i + 1) / 9) * 6.2832;
    const place = (angle, radius, up) => [
      along + Math.cos(angle) * radius,
      floor + up,
      STONE_DEPTH + Math.sin(angle) * radius,
    ];
    const normal = (angle) => [Math.cos(angle), 0.15, Math.sin(angle)];
    const around = [normal(to), normal(from), normal(from), normal(to)];
    for (const [low, lowRadius, high, highRadius] of [
      [-0.3, 0.17, 0.42, 0.12],
      [0.42, 0.12, 0.52, 0.07],
      [0.52, 0.07, 0.54, 0],
    ]) {
      const places = [
        place(to, lowRadius, low),
        place(from, lowRadius, low),
        place(from, highRadius, high),
        place(to, highRadius, high),
      ];
      front.sheet('trim', places, low < 0.5 ? around : [0, 1, 0], greyStone);
    }
  }
}

/** Two lanes of smooth slabs for the wheels, worn stone between them; large slabs in the yard. */
function addFloor({ floor, house, middle }) {
  const { chances, front, greyStone } = house;
  const left = middle - HALF_PASSAGE;
  const right = middle + HALF_PASSAGE;
  const joints = shaded(greyStone, 0.3);
  const yard = [middle - HALF_YARD, middle + HALF_YARD];
  const under = floor + 0.004;
  front.box('trim', [left, right], [floor - 0.5, under], [-PASSAGE_LENGTH, 0.1], joints, 'tf');
  front.box('trim', yard, [floor - 0.2, under], [FAR_WALL, -PASSAGE_LENGTH], joints, 't');
  const slab = (across, out, light) => {
    const up = [floor + 0.02 - 0.2, floor + 0.02];
    front.box('trim', across, up, out, shaded(greyStone, light), 't');
  };

  for (let i = 0; i < 7; i++) {
    const near = 0.1 - i * 0.73;
    for (const [from, to, light] of [
      [left, left + 0.42, 0.62],
      [left + 0.44, left + 0.98, 0.86],
      [left + 1, right - 1, 0.6],
      [right - 0.98, right - 0.44, 0.86],
      [right - 0.42, right, 0.62],
    ]) {
      slab([from, to], [near - 0.71, near], light + chances.random() * 0.07);
    }
  }

  for (let i = 0; i < 8; i++) {
    for (let j = 0; j < 8; j++) {
      const across = [yard[0] + i + 0.008, yard[0] + i + 0.992];
      const out = [-PASSAGE_LENGTH - j - 0.992, -PASSAGE_LENGTH - j - 0.008];
      slab(across, out, 0.78 + chances.random() * 0.2);
    }
  }
}

// ---------- the yard

/** The far wall is the one that shows from the street. */
function addYardWalls({ floor, house, middle, plaster }) {
  const { front, stone } = house;
  const left = middle - HALF_YARD;
  const right = middle + HALF_YARD;
  for (const side of [-1, 1]) {
    const along = middle + side * HALF_YARD;
    const [from, to] = side < 0 ? [-PASSAGE_LENGTH, FAR_WALL] : [FAR_WALL, -PASSAGE_LENGTH];
    const places = [
      [along, floor, from],
      [along, floor, to],
      [along, WALL_TOP, to],
      [along, WALL_TOP, from],
    ];
    const uv = front.plasterAt([0, 8], [floor, WALL_TOP]);
    front.sheet('wall', places, [-side, 0, 0], plaster, uv);
  }

  front.panel('wall', [left, right], [floor, WALL_TOP], FAR_WALL, plaster);
  const top = floor + PASSAGE_HEIGHT;
  const backwards = ([from, to], [low, high], uvAcross = [from, to]) => {
    const places = [
      [to, low, -PASSAGE_LENGTH],
      [from, low, -PASSAGE_LENGTH],
      [from, high, -PASSAGE_LENGTH],
      [to, high, -PASSAGE_LENGTH],
    ];
    front.sheet('wall', places, [0, 0, -1], plaster, front.plasterAt(uvAcross, [low, high]));
  };

  backwards([left, right], [top, WALL_TOP], [0, 8]);
  backwards([left, middle - HALF_PASSAGE], [floor, top]);
  backwards([middle + HALF_PASSAGE, right], [floor, top]);

  const plinth = [FAR_WALL, FAR_WALL + 0.03];
  front.box('wall', [left, right], [floor, floor + 0.7], plinth, shaded(plaster, 0.7), 'tf');
  const band = [floor + 3.3, floor + 3.42];
  front.box('trim', [left, right], band, [FAR_WALL, FAR_WALL + 0.07], stone, 'tbf');
}

function addYardLamp({ floor, house }, along) {
  const { front, iron, town } = house;
  const up = floor + 2.6;
  const glass = [FAR_WALL + 0.1, FAR_WALL + 0.28];
  const lid = [FAR_WALL + 0.02, FAR_WALL + 0.31];
  front.box('glow', [along - 0.09, along + 0.09], [up, up + 0.24], glass, paint(LAMPLIGHT), 'lrbf');
  front.box('trim', [along - 0.12, along + 0.12], [up + 0.24, up + 0.29], lid, iron);
  town.lights.push({
    p: front.at(along, up + 0.1, FAR_WALL + 0.5),
    wall: front.at(along, up + 0.4, FAR_WALL + 0.02),
    n: front.dir(0, 0, 1),
  });
}

export { addCourtyard };
