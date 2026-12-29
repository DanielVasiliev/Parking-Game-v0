// Chairs, tables and what is on them, for the shops and for the street.

import { placeAt } from '../picture/shapes.js';

const T = THREE;
const SIDES = [-1, 1];

/** "facing" is the direction somebody on it looks in: 0 is to the north (-z). */
function chair(shapes, x, z, facing, wood = '#7a5232') {
  const sin = Math.sin(facing);
  const cos = Math.cos(facing);
  const addPart = (right, y, forward, width, height, depth) => {
    const partX = x + right * cos + forward * sin;
    const partZ = z + right * sin - forward * cos;
    shapes.box(partX, y, partZ, width, height, depth, wood, -facing);
  };

  addPart(0, 0.45, 0, 0.38, 0.035, 0.38);
  for (const right of [-0.16, 0.16]) {
    addPart(right, 0.22, 0.16, 0.035, 0.44, 0.035);
    addPart(right, 0.46, -0.17, 0.035, 0.92, 0.035);
  }

  addPart(0, 0.84, -0.18, 0.34, 0.1, 0.02);
  addPart(0, 0.68, -0.18, 0.34, 0.05, 0.02);
}

/** "stripes" is the color of the checks on the tablecloth; without it the table is bare. */
function table(shapes, x, z, stripes, width = 0.72) {
  shapes.box(x, 0.72, z, width, 0.035, width, '#7d5736');
  for (const sideX of SIDES) {
    for (const sideZ of SIDES) {
      const legX = x + sideX * width * 0.42;
      const legZ = z + sideZ * width * 0.42;
      shapes.box(legX, 0.36, legZ, 0.045, 0.7, 0.045, '#6b4a2e');
    }
  }

  if (stripes) {
    tablecloth(shapes, x, z, stripes, width);
  }
}

/** With checks, hanging down a little on all sides. */
function tablecloth(shapes, x, z, stripes, width) {
  const STRIPES = 4;
  const wide = width + 0.03;
  shapes.box(x, 0.745, z, wide, 0.012, wide, '#efe6d2');
  for (let i = 0; i < STRIPES; i++) {
    const stripeX = x - width / 2 + (width * (i + 0.5)) / STRIPES;
    const stripeZ = z - width / 2 + (width * (i + 0.5)) / STRIPES;
    shapes.box(stripeX, 0.753, z, width / 9, 0.003, width + 0.034, stripes);
    shapes.box(x, 0.7535, stripeZ, width + 0.034, 0.003, width / 9, stripes);
  }

  for (const side of SIDES) {
    const out = side * (width / 2 + 0.014);
    shapes.box(x + out, 0.66, z, 0.008, 0.18, wide, '#e6dcc6');
    shapes.box(x, 0.66, z + out, wide, 0.18, 0.008, '#e6dcc6');
  }
}

/** Plates, glasses, wine and bread for one or two people. */
function layTable(shapes, x, z, people = 2) {
  for (let i = 0; i < people; i++) {
    const side = i ? 1 : -1;
    shapes.disc(x + side * 0.2, 0.765, z + side * 0.05, 0.105, 0.012, '#f4efe2', 'y', 12);
    shapes.disc(x + side * 0.13, 0.8, z - side * 0.17, 0.028, 0.09, '#cfd8d2', 'y', 7);
  }

  const isRed = Math.abs(Math.round(x * 7)) % 2; // by chance: the wine on this table
  bottle(shapes, x, 0.76, z, isRed ? '#5a1d22' : '#3b5a34');
  shapes.disc(x + 0.1, 0.8, z + 0.2, 0.05, 0.08, '#a8794a', 'y', 8);
}

function bottle(shapes, x, y, z, color, height = 0.3) {
  shapes.disc(x, y + height * 0.33, z, height * 0.13, height * 0.66, color, 'y', 7);
  shapes.disc(x, y + height * 0.83, z, height * 0.045, height * 0.34, color, 'y', 5);
}

/** Prosecco on ice, olives and bread on a table in the middle. */
function aperitif(shapes) {
  const x = 0.2;
  const z = 0.2;
  const bucket = new T.CylinderGeometry(0.088, 0.066, 0.17, 16, 1, true);
  const rim = new T.TorusGeometry(0.088, 0.006, 6, 18).rotateX(Math.PI / 2);
  shapes
    .madeOf('metal')
    .add(bucket, '#b9bcbd', placeAt(x, 0.845, z))
    .add(rim, '#c9cccd', placeAt(x, 0.93, z))
    .madeOf()
    .disc(x, 0.9, z, 0.08, 0.02, '#dfe8ea', 'y', 12)
    .disc(x + 0.01, 0.93, z, 0.037, 0.1, '#2f4a30', 'y', 10)
    .disc(x + 0.01, 1.0, z, 0.024, 0.06, '#2f4a30', 'y', 10)
    .disc(x + 0.01, 1.06, z, 0.017, 0.08, '#c9a544', 'y', 10)
    .disc(x + 0.01, 1.105, z, 0.019, 0.02, '#d8b654', 'y', 10)
    .disc(-0.2, 0.775, 0.18, 0.06, 0.035, '#f0eadb', 'y', 14);
  for (let i = 0; i < 7; i++) {
    const oliveX = -0.2 + Math.cos(i * 2.4) * 0.035 * Math.sqrt(i / 6);
    const oliveZ = 0.18 + Math.sin(i * 2.4) * 0.035 * Math.sqrt(i / 6);
    shapes.ball(oliveX, 0.797, oliveZ, 0.013, '#5f6b33', [1, 1, 1], 0);
  }

  shapes
    .disc(-0.22, 0.772, -0.18, 0.085, 0.012, '#f4efe2', 'y', 14)
    .box(-0.22, 0.795, -0.18, 0.11, 0.03, 0.05, '#b9803f', 0.5);
}

export { aperitif, bottle, chair, layTable, table };
