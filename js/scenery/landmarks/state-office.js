// A state office of the thirties: travertine, square pillars two floors high, windows in strict
// rows, and hardly an ornament.

import { BLACK, GREY_STONE, LAMPLIGHT, made, paint, shaded, windowGlass } from '../colors.js';
import { addName } from './stone-letters.js';

const PLASTER = paint('#b9835a');
const TRAVERTINE = made('stone', '#cdbf9f');
const DULL = made('stone', '#b3a586');
const WOOD = made('wood', '#3f2a1e');
const IRON = made('metal', '#2b2a27');
const DEPTH = 13;
const HALL = 5.1; // half its width
const HALL_DEPTH = 2.2;
const DOORS = [-3.35, 0, 3.35];
const SIDES = [-1, 1];

function buildStateOffice(house) {
  const floor = house.stairs(house.half, 3, GREY_STONE);
  const upper = floor + 6.9; // where the upper storeys begin
  const top = upper + 7.4;
  house.setHeights(top + 1.5);
  for (const side of SIDES) {
    addWing(house, side, floor, upper);
  }

  addHall(house, floor, upper);
  addUpperStoreys(house, upper, top);
  addRoofEdge(house, top);
  for (const side of SIDES) {
    house.sideWall(side, [-0.6, top + 0.9], DEPTH, PLASTER);
  }

  addSmallThings(house, floor, top);
  const name = [0, upper - 0.57, 0.012];
  addName(house, 'INTENDENZA DI FINANZA', [9.2, 0.62], name, { back: '#cdbf9f' });
}

/** The ground floor beside the hall. */
function addWing(house, side, floor, upper) {
  const across = side < 0 ? [-house.half, -HALL] : [HALL, house.half];
  const middle = (across[0] + across[1]) / 2;
  house.face('trim', across, [floor - 0.2, floor + 1.1], 0.06, DULL);
  house.box('trim', across, [floor + 1.1, floor + 1.18], [0, 0.06], TRAVERTINE, 'ft');
  house.face('trim', across, [floor + 1.18, upper], 0, TRAVERTINE);
  for (const along of [middle - 1.2, middle + 1.2]) {
    addWingWindow(house, along, [floor + 1.75, floor + 1.75 + 1.75], false);
    addGrille(house, along, floor + 1.75, 1.75);
    addWingWindow(house, along, [floor + 4.55, floor + 4.55 + 1.5], false);
  }
}

function addWingWindow(house, along, up) {
  const [foot, top] = up;
  const half = 0.62;
  const across = [along - half, along + half];
  const frame = [foot, top + 0.14];
  const sill = [along - half - 0.16, along + half + 0.16];
  house.box('trim', sill, [foot - 0.14, foot], [0, 0.14], TRAVERTINE);
  house.box('trim', [across[0] - 0.14, across[0]], frame, [0, 0.07], TRAVERTINE, 'flrt');
  house.box('trim', [across[1], across[1] + 0.14], frame, [0, 0.07], TRAVERTINE, 'flrt');
  house.box('trim', across, [top, top + 0.14], [0, 0.07], TRAVERTINE, 'fdt');
  house.face('pane', across, up, 0.012, windowGlass(false, 0.5));
  const posts = [across[0] + 0.04, along, across[1] - 0.04];
  house.posts(posts, 0.035, up, [0.012, 0.06], WOOD, 'flr');
  const bar = foot + (top - foot) * 0.62;
  house.bars(across, [bar], 0.06, [0.012, 0.06], WOOD, 'ftd');
}

/** Iron bars in front of a window near the street. */
function addGrille(house, along, foot, height) {
  const half = 0.62;
  const top = foot + height;
  const posts = Array.from({ length: 8 }, (_, i) => along - half + ((i + 1) * half * 2) / 9);
  house.posts(posts, 0.012, [foot, top], [0.1, 0.125], IRON, 'flr');
  const bars = [foot + 0.25, foot + height * 0.5, top - 0.25];
  house.bars([along - half, along + half], bars, 0.035, [0.095, 0.13], IRON, 'ftd');
}

/** The hall of pillars, a storey and a half deep in shadow, with the way in at the back. */
function addHall(house, floor, upper) {
  const shadow = shaded(TRAVERTINE, 0.5);
  const beam = upper - 1.15; // its underside
  const across = [-HALL, HALL];
  house.box('trim', across, [beam, upper], [-HALL_DEPTH, 0], TRAVERTINE, 'f');
  const level = (up) => [
    [-HALL, up, 0],
    [HALL, up, 0],
    [HALL, up, -HALL_DEPTH],
    [-HALL, up, -HALL_DEPTH],
  ];
  house.sheet('trim', level(beam), [0, -1, 0], shaded(TRAVERTINE, 0.42));
  house.face('trim', across, [floor, beam], -HALL_DEPTH, shadow);
  house.sheet('trim', level(floor), [0, 1, 0], shaded(GREY_STONE, 0.66));
  for (const side of SIDES) {
    const wall = house.upright([side * HALL, 0], [side * HALL, -HALL_DEPTH], floor, beam);
    house.sheet('trim', wall, [-side, 0, 0], shadow);
  }

  for (const along of [-HALL + 0.3, -1.75, 1.75, HALL - 0.3]) {
    const pillar = [along - 0.36, along + 0.36];
    house.box('trim', pillar, [floor, beam], [-0.72, 0.04], TRAVERTINE, 'flrb');
    const foot = [along - 0.41, along + 0.41];
    house.box('trim', foot, [floor, floor + 0.22], [-0.77, 0.09], DULL, 'flrbt');
  }

  for (const along of DOORS) {
    addHallDoor(house, along, floor);
  }

  if (house.isDark) {
    for (const along of DOORS) {
      const lamp = [along - 0.12, along + 0.12];
      house.box('glow', lamp, [beam - 0.75, beam - 0.45], [-1.35, -1.1], paint(LAMPLIGHT));
      house.addLight([along, beam - 0.6, -1.2], [along, beam - 0.6, -HALL_DEPTH]);
    }
  }
}

/** A door at the back of the hall with a window over it. */
function addHallDoor(house, along, floor) {
  const back = -HALL_DEPTH;
  const frame = shaded(DULL, 0.62);
  const around = (half) => [along - half, along + half];
  house.box('trim', around(0.98), [floor, floor + 3.3], [back, back + 0.1], frame, 'flrt');
  house.door(around(0.8), [floor, floor + 3.1], back + 0.08, WOOD, 4);
  const window = [floor + 3.75, floor + 4.85];
  house.box('trim', around(0.7), window, [back, back + 0.05], frame, 'flrtd');
  const glass = windowGlass(house.isDark, 0.7);
  house.face('pane', around(0.62), [floor + 3.83, floor + 4.77], back + 0.055, glass);
}

/** Two rows of windows between flat stone strips. */
function addUpperStoreys(house, upper, top) {
  const across = [-house.half, house.half];
  house.face('wall', across, [upper, top], 0, PLASTER);
  house.box('trim', across, [upper - 0.02, upper + 0.28], [0, 0.16], TRAVERTINE);
  const alongs = [-8, -5.35, -2.7, 0, 2.7, 5.35, 8].map((x) => (x * house.half) / 9.6);
  for (const [foot, height] of [
    [upper + 0.95, 2.15],
    [upper + 4.25, 1.95],
  ]) {
    for (const along of alongs) {
      addUpperWindow(house, along, foot, height);
    }
  }
}

function addUpperWindow(house, along, foot, height) {
  const half = 0.6;
  const top = foot + height;
  const across = [along - half, along + half];
  const [left, right] = across;
  const sill = [left - 0.2, right + 0.2];
  house.box('trim', sill, [foot - 0.2, foot], [0, 0.15], TRAVERTINE);
  house.box('trim', [along - (half + 0.18), left], [foot, top], [0, 0.08], TRAVERTINE, 'flr');
  house.box('trim', [right, along + (half + 0.18)], [foot, top], [0, 0.08], TRAVERTINE, 'flr');
  house.box('trim', [left - 0.18, right + 0.18], [top, top + 0.2], [0, 0.1], TRAVERTINE);
  const isLit = house.isDark && (Math.round(along * 3) + Math.round(foot)) % 5 === 0;
  house.face('pane', across, [foot, top], 0.012, windowGlass(isLit, 0.55));
  const posts = [left + 0.04, along, right - 0.04];
  house.posts(posts, 0.035, [foot, top], [0.012, 0.06], WOOD, 'flr');
  const bars = [foot, foot + height * 0.33, foot + height * 0.66, top - 0.06];
  house.bars(across, bars, 0.05, [0.012, 0.055], WOOD, 'ftd');
  // The roller blinds are down as far as somebody left them.
  const down = [0, 0.35, 0.7, 0.15, 0.5][Math.abs(Math.round(along * 7 + foot * 3)) % 5];
  if (down) {
    const blind = [foot + height * (1 - down), top];
    house.face('trim', [left + 0.02, right - 0.02], blind, 0.075, made('louver', '#6d6a4e'));
  }
}

/** The flat roof with a low wall round it. */
function addRoofEdge(house, top) {
  const { half } = house;
  const across = [-half, half];
  house.box('trim', across, [top - 0.55, top - 0.3], [0, 0.07], TRAVERTINE);
  house.box('trim', [-half - 0.05, half + 0.05], [top, top + 0.22], [-0.5, 0.5], TRAVERTINE);
  house.box('trim', across, [top + 0.22, top + 1], [-0.35, 0.02], TRAVERTINE, 'fbt');
  house.backWall([0, top + 0.9], DEPTH, PLASTER);
  for (const [along, out] of [
    [across, [-DEPTH, -DEPTH + 0.3]],
    [
      [-half, -half + 0.3],
      [-DEPTH, -0.3],
    ],
    [
      [half - 0.3, half],
      [-DEPTH, -0.3],
    ],
  ]) {
    house.box('trim', along, [top + 0.4, top + 1], out, TRAVERTINE);
  }

  const roof = [
    [-half, top + 0.5, -0.3],
    [half, top + 0.5, -0.3],
    [half, top + 0.5, -DEPTH],
    [-half, top + 0.5, -DEPTH],
  ];
  house.sheet('trim', roof, [0, 1, 0], shaded(DULL, 0.7));
}

/** Rain pipes at both ends, a post box, and a board with notices beside the pillars. */
function addSmallThings(house, floor, top) {
  const { half } = house;
  // closes the joint with the house round the corner
  house.box('trim', [-half - 0.16, -half], [-0.6, top], [-0.4, -0.02], DULL, 'f');
  const pipes = SIDES.map((side) => side * (half - 0.1));
  const pipe = made('metal', '#6a5a46');
  house.posts(pipes, 0.05, [floor, top - 0.3], [0.01, 0.12], pipe, 'flr');

  const red = made('metal', '#8f2f26');
  const middle = (HALL + half) / 2;
  const box = (halfWidth, up, out, color) =>
    house.box('trim', [middle - halfWidth, middle + halfWidth], up, out, color);
  box(0.25, [floor + 0.95, floor + 1.75], [0.06, 0.34], red);
  box(0.19, [floor + 1.53, floor + 1.57], [0.34, 0.345], BLACK);
  box(0.28, [floor + 1.75, floor + 1.81], [0.06, 0.38], red);

  const board = [-middle - 0.4, -middle + 0.4];
  house.box('trim', board, [floor + 1.4, floor + 2.5], [0, 0.06], WOOD);
  for (const [along, up, width, height, color] of [
    [-middle - 0.17, floor + 2.16, 0.3, 0.42, '#e3dcc6'],
    [-middle + 0.18, floor + 2.2, 0.24, 0.34, '#d9cfb0'],
    [-middle - 0.02, floor + 1.68, 0.36, 0.3, '#e6e0cf'],
  ]) {
    const across = [along - width / 2, along + width / 2];
    house.face('trim', across, [up - height / 2, up + height / 2], 0.065, made('paper', color));
  }
}

export { buildStateOffice };
