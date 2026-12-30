// What the hands of people say who have just seen the player drive into something, on top of how
// they stand, walk or sit. When and for how long is in disbelief.js. No graphics here.

import { ease, wrapAngle } from '../numbers.js';
import { putHand } from './hands.js';
import { LIMB, jointPlaces } from './skeleton.js';
import { between, combine, turnBy, turnVector } from './turns.js';

const HAND_AT_HEAD = [0.075, 0.235, 0.07]; // metres to the right of, above and ahead of the neck
const AT_TEMPLE = [0.12, 0.16, 0.1];
const HAND_OUT = [0.36, 0.1, 0.36];
const THROW = 1.15; // seconds from the temples outwards and back
const CAR_HEIGHT = 0.8; // metres
const CAN_REACH = 1.2; // radians to the side that somebody on a chair can point to

const isUpperBody = (limb) => limb > LIMB.pelvis && limb < LIMB.leftThigh;

/** The pose of somebody with person.dismay. */
function withDismay(person, pose, city) {
  const { arms, twist } = person.dismay;
  if (!arms && !twist) {
    return pose;
  }

  const turn = turnBy(0, twist);
  const turns = pose.turns.map((own, limb) => (isUpperBody(limb) ? combine(turn, own) : own));
  return { ...pose, turns: arms ? speaking(person, { ...pose, turns }, city) : turns };
}

function speaking(person, pose, city) {
  const { arms, gesture, gestureFor } = person.dismay;
  const shown = GESTURES[gesture](person, pose, city, gestureFor);
  return pose.turns.map((turn, limb) => between(turn, shown[limb], ease(arms)));
}

/** Which hands have nothing in them: 1 is the right one. */
const freeHands = ({ bag, party }) => (bag || party ? [-1] : [1, -1]);

const GESTURES = {
  // look at that!
  point(person, pose, city, time) {
    const { dismay, face, size = 1, x, z } = person;
    const [carX, carZ] = dismay.at;
    const toCar = wrapAngle(Math.atan2(carX - x, z - carZ) - face);
    if (Math.abs(toCar) > CAN_REACH) {
      return GESTURES.head(person, pose, city, time);
    }

    const [side] = freeHands(person);
    const jab = Math.max(0, Math.sin(time * 2 * Math.PI * 1.6)) * 0.12;
    const turns = nodding(pose.turns, [0.02 - jab * 0.3, 0, 0]);
    const target = [carX, city.ground(carX, carZ) + CAR_HEIGHT + 0.5 - jab * 3, carZ];
    putHand({ ...pose, turns }, target, size, face, side, [0.3, -1, 0]);
    return turns;
  },

  // a hand on the head, which shakes slowly
  head(person, pose, city, time) {
    const [side] = freeHands(person);
    const shake = Math.sin(time * 2 * Math.PI * 0.8) * 0.16;
    const turns = nodding(pose.turns, [-0.12, shake, 0]);
    handAtHead(person, { ...pose, turns }, side, HAND_AT_HEAD, [1, 0.1, 0.35]);
    return turns;
  },

  // from the temples outwards: what is he thinking?
  temples(person, pose, city, time) {
    const round = (time % THROW) / THROW;
    const out = round < 0.62 ? ease((round - 0.18) / 0.3) : 1 - ease((round - 0.72) / 0.28);
    const turns = nodding(pose.turns, [-0.06 + out * 0.12, 0, 0]);
    const spot = AT_TEMPLE.map((value, i) => value + (HAND_OUT[i] - value) * out);
    for (const side of freeHands(person)) {
      handAtHead(person, { ...pose, turns }, side, spot, [1, -0.7, 0.1]);
    }

    return turns;
  },
};

/** The same with the head turned by some angles more. A list of its own, so that it can be changed. */
const nodding = (turns, angles) =>
  turns.map((turn, limb) => (limb === LIMB.head ? combine(turn, turnBy(...angles)) : turn));

/** Changes the pose so that a hand is at a spot [out, up, ahead] of the neck, in metres. */
function handAtHead({ face, size = 1 }, pose, side, [out, up, ahead], elbow) {
  const neck = jointPlaces(pose.root, pose.turns, size)[LIMB.head];
  const way = turnVector(pose.turns[LIMB.head], [out * side * size, up * size, -ahead * size]);
  putHand(
    pose,
    neck.map((value, axis) => value + way[axis]),
    size,
    face,
    side,
    elbow,
  );
}

export { withDismay };
