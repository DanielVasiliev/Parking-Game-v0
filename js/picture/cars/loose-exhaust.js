// The exhaust of the player's car after hard kerbs: first it rattles, then it hangs down at the
// back, and in the end it drags over the stones and throws sparks.

import { Shapes, placeAt } from '../shapes.js';
import { exhaustPipe } from './car-parts.js';
import { HangingPart } from './hanging-part.js';
import { takeOut } from './pieces.js';
import { Sparks } from './sparks.js';

const T = THREE;
const DRAGS = 3; // the level
const HANGS = [0, 0.18, 0.6, 1]; // by level: how far down to the road, 1 is on it
const LENGTH = { fiat500: 0.62, saloon: 1, truck: 0.72 }; // metres from the clamp that holds to its end
const THICK = 0.024; // radius of the pipe
const SLOWEST_SPARKS = 1.5; // metres per second
const RATTLE = 0.012; // radians
const [IRON, SOOT] = ['#6d6761', '#4a4038'];

class LooseExhaust {
  /** "trim" is the mesh and "pieces" are the pieces of it, where some models have their exhaust. */
  constructor({ body, materials, spec }, trim, pieces) {
    const [x, y, z] = exhaustPipe(spec);
    this.body = body;
    this.trim = trim;
    this.material = materials.trim;
    this.length = LENGTH[spec.look.model] ?? 0.7;
    this.end = [x, y, z];
    this.clamp = [x, y + 0.03, z - this.length];
    this.pieces = pieces.filter(
      ({ max, min }) =>
        max[1] < y + 0.08 &&
        min[2] > this.clamp[2] - 0.1 &&
        max[2] < z + 0.1 &&
        Math.abs((min[0] + max[0]) / 2 - x) < 0.2,
    );
    this.sparks = new Sparks();
    this.hanging = null;
    this.level = 0;
    this.time = 0;
    this.scraping = 0; // metres per second over the road, for the sound
    this.tip = new T.Vector3(); // where the smoke comes out, in the street
  }

  show(level) {
    if (level > this.level) {
      this.level = level;
      this.hanging ??= this.comeLoose();
    }
  }

  comeLoose() {
    const mesh = this.pieces.length
      ? takeOut(
          this.trim(),
          this.pieces.flatMap(({ triangles }) => triangles),
        )
      : new T.Mesh(drawnExhaust(this.clamp, this.end), this.material);
    mesh.castShadow = true;
    const hanging = new HangingPart([mesh], this.clamp, [1, 0, 0], { farthest: 0.1 });
    this.body.add(hanging.group);
    return hanging;
  }

  /** Once per picture, after the car has moved. */
  update(dt, { rpm = 0, velocity, world }, shake) {
    this.scraping = 0;
    this.sparks.update(dt);
    if (!this.hanging) {
      return;
    }

    this.time += dt;
    const { hanging, length } = this;
    const lowest = Math.asin(Math.min(0.8, Math.max(0, this.heightOver(world) / length)));
    const rattle = Math.sin(this.time * Math.min(60, rpm / 40)) * RATTLE;
    hanging.goal = lowest * HANGS[this.level] + rattle;
    hanging.swing(dt, shake);
    const isDown = this.level === DRAGS || hanging.angle > lowest;
    if (isDown) {
      hanging.angle = lowest; // the road is in the way
      hanging.swing(0, 0);
    }

    hanging.group.updateWorldMatrix(true, false);
    this.tip.set(0, this.end[1] - this.clamp[1], length).applyMatrix4(hanging.group.matrixWorld);
    const speed = Math.hypot(velocity[0], velocity[2]);
    if (isDown && speed > 0.3) {
      this.scraping = speed;
      if (speed > SLOWEST_SPARKS) {
        this.sparks.fly(dt, this.tip, velocity);
      }
    }
  }

  /** How far the clamp is above the road where the end of the pipe touches it. */
  heightOver(world) {
    this.body.updateWorldMatrix(true, false);
    const clamp = new T.Vector3(...this.clamp).applyMatrix4(this.body.matrixWorld);
    const end = new T.Vector3(...this.end).applyMatrix4(this.body.matrixWorld);
    const tilt = end.y - clamp.y + (this.clamp[1] - this.end[1]); // the car itself leans
    return clamp.y - 0.03 - THICK + tilt - world.ground(end.x, end.z);
  }
}

/** Pipe, silencer and pipe, for models that have none to be seen. */
function drawnExhaust([x, y, front], [, endY, back]) {
  const shapes = new Shapes();
  const length = back - front;
  const middle = (front + back) / 2;
  const lean = Math.atan2(y - endY, length);
  const add = (radius, long, z, color) =>
    shapes.add(
      new T.CylinderGeometry(radius, radius, long, 14),
      color,
      placeAt(x, (y + endY) / 2 - Math.sin(lean) * (z - middle), z, Math.PI / 2 + lean),
    );
  add(THICK, length, middle, SOOT);
  add(0.062, length * 0.42, front + length * 0.45, IRON);
  add(0.066, 0.012, front + length * 0.25, SOOT);
  add(0.066, 0.012, front + length * 0.65, SOOT);
  return shapes.geometry();
}

export { LooseExhaust };
