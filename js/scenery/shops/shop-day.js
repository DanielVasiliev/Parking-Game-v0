// How somebody who works in a shop moves from one task to the next. The tasks are in shop-work.js;
// here they become a round that starts over at its end. Where the worker is, and how, follows from
// the time alone. So nothing has to be remembered while nobody looks, and chance has no part in it.
// No graphics here.
//
// Places are in the shop's own space: x along the front with 0 in the middle, y up from the floor
// and z out to the street, so that the room is at -z. A "face" of 0 looks away from the street, and
// half a turn looks at it.

import { putHand } from '../../people/hands.js';
import { turnUpperBody } from '../../people/hands-on-doors.js';
import { LIMB } from '../../people/skeleton.js';
import { standing } from '../../people/standing.js';
import { stride } from '../../people/gait.js';
import { between as turnBetween, combine, turnBy } from '../../people/turns.js';
import { between, clamp, ease, wrapAngle } from '../../numbers.js';

const WALK = 0.75; // metres per second
const SHUFFLE = 0.45; // metres: up to here nobody turns to walk there
const SHORTEST_CHANGE = 0.7; // seconds between two tasks at the same place
const TURNING = 0.45; // seconds to turn round before and after a walk
const GETTING_GOING = 0.35; // seconds until the hands move as fast as they do
const GENTLY = 0.15; // metres until the legs swing fully
const HAND_REACH = 0.3; // metres from the elbow to the middle of the hand
const RELAXED = 4; // the habit of waiting.js with both arms hanging down
const HANDS = [
  ['right', 1, [LIMB.rightArm, LIMB.rightForearm]],
  ['left', -1, [LIMB.leftArm, LIMB.leftForearm]],
];

/** Up slowly, down fast, and a short rest: from 0 (down) to 1 (up). */
function blow(time, each) {
  const part = (time / each) % 1;
  return part < 0.6 ? ease(part / 0.6) : Math.max(0, 1 - ((part - 0.6) / 0.14) ** 2);
}

// What a hand does on the spot: how far it is from its place after so many seconds, as [to the
// right, up, ahead] in metres.
const MOTIONS = {
  comb: (time) => [0, 0.04 * Math.sin(time * 2.2), -0.03 * Math.sin(time * 2.2)],
  chop: (time) => [0, 0.17 * blow(time, 0.62), 0],
  dab: (time) => [0.05 * Math.cos(time * 5), 0.03 * Math.sin(time * 5), 0],
  dust: (time) => [0.06 * Math.sin(time * 7), 0, 0.03 * Math.cos(time * 7)],
  file: (time) => [0, 0, 0.1 * Math.sin(time * 5)],
  hammer: (time) => [0, 0.3 * blow(time, 0.95), -0.08 * blow(time, 0.95)],
  knead: (time) => [0, 0.03 * Math.cos(time * 3.4), 0.08 * Math.sin(time * 3.4)],
  plane: (time) => [0.17 * Math.sin(time * 3.6), 0, 0],
  rub: (time) => [0.1 * Math.sin(time * 4.6), 0, 0.05 * Math.cos(time * 4.6)],
  saw: (time) => [0, -0.05 * Math.sin(time * 5.4), 0.12 * Math.sin(time * 5.4)],
  shake: (time) => [0, 0.03 * Math.sin(time * 6), 0],
  shave: (time) => [0, 0.04 - 0.07 * ease((time / 1.3) % 1), 0.02 * Math.sin(time * 0.8)],
  show: (time) => [0.05 * Math.sin(time * 1.8), 0, 0],
  slice: (time) => [0.13 * Math.sin(time * 3.2), 0, 0],
  snip: (time) => [0.012 * Math.sin(time * 13), 0.05 * Math.sin(time * 1.7), 0],
  stir: (time) => [0.09 * Math.cos(time * 2.9), 0, 0.07 * Math.sin(time * 2.9)],
  strop: (time) => [0, 0.13 * Math.sin(time * 4.4), 0],
  tap: (time) => [0, 0.1 * blow(time, 0.5), 0],
  turn: (time) => [0.02 * Math.cos(time * 2.4), 0.09 * Math.sin(time * 2.4), 0],
};

/** From a place in the shop to [to the right, up, ahead] of somebody who stands there. */
function seenFrom({ face, x, z }, hand) {
  if (!hand || !Array.isArray(hand)) {
    return hand && [hand.right, hand.up, hand.ahead];
  }

  const [apartX, apartZ] = [hand[0] - x, hand[2] - z];
  const [sin, cos] = [Math.sin(face), Math.cos(face)];
  return [apartX * cos + apartZ * sin, hand[1], apartX * sin - apartZ * cos];
}

/** And back. */
function placeOf({ face, x, z }, [right, up, ahead]) {
  const [sin, cos] = [Math.sin(face), Math.cos(face)];
  return [x + right * cos + ahead * sin, up, z + right * sin - ahead * cos];
}

/**
 * How they get from one task to the next: { from, to, start, takes, ... }. Before and after a walk
 * they turn round for a moment, but not at a corner on the way.
 */
function changeBetween(from, to, start) {
  const distance = Math.hypot(to.x - from.x, to.z - from.z);
  const isWalk = distance > SHUFFLE || !from.lasts || !to.lasts;
  const before = from.lasts ? TURNING : 0;
  const after = to.lasts ? TURNING : 0;
  const takes = isWalk
    ? distance / WALK + before + after
    : Math.max(SHORTEST_CHANGE, distance / 0.5, Math.abs(wrapAngle(to.face - from.face)) / 2.6);
  return { from, to, start, takes, before, after, distance, isWalk };
}

/**
 * The round of somebody's day. A task is { x, z, face, lasts, right, left, does, leftDoes, bend,
 * turn, nod, holds }: how many seconds it lasts, where the hands are, either as a place in the shop
 * or as { right, up, ahead } of the worker, and what they do there. A hand without a place hangs
 * down.
 */
class ShopDay {
  constructor(tasks) {
    this.parts = [];
    let start = 0;
    const add = (part) => {
      this.parts.push(part);
      start += part.takes;
    };

    const ready = tasks.map((task, number) => ({
      number,
      bend: 0,
      nod: 0,
      turn: 0,
      holds: [],
      ...task,
      right: seenFrom(task, task.right),
      left: seenFrom(task, task.left),
    }));
    ready.forEach((task, i) => {
      if (!task.lasts) {
        task.face = headingTo(ready.at(i - 1), task); // a corner on the way
      }
    });
    ready.forEach((task, i) => {
      if (task.lasts) {
        add({ task, start, takes: task.lasts });
      }

      const last = this.parts.at(-1);
      const walked = task.lasts ? 0 : last.walked + last.distance; // so that no step is cut short
      add({ ...changeBetween(task, ready[(i + 1) % ready.length], start), walked });
    });
    this.length = start; // seconds
  }

  /** What the worker is up to: a mixture of a task and the next one while they change. */
  at(time) {
    const now = ((time % this.length) + this.length) % this.length;
    const part = this.parts.findLast(({ start }) => start <= now);
    const since = now - part.start;
    return part.task ? working(part.task, since) : changing(part, since);
  }

  pose(time) {
    return poseOf(this.at(time), time);
  }
}

function working(task, since) {
  const strength = ease(Math.min(since, task.lasts - since) / GETTING_GOING);
  const moved = (hand, name) =>
    hand && (name ? MOTIONS[name](since) : [0, 0, 0]).map((value, i) => hand[i] + value * strength);
  return {
    ...task,
    right: moved(task.right, task.does),
    left: moved(task.left, task.leftDoes),
    rightPart: task.right ? 1 : 0,
    leftPart: task.left ? 1 : 0,
    speed: 0,
    phase: 0,
  };
}

function changing(change, since) {
  const { after, before, distance, from, isWalk, takes, to } = change;
  const part = clamp(since / takes, 0, 1);
  const smooth = ease(part);
  const way = isWalk ? clamp((since - before) / (takes - before - after), 0, 1) : smooth;
  const number = (name) => between(from[name], to[name], smooth);
  const place = (one, other) =>
    one || other
      ? (one || other).map((value, i) => between(value, (other || one)[i], smooth))
      : null;
  const isUnderWay = way > 0 && way < 1;
  return {
    x: between(from.x, to.x, way),
    z: between(from.z, to.z, way),
    face: isWalk ? faceOnTheWay(change, since) : turnTo(from.face, to.face, smooth),
    bend: number('bend') * (isWalk ? Math.abs(2 * smooth - 1) : 1),
    nod: number('nod'),
    turn: number('turn'),
    right: place(from.right, to.right),
    left: place(from.left, to.left),
    rightPart: from.right ? (to.right ? 1 : 1 - smooth) : to.right ? smooth : 0,
    leftPart: from.left ? (to.left ? 1 : 1 - smooth) : to.left ? smooth : 0,
    holds: part < 0.5 ? from.holds : to.holds,
    speed: isWalk && isUnderWay ? walkingSpeed(change, way * distance) : 0,
    phase: (2 * Math.PI * (change.walked + way * distance)) / stride(WALK),
  };
}

const turnTo = (from, to, part) => from + wrapAngle(to - from) * part;

/** Only the legs start and stop gently. */
function walkingSpeed({ after, before, distance }, gone) {
  const start = before ? gone / GENTLY : 1;
  const end = after ? (distance - gone) / GENTLY : 1;
  return WALK * Math.min(1, start, end);
}

const headingTo = (from, to) => Math.atan2(to.x - from.x, from.z - to.z);

function faceOnTheWay({ from, takes, to }, since) {
  const ahead = headingTo(from, to);
  const time = Math.min(2 * TURNING, takes / 2);
  return since < takes / 2
    ? turnTo(from.face, ahead, ease(since / time))
    : turnTo(to.face, ahead, ease((takes - since) / time));
}

/** See js/people/skeleton.js for what a pose is. */
function poseOf(moment, time) {
  const { bend, face, nod, phase, speed, turn, x, z } = moment;
  const person = { x, z, face, phase, step: speed, state: 'stay', look: RELAXED, clock: time };
  const pose = standing(person, { ground: () => 0 });
  turnUpperBody(pose, face, -bend, turn, turn);
  pose.turns[LIMB.head] = combine(pose.turns[LIMB.head], turnBy(-nod));
  for (const [name, side, limbs] of HANDS) {
    const part = moment[`${name}Part`];
    if (part) {
      const hanging = limbs.map((limb) => pose.turns[limb]);
      putHand(pose, placeOf(moment, moment[name]), 1, face, side);
      limbs.forEach((limb, i) => {
        pose.turns[limb] = turnBetween(hanging[i], pose.turns[limb], part);
      });
    }
  }

  return pose;
}

export { HAND_REACH, ShopDay, placeOf };
