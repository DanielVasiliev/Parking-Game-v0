// Puts a hand somewhere: on a glass, a pole, a shutter.

import { LIMB, UPPER_ARM, jointPlaces } from './skeleton.js';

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
  const toTarget = target.map((value, i) => value - shoulder[i]);
  const away = Math.hypot(...toTarget) || 1;
  const distance = Math.min(away, upper + lower - 0.004);
  const direction = toTarget.map((value) => value / away);

  // The elbow lies beside the line from the shoulder to the hand, on the side of "outside".
  const cos = (upper * upper + distance * distance - lower * lower) / (2 * upper * distance);
  const beside = upper * Math.sqrt(Math.max(0, 1 - cos * cos));
  const [out, up, ahead] = elbowWay;
  const outside = [
    Math.cos(face) * out * side + Math.sin(face) * ahead,
    up,
    Math.sin(face) * out * side - Math.cos(face) * ahead,
  ];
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
    return; // a straight arm: any elbow would do
  }

  const right = hinge.map((value) => value / hingeLength);
  const lowerLength = Math.hypot(...lowerWay);
  pose.turns[arm] = pointing(upperWay, right);
  pose.turns[arm + 2] = pointing(
    lowerWay.map((value) => value / lowerLength),
    right,
  );
}

export { putHand };
