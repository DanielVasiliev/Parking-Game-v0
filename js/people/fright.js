// The poses of people who have the player's car on their mind, see making-room.js: the upper body
// leans away from it, somebody at a wall stands flat, and fear does the rest.
//
// person.wary, as far as it is used here:
//   lean, flat, fear   how much of each, from 0 to 1
//   kind               what fear does to them, one of FRIGHTS
//   away               the direction [x, z] away from the car
//   hang               they hang on to a window, see hanging-pose.js

import { ease } from '../numbers.js';
import { hangingOnBars } from './hanging-pose.js';
import { putHand } from './hands.js';
import { LIMB, jointPlaces, restingHeight, turnsOf } from './skeleton.js';
import { between, combine, facing, turnVector } from './turns.js';

const LEAN = 0.17; // radians
const TREMBLING = 0.012; // radians

const BACK_TO_THE_WALL = {
  chest: [0.05, 0, 0],
  leftThigh: [0.02, 0, 0.02],
  leftCalf: -0.03,
  rightThigh: [0.02, 0, -0.02],
  rightCalf: -0.03,
};

// Pressed against a wall, watching the car.
const FLAT = {
  ...BACK_TO_THE_WALL,
  leftArm: [-0.26, 0, -0.36],
  leftForearm: 0.12,
  rightArm: [-0.26, 0, 0.36],
  rightForearm: 0.12,
};

// "lean" is how far they lean away, compared with somebody who is only wary. "nod" and "turnAway"
// are for the head: down, and away from the car. The hands go to a place [right, up, ahead] of the
// joint "handsOn", in metres, and the elbows in the direction "elbows", see putHand in hands.js.
const FRIGHTS = {
  // a shoulder to the car, one knee up to the chest, the hands on the face
  curl: {
    lean: 0.4,
    nod: -0.5,
    turnAway: 0,
    body: {
      chest: [-0.7, 0, 0],
      leftThigh: [1.95, 0, 0.05],
      leftCalf: -2.05,
      leftFoot: -0.2,
      rightThigh: [0.42, 0, 0.04],
      rightCalf: -0.78,
      rightFoot: 0.36,
    },
    handsOn: LIMB.head,
    rightHand: [0.055, 0.09, 0.17],
    leftHand: [-0.055, 0.07, 0.17],
    elbows: [0.05, -1, 0.5],
  },
  // back to the wall, both arms out and down, palms on it
  grab: {
    lean: 0,
    nod: 0.1,
    turnAway: 1.1,
    body: { ...BACK_TO_THE_WALL, leftFoot: -0.2, rightFoot: -0.2 },
    handsOn: LIMB.chest,
    rightHand: [0.62, -0.19, -0.13],
    leftHand: [-0.62, -0.19, -0.13],
    elbows: [1, 1, 0], // outwards: that turns the palms to the wall
  },
  // both hands on the heart, leaning back, knees weak
  heart: {
    lean: 1.7,
    nod: 0.15,
    turnAway: 0.95,
    body: {
      chest: [0.1, 0, 0],
      leftThigh: [0.38, 0, 0.05],
      leftCalf: -0.6,
      leftFoot: 0.22,
      rightThigh: [0.12, 0, -0.05],
      rightCalf: -0.4,
      rightFoot: 0.28,
    },
    handsOn: LIMB.chest,
    rightHand: [0.01, 0.2, 0.165],
    leftHand: [-0.09, 0.14, 0.165],
  },
};
// the same for a moment, then they fall over backwards
FRIGHTS.faint = { ...FRIGHTS.heart, nod: 0.4, turnAway: 0 };

const isUpperBody = (limb) => limb > LIMB.pelvis && limb < LIMB.leftThigh;

/** A pose, changed as far as the person is wary or afraid. */
function withFright(person, pose, city) {
  const { away, fear, flat, hang, kind, lean } = person.wary;
  const fright = fear ? FRIGHTS[kind] : null;
  const isSeated = person.pose === 'sit';
  const mix = (from, to, part) =>
    from.map((turn, limb) =>
      isSeated && !isUpperBody(limb) ? turn : between(turn, to[limb], part),
    );

  let turns = leaningAway(pose.turns, away, lean * (1 - flat) * LEAN);
  if (flat) {
    const head = [0.06, person.glance || 0, 0];
    turns = mix(turns, turnsOf(facing(person.face), { ...FLAT, head }), ease(flat));
  }

  if (fright) {
    const afraid = frightened(person, pose.root, fright);
    turns = mix(turns, leaningAway(afraid, away, fright.lean * LEAN), ease(fear));
  }

  let { root } = pose;
  if ((flat || fright) && !isSeated && person.floor == null) {
    const { size = 1, x, z } = person;
    const ground = (groundX, groundZ) => city.ground(groundX, groundZ);
    root = [x, restingHeight(x, z, turns, size, ground), z];
  }

  const changed = { ...pose, root, turns };
  return hang?.up ? hangingOnBars(person, changed) : changed;
}

/** The upper body turned by an angle towards a direction [x, z]. */
function leaningAway(turns, [x, z], angle) {
  const sin = Math.sin(angle / 2);
  const tilt = [z * sin, 0, -x * sin, Math.cos(angle / 2)];
  return turns.map((turn, limb) => (isUpperBody(limb) ? combine(tilt, turn) : turn));
}

/** The turns of all limbs of somebody who is as afraid as can be. */
function frightened(person, root, fright) {
  const { clock = 0, face, size = 1, wary } = person;
  const { body, elbows, handsOn, leftHand, nod, rightHand, turnAway } = fright;
  const tremble = Math.sin(clock * 47) * TREMBLING * wary.fear;
  const sideOfCar = wary.sideOfCar ?? 1; // where it was when the fright began
  const turns = turnsOf(facing(face), {
    ...body,
    chest: [body.chest[0] - tremble, 0, 0],
    head: [nod + tremble, -sideOfCar * turnAway, 0],
  });
  const pose = { root, turns };
  const joint = jointPlaces(root, turns, size)[handsOn];
  for (const [side, [right, up, ahead]] of [
    [1, rightHand],
    [-1, leftHand],
  ]) {
    const way = turnVector(turns[handsOn], [right * size, up * size, -ahead * size]);
    const target = joint.map((value, axis) => value + way[axis]);
    putHand(pose, target, size, face, side, elbows);
  }

  return turns;
}

export { withFright };
