// What only barbers have: chairs that can be raised, sheets to keep the hair off the clothes, and the
// striped pole beside the door.

import { placeAt } from '../../picture/shapes.js';

const T = THREE;
const SEAT_TOP = 0.467; // metres from the soles of somebody who sits to what they sit on

/**
 * A chair of enamel, chrome and leather. "facing" is the direction somebody on it looks in, as in
 * furniture.js, and "lift" how high their soles are above the floor.
 */
function barberChair(shapes, x, z, facing, lift, { leather, enamel }) {
  const CHROME = '#c9ccc8';
  const sin = Math.sin(facing);
  const cos = Math.cos(facing);
  const at = (right, y, ahead, lean = 0) =>
    new T.Matrix4()
      .makeRotationY(-facing)
      .multiply(new T.Matrix4().makeRotationX(lean))
      .setPosition(x + right * cos + ahead * sin, y, z + right * sin - ahead * cos);
  const box = ([right, y, ahead], size, color, lean) =>
    shapes.add(new T.BoxGeometry(...size), color, at(right, y, ahead, lean));
  const seat = SEAT_TOP + lift;

  shapes
    .madeOf('metal')
    .disc(x, 0.035, z, 0.27, 0.07, enamel, 'y', 24)
    .disc(x, 0.09, z, 0.19, 0.05, CHROME, 'y', 24)
    .disc(x, seat / 2, z, 0.06, seat - 0.1, CHROME, 'y', 14);
  box([0, seat - 0.13, 0], [0.5, 0.05, 0.48], enamel);
  box([0, lift - 0.02, 0.42], [0.36, 0.03, 0.2], CHROME); // for the feet
  for (const side of [-0.13, 0.13]) {
    box([side, (seat + lift) / 2 - 0.08, 0.31], [0.03, 0.4, 0.03], CHROME, -0.4);
  }

  for (const side of [-0.29, 0.29]) {
    box([side, seat + 0.08, -0.02], [0.045, 0.32, 0.06], enamel);
    box([side, seat + 0.1, 0.03], [0.04, 0.03, 0.4], CHROME);
  }

  shapes.madeOf();
  box([0, seat - 0.05, 0.01], [0.48, 0.1, 0.46], leather);
  for (const side of [-0.29, 0.29]) {
    box([side, seat + 0.255, 0.02], [0.08, 0.045, 0.42], leather);
  }

  box([0, seat + 0.28, -0.25], [0.44, 0.46, 0.08], leather, -0.1);
  box([0, seat + 0.28, -0.297], [0.47, 0.49, 0.025], enamel, -0.1);
}

/**
 * Cloth that hangs round somebody from the neck down. "rings" are its outlines from top to bottom:
 * [height, how far ahead, half its width, half its depth]. It falls in more folds further down.
 */
function drapedCloth(rings) {
  const SIDES = 54; // six for each fold
  const FOLDS = 9;
  const positions = [];
  const triangles = [];
  rings.forEach(([y, ahead, halfWidth, halfDepth], ring) => {
    const depth = (0.13 * ring) / rings.length;
    for (let i = 0; i <= SIDES; i++) {
      const angle = (i / SIDES) * 2 * Math.PI;
      const fold = 1 + depth * Math.sin(angle * FOLDS + ring * 0.3);
      positions.push(
        Math.cos(angle) * halfWidth * fold,
        y,
        -ahead + Math.sin(angle) * halfDepth * fold,
      );
      if (ring && i) {
        const here = ring * (SIDES + 1) + i;
        const above = here - SIDES - 1;
        triangles.push(above - 1, above, here, above - 1, here, here - 1);
      }
    }
  });
  const shape = new T.BufferGeometry();
  shape.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  shape.setIndex(triangles);
  shape.computeVertexNormals();
  return shape;
}

/** One of the stripes that wind round a pole. */
function stripe(radius, height, number, count) {
  const ROWS = 18;
  const ACROSS = 3;
  const TURNS = 1.6;
  const positions = [];
  const normals = [];
  const triangles = [];
  for (let row = 0; row <= ROWS; row++) {
    for (let i = 0; i <= ACROSS; i++) {
      const angle = 2 * Math.PI * ((number + i / ACROSS) / count + (TURNS * row) / ROWS);
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      positions.push(cos * radius, height * (row / ROWS - 0.5), sin * radius);
      normals.push(cos, 0, sin);
      if (row && i) {
        const here = row * (ACROSS + 1) + i;
        const below = here - ACROSS - 1;
        triangles.push(below, here - 1, here, below, below - 1, here - 1);
      }
    }
  }

  const shape = new T.BufferGeometry();
  shape.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  shape.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
  shape.setIndex(triangles);
  return shape;
}

/** The barber's sign everywhere: a pole with stripes, on a bracket at the wall. */
function barberPole(shapes, x, y, z) {
  const HEIGHT = 0.62;
  const RADIUS = 0.07;
  const BRASS = '#b8954e';
  const COLORS = ['#a8322c', '#ece5d3', '#2f4a78', '#ece5d3'];
  shapes.madeOf('metal');
  COLORS.forEach((color, i) =>
    shapes.add(stripe(RADIUS, HEIGHT, i, COLORS.length), color, placeAt(x, y, z)),
  );
  for (const side of [-1, 1]) {
    const end = y + side * (HEIGHT / 2 + 0.02);
    shapes
      .disc(x, end, z, RADIUS + 0.018, 0.05, BRASS, 'y', 18)
      .ball(x, end + side * 0.045, z, 0.05, BRASS, [1, 0.8, 1], 2)
      .box(x, end, z / 2, 0.025, 0.025, z, BRASS);
  }

  shapes.madeOf();
}

export { barberChair, barberPole, drapedCloth };
