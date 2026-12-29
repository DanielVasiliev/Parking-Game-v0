// Rooms behind the shop windows. Flowers, a tailor, books and shoes. In each, x goes along the
// front with 0 in the middle, and -z into the room. "random" throws the dice for this shop.

import { placeAt } from '../../picture/shapes.js';
import { chair } from '../furniture.js';
import { Leaves } from '../plants.js';
import { BACK_WALL, dummy, shelves } from './shop-fittings.js';

const T = THREE;

function fiori(shapes, width, random) {
  const leaves = Object.assign(new Leaves(random, false), { isSheltered: true });
  const addBunch = (x, y, z, color, height = 0.34) => {
    shapes.add(
      new T.CylinderGeometry(0.13, 0.1, 0.28, 14),
      ['#8b8f8a', '#a0583c', '#6f7f78'][Math.floor(random() * 3)],
      placeAt(x, y + 0.14, z),
    );
    leaves.add(x, y + 0.34, z, 0.16, '#6d8a52', 'broad', 3);
    for (let i = 0; i < 5; i++) {
      const angle = random() * 6.3;
      const out = random() * 0.1;
      leaves.add(
        x + Math.cos(angle) * out,
        y + 0.3 + height * (0.35 + random() * 0.6),
        z + Math.sin(angle) * out,
        0.075 + random() * 0.03,
        color,
        i % 2 ? 'posy' : 'bloom',
        2,
      );
    }
  };

  const COLORS = ['#c8485a', '#e8e0d0', '#e0b83a', '#b45a9a', '#d8743c', '#c9a0b8', '#8a5aa0'];
  // three steps of buckets in the window
  for (let row = 0; row < 3; row++) {
    shapes.box(
      -width * 0.13,
      0.1 + row * 0.22,
      -0.5 - row * 0.36,
      width * 0.62,
      0.2 + row * 0.02,
      0.36,
      '#6b5a42',
    );
    for (let i = 0; i < 6; i++) {
      addBunch(
        -width * 0.39 + i * width * 0.105,
        0.2 + row * 0.23,
        -0.5 - row * 0.36,
        COLORS[(i * 2 + row * 3) % 7],
      );
    }
  }

  // a table with a roll of paper
  shapes.box(width * 0.12, 0.45, -2.15, 1.3, 0.9, 0.5, '#5d6f56');
  shapes.box(width * 0.12, 0.92, -2.15, 1.4, 0.04, 0.6, '#c9bb98');
  shapes.add(
    new T.ConeGeometry(0.12, 0.4, 8),
    '#e6dcc4',
    placeAt(width * 0.05, 1, -2.1, 0, 0, 1.4),
  );
  // pots with hanging plants on a shelf
  for (let i = 0; i < 5; i++) {
    const x = -width * 0.42 + i * width * 0.2;
    shapes.add(
      new T.CylinderGeometry(0.13, 0.09, 0.2, 9),
      '#a8603c',
      placeAt(x, 1.92, BACK_WALL + 0.18),
    );
    for (let j = 0; j < 5; j++) {
      leaves.add(
        x + (random() - 0.5) * 0.2,
        2.02 + (random() - 0.6) * 0.3,
        BACK_WALL + 0.24,
        0.12,
        ['#6d8a52', '#7a985c', '#5f7a48'][j % 3],
        'small',
        2,
      );
    }
  }

  shapes.box(0, 1.8, BACK_WALL + 0.14, width * 0.94, 0.03, 0.26, '#7a6a4c');
  return leaves;
}

function sartoria(shapes, width) {
  dummy(shapes, -width * 0.34, -0.6, '#3a3f4c', '#ece6d8');
  dummy(shapes, -width * 0.13, -0.7, '#7a6a4c', '#e8dcc0');
  dummy(shapes, width * 0.07, -0.6, '#4a3a34', '#dfe4e4');
  shapes.box(-width * 0.13, 0.02, -0.65, width * 0.66, 0.06, 0.7, '#5d4430');
  // rolls of cloth
  shelves(
    shapes,
    -width * 0.46,
    width * 0.46,
    [0.4, 0.8, 1.2, 1.6, 2],
    BACK_WALL + 0.2,
    0.36,
    '#4c3524',
    0.17,
    (x, y, z, row, i) =>
      shapes
        .disc(
          x,
          y + 0.07,
          z,
          0.065,
          0.34,
          ['#4a5564', '#7a4438', '#8a7a58', '#39443c', '#a89a7c', '#5a4a5c', '#2e323c'][
            (i * 3 + row * 2) % 7
          ],
          'z',
          9,
        )
        .disc(
          x,
          y + 0.19,
          z,
          0.06,
          0.34,
          ['#6a5a44', '#3a4a5a', '#947a5a', '#54443c'][(i + row) % 4],
          'z',
          9,
        ),
  );
  // the cutting table with a sewing machine
  shapes.box(width * 0.1, 0.76, -1.75, 1.5, 0.05, 0.7, '#8a6844');
  for (const x of [-0.7, 0.7]) {
    for (const z of [-0.3, 0.3]) {
      shapes.box(width * 0.1 + x, 0.38, -1.75 + z, 0.05, 0.74, 0.05, '#6b4e32');
    }
  }

  shapes
    .box(width * 0.22, 0.83, -1.7, 0.4, 0.08, 0.18, '#17171a')
    .box(width * 0.22 + 0.15, 0.95, -1.7, 0.09, 0.24, 0.1, '#17171a')
    .box(width * 0.22 - 0.02, 1.06, -1.7, 0.38, 0.08, 0.1, '#17171a')
    .disc(width * 0.22 + 0.22, 1.02, -1.7, 0.07, 0.02, '#b8a060', 'x', 12);
  shapes.box(width * 0.02, 0.8, -1.72, 0.5, 0.03, 0.4, '#5a6474');
}

function libri(shapes, width, random) {
  const COLORS = [
    '#7a2f28',
    '#2f4a44',
    '#a8884c',
    '#3a3f58',
    '#c9b48a',
    '#5a3a2a',
    '#87553a',
    '#4a5a3a',
    '#d8cba8',
  ];
  shelves(
    shapes,
    -width * 0.47,
    width * 0.47,
    [0.12, 0.5, 0.88, 1.26, 1.64, 2.02],
    BACK_WALL + 0.15,
    0.26,
    '#543a26',
    0.062,
    (x, y, z, row, i) => {
      if ((i * 7 + row * 3) % 19 === 0) {
        return;
      }

      const height = 0.2 + random() * 0.1;
      shapes.box(
        x,
        y + height / 2,
        z + 0.02,
        0.035 + random() * 0.02,
        height,
        0.18,
        COLORS[Math.floor(random() * 9)],
      );
    },
  );
  const addPile = (x, z, y, count) => {
    for (let i = 0; i < count; i++) {
      shapes.box(
        x + (random() - 0.5) * 0.02,
        y + 0.02 + i * 0.036,
        z,
        0.24,
        0.034,
        0.17,
        COLORS[Math.floor(random() * 9)],
        (random() - 0.5) * 0.3,
      );
    }
  };

  // a table with piles of books
  shapes.box(0 - width * 0.1, 0.72, -1.55, 1.7, 0.05, 0.75, '#7a5836');
  for (const x of [-0.78, 0.78]) {
    for (const z of [-0.3, 0.3]) {
      shapes.box(-width * 0.1 + x, 0.36, -1.55 + z, 0.05, 0.7, 0.05, '#64472b');
    }
  }

  for (let i = 0; i < 5; i++) {
    addPile(
      -width * 0.1 - 0.66 + i * 0.33,
      -1.45 - (i % 2) * 0.2,
      0.75,
      2 + Math.floor(random() * 6),
    );
  }

  // books in the window
  for (const [y, z] of [
    [0.56, -0.4],
    [0.8, -0.62],
  ]) {
    shapes.box(-width * 0.13, y, z, width * 0.62, 0.03, 0.26, '#6b4a2e');
    for (let i = 0; i < 9; i++) {
      shapes.add(
        new T.BoxGeometry(0.17, 0.24, 0.025),
        COLORS[(i * 4 + (y > 0.7) * 3) % 9],
        placeAt(-width * 0.4 + i * width * 0.067, y + 0.13, z, -0.28),
      );
    }
  }

  shapes.box(-width * 0.13, 0.27, -0.5, width * 0.62, 0.54, 0.4, '#5a3f28');
}

function scarpe(shapes, width) {
  const addShoes = (x, y, z, color) => {
    for (const side of [-0.055, 0.055]) {
      shapes.box(x + side, y + 0.025, z, 0.075, 0.05, 0.25, color);
      shapes.box(x + side, y + 0.07, z - 0.07, 0.07, 0.07, 0.11, color);
    }
  };

  const COLORS = ['#3a2418', '#1d1a18', '#7a4424', '#8c2f28', '#c9b38c', '#54301c'];
  // three steps of shoes in the window
  for (let row = 0; row < 3; row++) {
    shapes.box(
      -width * 0.13,
      0.28 + row * 0.14,
      -0.35 - row * 0.34,
      width * 0.62,
      0.5 + row * 0.28 - 0.0,
      0.34,
      row % 2 ? '#cdbd98' : '#d8caa6',
    );
    for (let i = 0; i < 6; i++) {
      addShoes(
        -width * 0.38 + i * width * 0.1,
        0.53 + row * 0.28,
        -0.35 - row * 0.34,
        COLORS[(i + row * 2) % 6],
      );
    }
  }

  // boxes
  shelves(
    shapes,
    -width * 0.46,
    width * 0.46,
    [0.3, 0.68, 1.06, 1.44, 1.82, 2.2],
    BACK_WALL + 0.18,
    0.34,
    '#6b4e34',
    0.34,
    (x, y, z, row, i) => {
      for (let j = 0; j < 2; j++) {
        shapes.box(
          x,
          y + 0.07 + j * 0.13,
          z,
          0.3,
          0.12,
          0.3,
          ['#d8caa8', '#a89470', '#7f8a80', '#b8664c', '#e2d8bc'][(i * 2 + row + j) % 5],
        );
      }
    },
  );
  chair(shapes, width * 0.3, -1.6, 2.6, '#5a3a26');
}

export { fiori, libri, sartoria, scarpe };
