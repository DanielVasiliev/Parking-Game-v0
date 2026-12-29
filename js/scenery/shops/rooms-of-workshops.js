// Rooms behind the shop windows. Car repairs, tyres, a joiner and a smith. In each, x goes along
// the front with 0 in the middle, and -z into the room. "random" throws the dice for this shop.

import { placeAt } from '../../picture/shapes.js';
import { chair } from '../furniture.js';
import { BACK_WALL, picture } from './shop-fittings.js';

const T = THREE;

/** An engine on a stand, a bench under a board of tools, a jack, spare parts. */
function officina(shapes, width) {
  shapes
    .madeOf('wood')
    .box(-width * 0.12, 0.84, BACK_WALL + 0.34, width * 0.66, 0.07, 0.6, '#6b4a2e');
  for (const x of [-width * 0.43, -width * 0.12, width * 0.19]) {
    shapes.box(x, 0.42, BACK_WALL + 0.34, 0.08, 0.82, 0.5, '#5a3f28');
  }

  shapes
    .box(-width * 0.12, 1.62, BACK_WALL + 0.03, width * 0.64, 0.95, 0.03, '#7a6a50')
    .madeOf('metal');
  for (let i = 0; i < 16; i++) {
    const x = -width * 0.42 + i * width * 0.04;
    const h = 0.18 + ((i * 7) % 5) * 0.05;
    shapes.box(x, 1.95 - h / 2, BACK_WALL + 0.06, 0.022, h, 0.015, '#8f918c');
    shapes.box(x, 1.95 - h, BACK_WALL + 0.06, 0.05, 0.05, 0.016, i % 3 ? '#77797a' : '#8a3a2e');
  }

  // a vice and tins of oil
  shapes.box(-width * 0.3, 0.98, BACK_WALL + 0.36, 0.2, 0.2, 0.3, '#4a5a60');
  shapes.box(-width * 0.3, 1.08, BACK_WALL + 0.5, 0.26, 0.06, 0.06, '#77797a');
  for (let i = 0; i < 4; i++) {
    shapes.disc(
      width * 0.0 + i * 0.13,
      0.94,
      BACK_WALL + 0.36,
      0.05,
      0.14,
      ['#a8402f', '#c9a24a', '#4a6a54', '#5a5a56'][i],
      'y',
      8,
    );
  }

  // an engine on a stand
  shapes.box(width * 0.2, 0.5, -1.1, 0.5, 0.06, 0.6, '#3f3d3a');
  for (const [x, z] of [
    [-0.2, -0.24],
    [0.2, -0.24],
    [-0.2, 0.24],
    [0.2, 0.24],
  ]) {
    shapes.box(width * 0.2 + x, 0.25, -1.1 + z, 0.04, 0.5, 0.04, '#3f3d3a');
  }

  shapes
    .box(width * 0.2, 0.74, -1.1, 0.34, 0.42, 0.46, '#6d6f6c')
    .box(width * 0.2, 0.99, -1.1, 0.22, 0.1, 0.44, '#8d8f8a')
    .disc(width * 0.2, 0.7, -0.84, 0.14, 0.05, '#55574f', 'z', 14)
    .disc(width * 0.2, 0.95, -0.84, 0.1, 0.03, '#8a3a2e', 'z', 5);
  for (let i = 0; i < 4; i++) {
    shapes.disc(width * 0.2 + 0.22, 0.84, -1.26 + i * 0.11, 0.025, 0.14, '#4a4a46', 'x', 6);
  }

  shapes.madeOf();
  // old tyres
  for (const [x, z, n] of [
    [-width * 0.38, -1.1, 3],
    [width * 0.4, -2.1, 4],
  ]) {
    for (let i = 0; i < n; i++) {
      shapes.add(
        new T.TorusGeometry(0.2, 0.065, 6, 16).rotateX(Math.PI / 2),
        '#242220',
        placeAt(x, 0.07 + i * 0.13, z),
      );
    }
  }

  // a jack
  shapes.box(-width * 0.14, 0.1, -1.2, 0.16, 0.12, 0.8, '#8a3a2e');
  shapes.box(-width * 0.14, 0.3, -0.86, 0.03, 0.5, 0.03, '#3a3a38');
  picture(shapes, width * 0.34, 1.6, 0.5, 0.7, '#b8a888');
}

function gommista(shapes, width) {
  // tyres on two racks
  for (let q = 0; q < 2; q++) {
    const z = BACK_WALL + 0.3 + q * 0.0;
    const y = 0.62 + q * 0.85;
    shapes
      .madeOf('metal')
      .box(-width * 0.1, y - 0.3, z, width * 0.74, 0.04, 0.06, '#5a5a52')
      .madeOf();
    for (let i = 0; i < 9; i++) {
      shapes.add(
        new T.TorusGeometry(0.25, 0.075, 7, 18).rotateY(Math.PI / 2),
        i % 3 ? '#26241f' : '#32302b',
        placeAt(-width * 0.44 + i * width * 0.082, y, z),
      );
    }
  }

  // piles of tyres
  for (const [x, z, n] of [
    [-width * 0.32, -0.9, 5],
    [-width * 0.12, -1.1, 3],
    [width * 0.36, -1.0, 4],
  ]) {
    for (let i = 0; i < n; i++) {
      shapes.add(
        new T.TorusGeometry(0.22, 0.07, 7, 16).rotateX(Math.PI / 2),
        '#262421',
        placeAt(x + Math.sin(i * 2) * 0.02, 0.07 + i * 0.135, z),
      );
    }
  }

  // the compressor and a cupboard
  shapes
    .madeOf('metal')
    .disc(width * 0.12, 0.3, -1.5, 0.17, 0.6, '#7a4434', 'y', 14)
    .disc(width * 0.12, 0.62, -1.5, 0.1, 0.06, '#4a4a46', 'y', 10)
    .disc(width * 0.12, 0.8, -1.5, 0.07, 0.02, '#e4dcc4', 'z', 12)
    .box(width * 0.36, 0.45, -2.1, 0.7, 0.9, 0.5, '#4a5a60')
    .box(width * 0.36, 0.92, -2.1, 0.76, 0.05, 0.56, '#3a3a38')
    .madeOf();
}

function falegname(shapes, width, random) {
  // the workbench with a plane
  shapes.madeOf('wood').box(-width * 0.05, 0.82, -1.35, 1.9, 0.09, 0.62, '#a07c4a');
  for (const x of [-0.8, 0.8]) {
    for (const z of [-0.22, 0.22]) {
      shapes.box(-width * 0.05 + x, 0.4, -1.35 + z, 0.09, 0.78, 0.09, '#8a6840');
    }
  }

  shapes
    .box(-width * 0.05, 0.3, -1.35, 1.6, 0.05, 0.4, '#8a6840')
    .box(-width * 0.05 - 0.3, 0.9, -1.35, 0.7, 0.05, 0.2, '#c9a468')
    .box(-width * 0.05 + 0.4, 0.92, -1.3, 0.24, 0.08, 0.07, '#6b4a2e');
  // planks against the wall
  for (let i = 0; i < 12; i++) {
    shapes.add(
      new T.BoxGeometry(0.16, 1.9 + random() * 0.5, 0.035),
      ['#a8834f', '#b8935c', '#98744a', '#8a6840'][i % 4],
      placeAt(-width * 0.44 + i * 0.17, 1.05, BACK_WALL + 0.16 + (i % 3) * 0.04, -0.06),
    );
  }

  // chairs
  for (let i = 0; i < 3; i++) {
    chair(shapes, width * 0.3, -0.8 - i * 0.75, 1.2 + i * 0.9, '#a07c4a');
  }

  // saws and chisels
  for (let i = 0; i < 9; i++) {
    shapes.box(
      width * 0.06 + i * 0.16,
      1.75,
      BACK_WALL + 0.06,
      0.05,
      0.3 + (i % 3) * 0.08,
      0.02,
      i % 2 ? '#8f918c' : '#7a5636',
    );
  }

  // shavings
  for (let i = 0; i < 26; i++) {
    shapes.box(
      -width * 0.05 + (random() - 0.5) * 2.2,
      0.015,
      -1.0 + (random() - 0.5) * 1.1,
      0.09,
      0.015,
      0.05,
      '#cfae78',
      random() * 3,
    );
  }

  shapes.madeOf();
}

function fabbro(shapes, width) {
  // the fire under its hood
  shapes
    .madeOf('stone')
    .box(-width * 0.3, 0.5, -2.1, 1.1, 1, 0.9, '#6f5a4a')
    .madeOf();
  shapes.ball(-width * 0.3, 1.02, -2.1, 0.26, '#e0662a', [1.3, 0.35, 1]);
  shapes.add(
    new T.CylinderGeometry(0.18, 0.5, 0.8, 4).rotateY(Math.PI / 4),
    '#4a4038',
    placeAt(-width * 0.3, 2.1, -2.1),
  );
  // the anvil on its block
  shapes
    .madeOf('wood')
    .disc(width * 0.02, 0.28, -1.2, 0.22, 0.56, '#6b4a2e', 'y', 12)
    .madeOf('metal')
    .box(width * 0.02, 0.66, -1.2, 0.16, 0.2, 0.36, '#4a4a48')
    .box(width * 0.02, 0.76, -1.2, 0.18, 0.07, 0.52, '#5d5f5e');
  shapes.add(
    new T.ConeGeometry(0.07, 0.24, 8).rotateX(-Math.PI / 2),
    '#5d5f5e',
    placeAt(width * 0.02, 0.76, -1.56),
  );
  shapes.box(width * 0.02 + 0.04, 0.82, -1.12, 0.07, 0.06, 0.16, '#77797a');
  // iron bars and rings
  for (let i = 0; i < 12; i++) {
    const x = width * 0.12 + i * 0.13;
    shapes.box(x, 1.5, BACK_WALL + 0.05, 0.02, 1.0 + (i % 3) * 0.2, 0.02, '#3a3a38');
    if (i % 4 === 1) {
      shapes.add(
        new T.TorusGeometry(0.1, 0.012, 5, 14),
        '#3a3a38',
        placeAt(x, 1.7, BACK_WALL + 0.07),
      );
    }
  }

  // rods in the corner
  for (let i = 0; i < 6; i++) {
    shapes.add(
      new T.CylinderGeometry(0.015, 0.015, 2.2, 5),
      '#55524c',
      placeAt(width * 0.4 + i * 0.03, 1.1, -1.5 + i * 0.04, 0.08, 0, -0.06),
    );
  }

  shapes.madeOf();
}

export { fabbro, falegname, gommista, officina };
