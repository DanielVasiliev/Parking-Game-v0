// Rooms behind the shop windows. Trattoria, osteria, bar and the shop that fries fish. In each, x
// goes along the front with 0 in the middle, and -z into the room. "random" throws the dice for
// this shop.

import { bottle, chair, layTable, table } from '../furniture.js';
import { BACK_WALL, counter, picture, shelves } from './shop-fittings.js';

function trattoria(shapes, width, random) {
  for (const [x, z, color] of [
    [-width * 0.3, -0.75, '#b8483c'],
    [width * 0.02, -0.95, '#b8483c'],
    [-width * 0.2, -1.95, '#b8483c'],
    [width * 0.17, -2.05, '#b8483c'],
  ]) {
    table(shapes, x, z, color);
    layTable(shapes, x, z);
    chair(shapes, x - 0.62, z, Math.PI / 2);
    chair(shapes, x + 0.62, z, -Math.PI / 2);
  }

  // panelling and pictures on the back wall
  shapes.box(0, 0.5, BACK_WALL + 0.02, width, 1, 0.03, '#6b4a30');
  shapes.box(0, 1.02, BACK_WALL + 0.04, width, 0.05, 0.05, '#573a24');
  picture(shapes, -width * 0.3, 1.65, 0.6, 0.42, '#8fa3a0');
  picture(shapes, -width * 0.06, 1.7, 0.34, 0.44, '#b39a6a');
  picture(shapes, width * 0.12, 1.62, 0.5, 0.36, '#7d8a5c');
  shelves(
    shapes,
    width * 0.24,
    width * 0.46,
    [1.25, 1.62, 1.99],
    BACK_WALL + 0.14,
    0.2,
    '#573a24',
    0.13,
    (x, y, z) => bottle(shapes, x, y, z, random() < 0.5 ? '#33502e' : '#5a1d22'),
  );
}

/** Bare tables, benches, barrels, wine by the carafe. */
function osteria(shapes, width, random) {
  for (const [x, z] of [
    [-width * 0.26, -0.85],
    [width * 0.06, -1.35],
  ]) {
    table(shapes, x, z, null, 0.8);
    shapes.disc(x + 0.05, 0.82, z, 0.055, 0.17, '#6a1d26', 'y', 10);
    shapes.disc(x + 0.05, 0.93, z, 0.03, 0.06, '#cfd8d2', 'y', 8);
    // glasses around the carafe
    for (const [a, b] of [
      [-0.24, 0.12],
      [0.25, -0.18],
      [-0.1, -0.25],
    ]) {
      shapes.disc(x + a, 0.785, z + b, 0.03, 0.09, '#a85a5c', 'y', 7);
    }

    // benches
    for (const m of [-1, 1]) {
      shapes.box(x, 0.44, z + m * 0.62, 1, 0.05, 0.26, '#6a4a30');
      for (const q of [-0.4, 0.4]) {
        shapes.box(x + q, 0.21, z + m * 0.62, 0.06, 0.42, 0.2, '#5a3e28');
      }
    }

    // playing cards
    for (let i = 0; i < 4; i++) {
      shapes.box(
        x - 0.2 + i * 0.05,
        0.743,
        z + 0.1 + i * 0.03,
        0.055,
        0.003,
        0.085,
        i % 2 ? '#e8dfc6' : '#a8483c',
        i * 0.5,
      );
    }
  }

  // barrels with a tap
  for (let i = 0; i < 4; i++) {
    const x = -width * 0.4 + i * 0.66;
    shapes.disc(x, 0.95, BACK_WALL + 0.45, 0.3, 0.8, '#6d4a2e', 'z', 16);
    for (const z of [-0.28, 0, 0.28]) {
      shapes.disc(x, 0.95, BACK_WALL + 0.45 + z, 0.306, 0.04, '#4a4640', 'z', 16);
    }

    shapes.box(x, 0.72, BACK_WALL + 0.92, 0.035, 0.05, 0.12, '#b89a5a');
  }

  shapes.box(-width * 0.13, 0.32, BACK_WALL + 0.45, width * 0.66, 0.6, 0.6, '#4a3626');
  shelves(
    shapes,
    -width * 0.46,
    width * 0.1,
    [1.75, 2.1],
    BACK_WALL + 0.14,
    0.22,
    '#4a3626',
    0.15,
    (x, y, z) => bottle(shapes, x, y, z, random() < 0.6 ? '#4a1a20' : '#a89a48', 0.3),
  );
  counter(shapes, width * 0.2, width * 0.46, -2.1, '#5a4030', '#8a6a48');
  // a blackboard with the menu
  shapes.box(width * 0.33, 1.7, BACK_WALL + 0.04, 0.5, 0.6, 0.03, '#26302b');
  for (let i = 0; i < 3; i++) {
    shapes.box(width * 0.33, 1.86 - i * 0.14, BACK_WALL + 0.06, 0.3, 0.025, 0.005, '#d8d4c4');
  }
}

function bar(shapes, width, random) {
  counter(shapes, -width * 0.46, width * 0.2, -1.55, '#5b3b28', '#d9d3c4');
  const machine = -width * 0.26;
  // the coffee machine
  shapes
    .box(machine, 1.25, -1.6, 0.7, 0.36, 0.36, '#c9c9c4')
    .disc(machine, 1.5, -1.6, 0.15, 0.66, '#dcdad2', 'x', 14)
    .box(machine, 1.4, -1.41, 0.6, 0.05, 0.02, '#8f2f28');
  for (const x of [-0.18, 0.18]) {
    shapes.disc(machine + x, 1.12, -1.38, 0.035, 0.06, '#3a2a20', 'y', 8);
    shapes.box(machine + x, 1.15, -1.32, 0.03, 0.03, 0.14, '#1f1a17');
  }

  // cups
  for (const x of [-0.02, 0.1, 0.22]) {
    shapes.disc(x, 1.085, -1.45, 0.055, 0.012, '#f2ede0', 'y', 10);
    shapes.disc(x, 1.11, -1.45, 0.032, 0.05, '#f2ede0', 'y', 8);
  }

  // a jar of sweets
  shapes.disc(width * 0.12, 1.2, -1.6, 0.13, 0.3, '#dfe6e0', 'y', 12);
  shapes.disc(width * 0.12, 1.36, -1.6, 0.135, 0.02, '#a88a50', 'y', 12);
  // a mirror behind the bottles
  shapes.box(-width * 0.13, 1.75, BACK_WALL + 0.02, width * 0.62, 0.95, 0.01, '#9fb0ac');
  shelves(
    shapes,
    -width * 0.45,
    width * 0.19,
    [1.4, 1.75, 2.1],
    BACK_WALL + 0.13,
    0.18,
    '#4c3323',
    0.12,
    (x, y, z) =>
      bottle(
        shapes,
        x,
        y,
        z,
        ['#6b2a1e', '#3b5a34', '#b98a3a', '#d8d2bc', '#7a4a1e'][Math.floor(random() * 5)],
        0.24 + random() * 0.08,
      ),
  );
  // stools
  for (const x of [-width * 0.36, -width * 0.16, width * 0.04]) {
    shapes
      .disc(x, 0.66, -1.02, 0.15, 0.05, '#8d3226', 'y', 12)
      .disc(x, 0.33, -1.02, 0.02, 0.66, '#a9a9a4', 'y', 6)
      .disc(x, 0.02, -1.02, 0.15, 0.03, '#8b8b86', 'y', 12);
  }

  // a small round table
  shapes
    .disc(width * 0.34, 0.72, -1.7, 0.28, 0.03, '#d9d3c4', 'y', 16)
    .disc(width * 0.34, 0.36, -1.7, 0.025, 0.72, '#3b3a38', 'y', 6)
    .disc(width * 0.34, 0.02, -1.7, 0.17, 0.03, '#3b3a38', 'y', 12);
  chair(shapes, width * 0.34, -2.25, Math.PI);
}

/** A stove with two wide pans of oil, what comes out of them on trays behind the glass, paper to wrap it in. */
function friggitoria(shapes, width) {
  counter(shapes, -width * 0.46, width * 0.14, -0.62, '#8f8a78', '#cfcabb');
  const heapUp = (x, y, z, color, radius, count, long) => {
    for (let i = 0; i < count; i++) {
      const angle = i * 2.4;
      const out = 0.15 * Math.sqrt(i / count);
      shapes.ball(
        x + Math.cos(angle) * out,
        y + radius * 0.7 + (1 - i / count) * 0.06,
        z + Math.sin(angle) * out * 0.8,
        radius,
        color,
        [long, 0.8, 0.9],
      );
    }
  };

  // trays of fried fish, rice balls and dough: color, size, how many, how long
  for (const [i, [color, radius, count, longness]] of [
    ['#b8742c', 0.042, 13, 1.35],
    ['#cf9a48', 0.036, 12, 1.9],
    ['#a8622a', 0.05, 9, 1],
    ['#d8b064', 0.03, 16, 1.5],
  ].entries()) {
    const x = -width * 0.39 + i * width * 0.135;
    shapes
      .madeOf('metal')
      .box(x, 1.06, -0.62, width * 0.12, 0.02, 0.42, '#b4b4ac')
      .madeOf();
    heapUp(x, 1.07, -0.62, color, radius, count, longness);
  }

  // the stove
  shapes
    .madeOf('stone')
    .box(-width * 0.12, 0.42, BACK_WALL + 0.42, width * 0.6, 0.84, 0.7, '#a0947c')
    .madeOf('metal');
  // pans of oil
  for (const x of [-width * 0.28, width * 0.04]) {
    shapes.disc(x, 0.94, BACK_WALL + 0.42, 0.3, 0.15, '#3a3835', 'y', 20);
    shapes.disc(x, 1.012, BACK_WALL + 0.42, 0.275, 0.012, '#a87a2c', 'y', 20);
    shapes.box(x + 0.4, 1.02, BACK_WALL + 0.5, 0.26, 0.02, 0.03, '#3a3835');
    for (let i = 0; i < 6; i++) {
      shapes.ball(
        x + Math.cos(i * 2.4) * 0.15,
        1.025,
        BACK_WALL + 0.42 + Math.sin(i * 2.4) * 0.15,
        0.036,
        '#c08a3c',
        [1.3, 0.7, 1],
      );
    }
  }

  // the hood over it
  shapes.box(-width * 0.12, 2.05, BACK_WALL + 0.4, width * 0.62, 0.4, 0.7, '#4a4640').madeOf();
  // ladles on the wall
  for (let i = 0; i < 5; i++) {
    shapes.disc(width * 0.02 + i * 0.13, 1.45, BACK_WALL + 0.05, 0.012, 0.4, '#8a8a84', 'y', 6);
    shapes.disc(width * 0.02 + i * 0.13, 1.22, BACK_WALL + 0.07, 0.06, 0.02, '#8a8a84', 'z', 10);
  }

  // paper, and a blackboard
  shapes.box(width * 0.02, 1.16, -0.68, 0.26, 0.16, 0.2, '#c9b184');
  shapes.box(width * 0.33, 1.55, BACK_WALL + 0.04, 0.55, 0.75, 0.03, '#26302b');
  for (let i = 0; i < 5; i++) {
    shapes.box(
      width * 0.33 - 0.04 * (i % 2),
      1.8 - i * 0.12,
      BACK_WALL + 0.06,
      0.36 - 0.05 * (i % 3),
      0.02,
      0.005,
      '#d8d4c4',
    );
  }

  // oil cans
  for (let i = 0; i < 3; i++) {
    shapes.disc(
      width * 0.36,
      0.18 + i * 0.36,
      -1.7,
      0.15,
      0.34,
      ['#8a8f8a', '#b09a4a', '#8a8f8a'][i],
      'y',
      12,
    );
  }
}

export { bar, friggitoria, osteria, trattoria };
