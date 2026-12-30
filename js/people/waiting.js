// People who stand still. Nobody waits like a tin soldier: the weight goes from one leg to the
// other, the hands are somewhere, the eyes wander. Those with something to do ("act") do it.

import { clamp, ease } from '../numbers.js';
import { withAnger } from './anger.js';
import { turnsOf } from './skeleton.js';

const ARMS_FOLDED = {
  leftArm: [0.5, -0.55, 0.02],
  leftForearm: 1.55,
  rightArm: [0.42, 0.55, -0.02],
  rightForearm: 1.7,
};

// Where somebody keeps their hands. Everybody has one habit.
const HABITS = [
  // a hand on the hip
  { leftArm: [0.12, 0, -0.09], leftForearm: 0.5, rightArm: [-0.3, 0.9, 0.5], rightForearm: 1.45 },
  ARMS_FOLDED,
  // hands behind the back
  {
    leftArm: [-0.42, 0.5, -0.12],
    leftForearm: 0.62,
    rightArm: [-0.42, -0.5, 0.12],
    rightForearm: 0.62,
  },
  // one hand in a pocket
  { leftArm: [-0.12, 0.3, -0.2], leftForearm: 0.55, rightArm: [0.1, 0, 0.06], rightForearm: 0.3 },
  { leftArm: [0.12, 0, -0.07], leftForearm: 0.3, rightArm: [0.06, 0, 0.06], rightForearm: 0.3 },
];

// One round with the shovel: push the blade in with the body, lift, swing round, let it fly, come
// back. Each row: part of the round, then chest, twist, how high the arm lifts, how low it reaches.
const DIGGING = [
  [0, -0.5, 0.1, 0.55, 0.1],
  [0.2, -0.92, 0.05, 0.75, 0.25],
  [0.34, -0.86, 0.05, 0.7, 0.3],
  [0.52, -0.42, 0.45, 0.75, 0.75],
  [0.64, -0.3, 1.15, 1.05, 0.6],
  [0.76, -0.36, 1, 0.8, 0.55],
  [1, -0.5, 0.1, 0.55, 0.1],
];

/** What the poses below move with. "look" keeps people from moving in step. */
function momentOf(person) {
  const time = person.clock || 0;
  const look = Math.abs(person.look || 0);
  return {
    time,
    look,
    habit: look % 5,
    sway: Math.tanh(2.5 * Math.sin(time * 0.16 + look * 1.7)), // -1 right leg, 1 left leg relaxed
    breath: Math.sin(time * 1.3 + look) * 0.012,
    wander: (Math.sin(time * 0.31 + look) * 0.6 + Math.sin(time * 0.83 + look * 2.1) * 0.4) * 0.3,
    glance: (person.glance || 0) - (person.peek || 0),
  };
}

/** Chest, head and legs of somebody who only stands there. */
function standingStill(person, { breath, glance, sway, wander }) {
  const left = clamp(0.5 + sway * 0.5, 0, 1);
  const right = 1 - left;
  return {
    chest: [-0.03 + breath, sway * 0.06, sway * 0.035],
    head: [0.04, glance - sway * 0.1 + (person.peek || person.wary ? 0 : wander), -sway * 0.03],
    leftThigh: [0.03 + 0.2 * left, 0.02 + 0.1 * left, -sway * 0.03 + 0.01],
    leftCalf: -0.04 - 0.36 * left,
    leftFoot: 0.01 + 0.16 * left,
    rightThigh: [0.03 + 0.2 * right, -0.02 - 0.1 * right, -sway * 0.03 - 0.01],
    rightCalf: -0.04 - 0.36 * right,
    rightFoot: 0.01 + 0.16 * right,
  };
}

// What people do while they stand, by "act". Each returns the angles that differ from standing.
const ACTS = {
  talk({ breath, glance, look, sway, time }) {
    const beat = Math.sin(time * 3.1 + look);
    const slow = Math.sin(time * 2.2 + look * 2);
    const other = Math.max(0, Math.sin(time * 0.9 + look)); // now and then the left hand joins in
    return {
      chest: [-0.05 + breath, sway * 0.05 + slow * 0.05, sway * 0.03],
      head: [0.02 + beat * 0.05, glance + slow * 0.08, slow * 0.03],
      leftArm: [0.3 + other * 0.25 + slow * 0.1, 0.25, -0.12],
      leftForearm: 1.1 + beat * 0.3 * other,
      rightArm: [0.5 + beat * 0.18, -0.3, 0.16],
      rightForearm: 1.45 + slow * 0.38,
    };
  },

  listen({ breath, glance, habit, look, sway, time }) {
    const isNodding = Math.sin(time * 0.7 + look) > 0.2;
    const nod = Math.max(0, Math.sin(time * 2.6)) * 0.07 * (isNodding ? 1 : 0);
    const handOnHip = {
      leftArm: [0.04, 0.1, -0.07],
      leftForearm: 0.3,
      rightArm: [-0.28, 0.9, 0.5],
      rightForearm: 1.4,
    };
    return {
      chest: [-0.03 + breath, sway * 0.05, sway * 0.035],
      head: [0.05 + nod, glance, -sway * 0.05],
      ...(habit === 1 ? ARMS_FOLDED : handOnHip),
    };
  },

  look({ breath, look, sway, time }) {
    const along = Math.sin(time * 0.55 + look);
    return {
      chest: [-0.12 + breath, along * 0.1, sway * 0.03],
      head: [-0.1 + Math.sin(time * 0.37) * 0.1, along * 0.35, 0],
      leftArm: [-0.4, 0.5, -0.12],
      leftForearm: 0.62,
      rightArm: [-0.4, -0.5, 0.12],
      rightForearm: 0.62,
    };
  },

  // bends over a fountain, water in the hollow of the hand
  drink({ breath, time }) {
    const sip = ease(Math.sin(time * 1.1) * 0.8 + 0.5);
    return {
      chest: [-0.62 + breath, 0.1, 0],
      head: [-0.12 - sip * 0.15, 0, 0],
      leftArm: [0.5, 0, -0.1],
      leftForearm: 0.7,
      rightArm: [1.15 + sip * 0.25, 0, 0.02],
      rightForearm: 0.5 + sip * 0.9,
    };
  },

  door: () => ({
    chest: [-0.06, 0.12, 0],
    head: [-0.12, 0, 0],
    rightArm: [0.85, 0.1, 0.02],
    rightForearm: 0.75,
    leftArm: [0.03, 0, -0.06],
    leftForearm: 0.25,
  }),

  dig({ look, time }) {
    const round = (time * 0.34 + look * 0.3) % 1;
    const next = Math.max(
      1,
      DIGGING.findIndex(([part]) => part >= round),
    );
    const from = DIGGING[next - 1];
    const to = DIGGING[next];
    const part = ease((round - from[0]) / (to[0] - from[0]));
    const [chest, twist, lift, low] = [1, 2, 3, 4].map((i) => from[i] + (to[i] - from[i]) * part);
    const knee = clamp((-chest - 0.35) * 0.9, 0, 0.55);
    return {
      chest: [chest, twist * 0.75, 0],
      head: [0.12 - chest * 0.12, twist * 0.25, 0],
      leftArm: [lift - chest * 0.35, 0.25, 0.1],
      leftForearm: 0.25 + low * 0.4,
      rightArm: [0.05 - chest * 0.3, -0.2, 0.12],
      rightForearm: 1.15 - low * 0.2,
      leftThigh: [0.3 + knee, 0.1, 0.06],
      leftCalf: -0.5 - knee,
      leftFoot: 0.2,
      rightThigh: [-0.12 + knee * 0.6, -0.1, -0.06],
      rightCalf: -0.28 - knee,
      rightFoot: 0.4,
    };
  },

  // on a shovel or a railing
  lean: ({ breath, glance, wander }) => ({
    chest: [-0.2 + breath, 0.05, 0.04],
    head: [0.12, glance * 0.6 + wander * 1.2, -0.03],
    leftArm: [0.92, -0.42, 0],
    leftForearm: 0.72,
    rightArm: [0.86, 0.42, 0],
    rightForearm: 0.8,
    leftThigh: [0.12, 0.05, -0.02],
    leftCalf: -0.1,
    rightThigh: [-0.04, -0.1, -0.05],
    rightCalf: -0.2,
    rightFoot: 0.2,
  }),

  // a broom in both hands, to and fro
  sweep({ breath, glance, look, time }) {
    const stroke = Math.sin(time * 2.6 + look);
    const follow = Math.sin(time * 2.6 + look - 0.5);
    return {
      chest: [-0.2 + breath, stroke * 0.3, 0],
      head: [-0.14, glance - stroke * 0.18, 0],
      leftArm: [0.5 + stroke * 0.1, -0.35 + follow * 0.25, 0],
      leftForearm: 0.42,
      rightArm: [0.42, 0.35 + stroke * 0.12, 0],
      rightForearm: 1.5,
    };
  },

  // circles with a rag on whatever they stand in front of
  wipe({ breath, glance, look, time }) {
    const round = time * 3.1 + look;
    const lower = Math.sin(time * 0.35) * 0.25;
    return {
      chest: [-0.14 - lower * 0.35 + breath, Math.sin(round) * 0.05, 0],
      head: [-0.08 - lower * 0.4, glance, 0],
      leftArm: [0.1, 0.1, -0.08],
      leftForearm: 0.35,
      rightArm: [1.05 - lower + Math.sin(round) * 0.14, 0.12 + Math.cos(round) * 0.2, 0.04],
      rightForearm: 0.72 - Math.sin(round) * 0.12,
    };
  },

  // mortar from the board in the left hand, then long strokes up the wall
  trowel({ breath, look, time }) {
    const round = (time * 0.22 + look * 0.3) % 1;
    const load = ease(clamp((0.16 - Math.abs(round - 0.1)) / 0.1, 0, 1));
    const stroke = Math.sin(time * 3.4) * (1 - load);
    const side = Math.sin(time * 0.5) * 0.4;
    return {
      chest: [-0.1 + load * -0.12 + breath, side * 0.35 - load * 0.2, 0],
      head: [0.1 - load * 0.3, side * 0.3 - load * 0.25, 0],
      leftArm: [0.55, -0.3, -0.05],
      leftForearm: 1.35,
      rightArm: [1.45 + stroke * 0.38 - load * 0.8, 0.1 + side * 0.4 + load * 0.4, 0.06],
      rightForearm: 0.55 - stroke * 0.3 + load * 0.75,
    };
  },

  write({ glance, time }) {
    const isWriting = Math.sin(time * 1.3) > -0.4;
    const pen = Math.sin(time * 9) * 0.03 * (isWriting ? 1 : 0);
    return {
      head: [-0.38 + Math.sin(time * 0.6) * 0.05, glance * 0.4, 0.03],
      leftArm: [0.42, -0.42, -0.06],
      leftForearm: 1.62,
      rightArm: [0.5 + pen, 0.42 + pen, 0.08],
      rightForearm: 1.55 + pen * 2,
    };
  },

  // letters from the left hand into the slot, one after the other
  post({ time }) {
    const reach = ease(Math.sin(time * 3.2) * 0.9 + 0.5);
    return {
      chest: [-0.05 - reach * 0.08, 0.12 * reach, 0],
      head: [-0.22 + reach * 0.12, -0.12 + reach * 0.12, 0],
      leftArm: [0.38, -0.38, -0.05],
      leftForearm: 1.5,
      rightArm: [0.45 + reach * 0.65, 0.4 - reach * 0.35, 0.05],
      rightForearm: 1.5 - reach * 0.85,
    };
  },

  // puts the ticket on the windscreen
  place: () => ({
    chest: [-0.5, 0.1, 0],
    head: [-0.1, 0, 0],
    rightArm: [1.35, 0.1, 0.05],
    rightForearm: 0.35,
    leftArm: [0.2, 0, -0.1],
    leftForearm: 0.4,
  }),
};

ACTS.rest = ACTS.lean; // on a broom, which they let go of when a car comes

function bagArm({ act, bag }) {
  if (!bag || act === 'door') {
    return {};
  }

  return bag === 'bread' || bag === 'flowers'
    ? { rightArm: [0.12, 0.1, 0.08], rightForearm: 1.55 }
    : { rightArm: [0.03, 0, 0.06], rightForearm: 0.14 };
}

/** The turns of all limbs of somebody who stands still. */
function waiting(person, pelvis) {
  const moment = momentOf(person);
  const doing = ACTS[person.act]?.(moment) ?? HABITS[moment.habit];
  const angles = { ...standingStill(person, moment), ...doing, ...bagArm(person) };
  return turnsOf(pelvis, person.anger ? withAnger(person, angles, moment.time) : angles);
}

export { waiting };
