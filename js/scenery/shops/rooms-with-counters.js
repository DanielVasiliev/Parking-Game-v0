// Rooms behind the shop windows. Ice cream, tobacco, medicine, groceries that keep, and stamps:
// what people buy in small amounts over a counter. In each, x goes along the front with 0 in the middle, and -z
// into the room. "random" throws the dice for this shop.

import { placeAt } from '../../picture/shapes.js';
import { bottle } from '../furniture.js';
import { BACK_WALL, counter, shelves } from './shop-fittings.js';
import { displayStep, jar, scales, windowSpan } from './shop-goods.js';

const T = THREE;
const CHROME = '#c4c9c8';
const BRASS = '#b8924a';
const ICE = [
  '#f1e6c6',
  '#7b4a2e',
  '#d9566a',
  '#c9cf8a',
  '#f0d36a',
  '#e9a9a0',
  '#8a5a7a',
  '#efe9dc',
];
const WAFER = '#c9924c';

/** One or more balls in a wafer, upright, with its tip at y. */
function iceCreamCone(shapes, x, y, z, size, balls) {
  const wafer = new T.ConeGeometry(0.34 * size, size, 12).rotateX(Math.PI);
  shapes.add(wafer, WAFER, placeAt(x, y + size / 2, z));
  balls.forEach((color, i) => {
    const place = [
      [0, 1.1, 0.08],
      [-0.2, 1.1, -0.06],
      [0.2, 1.12, -0.06],
      [0, 1.42, 0],
    ][balls.length > 1 ? i : 0];
    const [right, up, ahead] = place.map((value) => value * size);
    shapes.ball(x + right, y + up, z + ahead, 0.3 * size, color, [1, 1, 1], 2);
  });
}

/** A chilled counter with two rows of tubs, cones under a glass bell, and a board with the prices. */
function gelateria(shapes, width) {
  const { left, right } = windowSpan(width);
  const middle = (left + right) / 2;
  const long = right - left;
  shapes
    .box(middle, 0.48, -1.1, long, 0.96, 0.66, '#e9e6da')
    .box(middle, 0.3, -0.762, long, 0.22, 0.012, '#8fc0b4')
    .box(middle, 0.62, -0.762, long, 0.22, 0.012, '#eab3ac')
    .madeOf('metal')
    .box(middle, 0.985, -0.79, long + 0.04, 0.05, 0.06, CHROME)
    .box(middle, 0.985, -1.42, long + 0.04, 0.05, 0.06, CHROME)
    .madeOf();
  const tubs = Math.floor(long / 0.3);
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < tubs; i++) {
      const x = left + (long * (i + 0.5)) / tubs;
      const z = -0.94 - row * 0.3;
      const color = ICE[(i * 3 + row * 2) % ICE.length];
      shapes.madeOf('metal').box(x, 0.975, z, 0.27, 0.04, 0.27, CHROME).madeOf();
      shapes.ball(x, 0.99, z, 0.13, color, [0.95, 0.75, 0.95], 2);
      shapes.ball(x + 0.03, 1.05, z - 0.02, 0.07, color, [1, 0.8, 1]);
    }
  }

  // a glass pane on two posts in front of the tubs
  shapes.madeOf('metal');
  for (const x of [left + 0.02, right - 0.02]) {
    shapes.box(x, 1.13, -0.79, 0.025, 0.3, 0.025, CHROME);
  }

  shapes.box(middle, 1.28, -0.79, long, 0.02, 0.03, CHROME).madeOf();

  // cones in the window: a giant one to look at, and piles of empty ones
  iceCreamCone(shapes, left + 0.28, 0.5, -0.38, 0.52, ['#d9566a', '#f1e6c6', '#7b4a2e', '#c9cf8a']);
  for (let i = 0; i < 4; i++) {
    const x = left + 0.72 + i * 0.16;
    for (let j = 0; j < 4; j++) {
      const wafer = new T.ConeGeometry(0.045, 0.15, 9).rotateX(Math.PI);
      shapes.add(wafer, j % 2 ? WAFER : '#b8823e', placeAt(x, 0.6 + j * 0.045, -0.4));
    }
  }

  // tall glasses and bottles of syrup before a mirror
  shapes
    .madeOf('metal')
    .box(middle, 1.66, BACK_WALL + 0.02, long * 0.86, 0.86, 0.03, CHROME)
    .madeOf()
    .box(middle, 1.66, BACK_WALL + 0.04, long * 0.86 - 0.08, 0.78, 0.006, '#b4c2c1');
  const boards = [1.28, 1.68];
  shelves(
    shapes,
    left + 0.08,
    right - 0.02,
    boards,
    BACK_WALL + 0.16,
    0.22,
    '#d9d3c0',
    0.14,
    (x, y, z, row, i) => {
      if (row) {
        bottle(shapes, x, y, z, ['#a82f3a', '#4f7f4a', '#d09a3a', '#6a3a5a'][i % 4], 0.28);
      } else {
        shapes.disc(x, y + 0.02, z, 0.035, 0.04, '#dbe4e0', 'y', 9);
        shapes.add(
          new T.CylinderGeometry(0.045, 0.018, 0.13, 9),
          '#dbe4e0',
          placeAt(x, y + 0.1, z),
        );
      }
    },
  );
  shapes.box(middle, 0.45, BACK_WALL + 0.25, long, 0.9, 0.42, '#d9e0d4');
  shapes.box(middle, 0.92, BACK_WALL + 0.25, long + 0.04, 0.04, 0.46, '#efece2');

  // the prices, and a picture of a cup for each
  const board = width / 2 - 0.62;
  shapes
    .box(board, 1.55, BACK_WALL + 0.03, 0.86, 1.1, 0.04, '#3f7a70')
    .box(board, 1.98, BACK_WALL + 0.055, 0.6, 0.07, 0.01, '#f1ead2');
  for (let i = 0; i < 6; i++) {
    const y = 1.82 - i * 0.14;
    shapes
      .ball(board - 0.32, y, BACK_WALL + 0.06, 0.035, ICE[i], [1, 1, 0.4])
      .box(board - 0.06, y, BACK_WALL + 0.055, 0.34, 0.03, 0.01, '#e4dcc2')
      .box(board + 0.27, y, BACK_WALL + 0.055, 0.12, 0.03, 0.01, '#f0d36a');
  }
}

/** Every brand in its place on the wall, sweets in jars, pipes and postcards in the window. */
function tabacchi(shapes, width, random) {
  const { left, right } = windowSpan(width);
  const long = right - left;
  const PACKS = ['#b8402f', '#e6dfca', '#2f5a86', '#d8b04a', '#4a7a58', '#8a3f5a', '#c9c4b4'];
  counter(shapes, left, right, -1.5, '#5a3a28', '#8a6848');
  shelves(
    shapes,
    left,
    width / 2 - 0.1,
    [0.9, 1.06, 1.22, 1.38, 1.54, 1.7, 1.86, 2.02],
    BACK_WALL + 0.1,
    0.16,
    '#4f3626',
    0.085,
    (x, y, z, row, i) => {
      if (random() < 0.93) {
        const brand = PACKS[(Math.floor(i / 3) * 2 + row * 3) % PACKS.length];
        shapes
          .box(x, y + 0.05, z + 0.02, 0.068, 0.1, 0.05, brand)
          .box(x, y + 0.07, z + 0.047, 0.05, 0.03, 0.004, '#efe7d0');
      }
    },
  );
  shapes.box((left + width / 2 - 0.1) / 2, 0.42, BACK_WALL + 0.15, long + 1, 0.84, 0.28, '#4f3626');

  // jars of sweets on the counter, with a till beside them
  for (let i = 0; i < 4; i++) {
    jar(
      shapes,
      left + 0.16 + i * 0.2,
      1.045,
      -1.38,
      ['#c8485a', '#e0b83a', '#7d9a5a', '#a86a4a'][i],
    );
  }

  const till = right - 0.24;
  shapes
    .madeOf('metal')
    .box(till, 1.15, -1.5, 0.34, 0.2, 0.34, '#6a6f68')
    .box(till, 1.32, -1.57, 0.3, 0.16, 0.14, '#7d827a')
    .madeOf()
    .box(till, 1.33, -1.497, 0.22, 0.07, 0.008, '#e8e0c8');

  // in the window: pipes in a rack, boxes of cigars, salt in bags, and postcards on a wire
  displayStep(shapes, width, 0.56, -0.48, 0.44, '#6b4a30');
  for (let i = 0; i < 5; i++) {
    const x = left + 0.14 + i * 0.13;
    shapes
      .madeOf('wood')
      .disc(x, 0.63, -0.4, 0.026, 0.06, '#5a2f1c', 'y', 10)
      .add(new T.CylinderGeometry(0.007, 0.01, 0.15, 6), '#2a1d16', placeAt(x, 0.68, -0.47, -0.9))
      .madeOf();
  }

  for (let i = 0; i < 3; i++) {
    const x = left + 0.98 + i * 0.24;
    if (x < right - 0.1) {
      shapes
        .box(x, 0.61, -0.42, 0.2, 0.06, 0.15, '#a8743c')
        .add(new T.BoxGeometry(0.2, 0.14, 0.01), '#d8b04a', placeAt(x, 0.7, -0.51, -0.25));
    }
  }

  for (let i = 0; i < 7; i++) {
    shapes.box(left + 0.14 + i * 0.13, 0.66, -0.62, 0.1, 0.17, 0.07, i % 2 ? '#e9e5d8' : '#dcd8ca');
  }

  const VIEWS = ['#7fa0b4', '#c99a5a', '#8a9a6a', '#b9796a', '#a8b8c0'];
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 4; i++) {
      const [x, y] = [right - 0.5 + i * 0.13, 1.9 - row * 0.19];
      shapes
        .box(x, y, -0.2, 0.115, 0.165, 0.004, '#efe9d8')
        .box(x, y + 0.01, -0.196, 0.1, 0.13, 0.004, VIEWS[(i * 2 + row) % VIEWS.length]);
    }
  }
}

/** Dark cabinets full of white jars with blue writing, and brass scales on marble. */
function farmacia(shapes, width) {
  const { left, right } = windowSpan(width);
  const WALNUT = '#4a3020';
  const MARBLE = '#e6e2d8';
  counter(shapes, left, right, -1.5, '#573a26', MARBLE);
  shapes
    .madeOf('wood')
    .box(0, 0.45, BACK_WALL + 0.24, width - 0.2, 0.9, 0.44, WALNUT)
    .box(0, 2.34, BACK_WALL + 0.2, width - 0.12, 0.1, 0.4, '#5f4028')
    .madeOf();
  const drawers = Math.floor((width - 0.3) / 0.24);
  for (let i = 0; i < drawers; i++) {
    for (let row = 0; row < 3; row++) {
      const x = (i + 0.5 - drawers / 2) * 0.24;
      const y = 0.2 + row * 0.26;
      shapes
        .box(x, y, BACK_WALL + 0.465, 0.21, 0.22, 0.012, '#674530')
        .box(x, y + 0.03, BACK_WALL + 0.474, 0.1, 0.045, 0.006, '#ece4cc')
        .ball(x, y - 0.04, BACK_WALL + 0.48, 0.014, BRASS, [1, 1, 1], 0);
    }
  }

  shelves(
    shapes,
    0.1 - width / 2,
    width / 2 - 0.1,
    [0.94, 1.3, 1.66, 2.0],
    BACK_WALL + 0.18,
    0.28,
    WALNUT,
    0.165,
    (x, y, z, row, i) => {
      if (row === 2) {
        bottle(shapes, x, y, z, i % 3 ? '#6a4020' : '#3f6a5a', 0.24);
        shapes.box(x, y + 0.08, z + 0.032, 0.045, 0.06, 0.004, '#ece4cc');
        return;
      }

      shapes
        .disc(x, y + 0.1, z, 0.058, 0.2, '#ece9df', 'y', 12)
        .disc(x, y + 0.1, z, 0.06, 0.045, '#3f5f92', 'y', 12)
        .disc(x, y + 0.215, z, 0.045, 0.03, '#d9d5c8', 'y', 12)
        .ball(x, y + 0.24, z, 0.016, '#3f5f92', [1, 1, 1], 0);
    },
  );
  scales(shapes, -width * 0.2, 1.045, -1.42);
  // a mortar with its pestle
  shapes
    .add(new T.CylinderGeometry(0.08, 0.05, 0.12, 14), MARBLE, placeAt(width * 0.04, 1.11, -1.45))
    .add(
      new T.CylinderGeometry(0.014, 0.022, 0.2, 8),
      '#cfc9ba',
      placeAt(width * 0.04 + 0.03, 1.21, -1.45, 0, 0, -0.45),
    );

  // in the window: two show globes of colored water, soap and boxes
  displayStep(shapes, width, 0.55, -0.5, 0.42, '#5f4028');
  for (const [x, color] of [
    [left + 0.2, '#3f9a7a'],
    [right - 0.2, '#b8403a'],
  ]) {
    shapes
      .disc(x, 0.6, -0.5, 0.06, 0.08, BRASS, 'y', 12)
      .ball(x, 0.78, -0.5, 0.15, color, [1, 1, 1], 2)
      .disc(x, 0.96, -0.5, 0.03, 0.12, color, 'y', 10)
      .ball(x, 1.04, -0.5, 0.035, '#e6e2d8');
  }

  const BOXES = ['#e9e4d4', '#8fb0a8', '#d9a08a', '#e0cf9a'];
  for (let i = 0; i < 9; i++) {
    const row = i > 4 ? 1 : 0;
    const x = (left + right) / 2 + ((i % 5) - 2 + row * 0.5) * 0.16;
    shapes.box(x, 0.62 + row * 0.12, -0.48, 0.14, 0.115, 0.1, BOXES[(i * 3) % 4]);
  }
}

/** A wall of small drawers, spices and dried beans in jars, soap in bars, brooms and sacks. */
function drogheria(shapes, width, random) {
  const { left, right } = windowSpan(width);
  const WOOD = '#6a4c32';
  counter(shapes, left, right, -1.5, '#7a5a3c', '#a98a62');
  const end = width / 2 - 0.1;
  const columns = Math.floor((end - left) / 0.2);
  shapes.madeOf('wood').box((left + end) / 2, 0.66, BACK_WALL + 0.14, end - left, 1.32, 0.28, WOOD);
  shapes.madeOf();
  for (let i = 0; i < columns; i++) {
    for (let row = 0; row < 6; row++) {
      const x = left + ((end - left) * (i + 0.5)) / columns;
      const y = 0.14 + row * 0.2;
      shapes
        .box(x, y, BACK_WALL + 0.288, 0.165, 0.165, 0.014, row % 2 ? '#8a6644' : '#80603e')
        .ball(x, y, BACK_WALL + 0.303, 0.015, BRASS, [1, 1, 1], 0);
    }
  }

  const GOODS = ['#a8502c', '#d6a93a', '#5f4028', '#c9b98a', '#7d3a2a', '#8a9a5a', '#e2d8bc'];
  shelves(
    shapes,
    left,
    end,
    [1.36, 1.72, 2.06],
    BACK_WALL + 0.15,
    0.24,
    WOOD,
    0.17,
    (x, y, z, row, i) => {
      if (row < 2) {
        jar(shapes, x, y, z, GOODS[Math.floor(random() * GOODS.length)]);
      } else {
        shapes.box(x, y + 0.1, z, 0.13, 0.2, 0.12, ['#3f6a8a', '#c8503a', '#e0c05a'][i % 3]);
        shapes.box(x, y + 0.11, z + 0.062, 0.09, 0.07, 0.004, '#f0e9d4');
      }
    },
  );
  scales(shapes, width * 0.04, 1.045, -1.44);

  // bars of soap piled up crosswise, tins of wax, and blue bags of sugar in the window
  displayStep(shapes, width, 0.55, -0.5, 0.44, '#7a5a3c');
  for (let layer = 0; layer < 5; layer++) {
    for (let i = 0; i < 3; i++) {
      const apart = (i - 1) * 0.1;
      const [x, z, turn] = layer % 2 ? [0, apart, Math.PI / 2] : [apart, 0, 0];
      const color = layer % 2 ? '#8a9a5a' : '#d8c78c';
      shapes.box(left + 0.24 + x, 0.59 + layer * 0.062, -0.48 + z, 0.085, 0.056, 0.28, color, turn);
    }
  }

  for (let i = 0; i < 6; i++) {
    const row = Math.floor(i / 3);
    const x = left + 0.62 + (i % 3) * 0.15 + row * 0.07;
    shapes.disc(x, 0.62 + row * 0.1, -0.5, 0.065, 0.095, i % 2 ? '#b8402f' : '#3a4a42', 'y', 14);
  }

  for (let x = left + 1.2; x < right - 0.08; x += 0.17) {
    shapes.box(x, 0.68, -0.5, 0.13, 0.22, 0.11, '#4a6a94');
    shapes.box(x, 0.8, -0.5, 0.11, 0.03, 0.08, '#5f7ea6');
  }

  // brooms and a sack by the door
  for (let i = 0; i < 3; i++) {
    const x = width / 2 - 0.34 + i * 0.1;
    const stick = new T.CylinderGeometry(0.013, 0.013, 1.35, 6);
    shapes.add(stick, '#a8865a', placeAt(x, 0.9, -2.2, -0.08));
    shapes.box(x, 0.16, -2.15, 0.06, 0.3, 0.24, '#b89a5a');
  }
}

/** Brass bars on the counter, letters in pigeonholes, parcels and scales. */
function posta(shapes, width, random) {
  const { left, right } = windowSpan(width);
  const end = width / 2 - 0.14;
  const long = right - left;
  const middle = (left + right) / 2;
  const WOOD = '#8a6644';
  counter(shapes, left, right, -1.35, WOOD, '#8f8a78');
  // two windows in a screen of wood and brass
  shapes.madeOf('wood').box(middle, 1.84, -1.35, long, 0.08, 0.1, WOOD);
  for (const x of [left + 0.03, middle, right - 0.03]) {
    shapes.box(x, 1.44, -1.35, 0.06, 0.8, 0.08, WOOD);
  }

  shapes.madeOf('metal');
  for (const side of [-1, 1]) {
    const from = middle + (side * long) / 4;
    for (let i = 0; i < 7; i++) {
      const x = from + ((i - 3) * (long / 2 - 0.16)) / 6;
      shapes.disc(x, 1.58, -1.35, 0.007, 0.46, BRASS, 'y', 6);
    }

    shapes.box(from, 1.35, -1.35, long / 2 - 0.08, 0.015, 0.02, BRASS);
  }

  shapes.madeOf();
  for (const side of [-1, 1]) {
    const x = middle + (side * long) / 4;
    shapes
      .box(x, 1.93, -1.33, 0.42, 0.1, 0.02, '#ece6d2')
      .box(x, 1.93, -1.318, 0.28, 0.022, 0.004, '#2f4a6a');
  }

  // pigeonholes with letters behind
  const columns = Math.floor((end - left) / 0.2);
  const wide = (end - left) / columns;
  shapes
    .madeOf('wood')
    .box((left + end) / 2, 1.5, BACK_WALL + 0.02, end - left, 1.3, 0.03, '#6f5236');
  for (let i = 0; i <= columns; i++) {
    shapes.box(left + i * wide, 1.5, BACK_WALL + 0.15, 0.018, 1.3, 0.26, WOOD);
  }

  for (let row = 0; row <= 7; row++) {
    shapes.box(
      (left + end) / 2,
      0.85 + row * 0.186,
      BACK_WALL + 0.15,
      end - left,
      0.016,
      0.26,
      WOOD,
    );
  }

  shapes.box((left + end) / 2, 0.41, BACK_WALL + 0.24, end - left, 0.82, 0.44, WOOD).madeOf();
  for (let i = 0; i < columns; i++) {
    for (let row = 0; row < 7; row++) {
      const letters = Math.floor(random() * 4);
      for (let j = 0; j < letters; j++) {
        const x = left + (i + 0.5) * wide - 0.05 + j * 0.03;
        const color = ['#ece6d4', '#d9cdae', '#c9d4d8'][(i + j + row) % 3];
        const letter = new T.BoxGeometry(0.008, 0.13, 0.19);
        shapes.add(
          letter,
          color,
          placeAt(x, 0.93 + row * 0.186, BACK_WALL + 0.17, 0, 0, -0.1 - j * 0.04),
        );
      }
    }
  }

  // letter scales and stamps on the counter
  shapes
    .madeOf('metal')
    .disc(left + 0.24, 1.09, -1.5, 0.05, 0.08, '#4a5a54', 'y', 12)
    .disc(left + 0.24, 1.17, -1.5, 0.008, 0.1, BRASS, 'y', 6)
    .disc(left + 0.24, 1.225, -1.5, 0.1, 0.012, BRASS, 'y', 16)
    .madeOf()
    .box(middle + 0.16, 1.055, -1.46, 0.14, 0.022, 0.1, '#3a2a4a');
  // parcels tied with string, in front of the counter
  for (const [x, y, size, color] of [
    [left + 0.24, 0, 0.36, '#b0905c'],
    [left + 0.2, 0.28, 0.27, '#a5824e'],
    [left + 0.62, 0, 0.3, '#bb9c68'],
    [right - 0.25, 0, 0.34, '#a98856'],
  ]) {
    const high = size * 0.76;
    shapes
      .box(x, y + high / 2, -0.6, size, high, size * 0.8, color)
      .box(x, y + high / 2, -0.6, 0.012, high + 0.008, size * 0.8 + 0.008, '#e6dcc0')
      .box(x, y + high / 2, -0.6, size + 0.008, high + 0.008, 0.012, '#e6dcc0');
  }

  // a poster for air mail in the window
  shapes
    .box(middle + 0.1, 0.84, -0.3, 0.42, 0.6, 0.012, '#dfe6e2')
    .box(middle + 0.1, 0.98, -0.292, 0.36, 0.2, 0.006, '#4f86a8')
    .add(
      new T.BoxGeometry(0.2, 0.03, 0.006),
      '#efe9da',
      placeAt(middle + 0.1, 0.99, -0.286, 0, 0, 0.3),
    )
    .add(
      new T.BoxGeometry(0.03, 0.15, 0.006),
      '#efe9da',
      placeAt(middle + 0.11, 0.99, -0.285, 0, 0, 0.3),
    )
    .box(middle + 0.1, 0.68, -0.292, 0.3, 0.05, 0.006, '#b8402f');
}

export { drogheria, farmacia, gelateria, iceCreamCone, posta, tabacchi };
