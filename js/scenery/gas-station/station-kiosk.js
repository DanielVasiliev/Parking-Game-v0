// The kiosk of the gas station: tiles below, glass above, and what one sees behind the glass.

import { CREAM, RED, YELLOW, CHROME, BLUE, sign, write } from './station-parts.js';
import { KIOSK } from '../../town/gas-station.js';

const CEILING = 2.72;
const SILL = 0.82; // the glass begins here
const WALL = 0.12; // thick
const DOOR = [1.25, 2.2]; // from and to along the front
const TILES = '#5c7f73';
const PLASTER = '#d8ccae';
const FLOOR = '#8f7f66';
const FRAME = '#cfcabb';
const WOOD = '#6b4a2e';
const CANS = [RED, YELLOW, BLUE, '#3f6b45', CREAM];

/** "deepest" is the lowest ground around it, below 0. */
function addKiosk(station, deepest) {
  const { shapes } = station;
  const { depth, width } = KIOSK;
  const half = width / 2;
  // foot and floor
  shapes.madeOf('stone');
  shapes.box(
    0,
    (deepest - 0.3) / 2,
    -depth / 2,
    width + 0.1,
    -deepest + 0.3,
    depth + 0.1,
    '#8d8778',
  );
  shapes.madeOf('stone').box((DOOR[0] + DOOR[1]) / 2, -0.11, 0.2, 1.15, 0.16, 0.36, '#9a9384');

  // the back wall, and half of both sides
  shapes.madeOf('stone');
  shapes.box(0, CEILING / 2, -depth + WALL / 2, width, CEILING, WALL, PLASTER);
  const solidDepth = 1.5;
  for (const side of [-1, 1]) {
    const x = side * (half - WALL / 2);
    shapes.box(x, CEILING / 2, -depth + solidDepth / 2, WALL, CEILING, solidDepth, PLASTER);
    shapes.madeOf('none');
    shapes.box(x, SILL / 2, -(depth - solidDepth) / 2, WALL, SILL, depth - solidDepth, TILES);
    shapes.box(x + side * 0.012, SILL / 2, -depth / 2 + 0.03, WALL, SILL, depth - 0.06, TILES);
    shapes.madeOf('stone');
  }

  addFront(shapes, half);
  addInside(station, half);
  addGlass(station, half, solidDepth);
  addWritings(station, half);
}

function addFront(shapes, half) {
  const [doorLeft, doorRight] = DOOR;
  const { depth } = KIOSK;
  for (const [from, to] of [
    [-half, doorLeft],
    [doorRight, half],
  ]) {
    shapes.madeOf('none');
    shapes.box((from + to) / 2, SILL / 2, -WALL / 2, to - from, SILL, WALL, TILES);
    shapes.madeOf('stone');
    shapes.box((from + to) / 2, SILL + 0.02, -WALL / 2, to - from, 0.04, WALL + 0.05, '#b5ac98');
  }

  shapes.madeOf('metal');
  for (const x of [-half + 0.04, -1.35, 0, doorLeft, doorRight, half - 0.04]) {
    shapes.box(x, CEILING / 2 + SILL / 2, -WALL / 2, 0.06, CEILING - SILL, 0.07, FRAME);
  }

  for (const side of [-1, 1]) {
    shapes.box(side * (half - WALL / 2), SILL + 0.02, -0.75, WALL + 0.04, 0.04, 1.5, FRAME);
  }

  shapes.box(0, 2.12, -WALL / 2, half * 2, 0.05, 0.07, FRAME);
  // the door
  const middle = (doorLeft + doorRight) / 2;
  shapes.box(middle, 0.16, -WALL / 2, doorRight - doorLeft - 0.06, 0.3, 0.05, FRAME);
  shapes.box(middle, 1.02, -WALL / 2, doorRight - doorLeft - 0.06, 0.05, 0.05, FRAME);
  shapes.box(doorLeft + 0.14, 1.12, 0, 0.03, 0.26, 0.05, CHROME);
  // a red band all the way round under the roof
  shapes
    .madeOf('none')
    .box(0, CEILING - 0.17, -depth / 2, half * 2 + 0.06, 0.34, depth + 0.06, RED);
}

/** Counter, shelves with oil cans, a till and a telephone. */
function addInside({ inside: shapes }, half) {
  const back = -KIOSK.depth + WALL;
  const wide = half * 2 - WALL * 2;
  shapes.madeOf('stone').box(0, CEILING / 2, back + 0.006, wide, CEILING, 0.012, PLASTER);
  shapes.madeOf('none').box(0, 0.02, -KIOSK.depth / 2, wide, 0.01, KIOSK.depth - 0.3, FLOOR);
  shapes.madeOf('wood');
  shapes.box(-1.2, 0.48, -0.95, 1.9, 0.96, 0.5, WOOD);
  shapes.box(-1.2, 0.98, -0.95, 2.0, 0.04, 0.58, '#8a6238');
  for (const up of [1.05, 1.42, 1.79]) {
    shapes.madeOf('wood').box(-0.6, up, back + 0.13, 3.4, 0.03, 0.26, '#8a6238');
    shapes.madeOf('metal');
    for (let i = 0; i < 17; i++) {
      if ((i * 7 + Math.round(up * 10)) % 5) {
        const paint = CANS[(Math.floor(i / 3) + Math.round(up * 10)) % CANS.length];
        const x = -2.2 + i * 0.2;
        if (up > 1.5) {
          shapes.disc(x, up + 0.115, back + 0.14, 0.07, 0.2, paint, 'y', 10);
        } else {
          shapes.box(x, up + 0.125, back + 0.14, 0.14, 0.22, 0.09, paint);
        }
      }
    }
  }

  shapes.madeOf('none');
  shapes.box(-1.75, 1.12, -0.98, 0.34, 0.24, 0.32, '#4b5a52'); // the till
  shapes.box(-0.5, 1.05, -0.98, 0.2, 0.1, 0.22, '#1c1b1a'); // the telephone
  shapes.box(-0.5, 1.13, -0.98, 0.24, 0.05, 0.06, '#1c1b1a');
  shapes.madeOf('none');
  shapes.disc(half - 0.5, 0.33, back + 0.35, 0.3, 0.17, '#1c1b1a', 'y', 20); // tyres
  shapes.disc(half - 0.5, 0.15, back + 0.35, 0.3, 0.17, '#232220', 'y', 20);
}

function addGlass({ glass }, half, solidDepth) {
  const height = 2.38 - SILL;
  const middle = SILL + height / 2;
  const [doorLeft, doorRight] = DOOR;
  const pane = (x, y, z, width, tall, turn) => glass.push({ x, y, z, width, tall, turn });
  pane((-half + doorLeft) / 2, middle, -0.05, doorLeft + half, height, 0);
  pane((doorRight + half) / 2, middle, -0.05, half - doorRight, height, 0);
  pane((doorLeft + doorRight) / 2, 1.2, -0.05, doorRight - doorLeft, 1.8, 0);
  const sideWidth = KIOSK.depth - solidDepth;
  for (const side of [-1, 1]) {
    pane(side * (half - 0.05), middle, -sideWidth / 2, sideWidth, height, (side * Math.PI) / 2);
  }
}

function addWritings({ isDark, signs }, half) {
  const lines = (texts, back, ink) => (context, width, height) => {
    context.fillStyle = back;
    context.fillRect(0, 0, width, height);
    const row = height / texts.length;
    texts.forEach((text, i) =>
      write(context, text, [width / 2, row * (i + 0.5)], row * 0.62, ink, width * 0.86),
    );
  };

  const band = (context, width, height) => {
    write(context, 'OLIO  ·  BENZINA  ·  GRASSAGGIO', [width / 2, height / 2], height * 0.7, CREAM);
  };

  const up = CEILING - 0.17;
  signs.push(sign([-0.2, up, 0.036], [3.9, 0.24], band, { glow: 0.3, isDark }));
  const turn = Math.PI / 2;
  const oil = lines(['OLIO', 'MOTORE'], YELLOW, '#5a1710');
  signs.push(sign([half + 0.014, 1.7, -2.2], [0.8, 0.5], oil, { isDark, turn }));
  signs.push(sign([-half - 0.014, 1.7, -2.2], [0.8, 0.5], oil, { isDark, turn: -turn }));
  const noSmoking = lines(['VIETATO', 'FUMARE'], '#e8e2cf', RED);
  signs.push(sign([half - 0.2, 0.55, 0.012], [0.34, 0.22], noSmoking, { isDark }));
  const back = lines(['BENZINA'], '#d8ccae', '#8f3a2a');
  const behind = { isDark, turn: Math.PI };
  signs.push(sign([0, 1.75, -KIOSK.depth - 0.01], [3, 0.6], back, behind));
}

export { CEILING, addKiosk };
