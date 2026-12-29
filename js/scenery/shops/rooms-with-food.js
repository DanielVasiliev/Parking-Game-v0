// Rooms behind the shop windows. Bakery, groceries, fruit, fish, meat and wine. In each, x goes
// along the front with 0 in the middle, and -z into the room. "random" throws the dice for this
// shop.

import { placeAt } from '../../picture/shapes.js';
import { bottle } from '../furniture.js';
import { BACK_WALL, counter, picture, shelves } from './shop-fittings.js';

const T = THREE;

function forno(shapes, width, random) {
  const loaf = (x, y, z, big) =>
    shapes.ball(x, y + 0.06, z, 0.1, ['#b5793c', '#c48a48', '#a86a32'][Math.floor(random() * 3)], [
      big ? 1.7 : 1.1,
      0.7,
      1.05,
    ]);
  counter(shapes, -width * 0.46, width * 0.16, -1.5, '#a98a5e', '#e2dac6');
  for (let i = 0; i < 6; i++) {
    loaf(-width * 0.42 + i * width * 0.095, 1.05, -1.5, false);
  }

  // the scales
  shapes.box(width * 0.1, 1.2, -1.55, 0.26, 0.28, 0.24, '#8a8f8a');
  shapes.disc(width * 0.1, 1.36, -1.55, 0.13, 0.02, '#d8d6cc', 'y', 12);
  shelves(
    shapes,
    -width * 0.45,
    width * 0.3,
    [0.95, 1.35, 1.75, 2.12],
    BACK_WALL + 0.2,
    0.36,
    '#8a6540',
    0.27,
    (x, y, z, row) => loaf(x, y, z, row % 2),
  );
  // two shelves in the window
  for (const [y, z] of [
    [0.62, -0.62],
    [0.98, -0.72],
  ]) {
    shapes.box(-width * 0.14, y, z, width * 0.56, 0.03, 0.34, '#9a7448');
    for (let i = 0; i < 7; i++) {
      loaf(-width * 0.38 + i * width * 0.08, y + 0.01, z, (i + (y > 0.8)) % 2);
    }
  }

  for (const x of [-width * 0.41, width * 0.13]) {
    shapes.box(x, 0.5, -0.68, 0.04, 1, 0.4, '#8a6540');
  }

  // baskets of long loaves
  for (const x of [width * 0.24, width * 0.4]) {
    shapes.add(
      new T.CylinderGeometry(0.2, 0.16, 0.46, 12, 1, true),
      '#a5824e',
      placeAt(x, 0.24, -1.9),
    );
    shapes.disc(x, 0.3, -1.9, 0.18, 0.02, '#7a5a34', 'y', 10);
    for (let i = 0; i < 5; i++) {
      shapes.disc(x - 0.08 + i * 0.04, 0.56, -1.92 + (i % 2) * 0.08, 0.03, 0.62, '#c08a4c', 'y', 6);
    }
  }
}

/** Half-empty shelves, sacks with the tops rolled down, loose pasta in drawers, a lamp-oil can. */
function spaccio(shapes, width, random) {
  // sacks
  for (let i = 0; i < 4; i++) {
    const x = -width * 0.38 + i * width * 0.145;
    shapes
      .madeOf('cloth')
      .disc(x, 0.3, -0.55, 0.2, 0.6, '#b8a680', 'y', 12)
      .disc(x, 0.61, -0.55, 0.215, 0.07, '#a8966e', 'y', 12)
      .madeOf();
    shapes.ball(
      x,
      0.62,
      -0.55,
      0.17,
      ['#e2d2a0', '#b8864a', '#8a5a34', '#efe8d8'][i],
      [1, 0.35, 1],
    );
  }

  counter(shapes, -width * 0.46, width * 0.12, -1.6, '#75634a', '#a08a68');
  // the scales, and loaves on the counter
  shapes
    .madeOf('metal')
    .disc(-width * 0.02, 1.12, -1.6, 0.09, 0.14, '#5d605c', 'y', 10)
    .disc(-width * 0.02, 1.21, -1.6, 0.16, 0.025, '#c4bfae', 'y', 14)
    .madeOf();
  for (let i = 0; i < 4; i++) {
    shapes.ball(-width * 0.4 + i * 0.24, 1.1, -1.6, 0.1, '#a8743a', [1.6, 0.75, 1]);
  }

  shelves(
    shapes,
    -width * 0.46,
    width * 0.46,
    [0.5, 0.92, 1.34, 1.76, 2.18],
    BACK_WALL + 0.16,
    0.26,
    '#6a563e',
    0.15,
    (x, y, z, row, i) => {
      const q = random();
      if (q < 0.36) {
        return;
      }

      // tins stand in groups of the same color
      const c = ['#a83a2c', '#c9a24a', '#5a6f60', '#cbbf98', '#7a5a3a'][
        (Math.floor(i / 4) + row * 2) % 5
      ];
      if (q < 0.7) {
        shapes.disc(x, y + 0.075, z, 0.05, 0.15, c, 'y', 8);
      } else {
        shapes.box(x, y + 0.1, z, 0.11, 0.2, 0.13, c);
      }
    },
  );
  // a can of lamp oil and three brooms
  shapes.disc(width * 0.3, 0.22, -1.2, 0.14, 0.44, '#6a6f5c', 'y', 12);
  for (let i = 0; i < 3; i++) {
    shapes.add(
      new T.CylinderGeometry(0.012, 0.012, 1.3, 5),
      '#a8865a',
      placeAt(width * 0.42 + i * 0.05, 0.65, -0.9, 0, 0, 0.06),
    );
    shapes.box(width * 0.42 + i * 0.05, 0.1, -0.9, 0.05, 0.2, 0.22, '#b89a5a');
  }
}

function alimentari(shapes, width, random) {
  // hams and sausages on a rail
  shapes.box(-width * 0.12, 2.32, -0.55, width * 0.62, 0.025, 0.025, '#4a4540');
  for (let i = 0; i < 8; i++) {
    const x = -width * 0.4 + i * width * 0.08;
    const h = 0.28 + random() * 0.2;
    const ham = i % 3 === 1;
    shapes.box(x, 2.24, -0.55, 0.006, 0.16, 0.006, '#d8cba8');
    if (ham) {
      shapes.ball(x, 1.98, -0.55, 0.15, '#9c5a3c', [0.75, 1.45, 0.55]);
    } else {
      shapes.disc(
        x,
        2.16 - h / 2,
        -0.55,
        0.042,
        h,
        ['#7d3a30', '#8f4a3a', '#c9a878'][i % 3],
        'y',
        8,
      );
    }
  }

  // cheese and tins in the window
  shapes.box(-width * 0.13, 0.62, -0.6, width * 0.56, 0.03, 0.42, '#8a6a48');
  for (const x of [-width * 0.4, width * 0.13]) {
    shapes.box(x, 0.31, -0.6, 0.04, 0.62, 0.4, '#7a5a3c');
  }

  for (let i = 0; i < 4; i++) {
    const x = -width * 0.35 + i * width * 0.145;
    if (i % 2) {
      for (let j = 0; j < 3; j++) {
        shapes.disc(
          x,
          0.69 + j * 0.105,
          -0.6,
          0.17 - j * 0.02,
          0.1,
          ['#d8b45e', '#e2cf98', '#c89a48'][j],
          'y',
          16,
        );
      }
    } else {
      for (let j = 0; j < 7; j++) {
        shapes.disc(
          x - 0.13 + (j % 4) * 0.09 + (j > 3) * 0.045,
          0.7 + (j > 3) * 0.13,
          -0.6,
          0.04,
          0.12,
          ['#a83a2c', '#c9b46a', '#4a6a54'][j % 3],
          'y',
          8,
        );
      }
    }
  }

  counter(shapes, -width * 0.46, width * 0.14, -1.6, '#8c8a7c', '#e6e0d0');
  // the slicer and the scales
  shapes.box(-width * 0.28, 1.2, -1.65, 0.5, 0.3, 0.3, '#b43a2e');
  shapes.disc(-width * 0.28, 1.36, -1.5, 0.15, 0.03, '#d8d8d2', 'z', 16);
  shapes.disc(width * 0.04, 1.1, -1.6, 0.12, 0.1, '#d8d6cc', 'y', 12);
  shapes.disc(width * 0.04, 1.36, -1.62, 0.14, 0.04, '#efe8d6', 'z', 16);
  shelves(
    shapes,
    -width * 0.46,
    width * 0.46,
    [0.5, 0.9, 1.3, 1.7, 2.1],
    BACK_WALL + 0.16,
    0.26,
    '#7a5a3c',
    0.115,
    (x, y, z, row, i) => {
      // tins and boxes stand in groups of the same color
      const c = ['#a83a2c', '#c9a24a', '#3f5f56', '#d8cba4', '#6b7f8a', '#8a4a2c'][
        (Math.floor(i / 3) + row * 2) % 6
      ];
      if (row % 2) {
        shapes.disc(x, y + 0.075, z, 0.046, 0.15, c, 'y', 8);
      } else {
        shapes.box(x, y + 0.11, z, 0.1, 0.22, 0.13, c);
      }
    },
  );
}

function frutta(shapes, width) {
  const crate = (x, y, z, c, n = 14) => {
    shapes.add(new T.BoxGeometry(0.5, 0.16, 0.36), '#a8834f', placeAt(x, y, z, 0.35));
    for (let i = 0; i < n; i++) {
      const u = ((i % 5) - 2) * 0.095;
      const v = (Math.floor(i / 5) - 1) * 0.11;
      shapes.ball(x + u, y + 0.1 - v * 0.36, z + v, 0.058, c);
    }
  };

  const ALL = [
    '#c8432f',
    '#d98a2c',
    '#7a9a3c',
    '#e0c04a',
    '#6a2f4c',
    '#4f7a3a',
    '#b5562c',
    '#d8c98a',
  ];
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 5; i++) {
      crate(
        -width * 0.4 + i * 0.55,
        0.38 + row * 0.24,
        -0.42 - row * 0.4,
        ALL[(i * 3 + row * 5) % 8],
        15,
      );
    }
  }

  shapes.box(-width * 0.4 + 1.1, 0.2, -0.85, 2.8, 0.4, 1.1, '#6f5638');
  // a table with scales
  shapes
    .box(width * 0.3, 0.45, -1.9, 0.9, 0.9, 0.5, '#7a5f3e')
    .disc(width * 0.3, 1.1, -1.9, 0.1, 0.3, '#5d605c', 'y', 8)
    .disc(width * 0.3, 1.28, -1.9, 0.16, 0.03, '#d8d4c4', 'y', 14);
  // strings of garlic and peppers
  for (let i = 0; i < 6; i++) {
    const x = -width * 0.38 + i * 0.42;
    shapes.box(x, 2.45, -1.5, 0.01, 0.3, 0.01, '#c9b88e');
    for (let j = 0; j < 5; j++) {
      shapes.ball(
        x + ((j % 2) - 0.5) * 0.06,
        2.3 - j * 0.07,
        -1.5 + ((j % 3) - 1) * 0.03,
        0.045,
        i % 2 ? '#efe6d2' : '#b03a28',
        [1, 1, 1],
        0,
      );
    }
  }

  // crates along the back wall
  for (let i = 0; i < 4; i++) {
    shapes.box(-width * 0.36 + i * 0.62, 0.16, -2.4, 0.52, 0.3, 0.38, '#a07c4a');
    shapes.ball(
      -width * 0.36 + i * 0.62,
      0.34,
      -2.4,
      0.2,
      ['#c9b88a', '#6f8f4c', '#b7793c', '#d8cfae'][i],
      [1.1, 0.5, 0.8],
    );
  }
}

function pesce(shapes, width, random) {
  const fish = (x, y, z, c, a = 0) => {
    shapes.add(new T.IcosahedronGeometry(0.055, 1).scale(2.9, 0.7, 1), c, placeAt(x, y, z, 0, a));
    shapes.add(
      new T.ConeGeometry(0.045, 0.08, 4).rotateZ(Math.PI / 2),
      c,
      placeAt(x + Math.cos(a) * 0.18, y, z - Math.sin(a) * 0.18, 0, a),
    );
  };

  // two marble slabs
  shapes.madeOf('stone');
  for (const [y, z] of [
    [0.62, -0.5],
    [0.86, -0.95],
  ]) {
    shapes.add(
      new T.BoxGeometry(width * 0.62, 0.06, 0.5),
      '#d8dcd6',
      placeAt(-width * 0.13, y, z, 0.16),
    );
    for (let i = 0; i < 14; i++) {
      fish(
        -width * 0.41 + i * width * 0.043,
        y + 0.05 + (i % 2) * 0.02,
        z + ((i % 2) - 0.5) * 0.2,
        ['#8d9a9c', '#a8786a', '#77858a', '#b9a890'][Math.floor(i / 3) % 4],
        1.4 + random() * 0.3,
      );
    }
  }

  shapes.box(-width * 0.13, 0.3, -0.75, width * 0.62, 0.55, 0.8, '#b8c0ba').madeOf();
  counter(shapes, width * 0.02, width * 0.44, -1.9, '#9fb0b0', '#e2e4dc');
  // scales on the counter
  shapes.disc(width * 0.12, 1.2, -1.9, 0.1, 0.3, '#5d605c', 'y', 8);
  shapes.disc(width * 0.12, 1.38, -1.9, 0.16, 0.03, '#d8d4c4', 'y', 14);
  // the joints of the tiles
  for (let y = 0.3; y < 2; y += 0.28) {
    shapes.box(0, y, BACK_WALL + 0.02, width, 0.012, 0.02, '#aab4ac');
  }

  picture(shapes, -width * 0.2, 1.7, 0.7, 0.45, '#7f9aa0');
}

function macelleria(shapes, width, random) {
  // meat and sausages on a rail
  shapes.disc(0, 2.3, -1, 0.02, width * 0.85, '#a9a9a4', 'x', 8);
  for (let i = 0; i < 7; i++) {
    const x = -width * 0.38 + i * width * 0.09;
    const z = -1;
    shapes.box(x, 2.24, z, 0.008, 0.14, 0.008, '#c9c9c4');
    if (i % 3 === 0) {
      shapes.ball(x, 1.92, z, 0.15, '#a8685a', [0.75, 1.6, 0.5]);
    } else if (i % 3 === 1) {
      shapes.disc(x, 1.98, z, 0.05, 0.42, '#8f4a3a', 'y', 8);
    } else {
      for (let j = 0; j < 4; j++) {
        shapes.ball(x, 2.1 - j * 0.09, z, 0.05, '#9c4a3c');
      }
    }
  }

  // a marble table with cuts of meat
  shapes
    .madeOf('stone')
    .box(-width * 0.13, 0.55, -0.7, width * 0.6, 0.05, 0.55, '#dcdcd2')
    .box(-width * 0.13, 0.27, -0.7, width * 0.58, 0.52, 0.5, '#c9c0ae')
    .madeOf();
  for (let i = 0; i < 8; i++) {
    shapes.box(
      -width * 0.39 + i * width * 0.074,
      0.61,
      -0.7,
      0.2,
      0.07,
      0.3,
      ['#a8483c', '#b8685a', '#8f3a30', '#c98a78'][i % 4],
      random() * 0.3,
    );
  }

  counter(shapes, -width * 0.3, width * 0.2, -1.9, '#d8d2c2', '#ecebe4');
  // the chopping block
  shapes.disc(width * 0.34, 0.4, -1.7, 0.28, 0.8, '#a8824e', 'y', 14);
  shapes.box(width * 0.34, 0.825, -1.68, 0.2, 0.05, 0.13, '#a8483c');
  // the joints of the tiles
  for (let y = 0.3; y < 2; y += 0.28) {
    shapes.box(0, y, BACK_WALL + 0.02, width, 0.012, 0.02, '#c4baa4');
  }
}

function vino(shapes, width, random) {
  // barrels with a tap
  for (let i = 0; i < 3; i++) {
    const x = -width * 0.38 + i * 0.62;
    shapes.disc(x, 0.42, -1.9, 0.3, 0.8, '#7d5534', 'z', 16);
    for (const z of [-0.3, 0, 0.3]) {
      shapes.disc(x, 0.42, -1.9 + z, 0.306, 0.04, '#4a4640', 'z', 16);
    }

    shapes.disc(x, 0.42, -1.49, 0.26, 0.02, '#9a7044', 'z', 16);
    shapes.box(x, 0.2, -1.44, 0.04, 0.05, 0.1, '#b89a5a');
  }

  shelves(
    shapes,
    -width * 0.46,
    width * 0.46,
    [1.15, 1.52, 1.89, 2.26],
    BACK_WALL + 0.16,
    0.24,
    '#553a24',
    0.105,
    (x, y, z, row) =>
      bottle(shapes, x, y, z, row % 2 ? '#3a4f2c' : random() < 0.3 ? '#a8a04a' : '#4a1a20'),
  );
  // bottles in the window, and big ones in straw
  for (const [y, z] of [
    [0.55, -0.45],
    [0.82, -0.72],
  ]) {
    shapes.box(-width * 0.13, y - 0.02, z, width * 0.62, 0.04, 0.28, '#7a5636');
    for (let i = 0; i < 8; i++) {
      const x = -width * 0.4 + i * width * 0.077;
      if (i % 4 === 2) {
        shapes.ball(x, y + 0.14, z, 0.14, '#5f7a4a');
        shapes.disc(x, y + 0.1, z, 0.145, 0.2, '#b8955a', 'y', 10);
        shapes.disc(x, y + 0.32, z, 0.03, 0.16, '#5f7a4a', 'y', 6);
      } else {
        bottle(shapes, x, y, z, i % 2 ? '#4a1a20' : '#b5a83e', 0.32);
      }
    }
  }

  shapes.box(-width * 0.13, 0.25, -0.6, width * 0.62, 0.5, 0.5, '#5a3f28');
  counter(shapes, width * 0.12, width * 0.45, -1.75, '#6b4a30', '#b99a6c');
}

export { alimentari, forno, frutta, macelleria, pesce, spaccio, vino };
