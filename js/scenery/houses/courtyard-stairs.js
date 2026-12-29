// The far wall of a courtyard: an outside staircase to a small landing, doors, and windows.

import { HALF_YARD, YARD_END } from '../../town/courtyards.js';
import { shaded } from '../colors.js';
import { spread } from './front.js';

const FAR_WALL = -YARD_END;
const STEPS = 13;
const STEP_HEIGHT = 0.19; // metres
const STEP_LENGTH = 0.29;
const RAIL_OUT = FAR_WALL + 1.13;

const ordered = (a, b) => [Math.min(a, b), Math.max(a, b)];

/** "side" is 1 when they go up to the right, else -1. Gives the height of the landing. */
function addStairs(yard, side) {
  const { floor, house, middle, plaster } = yard;
  const { front, stone } = house;
  const start = -HALF_YARD + 0.25;
  for (let i = 0; i < STEPS; i++) {
    const along = middle + side * (start + i * STEP_LENGTH);
    const up = floor + STEP_HEIGHT * (i + 1);
    const block = ordered(along, along + side * 0.3);
    const tread = ordered(along - side * 0.03, along + side * 0.3);
    const wall = [FAR_WALL, FAR_WALL + 1.15];
    front.box('wall', block, [floor, up], wall, shaded(plaster, 0.92), side > 0 ? 'lf' : 'rf');
    front.box('trim', tread, [up - 0.05, up], [FAR_WALL, FAR_WALL + 1.19], stone, 'tflr');
  }

  const landing = floor + STEP_HEIGHT * STEPS;
  addLandingAndRails(yard, side, middle + side * (start + STEPS * STEP_LENGTH), landing);
  addYardDoor(house, middle + side * 2.9, 0.6, [landing, 2.3], '#3f4d3c');
  addYardDoor(house, middle + side * 1.75, 0.62, [floor, 2.1], '#4d3425');
  return landing;
}

function addLandingAndRails({ floor, house, middle }, side, start, landing) {
  const { front, iron, stone } = house;
  const [left, right] = ordered(start, middle + side * (HALF_YARD - 0.05));
  const slab = [landing - 0.16, landing];
  front.box('trim', [left, right], slab, [FAR_WALL, FAR_WALL + 1.19], stone, 'tbflr');
  for (const along of spread(left + 0.05, right, 0.13)) {
    const out = [FAR_WALL + 1.12, FAR_WALL + 1.134];
    front.box('trim', [along, along + 0.014], [landing, landing + 0.9], out, iron, 'lrf');
  }

  const rail = [landing + 0.9, landing + 0.935];
  front.box('trim', [left, right], rail, [FAR_WALL + 1.1, FAR_WALL + 1.15], iron, 'tbf');
  const from = [middle + side * (-HALF_YARD + 0.25), floor + 1.05, RAIL_OUT];
  const to = [start, landing + 0.92, RAIL_OUT];
  front.tube(from, to, 0.02, iron, 5);
  for (let i = 0; i < STEPS; i++) {
    const part = (i + 0.5) / STEPS;
    const along = from[0] + (to[0] - from[0]) * part;
    const top = from[1] + (to[1] - from[1]) * part;
    const foot = floor + STEP_HEIGHT * (i + 1);
    front.tube([along, foot, RAIL_OUT], [along, top, RAIL_OUT], 0.009, iron, 4);
  }
}

function addYardDoor({ chances, front, stone }, along, half, [bottom, height], color) {
  const frame = [along - half, along + half];
  const leaf = [along - half + 0.14, along + half - 0.14];
  const wood = chances.made('wood', color, 0.05);
  front.panel('trim', frame, [bottom, bottom + height], FAR_WALL + 0.02, stone);
  front.panel('trim', leaf, [bottom, bottom + height - 0.15], FAR_WALL + 0.035, wood);
}

function addYardWindow({ house }, along, bottom, height) {
  const { chances, frame, front, shutterWood, stone, town } = house;
  const half = 0.42;
  const left = along - half;
  const right = along + half;
  const top = bottom + height;
  const across = [left, right];
  const up = [bottom, top];
  const stones = [bottom - 0.1, top + 0.1];
  front.panel('trim', [left - 0.1, right + 0.1], stones, FAR_WALL + 0.02, stone);
  const isLit = town.isDark && chances.chance(0.5);
  front.glass(across, up, FAR_WALL + 0.03, isLit, chances.random(), chances.random());
  for (const bar of [bottom, bottom + height * 0.5, top - 0.05]) {
    const out = [FAR_WALL + 0.03, FAR_WALL + 0.06];
    front.box('trim', across, [bar, bar + 0.045], out, frame, 'tf');
  }

  for (const bar of [left, along - 0.025, right - 0.05]) {
    const out = [FAR_WALL + 0.03, FAR_WALL + 0.065];
    front.box('trim', [bar, bar + 0.05], up, out, frame, 'lrf');
  }

  const sill = [bottom - 0.16, bottom - 0.08];
  front.box('trim', [left - 0.16, right + 0.16], sill, [FAR_WALL, FAR_WALL + 0.15], stone, 'tf');
  for (const shutter of [
    [left - 0.12 - half, left - 0.12],
    [right + 0.12, right + 0.12 + half],
  ]) {
    const out = [FAR_WALL + 0.02, FAR_WALL + 0.06];
    front.box('trim', shutter, up, out, shutterWood, 'lrtf');
  }
}

export { addStairs, addYardWindow };
