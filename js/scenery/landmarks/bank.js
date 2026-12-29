// A bank of the last century: heavy blocks below, bars on every window, bronze letters above.

import { GREY_STONE, PALE_STONE, ROOF_TILES, made, paint, shaded, windowGlass } from '../colors.js';
import { onCircle } from './masonry.js';
import { addName } from './stone-letters.js';
import { addWindowGable } from './window-gable.js';

const PLASTER = paint('#cdb387');
const BLOCKS = made('stone', '#b5a687');
const BRONZE = made('metal', '#6a5432');
const IRON = made('metal', '#25241f');
const DEPTH = 13;
const DOOR = 2; // the opening in the middle
const FRONT = 0.1; // the blocks stand out from the wall
const JOINT = [FRONT, FRONT + 0.004];
const COURSE = 0.5; // the height of a block
const BLOCK_LENGTH = 1.1;
const SIDES = [-1, 1];

const halfOf = (i) => (i === DOOR ? 1.05 : 0.62); // of the width of an opening

function buildBank(house) {
  const floor = house.stairs(house.half, 3, GREY_STONE);
  const upper = floor + 5; // where the upper storey begins
  const top = upper + 6.1;
  const openings = [-5.2, -2.75, 0, 2.75, 5.2].map((along, i) => {
    const middle = (along * house.half) / 7.5;
    const across = [middle - halfOf(i), middle + halfOf(i)];
    return { middle, across, foot: i === DOOR ? floor : floor + 1.35, spring: floor + 3 };
  });
  house.setHeights(top + 2);
  addGroundFloor(house, openings, floor, upper);
  addJoints(house, openings, floor, upper);
  for (const side of SIDES) {
    // the ends of the blocks
    const end = house.upright(
      [side * house.half, -0.6],
      [side * house.half, 0.1],
      floor - 0.5,
      upper,
    );
    house.sheet('trim', end, [side, 0, 0], BLOCKS);
  }

  house.cornice([-house.half, house.half], upper - 0.32, 0.1, 0.24, PALE_STONE, true);
  addUpperStorey(house, openings, upper, top);
  addRoof(house, top);
  for (const along of [-1.75, 1.75]) {
    house.lantern(along, floor + 3.2);
  }

  // a marble plate with the opening hours
  const plate = made('stone', '#e2dccd');
  house.box('trim', [1.55, 2], [floor + 1.35, floor + 1.95], [0.1, 0.13], plate);
  const look = { back: '#cfc3a6', isBronze: true };
  addName(house, 'BANCO DEI COMMERCI', [8.6, 0.58], [0, top - 0.75, 0.125], look);
}

// ---------- the ground floor

function addGroundFloor(house, openings, floor, upper) {
  let left = -house.half;
  openings.forEach((opening, i) => {
    const next = openings[i + 1];
    const right = next ? (opening.middle + next.middle) / 2 : house.half;
    house.archedWall('trim', [left, right], [floor, upper], FRONT, BLOCKS, opening, 0.5, null);
    left = right;
    const isDoor = i === DOOR;
    house.halfDisc('pane', opening, -0.36, windowGlass(house.isDark && isDoor, 0.8));
    if (isDoor) {
      const { across, spring } = opening;
      house.door(across, [floor, spring], -0.36, BRONZE, 5);
      house.box('trim', across, [spring - 0.05, spring + 0.1], [-0.36, -0.36 + 0.14], BRONZE);
    } else {
      addBarredWindow(house, opening);
    }

    addWedges(house, opening, i);
  });
}

function addBarredWindow(house, { across, foot, middle, spring }) {
  const [left, right] = across;
  const half = halfOf(0);
  house.face('pane', across, [foot, spring], -0.36, windowGlass(false, 0.8));
  house.box('trim', [left - 0.1, right + 0.1], [foot - 0.16, foot], [0, 0.2], PALE_STONE);
  for (let i = 1; i < 8; i++) {
    const along = left + (i * half) / 4;
    const top = spring + Math.sqrt(Math.max(0, half * half - (along - middle) ** 2));
    house.posts([along], 0.014, [foot, top], [-0.06, -0.03], IRON, 'flr');
  }

  const bars = [foot + 0.3, foot + 0.95, spring - 0.1];
  house.bars(across, bars, 0.04, [-0.07, -0.02], IRON, 'ftd');
}

/** The stones round an arch, with a bigger one in the middle. */
function addWedges(house, { middle, spring }, number) {
  const inner = halfOf(number);
  for (let i = 0; i < 9; i++) {
    const isKeystone = i === 4;
    const from = (Math.PI * i) / 9 + 0.02;
    const to = (Math.PI * (i + 1)) / 9 - 0.02;
    const outer = inner + (isKeystone ? 0.52 : 0.36);
    const out = isKeystone ? 0.22 : 0.15;
    const on = (radius, angle) => [...onCircle(middle, spring, radius, angle), out];
    const places = [on(inner, from), on(outer, from), on(outer, to), on(inner, to)];
    const light = 0.94 + (0.1 * ((i * 7) % 3)) / 3;
    house.sheet('trim', places, [0, 0, 1], shaded(BLOCKS, light));
  }
}

/** The dark lines between the blocks, which stop at the openings. */
function addJoints(house, openings, floor, upper) {
  const { half } = house;
  const addLine = (across, up) =>
    house.box('trim', across, [up, up + 0.035], JOINT, shaded(BLOCKS, 0.45), 'f');
  for (let row = 0, up = floor + COURSE; up < upper - 0.4; up += COURSE, row++) {
    const gaps = openings
      .map(({ middle }, i) => [middle - halfOf(i) - 0.4, middle + halfOf(i) + 0.4])
      .filter((_, i) => {
        const isBelowTop = up < openings[i].spring + halfOf(i) + 0.3;
        return isBelowTop && (i === DOOR || up > floor + 1.1);
      });
    let left = -half;
    for (const [from, to] of gaps) {
      addLine([left, from], up);
      left = to;
    }

    addLine([left, half], up);
    const first = -half + (row % 2 ? BLOCK_LENGTH / 2 : BLOCK_LENGTH);
    for (let along = first; along < half; along += BLOCK_LENGTH) {
      if (!gaps.some(([from, to]) => along > from && along < to)) {
        const height = [up + 0.035, Math.min(upper - 0.35, up + COURSE)];
        house.posts([along], 0.015, height, JOINT, shaded(BLOCKS, 0.5), 'f');
      }
    }
  }
}

// ---------- the upper storey

function addUpperStorey(house, openings, upper, top) {
  const across = [-house.half, house.half];
  house.face('wall', across, [upper, top], 0, PLASTER);
  openings.forEach(({ middle }, i) => addUpperWindow(house, middle, upper + 0.95, i));
  for (const along of [-house.half + 0.35, house.half - 0.35]) {
    house.pilaster(along, 0.5, [upper + 0.3, top - 1.15], 0, 0.16, PALE_STONE);
  }

  house.box('trim', across, [top - 1.15, top - 0.35], [0, 0.12], PALE_STONE);
  house.cornice(across, top - 0.35, 0.12, 0.36, PALE_STONE, true);
}

function addUpperWindow(house, middle, foot, number) {
  const top = foot + 2.5;
  const across = [middle - 0.58, middle + 0.58];
  const [left, right] = across;
  const glass = windowGlass(house.isDark && number === 3, 0.6);
  house.face('pane', across, [foot, top], 0.014, glass);
  const posts = [left + 0.04, middle, right - 0.04];
  house.posts(posts, 0.035, [foot, top], [0.014, 0.06], PALE_STONE, 'flr');
  const bars = [foot, foot + 0.85, foot + 1.7, top - 0.06];
  house.bars(across, bars, 0.05, [0.014, 0.055], PALE_STONE, 'ftd');
  const sides = [foot - 0.02, top + 0.16];
  house.box('trim', [left - 0.18, left], sides, [0, 0.1], PALE_STONE);
  house.box('trim', [right, right + 0.18], sides, [0, 0.1], PALE_STONE);
  house.box('trim', [left - 0.18, right + 0.18], [top, top + 0.2], [0, 0.12], PALE_STONE);
  house.box('trim', [left - 0.28, right + 0.28], [foot - 0.2, foot - 0.02], [0, 0.2], PALE_STONE);
  const cover = top + 0.24;
  if (number % 2) {
    house.box('trim', [left - 0.3, right + 0.3], [cover, cover + 0.1], [0, 0.24], PALE_STONE);
  } else {
    addWindowGable(house, middle, across, cover, { height: 0.46, half: 0.9 });
  }
}

/** The balustrade, and a low tiled roof behind it. */
function addRoof(house, top) {
  const { half } = house;
  const across = [-half, half];
  const plinth = shaded(PALE_STONE, 0.94);
  house.box('trim', across, [top - 0.1, top + 0.43], [-0.62, 0.02], plinth, 'fbt');
  house.box('trim', across, [top + 0.42, top + 0.56], [-0.32, 0.06], PALE_STONE);
  house.backWall([0, top + 0.5], DEPTH, PLASTER);
  house.box('trim', across, [top + 1.2, top + 1.34], [-0.34, 0.08], PALE_STONE);
  for (let along = -half + 0.4; along < half; along += 0.32) {
    const isPost = Math.abs(((along + half - 0.4) / 0.32) % 8) < 0.01;
    const color = shaded(PALE_STONE, isPost ? 1 : 0.92);
    const width = isPost ? 0.15 : 0.06;
    house.posts([along], width, [top + 0.56, top + 1.2], [-0.24, -0.02], color, 'flr');
  }

  house.roofAlong(top + 0.5, top + 2.4, [-0.6, -DEPTH], ROOF_TILES, [0, 0, 4, 2]);
  for (const side of SIDES) {
    house.sideWall(side, [-0.6, top + 0.5], DEPTH, PLASTER);
    house.sideGable(side, top + 0.4, top + 2.4, [-0.4, -DEPTH], PLASTER);
  }
}

export { buildBank };
