// Rooms behind the shop windows. Tools, radios and other machines for the home, stationery and toys.
// In each, x goes along the front with 0 in the middle, and -z into the room. "random" throws the
// dice for this shop.

import { placeAt } from '../../picture/shapes.js';
import { BACK_WALL, counter, shelves } from './shop-fittings.js';
import { BRASS, displayStep, radio, television, windowSpan } from './shop-goods.js';

const T = THREE;
const STEEL = '#8f918c';
const DARK = '#3a3a38';
const HANDLE = '#8a6238';

// Each hangs on the wall with its middle at x, y.
const HANGING_TOOLS = [
  function saw(shapes, x, y, z) {
    const blade = new T.BoxGeometry(0.09, 0.34, 0.008);
    shapes.add(blade, STEEL, placeAt(x, y - 0.06, z, 0, 0, 0.08));
    shapes.box(x, y + 0.15, z, 0.11, 0.1, 0.025, HANDLE);
  },
  function hammer(shapes, x, y, z) {
    shapes
      .box(x, y - 0.04, z, 0.026, 0.3, 0.022, HANDLE)
      .box(x, y + 0.12, z, 0.14, 0.04, 0.04, DARK);
  },
  function pliers(shapes, x, y, z) {
    for (const side of [-1, 1]) {
      const grip = new T.BoxGeometry(0.02, 0.2, 0.016);
      shapes.add(grip, '#a83a2e', placeAt(x + side * 0.025, y - 0.05, z, 0, 0, side * 0.16));
    }

    shapes.box(x, y + 0.08, z, 0.045, 0.09, 0.02, STEEL);
  },
  function wrench(shapes, x, y, z) {
    shapes
      .box(x, y, z, 0.026, 0.28, 0.012, STEEL)
      .disc(x, y + 0.14, z, 0.036, 0.016, STEEL, 'z', 9);
  },
  function square(shapes, x, y, z) {
    shapes
      .box(x, y, z, 0.03, 0.3, 0.01, STEEL)
      .box(x + 0.07, y - 0.14, z, 0.16, 0.035, 0.02, HANDLE);
  },
  function axe(shapes, x, y, z) {
    shapes
      .box(x, y - 0.03, z, 0.026, 0.38, 0.022, HANDLE)
      .box(x + 0.05, y + 0.13, z, 0.14, 0.1, 0.02, DARK);
  },
];

/** Tools on boards along the walls, screws in drawers, buckets, rope and chains. */
function ferramenta(shapes, width) {
  const { left, right } = windowSpan(width);
  const end = width / 2 - 0.1;
  counter(shapes, left, right, -1.5, '#8a7a58', '#b8a478');
  shapes.box((left + end) / 2, 1.78, BACK_WALL + 0.02, end - left, 1.06, 0.03, '#d9c594');
  const places = Math.floor((end - left) / 0.21);
  shapes.madeOf('metal');
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < places; i++) {
      const x = left + ((end - left) * (i + 0.5)) / places;
      const tool = HANGING_TOOLS[(Math.floor(i / 2) + row * 2) % HANGING_TOOLS.length];
      tool(shapes, x, 2.06 - row * 0.5, BACK_WALL + 0.05);
    }
  }

  // small drawers, each with one of what is in it on the front
  shapes.madeOf().box((left + end) / 2, 0.6, BACK_WALL + 0.16, end - left, 1.2, 0.3, '#66756a');
  const columns = Math.floor((end - left) / 0.17);
  for (let i = 0; i < columns; i++) {
    for (let row = 0; row < 7; row++) {
      const x = left + ((end - left) * (i + 0.5)) / columns;
      const y = 0.12 + row * 0.165;
      shapes
        .box(x, y, BACK_WALL + 0.316, 0.145, 0.14, 0.012, '#8fa08e')
        .disc(x, y + 0.015, BACK_WALL + 0.326, 0.018, 0.016, (i + row) % 3 ? STEEL : BRASS, 'z', 6);
    }
  }

  // nails in paper on the counter, and a cutter for keys
  const cutter = right - 0.28;
  shapes
    .madeOf('metal')
    .box(cutter, 1.11, -1.5, 0.36, 0.12, 0.24, '#4a6a5a')
    .disc(cutter - 0.06, 1.23, -1.5, 0.07, 0.03, STEEL, 'x', 14)
    .disc(cutter + 0.1, 1.2, -1.5, 0.05, 0.16, '#3a4a42', 'x', 12)
    .madeOf();
  for (let i = 0; i < 3; i++) {
    shapes.add(
      new T.ConeGeometry(0.06, 0.14, 7),
      ['#b99f70', '#a98f62', '#c4ad80'][i],
      placeAt(left + 0.14 + i * 0.14, 1.11, -1.36, Math.PI),
    );
  }

  // in the window: buckets in each other, pots, locks, a lamp, and rope in coils from the ceiling
  displayStep(shapes, width, 0.5, -0.52, 0.5, '#5f5a4a');
  shapes.madeOf('metal');
  for (let i = 0; i < 4; i++) {
    const bucket = new T.CylinderGeometry(0.15, 0.11, 0.24, 16, 1, true);
    shapes.add(bucket, i % 2 ? '#a9adaa' : '#989c99', placeAt(left + 0.2, 0.62 + i * 0.055, -0.5));
  }

  for (let i = 0; i < 3; i++) {
    const x = left + 0.56 + i * 0.05;
    shapes.disc(x, 0.56 + i * 0.1, -0.56, 0.13 - i * 0.025, 0.095, '#b8703e', 'y', 16);
  }

  for (let i = 0; i < 5; i++) {
    const x = left + 0.82 + i * 0.13;
    if (x < right) {
      shapes.box(x, 0.56, -0.38, 0.075, 0.075, 0.03, i % 2 ? BRASS : DARK);
      const shackle = new T.TorusGeometry(0.026, 0.006, 5, 10, Math.PI);
      shapes.add(shackle, STEEL, placeAt(x, 0.6, -0.38));
    }
  }

  shapes.madeOf();
  for (let i = 0; i < 4; i++) {
    const x = left + 0.3 + (i * (right - left - 0.5)) / 3;
    const size = 0.13 + (i % 2) * 0.03;
    const color = ['#c9a86a', '#5f6260', '#b8935a', '#4f6a86'][i];
    for (let j = 0; j < 3; j++) {
      const coil = new T.TorusGeometry(size - j * 0.012, 0.02, 6, 18);
      shapes.add(coil, color, placeAt(x, 2.0, -0.36 - j * 0.035));
    }

    shapes.box(x, 2.34, -0.38, 0.008, 0.4, 0.008, DARK);
  }

  // a ladder and a shovel by the door
  const ladder = end - 0.3;
  shapes.madeOf('wood');
  for (const side of [-1, 1]) {
    const rail = new T.BoxGeometry(0.04, 1.9, 0.03);
    shapes.add(rail, '#b08d5a', placeAt(ladder + side * 0.17, 0.95, -2.1, -0.12));
  }

  for (let i = 0; i < 6; i++) {
    shapes.box(ladder, 0.25 + i * 0.28, -2.02 - i * 0.033, 0.34, 0.03, 0.025, '#a07c4a');
  }

  shapes.madeOf();
}

/** A refrigerator with round edges and a chrome handle. */
function refrigerator(shapes, x, z) {
  shapes
    .box(x, 0.74, z, 0.56, 1.32, 0.5, '#ece9dd')
    .box(x, 0.73, z + 0.262, 0.52, 1.24, 0.03, '#f4f1e6')
    .box(x, 0.05, z, 0.5, 0.1, 0.44, DARK)
    .madeOf('metal')
    .box(x - 0.2, 0.9, z + 0.3, 0.03, 0.2, 0.035, '#c4c9c8')
    .box(x + 0.08, 1.24, z + 0.281, 0.18, 0.035, 0.008, '#c4c9c8')
    .madeOf();
}

/** With a round glass door and a dial. */
function washingMachine(shapes, x, z) {
  shapes
    .box(x, 0.42, z, 0.58, 0.84, 0.5, '#e9e7dc')
    .box(x, 0.74, z + 0.255, 0.54, 0.13, 0.012, '#8fb0b4')
    .disc(x, 0.38, z + 0.258, 0.19, 0.03, '#c4c9c8', 'z', 22)
    .disc(x, 0.38, z + 0.27, 0.145, 0.024, '#4a5a5c', 'z', 20)
    .disc(x + 0.18, 0.74, z + 0.268, 0.035, 0.03, '#f4f1e6', 'z', 12);
}

function fan(shapes, x, y, z) {
  shapes
    .madeOf('metal')
    .disc(x, y + 0.02, z, 0.08, 0.035, '#4a6a6a', 'y', 14)
    .disc(x, y + 0.11, z, 0.012, 0.18, '#4a6a6a', 'y', 7)
    .add(new T.TorusGeometry(0.13, 0.006, 5, 20), '#c4c9c8', placeAt(x, y + 0.28, z + 0.03))
    .disc(x, y + 0.28, z + 0.03, 0.03, 0.05, '#c4c9c8', 'z', 10);
  for (let i = 0; i < 3; i++) {
    const blade = new T.BoxGeometry(0.055, 0.11, 0.008).translate(0, 0.065, 0);
    shapes.add(blade, '#7fa09c', placeAt(x, y + 0.28, z + 0.03, 0.2, 0, (i * 2 * Math.PI) / 3));
  }

  shapes.madeOf();
}

/** Mends what has a plug: an open television on the bench, others waiting with a label on them. */
function elettrodomestici(shapes, width) {
  const { left, right } = windowSpan(width);
  const end = width / 2 - 0.1;
  const bench = { from: left, to: right, z: -1.5 };
  const middle = (left + right) / 2;
  shapes.madeOf('wood').box(middle, 0.84, bench.z, right - left, 0.06, 0.56, '#8a6844');
  for (const x of [left + 0.06, right - 0.06]) {
    for (const z of [-1.28, -1.72]) {
      shapes.box(x, 0.41, z, 0.06, 0.82, 0.06, '#6b4e32');
    }
  }

  shapes.madeOf();
  // the television it is about has its back to us: the chassis with its tubes lies open
  const open = middle - 0.2;
  shapes
    .madeOf('wood')
    .box(open, 1.1, -1.66, 0.6, 0.46, 0.06, '#6e4629')
    .madeOf('metal')
    .box(open, 0.92, -1.5, 0.54, 0.06, 0.28, '#9a9d98')
    .madeOf()
    .add(
      new T.ConeGeometry(0.2, 0.2, 12).rotateX(Math.PI / 2),
      '#4a5052',
      placeAt(open, 1.14, -1.54),
    );
  for (let i = 0; i < 6; i++) {
    const [x, z] = [open - 0.22 + i * 0.088, -1.42 + (i % 2) * 0.05];
    shapes.disc(x, 1.0, z, 0.018, 0.1, i % 3 ? '#d9b36a' : '#e8d9a8', 'y', 8);
  }

  for (let i = 0; i < 4; i++) {
    const wire = new T.TorusGeometry(0.06, 0.006, 4, 10, Math.PI);
    const color = ['#b8402f', '#3f6a8a', '#d8b04a', '#3a3a38'][i];
    shapes.add(wire, color, placeAt(open - 0.18 + i * 0.12, 0.96, -1.36, -0.5, 0.4 * i));
  }

  // a meter with a needle, and a lamp on an arm
  const meter = right - 0.16;
  shapes
    .box(meter, 0.97, -1.52, 0.2, 0.2, 0.14, '#3a4a42')
    .box(meter, 1.01, -1.446, 0.15, 0.08, 0.006, '#efe8cf')
    .madeOf('metal')
    .box(meter - 0.13, 1.14, -1.72, 0.014, 0.56, 0.014, STEEL)
    .box(meter - 0.2, 1.42, -1.66, 0.16, 0.014, 0.014, STEEL)
    .add(new T.ConeGeometry(0.08, 0.1, 12), '#a83a2e', placeAt(meter - 0.27, 1.39, -1.64))
    .madeOf();

  // waiting on the shelves, each with a paper label
  shelves(
    shapes,
    left,
    end,
    [0.5, 1.0, 1.5, 1.96],
    BACK_WALL + 0.19,
    0.34,
    '#6a5a44',
    0.5,
    (x, y, z, row, i) => {
      const number = i + row * 3;
      if (number % 4 === 3) {
        fan(shapes, x, y, z);
      } else if (number % 4 === 2) {
        shapes
          .box(x, y + 0.1, z, 0.3, 0.2, 0.18, '#c4c9c8')
          .box(x, y + 0.205, z, 0.22, 0.012, 0.05, DARK);
      } else {
        radio(shapes, x, y, z, number % 2 ? '#7a4a2a' : '#d8cba8', 0.9);
      }

      shapes.box(x + 0.1, y + 0.06, z + 0.13, 0.05, 0.075, 0.004, '#efe8d2');
    },
  );

  // new ones in the window
  refrigerator(shapes, left + 0.34, -0.62);
  washingMachine(shapes, right - 0.36, -0.62);
  if (right - left > 1.95) {
    television(shapes, middle + 0.02, 0, -0.6, 0.42);
  }

  radio(shapes, right - 0.36, 0.84, -0.6, '#6a3f24', 0.9);
}

/** Exercise books in piles, pens, ink, colored pencils, a globe and rolls of wrapping paper. */
function cartoleria(shapes, width, random) {
  const { left, right } = windowSpan(width);
  const end = width / 2 - 0.1;
  const COVERS = ['#2a2a2c', '#8f2f2a', '#2f4f7a', '#3f6a4a', '#c9b48a', '#6a3f5a'];
  counter(shapes, left, right, -1.5, '#4f6470', '#b8a27a');
  shelves(
    shapes,
    left,
    end,
    [0.2, 0.55, 0.9, 1.25, 1.6, 1.95],
    BACK_WALL + 0.17,
    0.3,
    '#7a5c3c',
    0.25,
    (x, y, z, row, i) => {
      const color = COVERS[(i * 2 + row) % COVERS.length];
      if ((i + row) % 4 === 3) {
        shapes
          .box(x, y + 0.11, z, 0.19, 0.22, 0.24, color)
          .box(x, y + 0.12, z + 0.122, 0.11, 0.06, 0.004, '#ece4cc');
        return;
      }

      const count = 4 + Math.floor(random() * 5);
      shapes.box(x, y + count * 0.013, z, 0.17, count * 0.026, 0.22, '#e2dac2');
      for (let j = 0; j < count; j++) {
        shapes.box(x, y + 0.022 + j * 0.026, z, 0.178, 0.008, 0.228, color);
      }
    },
  );
  // rolls of wrapping paper stand in a basket by the door
  const basket = end - 0.28;
  shapes.add(
    new T.CylinderGeometry(0.17, 0.14, 0.42, 12, 1, true),
    '#a5824e',
    placeAt(basket, 0.21, -2.05),
  );
  for (let i = 0; i < 7; i++) {
    const [x, z] = [basket + Math.cos(i * 2.4) * 0.09, -2.05 + Math.sin(i * 2.4) * 0.09];
    shapes.disc(
      x,
      0.5 + (i % 3) * 0.05,
      z,
      0.028,
      0.84,
      ['#b8503f', '#5f86a0', '#d8b04a', '#7d9a6a'][i % 4],
      'y',
      8,
    );
  }

  // ink, a cup with pens and a pile of paper on the counter
  for (let i = 0; i < 3; i++) {
    shapes.box(
      left + 0.12 + i * 0.1,
      1.08,
      -1.38,
      0.06,
      0.07,
      0.06,
      ['#26262c', '#2a3f7a', '#8a2a2a'][i],
    );
    shapes.disc(left + 0.12 + i * 0.1, 1.125, -1.38, 0.02, 0.03, '#2a2420', 'y', 8);
  }

  shapes.disc(right - 0.14, 1.1, -1.4, 0.045, 0.11, '#a8603c', 'y', 12);
  for (let i = 0; i < 6; i++) {
    const pen = new T.CylinderGeometry(0.006, 0.006, 0.2, 5);
    const place = placeAt(
      right - 0.14 + (i - 2.5) * 0.012,
      1.2,
      -1.4,
      (i % 3) * 0.12 - 0.12,
      0,
      (2.5 - i) * 0.09,
    );
    shapes.add(pen, COVERS[i], place);
  }

  // in the window: a globe, pencils like a fan, books for school and a satchel
  displayStep(shapes, width, 0.55, -0.5, 0.46, '#7a5c3c');
  globe(shapes, left + 0.22, 0.55, -0.48);
  const PENCILS = ['#c8403a', '#e08a3a', '#e6c84a', '#6a9a4a', '#3f8a8a', '#3f5f9a', '#7a4a8a'];
  const fanAt = (left + right) / 2;
  PENCILS.forEach((color, i) => {
    const turn = (3 - i) * 0.2;
    const pencil = new T.CylinderGeometry(0.012, 0.012, 0.3, 6).translate(0, 0.22, 0);
    const point = new T.ConeGeometry(0.012, 0.04, 6).translate(0, 0.39, 0);
    const place = placeAt(fanAt, 0.54, -0.58, 0, 0, turn);
    shapes.add(pencil, color, place).add(point, '#e2cfa4', place);
  });
  shapes.box(fanAt, 0.6, -0.5, 0.22, 0.1, 0.1, '#4a5a64');
  for (let i = 0; i < 2; i++) {
    const book = new T.BoxGeometry(0.17, 0.24, 0.02);
    shapes.add(book, COVERS[i + 1], placeAt(fanAt - 0.34 + i * 0.68, 0.68, -0.52, -0.3));
  }

  shapes
    .madeOf('wood')
    .box(right - 0.2, 0.69, -0.5, 0.32, 0.26, 0.1, '#7a4426')
    .box(right - 0.2, 0.74, -0.445, 0.32, 0.17, 0.014, '#8a5030')
    .madeOf();
  for (const side of [-0.08, 0.08]) {
    shapes.box(right - 0.2 + side, 0.66, -0.436, 0.025, 0.06, 0.008, BRASS);
  }
}

function globe(shapes, x, y, z) {
  shapes
    .madeOf('wood')
    .disc(x, y + 0.02, z, 0.085, 0.035, '#4a2f1e', 'y', 14)
    .disc(x, y + 0.07, z, 0.012, 0.09, '#4a2f1e', 'y', 8)
    .madeOf()
    .ball(x, y + 0.27, z, 0.15, '#6f9ab0', [1, 1, 1], 3);
  for (const [turn, up, wide, high] of [
    [0.1, 0.35, 0.09, 0.05],
    [0.0, 0.2, 0.05, 0.07],
    [0.75, 0.3, 0.07, 0.06],
    [-0.7, 0.24, 0.06, 0.075],
  ]) {
    const level = up - 0.27;
    const out = Math.sqrt(0.146 ** 2 - level ** 2);
    const place = [x + Math.sin(turn) * out, y + up, z + Math.cos(turn) * out];
    shapes.ball(...place, 1, '#b0a46a', [wide, high, 0.014], 1);
  }

  const ring = new T.TorusGeometry(0.17, 0.006, 5, 22, Math.PI);
  shapes.add(ring, BRASS, placeAt(x, y + 0.27, z, 0, 0.3, -Math.PI / 2 - 0.4));
}

/** A tin car as long as a hand, looking along x. */
function toyCar(shapes, x, y, z, color, size = 1) {
  const part = (px, py, wide, high, deep, paint) =>
    shapes.box(x + px * size, y + py * size, z, wide * size, high * size, deep * size, paint);
  part(0, 0.045, 0.2, 0.05, 0.085, color);
  part(-0.01, 0.085, 0.1, 0.04, 0.075, '#cfd8d6');
  part(-0.01, 0.108, 0.1, 0.012, 0.08, color);
  for (const side of [-0.065, 0.065]) {
    shapes.disc(
      x + side * size,
      y + 0.022 * size,
      z,
      0.022 * size,
      0.095 * size,
      '#242220',
      'z',
      9,
    );
  }
}

function teddyBear(shapes, x, y, z, color) {
  const pale = new T.Color(color).multiplyScalar(1.3);
  shapes
    .ball(x, y + 0.1, z, 0.08, color, [1, 1.15, 0.9], 1)
    .ball(x, y + 0.24, z, 0.062, color, [1, 0.95, 0.9], 1)
    .ball(x, y + 0.225, z + 0.05, 0.028, pale, [1, 1, 1], 0)
    .ball(x, y + 0.235, z + 0.077, 0.009, '#2a1d16', [1, 1, 1], 0);
  for (const side of [-1, 1]) {
    shapes
      .ball(x + side * 0.046, y + 0.29, z, 0.023, color, [1, 1, 1], 0)
      .ball(x + side * 0.085, y + 0.14, z + 0.03, 0.03, color, [1, 1.5, 1], 0)
      .ball(x + side * 0.055, y + 0.035, z + 0.07, 0.034, color, [1, 1, 1.5], 0)
      .ball(x + side * 0.02, y + 0.25, z + 0.055, 0.007, '#1d1a18', [1, 1, 1], 0);
  }
}

function doll(shapes, x, y, z, dress, hair) {
  shapes
    .add(new T.ConeGeometry(0.075, 0.18, 12), dress, placeAt(x, y + 0.11, z))
    .ball(x, y + 0.24, z, 0.04, '#e2b494', [1, 1.1, 1], 1)
    .ball(x, y + 0.256, z - 0.008, 0.044, hair, [1, 1, 1], 1)
    .box(x, y + 0.165, z, 0.17, 0.022, 0.022, '#e2b494');
}

/** Dolls, bears, tin cars and a train, a rocking horse, balls in a net and two kites. */
function giocattoli(shapes, width) {
  const { left, right } = windowSpan(width);
  const end = width / 2 - 0.1;
  const BRIGHT = ['#c8403a', '#3f6fa0', '#e0b83a', '#4f8a5a', '#d8743c', '#8fb0b8'];
  counter(shapes, left, right, -1.5, '#a8483a', '#d8c08a');
  shelves(
    shapes,
    left,
    end,
    [0.45, 0.85, 1.25, 1.65, 2.05],
    BACK_WALL + 0.18,
    0.32,
    '#8a6844',
    0.27,
    (x, y, z, row, i) => {
      const color = BRIGHT[(i * 2 + row) % BRIGHT.length];
      const kind = (i + row * 2) % 5;
      if (kind === 0) {
        teddyBear(shapes, x, y, z, i % 2 ? '#a8743c' : '#7a5230');
      } else if (kind === 1 || kind === 3) {
        doll(shapes, x, y, z, color, kind === 1 ? '#4a2c1a' : '#c99a4a');
      } else if (kind === 2) {
        shapes
          .box(x, y + 0.08, z, 0.23, 0.16, 0.2, color)
          .box(x, y + 0.08, z + 0.102, 0.15, 0.08, 0.004, '#efe4c4');
      } else {
        toyCar(shapes, x, y, z + 0.05, color, 1.1);
      }
    },
  );
  // on the counter: building blocks and a spinning top
  for (let i = 0; i < 6; i++) {
    const row = i < 3 ? 0 : i < 5 ? 1 : 2;
    const x = left + 0.16 + [0, 1, 2, 0.5, 1.5, 1][i] * 0.085;
    shapes.box(x, 1.085 + row * 0.08, -1.42, 0.078, 0.078, 0.078, BRIGHT[i]);
  }

  shapes
    .add(new T.ConeGeometry(0.06, 0.08, 14), '#3f6fa0', placeAt(right - 0.2, 1.1, -1.4, Math.PI))
    .disc(right - 0.2, 1.15, -1.4, 0.06, 0.02, '#e0b83a', 'y', 14)
    .disc(right - 0.2, 1.19, -1.4, 0.008, 0.07, '#8b8d8a', 'y', 6);

  // a train on its rails in the window, and cars below it
  displayStep(shapes, width, 0.5, -0.42, 0.34, '#8a6844');
  displayStep(shapes, width, 0.8, -0.76, 0.3, '#8a6844');
  const engine = left + 0.18;
  shapes
    .madeOf('metal')
    .box((left + right) / 2, 0.805, -0.69, right - left - 0.1, 0.008, 0.012, '#8b8d8a')
    .box((left + right) / 2, 0.805, -0.76, right - left - 0.1, 0.008, 0.012, '#8b8d8a')
    .disc(engine, 0.875, -0.725, 0.04, 0.18, '#2f4a3a', 'x', 12)
    .box(engine + 0.1, 0.89, -0.725, 0.07, 0.12, 0.09, '#a83a2e')
    .disc(engine - 0.06, 0.935, -0.725, 0.014, 0.06, '#1d1a18', 'y', 8)
    .madeOf();
  for (let x = engine + 0.28; x < right - 0.1; x += 0.24) {
    shapes.box(x, 0.875, -0.725, 0.2, 0.09, 0.085, BRIGHT[Math.round(x * 9 + 40) % 6]);
    shapes.box(x, 0.925, -0.725, 0.21, 0.014, 0.095, '#d9cfb4');
  }

  for (let x = left + 0.16, i = 0; x < right - 0.1; x += 0.28, i++) {
    if (i % 3 === 2) {
      teddyBear(shapes, x, 0.5, -0.42, '#b98a4c');
    } else {
      toyCar(shapes, x, 0.5, -0.4, BRIGHT[(i * 2) % 6], 1.2);
    }
  }

  // balls in a net and two kites under the ceiling
  for (let i = 0; i < 6; i++) {
    const [x, y] = [right - 0.25 + (i % 2) * 0.17, 1.72 + Math.floor(i / 2) * 0.16];
    shapes.ball(x, y, -0.4, 0.085, BRIGHT[(i * 2 + 1) % 6], [1, 1, 1], 2);
  }

  shapes.box(right - 0.165, 2.35, -0.4, 0.008, 0.6, 0.008, '#a8946a');
  for (const [x, color, other] of [
    [left + 0.35, '#c8403a', '#e0b83a'],
    [left + 0.95, '#3f6fa0', '#efe4c4'],
  ]) {
    const kite = new T.BoxGeometry(0.3, 0.3, 0.008);
    const inner = new T.BoxGeometry(0.16, 0.16, 0.01);
    const place = placeAt(x, 2.05, -0.5, 0.25, 0, Math.PI / 4);
    shapes.add(kite, color, place).add(inner, other, place);
  }
}

export { cartoleria, elettrodomestici, ferramenta, giocattoli };
