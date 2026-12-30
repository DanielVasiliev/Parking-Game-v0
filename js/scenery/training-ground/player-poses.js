// How the players on the training ground hold themselves. They run and stand like everybody else in
// town, and on top of that come the moves of drills.js: a kick, a dive, the ball in the hands. Poses
// are written as in js/people/skeleton.js. No graphics here.

import { clamp, ease } from '../../numbers.js';
import { restingHeight, turnsOf } from '../../people/skeleton.js';
import { standing } from '../../people/standing.js';
import { allBetween, combine, facing, turnBy } from '../../people/turns.js';

const flat = () => 0;
const FLOOR = { ground: flat };

const READY = {
  tilt: -0.1,
  chest: -0.16,
  head: 0.2,
  leftArm: [0.05, 0, -0.32],
  leftForearm: 0.75,
  rightArm: [0.05, 0, 0.32],
  rightForearm: 0.75,
  leftThigh: [0.5, 0, 0.1],
  leftCalf: -0.62,
  leftFoot: 0.22,
  rightThigh: [0.36, 0, -0.1],
  rightCalf: -0.56,
  rightFoot: 0.3,
};
const HOLDING = {
  chest: -0.12,
  leftArm: [0.62, -0.3, 0.02],
  leftForearm: 1.25,
  rightArm: [0.62, 0.3, -0.02],
  rightForearm: 1.25,
};
const STOOPING = {
  tilt: -0.75,
  chest: -0.6,
  head: 0.35,
  leftArm: [1.35, 0, 0.05],
  leftForearm: 0.2,
  rightArm: [1.35, 0, -0.05],
  rightForearm: 0.2,
  leftThigh: 1.35,
  leftCalf: -1.1,
  leftFoot: 0.4,
  rightThigh: 1.2,
  rightCalf: -1.1,
  rightFoot: 0.5,
};
const DIVING = {
  chest: 0.12,
  head: [0.15, 0, 0],
  leftArm: [2.75, 0, 0.1],
  leftForearm: 0.15,
  rightArm: [2.75, 0, -0.1],
  rightForearm: 0.15,
  leftThigh: [0.1, 0, 0],
  leftCalf: -0.35,
  rightThigh: [0.55, 0, 0],
  rightCalf: -0.95,
};
const POINTING = {
  chest: [-0.05, -0.12, 0],
  rightArm: [1.45, -0.25, 0.1],
  rightForearm: 0.08,
  leftArm: [0.1, 0, -0.12],
  leftForearm: 0.35,
};

// The kicking leg: seconds from the touch, then thigh and calf.
const KICK = [
  [-0.36, 0, -0.1],
  [-0.13, -0.6, -1.25],
  [0, 0.38, -0.35],
  [0.13, 0.95, -0.08],
  [0.5, 0.2, -0.2],
];

function kickAngles(since) {
  const next = Math.max(
    1,
    KICK.findIndex(([time]) => time >= since),
  );
  const [from, to] = [KICK[next - 1], KICK[next]];
  const part = (since - from[0]) / (to[0] - from[0]);
  const [thigh, calf] = [1, 2].map((i) => from[i] + (to[i] - from[i]) * part);
  const wind = clamp(thigh, -0.6, 0.9);
  return {
    tilt: 0.06 + wind * 0.1,
    chest: [-0.16, -wind * 0.35, 0],
    head: -0.2,
    leftArm: [0.25 + wind * 0.5, 0, -0.75],
    leftForearm: 0.35,
    rightArm: [-0.2 - wind * 0.5, 0, 0.45],
    rightForearm: 0.45,
    leftThigh: [0.16, 0, 0.05],
    leftCalf: -0.34,
    leftFoot: 0.16,
    rightThigh: [thigh, 0, -0.08],
    rightCalf: calf,
    rightFoot: -0.45,
  };
}

/** How much of a kick there is at this time: it grows into the run-up and fades out of it. */
const kickShare = (since) =>
  since > -0.36 && since < 0.5 ? ease((since + 0.36) / 0.2) * (1 - ease((since - 0.18) / 0.32)) : 0;

const juggleAngles = ([left, right]) => ({
  chest: -0.12,
  head: -0.42,
  leftArm: [0.1, 0, -0.55 - right * 0.15],
  leftForearm: 0.45,
  rightArm: [0.1, 0, 0.55 + left * 0.15],
  rightForearm: 0.45,
  leftThigh: 0.1 + left * 0.85,
  leftCalf: -0.24 - left * 0.4,
  leftFoot: 0.14 - left * 0.1,
  rightThigh: 0.1 + right * 0.85,
  rightCalf: -0.24 - right * 0.4,
  rightFoot: 0.14 - right * 0.1,
});

function clapAngles(clock) {
  const apart = 0.16 + 0.16 * Math.sin(clock * 11);
  return {
    leftArm: [0.75, -0.35 + apart, 0],
    leftForearm: 1.15,
    rightArm: [0.75, 0.35 - apart, 0],
    rightForearm: 1.15,
  };
}

/** The keeper's arm that rolls the ball out. "since" is seconds from when it leaves the hand. */
function rollAngles(since) {
  const swing = clamp((since + 0.35) / 0.35, 0, 1);
  return {
    tilt: -0.4,
    chest: -0.45,
    head: 0.5,
    leftArm: [0.5, 0, -0.3],
    leftForearm: 0.5,
    rightArm: [-0.7 + swing * 1.5, 0, 0.05],
    rightForearm: 0.1,
    leftThigh: 0.95,
    leftCalf: -0.75,
    leftFoot: 0.2,
    rightThigh: -0.05,
    rightCalf: -0.75,
    rightFoot: 0.35,
  };
}

const rollShare = (since) =>
  since > -0.4 && since < 0.45 ? ease((since + 0.4) / 0.2) * (1 - ease((since - 0.1) / 0.35)) : 0;

/** The pose of a player of drills.js who stands at 0, 0 on level ground: { root, turns }. */
function poseOfPlayer({ face, moves, phase, step }, look, clock) {
  const person = { x: 0, z: 0, face, look, phase, step, clock, act: '', state: 'walk' };
  if (moves.sit) {
    return standing({ ...person, state: 'stay', pose: 'sit' }, FLOOR);
  }

  let { turns } = standing(person, FLOOR);
  const pelvis = facing(face);
  const isStill = 1 - ease(step / 0.6);
  const add = (share, angles, lean = 0) => {
    if (share > 0.001) {
      const turned = combine(pelvis, turnBy(angles.tilt || 0, 0, lean));
      turns = allBetween(turns, turnsOf(turned, angles), Math.min(1, share));
    }
  };

  add((moves.ready || 0) * isStill, READY);
  add((moves.trap || 0) * 0.7, { ...READY, rightThigh: 0.75, rightCalf: -0.55, rightFoot: -0.1 });
  if (moves.juggle) {
    add(1, juggleAngles(moves.juggle));
  }

  add(moves.point || 0, { ...standAngles, ...POINTING });
  if (moves.clap) {
    add(moves.clap, { ...standAngles, ...clapAngles(clock) });
  }

  add(moves.hold || 0, { ...standAngles, ...HOLDING });
  add(moves.stoop || 0, STOOPING);
  add(kickShare(moves.kick ?? 9), kickAngles(clamp(moves.kick ?? 9, -0.36, 0.5)));
  add(rollShare(moves.roll ?? 9), rollAngles(moves.roll));
  let jump = 0;
  if (moves.dive?.part) {
    add(moves.dive.part, DIVING, moves.dive.side * 1.42);
    jump = moves.dive.jump * 0.32;
  }

  return { root: [0, restingHeight(0, 0, turns, 1, flat) + jump, 0], turns };
}

const standAngles = {
  leftThigh: 0.06,
  leftCalf: -0.1,
  leftFoot: 0.04,
  rightThigh: 0.02,
  rightCalf: -0.06,
  rightFoot: 0.04,
};

export { poseOfPlayer };
