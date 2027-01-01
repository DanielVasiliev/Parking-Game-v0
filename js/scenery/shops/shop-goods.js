// Goods and fittings that several shops share: what stands in the window, jars, scales, clocks, radios,
// bicycles. Like all rooms: x along the front, y up from the floor, z out to the street.

import { placeAt } from '../../picture/shapes.js';
import { LOBBY_WIDTH } from './shop-fittings.js';

const T = THREE;
const BRASS = '#b8924a';
const WALL_TO_GOODS = 0.14; // metres

/** The ends of the shop window, which leaves the door on the right free: { left, right }. */
const windowSpan = (width) => ({
  left: -width / 2 + WALL_TO_GOODS,
  right: width / 2 - LOBBY_WIDTH - 0.06,
});

/** A board behind the window on two boxes, with its top at y. */
function displayStep(shapes, width, y, z, depth, color) {
  const { left, right } = windowSpan(width);
  const pale = new T.Color(color).multiplyScalar(1.25);
  shapes
    .madeOf('wood')
    .box((left + right) / 2, y - 0.02, z, right - left, 0.035, depth, pale)
    .box((left + right) / 2, (y - 0.04) / 2, z, right - left - 0.06, y - 0.04, depth - 0.05, color)
    .madeOf();
}

/** Of glass, with what is in it up to the shoulder. */
function jar(shapes, x, y, z, color) {
  shapes
    .disc(x, y + 0.085, z, 0.062, 0.17, color, 'y', 11)
    .disc(x, y + 0.19, z, 0.056, 0.05, '#c9d2cc', 'y', 11)
    .disc(x, y + 0.228, z, 0.05, 0.03, '#8d8f8a', 'y', 11);
}

/** Two brass pans on a beam. */
function scales(shapes, x, y, z) {
  shapes
    .madeOf('metal')
    .box(x, y + 0.03, z, 0.34, 0.06, 0.16, '#4a3626')
    .disc(x, y + 0.2, z, 0.011, 0.34, BRASS, 'y', 8)
    .box(x, y + 0.36, z, 0.42, 0.018, 0.018, BRASS);
  for (const side of [-1, 1]) {
    shapes
      .box(x + side * 0.2, y + 0.26, z, 0.004, 0.2, 0.004, BRASS)
      .disc(x + side * 0.2, y + 0.16, z, 0.085, 0.016, BRASS, 'y', 14);
  }

  shapes.madeOf();
}

/** On a wall, or standing if it has feet below. Hands show "hour". */
function clock(shapes, [x, y, z], radius, { hour = 10.15, rim = BRASS, face = '#f0ead8' } = {}) {
  shapes
    .madeOf('metal')
    .disc(x, y, z, radius, 0.05, rim, 'z', 22)
    .madeOf()
    .disc(x, y, z + 0.022, radius * 0.86, 0.014, face, 'z', 22);
  for (let i = 0; i < 12; i++) {
    const angle = (i * Math.PI) / 6;
    const [out, size] = [radius * 0.72, radius * (i % 3 ? 0.07 : 0.13)];
    const place = placeAt(
      x + Math.sin(angle) * out,
      y + Math.cos(angle) * out,
      z + 0.031,
      0,
      0,
      -angle,
    );
    shapes.add(new T.BoxGeometry(radius * 0.05, size, 0.003), '#2a2622', place);
  }

  for (const [turns, length, wide] of [
    [hour / 12, 0.42, 0.07],
    [hour % 1, 0.64, 0.05],
  ]) {
    const angle = turns * 2 * Math.PI;
    const long = radius * length;
    const middle = [x + (Math.sin(angle) * long) / 2, y + (Math.cos(angle) * long) / 2, z + 0.034];
    const hand = new T.BoxGeometry(radius * wide, long, 0.003);
    shapes.add(hand, '#1d1a18', placeAt(...middle, 0, 0, -angle));
  }
}

/** A wooden radio with cloth in front of its loudspeaker. */
function radio(shapes, x, y, z, wood = '#6a3f24', size = 1) {
  const [wide, high, deep] = [0.44 * size, 0.27 * size, 0.2 * size];
  const front = z + deep / 2;
  shapes
    .madeOf('wood')
    .box(x, y + high / 2, z, wide, high, deep, wood)
    .madeOf()
    .box(x, y + high * 0.62, front + 0.004, wide * 0.86, high * 0.5, 0.008, '#c9b27e')
    .box(x, y + high * 0.24, front + 0.006, wide * 0.56, high * 0.16, 0.012, '#e9dfb8');
  for (const side of [-1, 1]) {
    shapes.disc(
      x + side * wide * 0.37,
      y + high * 0.22,
      front + 0.012,
      0.022 * size,
      0.024,
      '#e0d6bc',
      'z',
      10,
    );
  }
}

/** On thin legs when it has room for them: "legs" is how long they are. */
function television(shapes, x, y, z, legs = 0) {
  const foot = y + legs;
  shapes
    .madeOf('wood')
    .box(x, foot + 0.23, z, 0.6, 0.46, 0.36, '#6e4629')
    .madeOf()
    .box(x - 0.06, foot + 0.24, z + 0.184, 0.42, 0.36, 0.012, '#d9d2bc')
    .box(x - 0.06, foot + 0.24, z + 0.194, 0.37, 0.31, 0.012, '#4a5a58')
    .box(x + 0.22, foot + 0.17, z + 0.184, 0.09, 0.2, 0.01, '#c9b27e');
  for (const up of [0.33, 0.39]) {
    shapes.disc(x + 0.22, foot + up, z + 0.19, 0.02, 0.02, '#e9e2cc', 'z', 10);
  }

  for (const [sideX, sideZ] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ]) {
    if (legs) {
      const place = placeAt(x + sideX * 0.25, y + legs / 2, z + sideZ * 0.13, 0, 0, sideX * 0.12);
      shapes.add(new T.CylinderGeometry(0.014, 0.009, legs, 6), '#3a2a1c', place);
    }
  }
}

const FULL_TURN = 2 * Math.PI;

/** A wheel that looks along x, with its spokes. */
function bicycleWheel(shapes, place, radius = 0.33) {
  const tyre = new T.TorusGeometry(radius, 0.016, 6, 26);
  const rim = new T.TorusGeometry(radius - 0.022, 0.009, 5, 26);
  shapes.add(tyre, '#242220', place).madeOf('metal').add(rim, '#b9bcb8', place);
  for (let i = 0; i < 7; i++) {
    const spoke = new T.BoxGeometry(0.004, 2 * radius - 0.05, 0.004);
    shapes.add(spoke, '#a8aba6', place.clone().multiply(placeAt(0, 0, 0, 0, 0, (i * Math.PI) / 7)));
  }

  const hub = new T.CylinderGeometry(0.022, 0.022, 0.07, 8).rotateX(Math.PI / 2);
  shapes.add(hub, '#8b8d8a', place).madeOf();
}

// The frame, as pairs of [ahead, up] in metres from the ground between the wheels.
const TUBES = [
  [
    [-0.5, 0.33],
    [-0.09, 0.28],
  ],
  [
    [-0.5, 0.33],
    [-0.2, 0.76],
  ],
  [
    [-0.09, 0.28],
    [-0.22, 0.84],
  ],
  [
    [-0.09, 0.28],
    [0.35, 0.68],
  ],
  [
    [-0.2, 0.76],
    [0.34, 0.8],
  ],
  [
    [0.5, 0.33],
    [0.32, 0.9],
  ],
];

/** "place" is a matrix from the bicycle, which stands on y = 0 and looks along x, to the shop. */
function bicycle(shapes, place, paint) {
  const at = (x, y, z = 0, ...turns) => place.clone().multiply(placeAt(x, y, z, ...turns));
  bicycleWheel(shapes, at(-0.5, 0.33));
  bicycleWheel(shapes, at(0.5, 0.33));
  for (const [[x1, y1], [x2, y2]] of TUBES) {
    const length = Math.hypot(x2 - x1, y2 - y1);
    const turn = Math.atan2(y2 - y1, x2 - x1) - FULL_TURN / 4;
    const tube = new T.CylinderGeometry(0.014, 0.014, length, 7);
    shapes.add(tube, paint, at((x1 + x2) / 2, (y1 + y2) / 2, 0, 0, 0, turn));
  }

  const saddle = new T.BoxGeometry(0.25, 0.05, 0.13);
  const bar = new T.BoxGeometry(0.03, 0.025, 0.5);
  const crank = new T.CylinderGeometry(0.09, 0.09, 0.012, 14).rotateX(FULL_TURN / 4);
  shapes
    .add(saddle, '#4a2c1c', at(-0.24, 0.88))
    .add(bar, '#b9bcb8', at(0.32, 0.93))
    .add(crank, '#a8aba6', at(-0.09, 0.28, 0.04));
  for (const side of [-1, 1]) {
    shapes
      .add(new T.BoxGeometry(0.13, 0.03, 0.03), '#2a2420', at(0.27, 0.93, side * 0.25))
      .add(
        new T.BoxGeometry(0.1, 0.02, 0.07),
        '#2f2c28',
        at(-0.09 + side * 0.15, 0.28, side * 0.1),
      );
  }
}

export {
  BRASS,
  bicycle,
  bicycleWheel,
  clock,
  displayStep,
  jar,
  radio,
  scales,
  television,
  windowSpan,
};
