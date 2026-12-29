// The front of a shop: woodwork with a window and a door, or the open gate of a workshop. x goes
// along the front with 0 in the middle, and z out to the street.

import { Shapes, placeAt } from '../../picture/shapes.js';
import { ROOM_HEIGHT } from './shop-fittings.js';
import { SHOPS } from './shop-kinds.js';

const T = THREE;
const DOOR_WIDTH = 1.14; // with its posts, on the right
const BOARD_HEIGHT = 2.54; // the middle of the board with the sign
const SIDES = [-1, 1];
const PALE = 1.35; // how much lighter the panels are than the frame

const doorStart = (width) => width / 2 - DOOR_WIDTH;

function addFront(shapes, width, kind) {
  if (SHOPS[kind].isOpen) {
    addGate(shapes, width, SHOPS[kind]);
  } else {
    addWoodwork(shapes, width, SHOPS[kind]);
    addDoorstep(shapes, width);
    if (SHOPS[kind].awning) {
      addAwning(shapes, width, SHOPS[kind].awning);
    }
  }
}

/** Stone posts, the sign, and a rolled-up shutter in its rails. */
function addGate(shapes, width, { board, woodwork }) {
  shapes.madeOf('stone');
  for (const side of SIDES) {
    const x = side * (width / 2 - 0.09);
    shapes.box(x, ROOM_HEIGHT / 2 - 0.35, 0.01, 0.18, ROOM_HEIGHT + 0.7, 0.2, '#a2967e');
  }

  shapes
    .madeOf()
    .box(0, BOARD_HEIGHT, 0.02, width, 0.38, 0.16, board)
    .box(0, 2.75, 0.05, width + 0.12, 0.05, 0.26, woodwork)
    .madeOf('metal')
    .disc(0, 2.24, -0.12, 0.16, width - 0.4, '#6f6f66', 'x', 14);
  for (const side of SIDES) {
    shapes.box(side * (width / 2 - 0.2), 1.1, -0.08, 0.05, 2.2, 0.07, '#5a5a52');
  }

  shapes
    .box(0, 2.06, -0.1, width - 0.4, 0.07, 0.03, '#5d5d55')
    .madeOf('stone')
    .box(0, -0.33, 0.02, width - 0.3, 0.66, 0.3, '#8f8776')
    .madeOf();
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
