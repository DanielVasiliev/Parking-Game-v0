// The skeleton of every person: thirteen limbs that hang together. No graphics here.
//
// A pose says how somebody stands, sits or lies:
//   root    where the pelvis is [x, y, z]
//   turns   how each limb is turned in the world, in the order of LIMBS, see turns.js
// and, if they have something in their hands, "glassTilt" or "held" (see at-table.js and
// rally-poses.js).
//
// Poses are written as the angles at the joints: { chest: -0.1, leftArm: [0.5, 0, -0.1], … }, each
// [forward, twist, sideways] or only forward, and everything that isn't named hangs straight.
// Knees bend with a negative angle, elbows with a positive one.

import { clamp } from '../numbers.js';
import { combine, facing, turnBy, turnVector } from './turns.js';

const LIMBS = [
  'pelvis',
  'chest',
  'head',
  'leftArm',
  'rightArm',
  'leftForearm',
  'rightForearm',
  'leftThigh',
  'rightThigh',
  'leftCalf',
  'rightCalf',
  'leftFoot',
  'rightFoot',
];
const LIMB = Object.fromEntries(LIMBS.map((name, i) => [name, i])); // LIMB.head is 2, and so on
const HANGS_ON = [-1, 0, 1, 1, 1, 3, 4, 0, 0, 7, 8, 9, 10]; // the limb that each limb hangs on

// The upper joint of each limb, for a person of 1.72 m who stands and faces -z.
const JOINTS = [
  [0, 0.94, 0],
  [0, 1.09, 0],
  [0, 1.48, -0.01],
  [-0.17, 1.35, 0],
  [0.17, 1.35, 0],
  [-0.19, 1.11, 0],
  [0.19, 1.11, 0],
  [-0.11, 0.925, 0],
  [0.11, 0.925, 0],
  [-0.12, 0.54, 0],
  [0.12, 0.54, 0],
  [-0.125, 0.09, 0],
  [0.125, 0.09, 0],
];
const HEIGHT = 1.72; // metres
const THIGH = 0.385; // metres from joint to joint
const CALF = 0.45;
const UPPER_ARM = 0.24;
const FOREARM = 0.27;

// Points that can touch the ground: limb, place from its joint, how thick the body is there.
const TOUCHING = [
  [LIMB.pelvis, [0, -0.02, 0.08], 0.06],
  [LIMB.pelvis, [0, 0.05, -0.05], 0.06],
  [LIMB.chest, [0, 0.25, 0.07], 0.05],
  [LIMB.head, [0, 0.13, 0.05], 0.06],
  [LIMB.leftForearm, [0, -0.3, 0], 0.03],
  [LIMB.rightForearm, [0, -0.3, 0], 0.03],
  [LIMB.leftCalf, [0, 0, -0.02], 0.05],
  [LIMB.rightCalf, [0, 0, -0.02], 0.05],
  [LIMB.leftFoot, [0, -0.09, 0.06], 0],
  [LIMB.rightFoot, [0, -0.09, 0.06], 0],
  [LIMB.leftFoot, [0, -0.09, -0.14], 0],
  [LIMB.rightFoot, [0, -0.09, -0.14], 0],
];

/** The turn at each joint (all but the pelvis) from its angles. */
const jointTurns = (angles) =>
  LIMBS.map((name, limb) => (limb ? turnBy(...[].concat(angles[name] ?? 0)) : undefined));

/** The turn of each limb in the world, from the pelvis' and the turns at the joints. */
function limbTurns(pelvis, joints) {
  const turns = [pelvis];
  for (let limb = 1; limb < LIMBS.length; limb++) {
    turns.push(combine(turns[HANGS_ON[limb]], joints[limb]));
  }

  return turns;
}

/** The turn of each limb in the world, from the pelvis' and the angles at the joints. */
const turnsOf = (pelvis, angles) => limbTurns(pelvis, jointTurns(angles));

/** Any pose: where the pelvis is, which way it faces, "tilt" and the angles at the joints. */
const poseOf = (root, face, angles) => ({
  root,
  turns: turnsOf(combine(facing(face), turnBy(angles.tilt || 0)), angles),
});

/** Where the joint of each limb is. */
function jointPlaces(root, turns, size, joints = JOINTS) {
  const places = [root];
  for (let limb = 1; limb < LIMBS.length; limb++) {
    const parent = HANGS_ON[limb];
    const bone = joints[limb].map((value, i) => (value - joints[parent][i]) * size);
    const [x, y, z] = turnVector(turns[parent], bone);
    places.push([places[parent][0] + x, places[parent][1] + y, places[parent][2] + z]);
  }

  return places;
}

/** The height of the pelvis at which the lowest limb just rests on the ground. */
function restingHeight(x, z, turns, size, ground) {
  const places = jointPlaces([0, 0, 0], turns, size);
  let height = -1e9;
  for (const [limb, spot, thickness] of TOUCHING) {
    const from = turnVector(turns[limb], spot);
    const placeX = places[limb][0] + from[0] * size;
    const placeY = places[limb][1] + from[1] * size;
    const placeZ = places[limb][2] + from[2] * size;
    height = Math.max(height, ground(x + placeX, z + placeZ) + thickness * size - placeY);
  }

  return height;
}

/** The angle between the sides a and b of a triangle, across from c. */
const triangleAngle = (a, b, c) => Math.acos(clamp((a * a + b * b - c * c) / (2 * a * b), -1, 1));

/** Hip and knee so that the ankle is "ahead" metres in front of the hip and "below" under it. */
function reachWithLeg(ahead, below) {
  const [direction, atJoint, bent] = reach(THIGH, CALF, ahead, below);
  return [direction + atJoint, -bent];
}

/** The same for shoulder, elbow and hand. */
function reachWithArm(ahead, below) {
  const [direction, atJoint, bent] = reach(UPPER_ARM, FOREARM, ahead, below);
  return [direction - atJoint, bent];
}

function reach(upper, lower, ahead, below) {
  const longest = upper + lower - 0.005;
  const distance = clamp(Math.hypot(ahead, below), Math.abs(upper - lower) + 0.01, longest);
  return [
    Math.atan2(ahead, below),
    triangleAngle(upper, distance, lower),
    Math.PI - triangleAngle(upper, lower, distance),
  ];
}

export {
  CALF,
  HANGS_ON,
  HEIGHT,
  JOINTS,
  LIMB,
  LIMBS,
  THIGH,
  UPPER_ARM,
  jointPlaces,
  jointTurns,
  limbTurns,
  poseOf,
  reachWithArm,
  reachWithLeg,
  restingHeight,
  turnsOf,
};
