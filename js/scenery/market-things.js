// What stands in the street in the market and around the workshops: stalls, tyres, drums, timber,
// a hand cart, a petrol pump. Each function builds one thing around its own middle, with the front
// to the north (-z). "prop" is its line in js/town/town.js.

import { placeAt } from '../picture/shapes.js';
import { addTray } from './goods.js';

const T = THREE;
const STRIPES = [
  ['#e6dcc0', '#5d7a52'],
  ['#e8dcc0', '#a8503c'],
  ['#ddd2b4', '#b98a4e'],
  ['#e3dac4', '#5f7480'],
];
const WOOD = '#8a6a45';
const DARK_WOOD = '#7a5a3c';
const POLE_WOOD = '#7d6242';
const TIMBER = ['#a8834f', '#b8935c', '#98744a', '#b08a55'];
const IRON = '#3a332c';
const STALL_WIDTH = 2.5;
const STALL_DEPTH = 1.2;
const STALL_POLES = [
  { z: -0.72, height: 2.02 },
  { z: 0.6, height: 2.4 },
];

// ---------- a stall

/** A table on trestles under a striped cloth on four poles. */
function stall(shapes, { isEmpty, leaves, prop, random }) {
  const { goods } = prop;
  const stripes = STRIPES[prop.cloth || 0];
  addStallFrame(shapes);
  addStallCloth(shapes, stripes);
  if (!isEmpty) {
    addStallTrays(shapes, { goods, leaves, random });
  }

  shapes
    .madeOf() // the scales
    .disc(1.02, 1.1, 0.42, 0.1, 0.025, '#d8d4c4', 'y', 12)
    .box(1.02, 0.98, 0.42, 0.12, 0.2, 0.12, '#5d605c');
  if (goods === 'formaggi') {
    for (let i = 0; i < 5; i++) {
      const color = i % 2 ? '#8f4a3a' : '#c9a878';
      shapes.disc(-0.9 + i * 0.3, 1.98, 0.3, 0.045, 0.3, color, 'y', 7); // salami
    }
  } else if (goods === 'panni') {
    hangUpCloth(shapes);
  }

  addStallCrates(shapes, goods === 'frutta' || goods === 'verdura');
}

function addStallFrame(shapes) {
  shapes.madeOf('wood').box(0, 0.74, 0, STALL_WIDTH, 0.04, STALL_DEPTH - 0.1, WOOD);
  for (const x of [-1.05, 1.05]) {
    for (const z of [-0.42, 0.42]) {
      shapes.box(x, 0.36, z, 0.05, 0.74, 0.05, DARK_WOOD);
    }
  }

  shapes.box(0, 0.3, 0.1, STALL_WIDTH - 0.3, 0.03, 0.5, DARK_WOOD);
  for (const x of [-STALL_WIDTH / 2, STALL_WIDTH / 2]) {
    for (const { height, z } of STALL_POLES) {
      shapes.disc(x, height / 2, z, 0.024, height, POLE_WOOD, 'y', 6);
    }
  }

  for (const { height, z } of STALL_POLES) {
    shapes.box(0, height, z, STALL_WIDTH + 0.1, 0.035, 0.035, POLE_WOOD);
  }
}

/** The roof with its short hanging edge, and the cloth in front of the table. */
function addStallCloth(shapes, stripes) {
  const COUNT = 10;
  const wide = STALL_WIDTH + 0.2;
  const tilt = Math.atan2(0.38, 1.32);
  shapes.madeOf('cloth');
  for (let i = 0; i < COUNT; i++) {
    const color = stripes[i % 2];
    const x = -STALL_WIDTH / 2 - 0.1 + (wide * (i + 0.5)) / COUNT;
    const stripe = new T.BoxGeometry(wide / COUNT, 0.014, 1.72);
    shapes
      .add(stripe, color, placeAt(x, 2.2, -0.1, -tilt))
      .box(x, 1.86 - (i % 2) * 0.02, -0.93, wide / COUNT, 0.2, 0.012, color);
  }

  const shaded = new T.Color(stripes[0]).multiplyScalar(0.82);
  shapes.box(0, 0.52, -STALL_DEPTH / 2 + 0.02, STALL_WIDTH, 0.46, 0.012, shaded);
}

function addStallTrays(shapes, options) {
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 4; i++) {
      addTray(shapes, (i - 1.5) * 0.6, 0.78 + row * 0.12, -0.27 + row * 0.48, {
        ...options,
        isBack: row === 1,
        variety: i * 2 + row * 3,
      });
    }
  }
}

function hangUpCloth(shapes) {
  shapes.madeOf('cloth');
  for (const [i, color] of ['#b9685a', '#e9e2d2', '#8398a4', '#c9a86a'].entries()) {
    shapes.box(-0.9 + i * 0.6, 1.78, 0.56, 0.5, 0.9, 0.015, color);
  }

  shapes.madeOf();
}

/** Two crates on the ground in front, with fruit in them or shut. */
function addStallCrates(shapes, isFull) {
  const places = [-0.7, -0.7 + 0.75];
  for (const x of places) {
    shapes.madeOf('wood').box(x, 0.13, -0.86, 0.52, 0.22, 0.36, '#a07c4a').madeOf();
  }

  if (isFull) {
    for (const [i, x] of places.entries()) {
      for (let n = 0; n < 6; n++) {
        const z = -0.86 + (n > 2 ? 0.08 : -0.08);
        shapes.ball(x + ((n % 3) - 1) * 0.14, 0.27, z, 0.07, i ? '#7a9a3c' : '#d8a03c');
      }
    }
  }
}

// ---------- the rest

/** A pile of tyres, "n" of them. */
function tyres(shapes, { prop }) {
  for (let i = 0; i < (prop.n || 5); i++) {
    const tyre = new T.TorusGeometry(0.225, 0.07, 7, 18).rotateX(Math.PI / 2);
    const x = Math.sin(i * 2.1) * 0.03;
    const z = Math.cos(i * 3.3) * 0.03;
    shapes.add(tyre, i % 2 ? '#26241f' : '#2e2b27', placeAt(x, 0.07 + i * 0.132, z));
  }
}

function drum(shapes, { prop }) {
  const paint = prop.paint || '#5a6a5c';
  const ribs = new T.Color(paint).multiplyScalar(0.8);
  shapes.madeOf('metal').disc(0, 0.43, 0, 0.28, 0.86, paint, 'y', 18);
  for (const y of [0.02, 0.3, 0.57, 0.85]) {
    shapes.disc(0, y, 0, 0.295, 0.03, ribs, 'y', 18);
  }

  shapes.disc(0.12, 0.875, 0.05, 0.035, 0.02, '#2a2826', 'y', 8).madeOf();
}

/** Planks in five layers. */
function timber(shapes) {
  shapes.madeOf('wood');
  for (const z of [-0.9, 0, 0.9]) {
    shapes.box(0, 0.05, z, 0.8, 0.1, 0.09, '#6b4a2e');
  }

  for (let layer = 0; layer < 5; layer++) {
    for (let i = 0; i < 4; i++) {
      const x = -0.3 + i * 0.2 + (layer % 2) * 0.02;
      const z = Math.sin(layer * 5 + i * 3) * 0.09;
      const color = TIMBER[(i * 3 + layer) % 4];
      shapes.box(x, 0.135 + layer * 0.07, z, 0.18, 0.055, 2.5, color);
    }
  }

  shapes.madeOf();
}

/** Two spoked wheels and a flat bed, resting on its legs. */
function cart(shapes) {
  shapes.madeOf('wood').box(0, 0.62, 0.1, 0.86, 0.05, 1.3, WOOD);
  for (const x of [-0.43, 0.43]) {
    shapes.box(x, 0.72, 0.1, 0.04, 0.16, 1.3, DARK_WOOD);
  }

  for (const x of [-0.36, 0.36]) {
    shapes
      .box(x, 0.6, -0.86, 0.045, 0.045, 0.9, DARK_WOOD)
      .box(x, 0.3, -0.5, 0.045, 0.6, 0.045, DARK_WOOD);
  }

  for (const x of [-0.52, 0.52]) {
    const rim = new T.TorusGeometry(0.4, 0.028, 6, 24).rotateY(Math.PI / 2);
    shapes.add(rim, IRON, placeAt(x, 0.42, 0.2));
    for (let i = 0; i < 5; i++) {
      const spokes = new T.BoxGeometry(0.025, 0.78, 0.035);
      shapes.add(spokes, DARK_WOOD, placeAt(x, 0.42, 0.2, (i * Math.PI) / 5));
    }

    shapes.disc(x, 0.42, 0.2, 0.06, 0.12, '#4a4038', 'x', 8);
  }

  shapes.disc(0, 0.42, 0.2, 0.025, 1.04, IRON, 'x', 6).madeOf();
}

/** For petrol, with a round glass on top. */
function pump(shapes) {
  const hose = new T.TorusGeometry(0.17, 0.016, 6, 16, 4);
  shapes
    .madeOf('metal')
    .box(0, 0.06, 0, 0.56, 0.12, 0.46, '#8d8a80')
    .box(0, 0.78, 0, 0.46, 1.32, 0.36, '#a8402f')
    .box(0, 1.48, 0, 0.5, 0.08, 0.4, '#e2d8bc')
    .box(0, 1.14, -0.185, 0.32, 0.34, 0.012, '#e9e2cc')
    .box(0, 0.62, -0.185, 0.36, 0.5, 0.01, '#8f3426')
    .disc(0, 1.2, -0.194, 0.11, 0.008, '#f4efe0', 'z', 16)
    .box(0.02, 1.22, -0.2, 0.015, 0.1, 0.004, '#24211e')
    .add(hose, '#1f1d1b', placeAt(0.27, 0.72, 0.02, 0, Math.PI / 2, 0))
    .box(0.27, 1.0, -0.02, 0.06, 0.2, 0.07, '#77736a')
    .madeOf()
    .disc(0, 1.56, 0, 0.06, 0.1, '#c9c2ae', 'y', 10)
    .add(new T.SphereGeometry(0.17, 14, 10), '#f0ead6', placeAt(0, 1.74, 0));
}

export { cart, drum, pump, stall, timber, tyres };
