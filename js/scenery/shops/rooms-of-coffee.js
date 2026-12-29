// Rooms behind the shop windows. A coffee roaster and, next door, a shop for coffee machines. In
// each, x goes along the front with 0 in the middle, and -z into the room. "random" throws the dice
// for this shop.

import { placeAt } from '../../picture/shapes.js';
import { BACK_WALL, counter, shelves } from './shop-fittings.js';

const T = THREE;
const CHROME = '#d5d6d2';
const DARK_CHROME = '#8e918e';
const BLACK = '#211e1c';
const BRASS = '#c09a4e';
const BEAN = '#4a2a18';
const CHINA = '#f3eee2';
const ROSE = '#b8404c'; // the bags of the house blend
const LOBBY_WIDTH = 1.14; // the same as the door with its posts, see shop-front.js
const LOBBY_DEPTH = 1.3;

/**
 * A wooden screen and a heavy curtain behind the door against the draught. They also hide that
 * whoever goes in is gone as soon as the door is shut.
 */
function lobby(shapes, width, wood, cloth) {
  const left = width / 2 - LOBBY_WIDTH;
  const height = 2.3;
  const pale = new T.Color(wood).multiplyScalar(1.3);
  shapes
    .madeOf('wood')
    .box(left, height / 2, -LOBBY_DEPTH / 2 - 0.05, 0.05, height, LOBBY_DEPTH, wood)
    .box(left, height, -LOBBY_DEPTH / 2 - 0.05, 0.09, 0.06, LOBBY_DEPTH + 0.06, pale);
  for (const z of [-0.38, -0.98]) {
    for (const [y, tall] of [
      [0.55, 0.8],
      [1.6, 1.05],
    ]) {
      shapes.box(left - 0.03, y, z, 0.015, tall, 0.46, pale);
    }
  }

  shapes.madeOf('cloth');
  const folds = 10;
  for (let i = 0; i < folds; i++) {
    const x = left + (LOBBY_WIDTH * (i + 0.5)) / folds;
    shapes.disc(x, height / 2, -LOBBY_DEPTH - 0.05, 0.075, height, cloth, 'y', 7);
  }

  shapes.madeOf();
}

/** A cup on its saucer. */
function cup(shapes, x, y, z) {
  shapes
    .disc(x, y + 0.006, z, 0.055, 0.012, CHINA, 'y', 12)
    .add(new T.CylinderGeometry(0.034, 0.022, 0.05, 10), CHINA, placeAt(x, y + 0.037, z))
    .disc(x, y + 0.063, z, 0.028, 0.003, BEAN, 'y', 10);
}

/**
 * A lever machine as cafés had them, standing on y. "size" is 1 for one that stands on a counter in
 * a café, "groups" how many cups it can make at once, and "color" that of its front panel.
 */
function leverMachine(shapes, x, y, z, { color, groups, size }) {
  const wide = (0.2 + groups * 0.22) * size;
  const at = (up) => y + up * size;
  const out = (forward) => z + forward * size;
  shapes
    .madeOf('metal')
    .box(x, at(0.05), out(0.04), wide, 0.06 * size, 0.5 * size, DARK_CHROME) // the tray for drops
    .box(x, at(0.2), out(-0.12), wide * 0.92, 0.26 * size, 0.2 * size, CHROME)
    .box(x, at(0.43), out(0), wide, 0.22 * size, 0.42 * size, CHROME)
    .disc(x, at(0.54), out(0), 0.2 * size, wide, CHROME, 'x', 20) // the round back of the boiler
    .box(x, at(0.75), out(0), wide * 0.96, 0.015 * size, 0.36 * size, DARK_CHROME)
    .madeOf('plain')
    .box(x, at(0.45), out(0.215), wide * 0.9, 0.13 * size, 0.012, color)
    .madeOf('metal')
    .box(x, at(0.53), out(0.217), wide * 0.94, 0.014 * size, 0.02, BRASS)
    .box(x, at(0.37), out(0.217), wide * 0.94, 0.014 * size, 0.02, BRASS);
  for (const side of [-1, 1]) {
    const post = x + side * wide * 0.46;
    shapes.box(post, at(0.8), out(0.17), 0.012, 0.09 * size, 0.012, BRASS);
    shapes.disc(x + side * wide * 0.4, at(0.02), out(0.12), 0.025 * size, 0.04, BLACK, 'y', 8);
  }

  shapes.disc(x, at(0.84), out(0.17), 0.007, wide * 0.92, BRASS, 'x', 6); // the rail for the cups
  for (let i = 0; i < groups; i++) {
    const middle = x + (i - (groups - 1) / 2) * 0.22 * size;
    brewingGroup(shapes, middle, at, out, size);
  }

  shapes.madeOf();
  for (let i = 0; i < groups * 2; i++) {
    const cupX = x + (i - groups + 0.5) * 0.1 * size;
    shapes.add(
      new T.CylinderGeometry(0.035 * size, 0.024 * size, 0.05 * size, 10),
      CHINA,
      placeAt(cupX, at(0.785), out(0.06)),
    );
  }
}

/** The spring in its tube, the long lever, and the holder for the coffee with its handle. */
function brewingGroup(shapes, x, at, out, size) {
  const lever = new T.CylinderGeometry(0.011 * size, 0.011 * size, 0.36 * size, 7);
  shapes
    .madeOf('metal')
    .disc(x, at(0.42), out(0.29), 0.042 * size, 0.3 * size, CHROME, 'y', 12)
    .disc(x, at(0.27), out(0.29), 0.055 * size, 0.045 * size, DARK_CHROME, 'y', 12)
    .add(lever, CHROME, placeAt(x, at(0.71), out(0.36), 0.38))
    .disc(x, at(0.22), out(0.29), 0.012 * size, 0.05 * size, DARK_CHROME, 'y', 6)
    .madeOf('plain')
    .ball(x, at(0.89), out(0.43), 0.028 * size, BLACK)
    .disc(x, at(0.262), out(0.41), 0.017 * size, 0.15 * size, BLACK, 'z', 8);
}

/** A grinder with a glass funnel full of beans. */
function grinder(shapes, x, y, z, color) {
  const funnel = new T.CylinderGeometry(0.105, 0.045, 0.2, 14);
  shapes
    .madeOf('metal')
    .disc(x, y + 0.02, z, 0.1, 0.04, DARK_CHROME, 'y', 14)
    .disc(x, y + 0.2, z, 0.075, 0.32, color, 'y', 16)
    .disc(x, y + 0.35, z, 0.082, 0.03, CHROME, 'y', 16)
    .box(x, y + 0.23, z + 0.1, 0.1, 0.1, 0.09, CHROME)
    .madeOf('plain')
    .add(funnel, BEAN, placeAt(x, y + 0.46, z))
    .disc(x, y + 0.57, z, 0.11, 0.02, CHROME, 'y', 14)
    .madeOf();
}

/** A paper bag of beans: rose red, with a pale band for the name and folded over at the top. */
function coffeeBag(shapes, x, y, z, size = 1, turn = 0) {
  const part = (up, wide, tall, deep, color) =>
    shapes.box(x, y + up * size, z, wide * size, tall * size, deep * size, color, turn);
  shapes.madeOf('plain');
  part(0.12, 0.15, 0.24, 0.09, ROSE);
  part(0.12, 0.152, 0.075, 0.092, '#f0e2c8');
  part(0.12, 0.1, 0.022, 0.095, '#2a3558'); // the name, too small to read
  part(0.185, 0.152, 0.01, 0.092, BRASS);
  part(0.255, 0.135, 0.035, 0.035, '#97303c');
  shapes.madeOf();
}

/** An open sack of beans with its edge rolled down. */
function sack(shapes, x, z, height) {
  const body = new T.CylinderGeometry(0.23, 0.26, height, 14);
  const beans = new T.SphereGeometry(0.21, 14, 5, 0, Math.PI * 2, 0, Math.PI / 2);
  shapes
    .madeOf('cloth')
    .add(body, '#b59a6c', placeAt(x, height / 2, z))
    .add(new T.TorusGeometry(0.225, 0.035, 6, 16), '#c4aa7a', placeAt(x, height, z, Math.PI / 2))
    .madeOf('plain')
    .add(beans.scale(1, 0.45, 1), BEAN, placeAt(x, height, z));
  for (let i = 0; i < 26; i++) {
    const angle = i * 2.4;
    const out = 0.19 * Math.sqrt((i + 0.5) / 26);
    const up = height + 0.095 * Math.sqrt(1 - (out / 0.215) ** 2);
    const color = i % 3 ? '#5e3822' : '#3a1f12';
    const beanX = x + Math.cos(angle) * out;
    shapes.ball(beanX, up, z + Math.sin(angle) * out, 0.018, color, [1.3, 0.7, 0.9], 0);
  }

  shapes.madeOf();
}

/** Tall glasses of beans with brass lids. */
function beanJar(shapes, x, y, z, color) {
  shapes
    .madeOf('plain')
    .disc(x, y + 0.17, z, 0.085, 0.3, color, 'y', 14)
    .disc(x, y + 0.34, z, 0.086, 0.05, '#c3cbc2', 'y', 14) // glass above the beans
    .madeOf('metal')
    .disc(x, y + 0.375, z, 0.09, 0.025, BRASS, 'y', 14)
    .disc(x, y + 0.01, z, 0.092, 0.02, BRASS, 'y', 14)
    .ball(x, y + 0.4, z, 0.018, BRASS)
    .madeOf();
}

/** The coffee roaster: beans by weight, the house blend in rose red bags, and a cup at the counter. */
function romazza(shapes, width) {
  const left = -width / 2;
  const right = width / 2 - LOBBY_WIDTH;
  const middle = (left + right) / 2;
  lobby(shapes, width, '#5a2a26', '#6e2a30');

  // the window: a step with a pile of bags, and sacks beside it
  shapes
    .madeOf('wood')
    .box(middle + 0.45, 0.31, -0.42, 1.5, 0.62, 0.44, '#6e4730')
    .madeOf();
  for (let row = 0; row < 3; row++) {
    const count = 6 - row;
    for (let i = 0; i < count; i++) {
      const x = middle + 0.45 + (i - (count - 1) / 2) * 0.19;
      coffeeBag(shapes, x, 0.62 + row * 0.25, -0.42, 1, ((i + row) % 3) * 0.05 - 0.05);
    }
  }

  sack(shapes, left + 0.38, -0.42, 0.62);
  sack(shapes, left + 0.92, -0.62, 0.5);

  // the counter: machine, grinder, jars of beans and cups
  const top = 1.045;
  counter(shapes, left + 0.12, right - 0.1, -1.7, '#6b2f28', '#e2dccd');
  leverMachine(shapes, left + 0.62, top, -1.72, { color: ROSE, groups: 2, size: 1 });
  grinder(shapes, left + 1.12, top, -1.68, ROSE);
  for (const [i, color] of ['#5a341f', '#3c2114', '#6b4226'].entries()) {
    beanJar(shapes, right - 0.75 + i * 0.22, top, -1.72, color);
  }

  for (const x of [1.4, 1.54, 1.68]) {
    cup(shapes, left + x, top, -1.55);
  }

  // bags up to the ceiling
  shelves(
    shapes,
    left + 0.1,
    right - 0.05,
    [1.2, 1.55, 1.9, 2.25],
    BACK_WALL + 0.14,
    0.22,
    '#4d2a20',
    0.19,
    (x, y, z, row, i) => {
      if (row === 1 || (row === 3 && i % 5 === 2)) {
        shapes.disc(x, y + 0.12, z, 0.07, 0.24, i % 2 ? '#2a3558' : BRASS, 'y', 12); // tins
      } else {
        coffeeBag(shapes, x, y, z);
      }
    },
  );
}

/** The shop for coffee machines: large ones for cafés in the window, small ones on the shelves. */
function daggia(shapes, width) {
  const left = -width / 2;
  const right = width / 2 - LOBBY_WIDTH;
  const middle = (left + right) / 2;
  lobby(shapes, width, '#38413f', '#4a5450');

  // the window, with the large machines on a pale step
  shapes
    .madeOf('wood')
    .box(middle, 0.3, -0.45, right - left - 0.2, 0.6, 0.6, '#d3c9ae')
    .box(middle, 0.61, -0.45, right - left - 0.16, 0.03, 0.64, '#8e2a22')
    .madeOf();
  leverMachine(shapes, left + 0.72, 0.62, -0.5, { color: '#a82e26', groups: 3, size: 1.12 });
  leverMachine(shapes, left + 1.72, 0.62, -0.5, { color: '#2f5a60', groups: 2, size: 1.05 });
  grinder(shapes, left + 2.3, 0.62, -0.46, '#a82e26');
  grinder(shapes, left + 2.62, 0.62, -0.52, CHROME);

  // the workbench: one machine with its cover off, and the parts of another
  const top = 1.045;
  counter(shapes, left + 0.5, right - 0.1, -1.75, '#56605c', '#b9a884');
  leverMachine(shapes, left + 0.95, top, -1.75, { color: '#d9c79a', groups: 1, size: 0.9 });
  shapes.madeOf('metal');
  for (const [i, radius] of [0.06, 0.045, 0.055].entries()) {
    shapes.disc(right - 0.8 + i * 0.17, top + 0.03, -1.62, radius, 0.05, DARK_CHROME, 'y', 14);
  }

  shapes.box(right - 0.4, top + 0.01, -1.68, 0.22, 0.015, 0.03, DARK_CHROME, 0.4).madeOf(); // a spanner

  // small machines for the kitchen at home
  const paints = ['#a82e26', '#d9c79a', '#2f5a60', '#7f8a86'];
  shelves(
    shapes,
    left + 0.1,
    right - 0.05,
    [1.3, 1.95],
    BACK_WALL + 0.2,
    0.34,
    '#59625e',
    0.4,
    (x, y, z, row, i) => {
      const color = paints[(i + row) % paints.length];
      leverMachine(shapes, x, y, z, { color, groups: 1, size: 0.52 });
    },
  );
}

export { daggia, romazza };
