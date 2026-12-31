// A forearm that turns around itself does so along its whole length: the sleeve stays where it is
// at the elbow and turns most at the wrist. The figures have one bone there, which would turn all
// of it and wring the cloth at the elbow. So this turns the shape back, more the nearer the elbow.

import { clamp, ease } from '../numbers.js';
import { combine, turnBy, turnVector } from './turns.js';

const ELBOW = 0.02; // metres below the joint: from here on the skin turns
const CUFF = 0.23; // and here it has turned all the way

/** The place that ends up at "target" when the forearm has only "part" of the say in it. */
function placeBefore(target, turn, part) {
  const [a, b, c] = [0, 1, 2].map((axis) => {
    const unit = [0, 1, 2].map((i) => (i === axis ? 1 : 0));
    return turnVector(turn, unit).map((value, i) => value * part + unit[i] * (1 - part));
  }); // the columns of what both bones do together
  const volume = (p, q, r) =>
    p[0] * (q[1] * r[2] - q[2] * r[1]) +
    p[1] * (q[2] * r[0] - q[0] * r[2]) +
    p[2] * (q[0] * r[1] - q[1] * r[0]);
  const whole = volume(a, b, c);
  return [volume(target, b, c) / whole, volume(a, target, c) / whole, volume(a, b, target) / whole];
}

/**
 * A copy of a figure's shape for an arm that is "bent" at the elbow and whose forearm then turns
 * around itself by "twist". "joint" is the elbow, "limb" the number of the forearm.
 */
function withTwistedForearm(shape, { bent, twist }, limb, joint) {
  const T = THREE;
  const { normal, position, skinIndex, skinWeight } = shape.attributes;
  const places = position.array.slice();
  const ways = new Float32Array(position.count * 3);
  const turn = combine(turnBy(bent), turnBy(0, twist)); // of the forearm, seen from the upper arm
  for (let i = 0; i < position.count; i++) {
    let way = [normal.getX(i), normal.getY(i), normal.getZ(i)];
    const slot = [0, 1, 2, 3].find((s) => skinIndex.getComponent(i, s) === limb);
    const part = slot === undefined ? 0 : skinWeight.getComponent(i, slot);
    if (part > 0.01) {
      const spot = [0, 1, 2].map((axis) => places[i * 3 + axis] - joint[axis]);
      const turned = ease(clamp((-spot[1] - ELBOW) / (CUFF - ELBOW), 0, 1));
      const own = combine(turnBy(bent), turnBy(0, twist * turned));
      const target = turnVector(own, spot).map((v, axis) => v * part + spot[axis] * (1 - part));
      const before = placeBefore(target, turn, part);
      places.set(
        before.map((value, axis) => value + joint[axis]),
        i * 3,
      );
      way = turnVector(turnBy(0, twist * (turned - 1) * part), way);
    }

    ways.set(way, i * 3);
  }

  const result = new T.BufferGeometry();
  for (const [name, attribute] of Object.entries(shape.attributes)) {
    result.setAttribute(name, attribute);
  }

  result.setAttribute('position', new T.BufferAttribute(places, 3));
  result.setAttribute('normal', new T.BufferAttribute(ways, 3));
  return result.setIndex(shape.index);
}

export { withTwistedForearm };
