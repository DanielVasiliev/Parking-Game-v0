// The winery: large barrels, a press for the grapes, and straw bottles ready to be fetched. x goes
// along the front with 0 in the middle, and -z into the room. "random" throws the dice for it.

import { placeAt } from '../../picture/shapes.js';
import { BACK_WALL } from './shop-fittings.js';

const T = THREE;
const OAK = ['#8f6440', '#865c3a', '#986c46'];
const IRON = '#3a3733';
const BRASS = '#b8954e';
const STRAW = '#c4a261';
const GLASS = '#4c6b45';
const WINE = '#4f1826';
const GRAPES = ['#4a2746', '#5a2f50', '#3c2140'];

const profile = (part) => Math.sqrt(1 - 0.32 * part * part); // of a barrel, from -1 to 1

/**
 * A barrel on its side, with its round end to the street at "front". Each stave has its own shade.
 */
function barrel(shapes, x, y, front, radius, length) {
  const STAVES = 20;
  const RINGS = [-1, -0.5, 0, 0.5, 1];
  const middle = front - length / 2;
  const points = RINGS.map((part) => new T.Vector2(radius * profile(part), (part * length) / 2));
  shapes.madeOf('wood');
  for (let i = 0; i < STAVES; i++) {
    const turn = (Math.PI * 2) / STAVES;
    const stave = new T.LatheGeometry(points, 1, i * turn, turn);
    shapes.add(stave, OAK[(i * 7) % OAK.length], placeAt(x, y, middle, Math.PI / 2));
  }

  const end = radius * profile(1);
  const face = front - 0.04;
  shapes.disc(x, y, face, end - 0.01, 0.03, '#a67a50', 'z', 26);
  for (let i = -3; i <= 3; i++) {
    const across = (i * end) / 3.6;
    const tall = 2 * Math.sqrt(end * end - across * across) - 0.05;
    shapes.box(x + across, y, face + 0.017, 0.008, tall, 0.004, '#5f4229'); // between the boards
  }

  shapes.box(x, y, face + 0.03, end * 1.86, 0.1, 0.035, '#7d5637').madeOf('metal');
  for (const part of [-0.97, -0.55, 0.55, 0.97]) {
    const hoop = new T.CylinderGeometry(1, 1, 0.05, 26, 1, true).scale(
      radius * profile(part) + 0.008,
      1,
      radius * profile(part) + 0.008,
    );
    shapes.add(hoop, IRON, placeAt(x, y, middle + (part * length) / 2, Math.PI / 2));
  }

  // the tap
  shapes
    .disc(x, y - end * 0.62, face + 0.08, 0.018, 0.14, BRASS, 'z', 8)
    .box(x, y - end * 0.62 + 0.04, face + 0.11, 0.016, 0.07, 0.016, BRASS)
    .madeOf();
}

/** Two beams under a barrel. */
function cradle(shapes, x, front, radius, length) {
  shapes.madeOf('wood');
  for (const part of [0.22, 0.78]) {
    shapes.box(x, 0.09, front - length * part, radius * 1.7, 0.18, 0.14, '#4e3623');
    for (const side of [-1, 1]) {
      shapes.box(x + side * radius * 0.7, 0.22, front - length * part, 0.18, 0.14, 0.14, '#4e3623');
    }
  }

  shapes.madeOf();
}

/** A basket of slats round the grapes, and a large iron screw that presses the lid down. */
function press(shapes, x, z) {
  const SLATS = 18;
  const RADIUS = 0.33;
  shapes.madeOf('wood').box(x, 0.24, z, 0.92, 0.1, 0.8, '#6d4a2e');
  for (const [legX, legZ] of [
    [-0.38, -0.3],
    [0.38, -0.3],
    [-0.38, 0.3],
    [0.38, 0.3],
  ]) {
    shapes.box(x + legX, 0.1, z + legZ, 0.09, 0.2, 0.09, '#5a3c25');
  }

  shapes.disc(x, 0.56, z, RADIUS - 0.03, 0.52, WINE, 'y', 18);
  for (let i = 0; i < SLATS; i++) {
    const angle = (i / SLATS) * Math.PI * 2;
    const slatX = x + Math.sin(angle) * RADIUS;
    const slatZ = z + Math.cos(angle) * RADIUS;
    shapes.box(slatX, 0.6, slatZ, 0.075, 0.62, 0.025, OAK[i % OAK.length], angle);
  }

  shapes
    .disc(x, 0.88, z, RADIUS - 0.04, 0.07, '#7d5637', 'y', 18)
    .box(x, 0.97, z, 0.56, 0.1, 0.14, '#6d4a2e')
    .madeOf('metal')
    .disc(x, 1.12, z, 0.035, 1.02, '#77797a', 'y', 10)
    .disc(x, 1.1, z, 0.085, 0.14, IRON, 'y', 10)
    .disc(x, 1.13, z, 0.02, 1.15, IRON, 'x', 8); // the bar to turn it with
  for (const y of [0.4, 0.8]) {
    const hoop = new T.CylinderGeometry(RADIUS + 0.02, RADIUS + 0.02, 0.035, 20, 1, true);
    shapes.add(hoop, IRON, placeAt(x, y, z));
  }

  // the spout and the bucket under it
  shapes
    .box(x, 0.29, z + 0.46, 0.1, 0.03, 0.16, '#77797a')
    .disc(x, 0.11, z + 0.62, 0.14, 0.22, '#8f918c', 'y', 16)
    .madeOf()
    .disc(x, 0.215, z + 0.62, 0.125, 0.012, WINE, 'y', 16);
}

/** A large bottle in a basket of straw. */
function strawBottle(shapes, x, z, size) {
  shapes
    .madeOf('cloth')
    .ball(x, 0.2 * size, z, 0.2 * size, STRAW, [1, 1, 1], 2)
    .disc(x, 0.05 * size, z, 0.14 * size, 0.1 * size, '#a98748', 'y', 14);
  for (const up of [0.14, 0.26]) {
    shapes.disc(x, up * size, z, 0.202 * size, 0.018 * size, '#a98748', 'y', 16);
  }

  shapes
    .madeOf()
    .ball(x, 0.33 * size, z, 0.12 * size, GLASS, [1, 0.8, 1], 2)
    .disc(x, 0.47 * size, z, 0.032 * size, 0.18 * size, GLASS, 'y', 8)
    .disc(x, 0.57 * size, z, 0.036 * size, 0.04 * size, '#b48a5a', 'y', 8);
}

/** Wooden, heaped with black grapes. */
function crateOfGrapes(shapes, x, z, random) {
  shapes.madeOf('wood').box(x, 0.13, z, 0.5, 0.03, 0.34, '#a88456');
  for (const side of [-1, 1]) {
    for (const y of [0.17, 0.27]) {
      shapes
        .box(x, y, z + side * 0.17, 0.52, 0.075, 0.018, '#b58f5e')
        .box(x + side * 0.25, y, z, 0.018, 0.075, 0.34, '#a88456');
    }
  }

  shapes.madeOf();
  for (let i = 0; i < 40; i++) {
    const acrossX = (random() - 0.5) * 0.42;
    const acrossZ = (random() - 0.5) * 0.26;
    const y = 0.3 + (1 - Math.abs(acrossX) * 4) * 0.03 + random() * 0.03;
    shapes.ball(x + acrossX, y, z + acrossZ, 0.034, GRAPES[i % GRAPES.length]);
  }

  shapes.ball(x + 0.16, 0.36, z + 0.05, 0.05, '#5d7a3c', [1.2, 0.3, 1]);
}

function cantina(shapes, width, random) {
  const left = -width / 2;
  const big = { x: left + 1.02, y: 0.97, front: -0.95, radius: 0.74, length: 1.6 };
  cradle(shapes, big.x, big.front, big.radius, big.length);
  barrel(shapes, big.x, big.y, big.front, big.radius, big.length);

  // smaller ones on a stand at the back, two high
  const small = { radius: 0.34, length: 0.75, front: BACK_WALL + 0.85 };
  const [near, far] = [width / 2 - 1.24, width / 2 - 0.5];
  shapes
    .madeOf('wood')
    .box((near + far) / 2, 0.36, small.front - 0.4, 1.5, 0.12, 0.6, '#4e3623')
    .madeOf();
  barrel(shapes, near, 0.78, small.front, small.radius, small.length);
  barrel(shapes, far, 0.78, small.front, small.radius, small.length);
  barrel(shapes, (near + far) / 2, 1.4, small.front, small.radius, small.length);

  press(shapes, width / 2 - 0.82, -1);
  for (const [x, z, size] of [
    [0.42, -0.55, 1.15],
    [0.86, -0.42, 0.95],
    [1.24, -0.6, 0.8],
  ]) {
    strawBottle(shapes, left + x, z, size);
  }

  crateOfGrapes(shapes, 0.1, -0.5, random);

  // the beams of the ceiling
  shapes.madeOf('wood');
  for (const z of [-0.7, -1.7, -2.4]) {
    shapes.box(0, 2.64, z, width, 0.15, 0.13, '#5a3f28');
  }

  shapes.madeOf();
}

export { cantina };
