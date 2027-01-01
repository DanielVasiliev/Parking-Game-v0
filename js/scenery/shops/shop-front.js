// The front of a shop: woodwork with a window and a door, or the open gate of a workshop. x goes
// along the front with 0 in the middle, and z out to the street.

import { Shapes, placeAt } from '../../picture/shapes.js';
import { barberPole } from './barber-shapes.js';
import { hangSign } from './hanging-signs.js';
import { ROOM_HEIGHT } from './shop-fittings.js';
import { SHOPS } from './shop-kinds.js';

const T = THREE;
const DOOR_WIDTH = 1.14; // with its posts, on the right
const BOARD_HEIGHT = 2.54; // the middle of the board with the sign
const SIDES = [-1, 1];
const SHUTTER_HEIGHT = 2.12; // metres
const SLAT = 0.088;
const PALE = 1.35; // how much lighter the panels are than the frame

const doorStart = (width) => width / 2 - DOOR_WIDTH;

function addFront(shapes, width, kind, isShut) {
  if (SHOPS[kind].isOpen) {
    addGate(shapes, width, SHOPS[kind], isShut);
  } else {
    addWoodwork(shapes, width, SHOPS[kind]);
    addDoorstep(shapes, width);
    if (SHOPS[kind].awning) {
      addAwning(shapes, width, SHOPS[kind].awning);
    }

    if (SHOPS[kind].hasPole) {
      barberPole(shapes, 0.06 - width / 2, 1.72, 0.24);
    }
  }

  if (SHOPS[kind].hangs) {
    hangSign(shapes, SHOPS[kind].hangs, 0.3 - width / 2);
  }
}

/** Stone posts, the sign, and what shuts it at night: a rolled-up shutter or a wooden gate. */
function addGate(shapes, width, { board, hasBranch, hasWoodenGate, woodwork }, isShut) {
  shapes.madeOf('stone');
  for (const side of SIDES) {
    const x = side * (width / 2 - 0.09);
    shapes.box(x, ROOM_HEIGHT / 2 - 0.35, 0.01, 0.18, ROOM_HEIGHT + 0.7, 0.2, '#a2967e');
  }

  shapes
    .madeOf()
    .box(0, BOARD_HEIGHT, 0.02, width, 0.38, 0.16, board)
    .box(0, 2.75, 0.05, width + 0.12, 0.05, 0.26, woodwork);
  if (hasWoodenGate) {
    addWoodenGate(shapes, width, woodwork, isShut);
  } else {
    addShutter(shapes, width, isShut);
  }

  if (hasBranch) {
    addBranch(shapes, 0.35 - width / 2);
  }

  shapes
    .madeOf('stone')
    .box(0, -0.33, 0.02, width - 0.3, 0.66, 0.3, '#8f8776')
    .madeOf();
}

/** Rolled up, in its rails, or down to the ground. */
function addShutter(shapes, width, isShut) {
  shapes.madeOf('metal').disc(0, 2.24, -0.12, 0.16, width - 0.4, '#6f6f66', 'x', 14);
  for (const side of SIDES) {
    shapes.box(side * (width / 2 - 0.2), 1.1, -0.08, 0.05, 2.2, 0.07, '#5a5a52');
  }

  const across = width - 0.4;
  if (isShut) {
    const count = Math.round(SHUTTER_HEIGHT / SLAT);
    for (let i = 0; i < count; i++) {
      const slat = new T.BoxGeometry(across, SLAT - 0.008, 0.02);
      shapes.add(slat, i % 2 ? '#6f6f66' : '#67675f', placeAt(0, SLAT * (i + 0.5), -0.1, -0.25));
    }

    shapes.box(0, 0.09, -0.075, 0.3, 0.05, 0.04, '#3a3a36'); // the handle with the lock
  }

  shapes.box(0, isShut ? 0.03 : 2.06, -0.1, across, 0.07, 0.03, '#5d5d55');
}

/** Two leaves of heavy boards, open against the side walls or shut. */
function addWoodenGate(shapes, width, woodwork, isShut) {
  const BOARDS = 6;
  const BOARD = 0.19;
  const pale = new T.Color(woodwork).multiplyScalar(PALE);
  shapes.madeOf('wood').box(0, 2.3, -0.04, width - 0.36, 0.1, 0.12, woodwork);
  if (isShut) {
    addShutLeaves(shapes, width, woodwork, pale);
    return;
  }

  for (const side of SIDES) {
    const x = side * (width / 2 - 0.13);
    for (let i = 0; i < BOARDS; i++) {
      const z = -0.16 - BOARD * i;
      shapes.box(x, 1.14, z, 0.06, 2.2, BOARD - 0.015, i % 2 ? woodwork : pale);
    }

    for (const y of [0.4, 1.85]) {
      shapes
        .madeOf('metal')
        .box(x - side * 0.035, y, -0.55, 0.015, 0.07, 0.95, '#2e2b28')
        .madeOf('wood');
    }
  }
}

function addShutLeaves(shapes, width, woodwork, pale) {
  const across = width - 0.4;
  const count = 2 * Math.round(across / 0.4); // as many on each leaf
  const board = across / count;
  for (let i = 0; i < count; i++) {
    const x = (i + 0.5) * board - across / 2;
    shapes.box(x, 1.14, -0.12, board - 0.012, 2.24, 0.06, i % 2 ? woodwork : pale);
  }

  shapes.madeOf('metal');
  for (const side of SIDES) {
    for (const y of [0.4, 1.85]) {
      shapes.box((side * across) / 4, y, -0.08, across / 2 - 0.12, 0.07, 0.015, '#2e2b28');
    }
  }

  shapes.box(0, 1.1, -0.07, 0.34, 0.06, 0.03, '#2e2b28').madeOf('wood'); // the bolt
}

/** A bunch of leaves on a stick over the gate: the old sign that there is wine to taste. */
function addBranch(shapes, x) {
  const LEAVES = 46;
  shapes.madeOf('wood').box(x, 3.42, 0.22, 0.03, 0.03, 0.44, '#5a4028').madeOf();
  for (let i = 0; i < LEAVES; i++) {
    const angle = i * 2.4;
    const down = i / LEAVES;
    const out = 0.05 + 0.15 * Math.sin(Math.PI * Math.min(1, down * 1.15 + 0.1));
    const leaf = new T.IcosahedronGeometry(0.062, 0).scale(1, 1.25, 0.35);
    const place = placeAt(
      x + Math.cos(angle) * out,
      3.4 - down * 0.48,
      0.36 + Math.sin(angle) * out,
      0.5,
      angle,
      0.4,
    );
    shapes.add(leaf, ['#5d7a3c', '#4c6a34', '#758b48'][i % 3], place);
  }
}

function addWoodwork(shapes, width, { board, woodwork }) {
  const wood = new T.Color(woodwork);
  const pale = wood.clone().multiplyScalar(PALE);
  const left = -width / 2;
  const door = doorStart(width);
  const windowWidth = door - left;
  const middle = (left + door) / 2;
  for (const x of [left + 0.06, door, width / 2 - 0.06]) {
    shapes.box(x, ROOM_HEIGHT / 2 - 0.35, 0.0, 0.12, ROOM_HEIGHT + 0.7, 0.17, wood);
  }

  shapes
    .madeOf('wood')
    .box(0, BOARD_HEIGHT, 0.02, width, 0.38, 0.16, board)
    .box(0, 2.75, 0.05, width + 0.12, 0.05, 0.26, wood)
    .box(0, 2.34, 0.03, width, 0.04, 0.2, wood)
    .box(middle, -0.1, 0, windowWidth, 1.14, 0.13, wood)
    .box(middle, 0.485, 0.03, windowWidth, 0.05, 0.24, pale);
  const panes = Math.max(1, Math.round(windowWidth / 1.25));
  const paneWidth = (windowWidth - 0.12) / panes;
  for (let i = 0; i < panes; i++) {
    const start = left + 0.06;
    shapes.box(start + paneWidth * (i + 0.5), 0.17, 0.07, paneWidth - 0.2, 0.4, 0.02, pale);
    if (i) {
      shapes.box(start + paneWidth * i, 1.42, 0, 0.055, 1.86, 0.1, wood);
    }
  }

  shapes.box(middle, 1.98, 0, windowWidth, 0.045, 0.09, wood);
}

function addDoorstep(shapes, width) {
  const middle = (doorStart(width) + width / 2) / 2;
  shapes
    .madeOf('stone')
    .box(middle, -0.3, 0.1, 1.1, 0.64, 0.42, '#a99c84')
    .box(middle, -0.5, 0.3, 1.2, 0.64, 0.56, '#9f927b')
    .madeOf();
}

/** Striped cloth on two rods, with a short hanging edge. */
function addAwning(shapes, width, stripes) {
  const COUNT = 12;
  const LENGTH = 0.82;
  const TILT = 0.42;
  const down = Math.sin(TILT) * LENGTH;
  const out = Math.cos(TILT) * LENGTH;
  const stripeWidth = width / COUNT;
  shapes.madeOf('cloth');
  for (let i = 0; i < COUNT; i++) {
    const x = -width / 2 + stripeWidth * (i + 0.5);
    const color = stripes[i % 2];
    const stripe = new T.BoxGeometry(stripeWidth, 0.015, LENGTH);
    shapes.add(stripe, color, placeAt(x, 2.33 - down / 2, 0.1 + out / 2, TILT));
    shapes.box(x, 2.33 - down - 0.07, 0.1 + out, stripeWidth, 0.14, 0.012, color);
  }

  for (const side of SIDES) {
    const rod = new T.BoxGeometry(0.02, 0.02, LENGTH);
    const place = placeAt(side * (width / 2 - 0.05), 2.0, 0.1 + LENGTH * 0.46, 0.05);
    shapes.add(rod, '#4a4640', place);
  }
}

/** The door, from its hinge at x = 0 towards the window. */
function doorShape(kind) {
  const wood = new T.Color(SHOPS[kind].woodwork);
  const pale = wood.clone().multiplyScalar(PALE);
  const middle = -0.43;
  const shapes = new Shapes()
    .madeOf('wood')
    .box(middle, 0.24, 0, 0.86, 0.44, 0.06, wood)
    .box(middle, 0.25, 0.035, 0.62, 0.26, 0.02, pale);
  for (const side of SIDES) {
    shapes.box(middle + side * 0.39, 1.2, 0, 0.09, 2.3, 0.06, wood);
  }

  shapes.box(middle, 2.28, 0, 0.86, 0.1, 0.06, wood);
  if (SHOPS[kind].hasDoorCurtain) {
    addDoorCurtain(shapes, middle);
  }

  for (const z of [-0.06, 0.06]) {
    shapes.box(middle - 0.34, 1.08, z, 0.03, 0.2, 0.05, '#c2a35c'); // the handle
  }

  return shapes.geometry();
}

/** Gathered cloth behind the glass, on a brass rod. */
function addDoorCurtain(shapes, middle) {
  const FOLDS = 9;
  const WIDTH = 0.7;
  shapes.madeOf('cloth');
  for (let i = 0; i < FOLDS; i++) {
    const x = middle - WIDTH / 2 + (WIDTH * (i + 0.5)) / FOLDS;
    shapes.disc(x, 1.33, -0.035, WIDTH / FOLDS / 1.7, 1.72, i % 2 ? '#d9cba9' : '#cdbd98', 'y', 6);
  }

  shapes
    .madeOf('metal')
    .disc(middle, 2.2, -0.035, 0.012, WIDTH + 0.06, '#b8954e', 'x', 6)
    .madeOf();
}

export { BOARD_HEIGHT, addFront, doorShape, doorStart };
