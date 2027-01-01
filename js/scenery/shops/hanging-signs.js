// Signs that hang out over the street on an iron arm, so that even somebody who cannot read knows
// the trade: a key, a boot, a wheel. Each is built around its own middle and looks both ways along
// the street. x goes along the front of the shop, y up and z out to the street.

import { Shapes, placeAt } from '../../picture/shapes.js';
import { bicycleWheel, clock } from './shop-goods.js';

const T = THREE;
const IRON = '#2b2926';
const HEIGHT = 3.22; // metres: the middle of the sign, above the board with the name
const OUT = 0.44; // metres from the wall
const FULL_TURN = 2 * Math.PI;

const SIGNS = {
  boot(shapes) {
    const LEATHER = '#7a4424';
    shapes
      .box(-0.05, 0.06, 0, 0.15, 0.27, 0.09, LEATHER)
      .box(0.03, -0.11, 0, 0.31, 0.1, 0.095, LEATHER)
      .box(0.03, -0.17, 0, 0.33, 0.025, 0.1, '#2a1d16')
      .box(-0.09, -0.19, 0, 0.09, 0.05, 0.095, '#2a1d16')
      .box(-0.05, 0.19, 0, 0.17, 0.03, 0.1, '#c9a06a');
  },

  clock(shapes) {
    const side = new Shapes();
    clock(side, [0, 0, 0.03], 0.2, { rim: IRON, hour: 10.15 });
    shapes.join(side.geometry());
    shapes.join(side.geometry().rotateY(FULL_TURN / 2));
  },

  cone(shapes) {
    const wafer = new T.ConeGeometry(0.11, 0.32, 12).rotateX(FULL_TURN / 2);
    shapes
      .add(wafer, '#c9924c', placeAt(0, -0.1, 0))
      .ball(-0.055, 0.1, 0, 0.09, '#e2a09a', [1, 1, 1], 2)
      .ball(0.055, 0.1, 0, 0.09, '#f1e6c6', [1, 1, 1], 2)
      .ball(0, 0.2, 0, 0.09, '#7b4a2e', [1, 1, 1], 2);
  },

  cross(shapes) {
    for (const [size, deep, color] of [
      [1, 0.05, '#ece6d2'],
      [0.84, 0.062, '#2f7a4f'],
    ]) {
      const [long, thick] = [0.42 * size, 0.42 * size - 0.27];
      shapes.box(0, 0, 0, long, thick, deep, color).box(0, 0, 0, thick, long, deep, color);
    }
  },

  key(shapes) {
    const BRASS = '#b8924a';
    shapes
      .madeOf('metal')
      .add(new T.TorusGeometry(0.075, 0.022, 7, 18), BRASS, placeAt(-0.17, 0, 0))
      .disc(0.08, 0, 0, 0.02, 0.36, BRASS, 'x', 9)
      .box(0.2, -0.055, 0, 0.035, 0.1, 0.025, BRASS)
      .box(0.14, -0.045, 0, 0.03, 0.08, 0.025, BRASS)
      .madeOf();
  },

  /** The letter that hangs at every tobacconist's. */
  tobacco(shapes) {
    shapes
      .box(0, 0, 0, 0.32, 0.44, 0.05, '#ece6d2')
      .box(0, 0, 0, 0.28, 0.4, 0.056, '#22304e')
      .box(0, 0.1, 0, 0.19, 0.045, 0.064, '#f2ecda')
      .box(0, -0.02, 0, 0.05, 0.25, 0.064, '#f2ecda');
  },

  wheel(shapes) {
    bicycleWheel(shapes, placeAt(0, 0, 0), 0.24);
  },
};

/** "name" is one of SIGNS. It hangs at x, a little above the shop front. */
function hangSign(shapes, name, x) {
  const sign = new Shapes();
  SIGNS[name](sign);
  const shape = sign.geometry();
  shape.computeBoundingBox();
  const top = HEIGHT + shape.boundingBox.max.y;
  shape.applyMatrix4(placeAt(x, HEIGHT, OUT, 0, FULL_TURN / 4));
  shapes.join(shape);
  shapes
    .madeOf('metal')
    .box(x, top + 0.06, OUT / 2 + 0.06, 0.022, 0.022, OUT + 0.14, IRON)
    .box(x, top + 0.02, 0.012, 0.06, 0.24, 0.024, IRON)
    .box(x, top + 0.03, OUT, 0.01, 0.06, 0.01, IRON);
  const brace = new T.BoxGeometry(0.014, 0.014, 0.3);
  shapes.add(brace, IRON, placeAt(x, top - 0.02, 0.12, -0.7)).madeOf();
}

export { hangSign };
