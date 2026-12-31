// Puts a hand somewhere: on a glass, a pole, a shutter. Or a foot.

import { CALF, LIMB, THIGH, UPPER_ARM, jointPlaces } from './skeleton.js';

const TO_PALM = 0.3; // metres from the elbow to the middle of the hand

const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

/** The turn of a limb that points in a direction, given which way is "right" for it. */
function pointing(direction, right) {
  const up = direction.map((value) => -value); // limbs hang along -y
  const back = cross(right, up);
  const trace = Math.max(0, 1 + right[0] + up[1] + back[2]);
  const own = [right, up, back].map((axis, i) => axis[i]);
  const [x, y, z] = own.map(
    (value) => Math.sqrt(Math.max(0, 1 + 2 * value - right[0] - up[1] - back[2])) / 2,
  );
  return [
    Math.sign(up[2] - back[1] || 1) * x,
    Math.sign(back[0] - right[2] || 1) * y,
    Math.sign(right[1] - up[0] || 1) * z,
    Math.sqrt(trace) / 2,
  ];
}

/**
 * Changes a pose so that a hand (1: right, -1: left) is at a point in the world, or as close as
 * the arm allows. The elbow goes down and a little out, or where "elbowWay" says: to the side, up
 * and ahead.
 */
function putHand(pose, target, size, face, side = 1, elbowWay = [0.45, -1, 0]) {
  const arm = side > 0 ? LIMB.rightArm : LIMB.leftArm;
  const shoulder = jointPlaces(pose.root, pose.turns, size)[arm];
  const upper = UPPER_ARM * size;
  const lower = TO_PALM * size;
  const [out, up, ahead] = elbowWay;
  const outside = towards(face, out * side, up, ahead);
  const bend = bendTo(shoulder, target, upper, lower, outside);
  if (!bend) {
    return; // a straight arm: any elbow would do
  }

  pose.turns[arm] = pointing(bend.upperWay, bend.hinge);
  pose.turns[arm + 2] = pointing(bend.lowerWay, bend.hinge);
}

/** The same for an ankle. The last value is where the knee goes: to the side, up and ahead. */
function putFoot(pose, target, size, face, side, [out, up, ahead]) {
  const thigh = side > 0 ? LIMB.rightThigh : LIMB.leftThigh;
  const hip = jointPlaces(pose.root, pose.turns, size)[thigh];
  const outside = towards(face, out * side, up, ahead);
  const bend = bendTo(hip, target, THIGH * size, CALF * size, outside);
  if (!bend) {
    return;
  }

  const right = bend.hinge.map((value) => -value); // knees bend the other way
  pose.turns[thigh] = pointing(bend.upperWay, right);
  pose.turns[thigh + 2] = pointing(bend.lowerWay, right);
}

/** A direction in the world, for somebody who faces this way. */
const towards = (face, right, up, ahead) => [
  Math.cos(face) * right + Math.sin(face) * ahead,
  up,
  Math.sin(face) * right - Math.cos(face) * ahead,
];

/**
 * Two bones from a joint to a target, bent towards "outside": the direction of each, and the axis
 * they bend round. Null when they are stretched out.
 */
function bendTo(joint, target, upper, lower, outside) {
  const toTarget = target.map((value, i) => value - joint[i]);
  const away = Math.hypot(...toTarget) || 1;
  const distance = Math.min(away, upper + lower - 0.004);
  const direction = toTarget.map((value) => value / away);

  // The elbow, or knee, lies beside the line from the joint to the target, on the side of "outside".
  const cos = (upper * upper + distance * distance - lower * lower) / (2 * upper * distance);
  const beside = upper * Math.sqrt(Math.max(0, 1 - cos * cos));
  const along = outside[0] * direction[0] + outside[1] * direction[1] + outside[2] * direction[2];
  const square = outside.map((value, i) => value - direction[i] * along);
  const squareLength = Math.hypot(...square) || 1;
  const elbow = direction.map(
    (value, i) => value * upper * cos + (square[i] / squareLength) * beside,
  );

  const upperWay = elbow.map((value) => value / upper);
  const lowerWay = direction.map((value, i) => (value * distance - elbow[i]) / lower);
  const hinge = cross(upperWay, lowerWay);
  const hingeLength = Math.hypot(...hinge);
  if (hingeLength < 1e-4) {
    return null;
  }

  const lowerLength = Math.hypot(...lowerWay);
  return {
    upperWay,
    lowerWay: lowerWay.map((value) => value / lowerLength),
    hinge: hinge.map((value) => value / hingeLength),
  };
}

export { TO_PALM, putFoot, putHand };
