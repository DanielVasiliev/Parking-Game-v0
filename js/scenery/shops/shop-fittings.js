// What many shops have: a counter, shelves, a picture on the wall, a tailor's dummy.

import { placeAt } from '../../picture/shapes.js';

const T = THREE;
const BACK_WALL = -2.7; // metres from the front of the shop
const ROOM_HEIGHT = 2.72;

/** From "left" to "right", with panels on the side of the customers. */
function counter(shapes, left, right, z, front, top) {
  const middle = (left + right) / 2;
  const panel = new T.Color(front).multiplyScalar(1.25);
  shapes.box(middle, 0.5, z, right - left, 1, 0.5, front);
  shapes.box(middle, 1.02, z, right - left + 0.06, 0.05, 0.58, top);
  for (let x = left + 0.3; x < right - 0.1; x += 0.55) {
    shapes.box(x, 0.5, z + 0.255, 0.44, 0.74, 0.015, panel);
  }
}

/** "heights" of the boards; putOne(x, y, z, row, i) is called for every place, "step" apart. */
function shelves(shapes, left, right, heights, z, depth, wood, step, putOne) {
  const tall = heights.at(-1) + 0.4;
  for (const x of [left, right]) {
    shapes.box(x, tall / 2, z, 0.04, tall, depth, wood);
  }

  heights.forEach((y, row) => {
    shapes.box((left + right) / 2, y - 0.015, z, right - left, 0.03, depth, wood);
    let i = 0;
    for (let x = left + step * 0.6; x < right - step * 0.4; x += step) {
      putOne(x, y, z, row, i++);
    }
  });
}

/** In a frame on the back wall. */
function picture(shapes, x, y, width, height, color) {
  shapes.box(x, y, BACK_WALL + 0.03, width, height, 0.03, '#6a4a2c');
  shapes.box(x, y, BACK_WALL + 0.05, width - 0.07, height - 0.07, 0.01, color);
}

/** A dummy with a coat, shirt and tie. */
function dummy(shapes, x, z, coat, shirt) {
  const chest = new T.CylinderGeometry(0.19, 0.15, 0.34, 10).scale(1, 1, 0.62);
  const skirt = new T.CylinderGeometry(0.15, 0.21, 0.42, 10).scale(1, 1, 0.66);
  const shoulders = new T.SphereGeometry(0.19, 10, 5, 0, 6.29, 0, 1.57).scale(1, 0.5, 0.62);
  shapes
    .disc(x, 0.03, z, 0.16, 0.04, '#2b2420', 'y', 12)
    .disc(x, 0.45, z, 0.02, 0.85, '#8a7048', 'y', 6)
    .add(chest, coat, placeAt(x, 1.32, z))
    .add(skirt, coat, placeAt(x, 0.98, z))
    .add(shoulders, coat, placeAt(x, 1.49, z))
    .box(x, 1.38, z + 0.115, 0.07, 0.22, 0.02, shirt)
    .box(x, 1.36, z + 0.127, 0.025, 0.2, 0.01, '#7a2a28')
    .disc(x, 1.6, z, 0.045, 0.08, '#b08d5a', 'y', 8);
}

export { BACK_WALL, ROOM_HEIGHT, counter, dummy, picture, shelves };
