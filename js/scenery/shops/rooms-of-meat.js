// The room behind the window of the pork butcher: hams and sausages on hooks, marble, scales and a
// chopping block. x goes along the front with 0 in the middle, and -z into the room. "random" throws
// the dice for this shop.

import { placeAt } from '../../picture/shapes.js';
import { BACK_WALL, LOBBY_WIDTH, counter, lobby } from './shop-fittings.js';

const T = THREE;
const RAIL = 2.24; // metres above the floor
const STEEL = '#c2c4c0';
const MARBLE = '#ebe8de';
const RED_MARBLE = '#8a3a34';
const RIND = '#a5663f';
const FAT = '#ead2b8';
const LEAN = '#b03a34';
const SAUSAGE = '#9c4338';
const SALAMI = '#7c342c';
const MOULD = '#cdbfae'; // the white bloom on an old salami
const STRING = '#e6dabd';
const LEAF = '#4f7a42';

function rail(shapes, left, right, z) {
  shapes
    .madeOf('metal')
    .disc((left + right) / 2, RAIL, z, 0.016, right - left, STEEL, 'x', 8)
    .madeOf();
}

/** Gives the height where something can hang from the hook. */
function hook(shapes, x, z) {
  shapes
    .madeOf('metal')
    .box(x, RAIL - 0.06, z, 0.01, 0.14, 0.01, STEEL)
    .madeOf();
  return RAIL - 0.12;
}

/** Thick below and thin at the shank, with paler fat low down on the side of the street. */
function ham(shapes, x, z) {
  const top = hook(shapes, x, z);
  shapes
    .add(new T.CylinderGeometry(0.03, 0.075, 0.24, 9), RIND, placeAt(x, top - 0.12, z))
    .ball(x, top - 0.4, z, 0.16, RIND, [0.92, 1.35, 0.62], 2)
    .ball(x + 0.03, top - 0.5, z + 0.03, 0.13, FAT, [0.8, 0.85, 0.6], 2)
    .box(x, top - 0.02, z, 0.008, 0.08, 0.008, STRING);
}

/** A salami in its net of string. */
function salami(shapes, x, z, length, color) {
  const top = hook(shapes, x, z);
  const middle = top - 0.06 - length / 2;
  shapes
    .box(x, top - 0.03, z, 0.006, 0.08, 0.006, STRING)
    .disc(x, middle, z, 0.042, length - 0.06, color, 'y', 10)
    .ball(x, middle + length / 2 - 0.03, z, 0.042, color)
    .ball(x, middle - length / 2 + 0.03, z, 0.042, color);
  for (let up = -length / 2 + 0.06; up < length / 2; up += 0.09) {
    shapes.disc(x, middle + up, z, 0.044, 0.006, STRING, 'y', 10);
  }
}

/** Fresh sausages in a loop over the hook. */
function sausages(shapes, x, z) {
  const LINKS = 9;
  const top = hook(shapes, x, z);
  for (let i = 0; i < LINKS; i++) {
    const turn = Math.PI * (i / (LINKS - 1)); // down one side and up the other
    const across = Math.cos(turn) * 0.085;
    const down = 0.1 + Math.sin(turn) * 0.42;
    const link = new T.IcosahedronGeometry(0.036, 1).scale(1, 1.75, 1);
    shapes.add(link, SAUSAGE, placeAt(x + across, top - down, z, 0, 0, Math.cos(turn) * 0.5));
  }
}

/** Half a pig, seen from inside: the ribs, and fat round them. */
function sideOfPork(shapes, x, z) {
  const top = hook(shapes, x, z);
  shapes
    .ball(x, top - 0.26, z, 0.17, FAT, [0.85, 1.5, 0.55], 2)
    .ball(x, top - 0.78, z, 0.21, FAT, [0.9, 2.1, 0.5], 2)
    .ball(x + 0.01, top - 0.3, z + 0.045, 0.12, LEAN, [0.8, 1.4, 0.5], 2)
    .ball(x + 0.02, top - 0.8, z + 0.05, 0.16, '#b9564c', [0.8, 2, 0.45], 2);
  for (let i = 0; i < 7; i++) {
    shapes.box(x + 0.02, top - 0.6 - i * 0.065, z + 0.122, 0.19, 0.016, 0.012, FAT, 0.1);
  }
}

/** A white dish with cuts of meat and a few leaves. */
function dish(shapes, x, y, z, random, color) {
  shapes.box(x, y + 0.012, z, 0.4, 0.024, 0.3, '#f4f1e8');
  for (let i = 0; i < 4; i++) {
    const cut = new T.BoxGeometry(0.075, 0.05, 0.22);
    const place = placeAt(x - 0.135 + i * 0.09, y + 0.055, z, 0, random() * 0.24, 0.3);
    shapes.add(cut, i % 2 ? color : new T.Color(color).multiplyScalar(1.15), place);
    shapes.box(x - 0.165 + i * 0.09, y + 0.07, z, 0.016, 0.045, 0.2, FAT);
  }

  for (const side of [-1, 1]) {
    shapes.ball(x + side * 0.18, y + 0.04, z + 0.12, 0.035, LEAF, [1.2, 0.7, 1]);
  }
}

/** With two pans and a round dial, as they stood on every counter. */
function scales(shapes, x, y, z) {
  shapes
    .madeOf('metal')
    .box(x, y + 0.07, z, 0.36, 0.13, 0.24, '#a83a32')
    .box(x, y + 0.27, z - 0.04, 0.09, 0.28, 0.09, '#a83a32')
    .disc(x, y + 0.48, z - 0.02, 0.15, 0.07, '#a83a32', 'z', 22)
    .disc(x - 0.13, y + 0.18, z + 0.02, 0.12, 0.018, STEEL, 'y', 16)
    .madeOf()
    .disc(x, y + 0.48, z + 0.018, 0.128, 0.012, '#f3eedd', 'z', 22)
    .box(x + 0.02, y + 0.51, z + 0.028, 0.008, 0.1, 0.006, '#2a2522');
}

/** A block of wood on three legs, with a cleaver in it. */
function choppingBlock(shapes, x, z) {
  shapes.madeOf('wood').disc(x, 0.66, z, 0.27, 0.34, '#b98f58', 'y', 16);
  for (const angle of [0.4, 2.5, 4.6]) {
    shapes.disc(
      x + Math.cos(angle) * 0.18,
      0.25,
      z + Math.sin(angle) * 0.18,
      0.035,
      0.5,
      '#8a6840',
      'y',
      8,
    );
  }

  shapes
    .box(x + 0.17, 0.98, z, 0.16, 0.03, 0.035, '#5d3f28')
    .madeOf('metal')
    .box(x - 0.02, 0.92, z, 0.22, 0.15, 0.008, STEEL)
    .madeOf();
}

/** White tiles as far as people reach, with a red row on top. */
function tiles(shapes, left, right) {
  const TOP = 1.92;
  const middle = (left + right) / 2;
  const width = right - left;
  const joint = '#c9c3b3';
  for (let y = 0.2; y < TOP; y += 0.2) {
    shapes.box(middle, y, BACK_WALL + 0.012, width, 0.009, 0.012, joint);
  }

  for (let x = left + 0.2; x < right; x += 0.2) {
    shapes.box(x, TOP / 2, BACK_WALL + 0.012, 0.009, TOP, 0.012, joint);
  }

  shapes.box(middle, TOP + 0.05, BACK_WALL + 0.02, width, 0.1, 0.02, RED_MARBLE);
}

/** The butcher for pork: "norcini" from the hills round Norcia sold their hams in every town. */
function norcineria(shapes, width, random) {
  const left = -width / 2;
  const right = width / 2 - LOBBY_WIDTH;
  const middle = (left + right) / 2;
  lobby(shapes, width, '#6e2621', '#7d332c');
  tiles(shapes, left, right);

  // the window: a marble step with dishes, and what hangs above
  shapes
    .madeOf('stone')
    .box(middle, 0.3, -0.42, right - left - 0.16, 0.6, 0.56, RED_MARBLE)
    .box(middle, 0.62, -0.42, right - left - 0.12, 0.05, 0.62, MARBLE)
    .madeOf();
  for (const [i, color] of [LEAN, '#c4695c', '#a8342f', '#c98478', LEAN, '#8f2f2a'].entries()) {
    dish(shapes, left + 0.36 + i * 0.47, 0.645, -0.4, random, color);
  }

  rail(shapes, left + 0.08, right - 0.06, -0.42);
  const hanging = [
    (x) => ham(shapes, x, -0.42),
    (x) => salami(shapes, x, -0.42, 0.5, SALAMI),
    (x) => salami(shapes, x, -0.42, 0.4, MOULD),
    (x) => sausages(shapes, x, -0.42),
  ];
  for (let i = 0; i < 12; i++) {
    hanging[i % hanging.length](left + 0.26 + i * 0.235);
  }

  // the counter, and the block beside it
  const top = 1.045;
  counter(shapes, left + 0.1, right - 0.95, -1.72, '#d9d3c4', MARBLE);
  shapes.box((left + right - 0.85) / 2, 0.86, -1.455, right - left - 1.05, 0.07, 0.02, RED_MARBLE);
  scales(shapes, left + 0.42, top, -1.72);
  dish(shapes, right - 1.25, top, -1.7, random, '#c4695c');
  choppingBlock(shapes, right - 0.42, -1.45);

  // the large pieces on the back wall
  rail(shapes, left + 1.2, right - 0.1, BACK_WALL + 0.22);
  for (const x of [1.45, 1.95, 2.45]) {
    sideOfPork(shapes, left + x, BACK_WALL + 0.22);
  }
}

export { norcineria };
