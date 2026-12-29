// The shape of a bicycle, facing -z, with its wheels on the ground at 0.

import { Shapes } from '../picture/shapes.js';

const T = THREE;
const at = (x, y, z) => new T.Matrix4().makeTranslation(x, y, z);

const WHEEL = 0.33; // metres, the radius
const FRONT_HUB = [WHEEL, -0.52]; // [up, back]
const REAR_HUB = [WHEEL, 0.52];
const PEDALS = [0.3, 0.06];
const SADDLE = [0.82, 0.18];

function addWheel(parts, z) {
  const tyre = new T.TorusGeometry(WHEEL, 0.016, 5, 20).rotateY(Math.PI / 2);
  const rim = new T.TorusGeometry(WHEEL * 0.93, 0.006, 4, 18).rotateY(Math.PI / 2);
  parts.add(tyre, '#1c1b1b', at(0, WHEEL, z)).add(rim, '#c9ccd0', at(0, WHEEL, z));
  for (let i = 0; i < 4; i++) {
    const spokes = new T.BoxGeometry(0.004, WHEEL * 1.86, 0.006).rotateX((i * Math.PI) / 4);
    parts.add(spokes, '#b9bcc0', at(0, WHEEL, z));
  }
}

function addTube(parts, [y0, z0], [y1, z1], colour) {
  const tube = new T.BoxGeometry(0.028, Math.hypot(y1 - y0, z1 - z0), 0.028);
  tube.rotateX(Math.atan2(z1 - z0, y1 - y0));
  parts.add(tube, colour, at(0, (y0 + y1) / 2, (z0 + z1) / 2));
}

function bicycleShape(colour) {
  const parts = new Shapes();
  addWheel(parts, FRONT_HUB[1]);
  addWheel(parts, REAR_HUB[1]);
  addTube(parts, REAR_HUB, SADDLE, colour);
  addTube(parts, PEDALS, SADDLE, colour);
  addTube(parts, PEDALS, [0.85, -0.36], colour);
  addTube(parts, [0.8, 0.16], [0.84, -0.36], colour);
  addTube(parts, REAR_HUB, PEDALS, colour);
  addTube(parts, FRONT_HUB, [0.98, -0.36], colour);
  return parts
    .box(0, 0.87, 0.2, 0.13, 0.05, 0.24, '#3a2a20')
    .box(0, 1, -0.36, 0.52, 0.025, 0.025, '#c9ccd0')
    .geometry();
}

export { bicycleShape };
