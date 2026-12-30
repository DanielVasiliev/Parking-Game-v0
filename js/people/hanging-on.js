// The last way out: with the car almost there and a barred window close by, some people run to it,
// grab the bars and pull themselves up, feet on the sill, so that the car goes by below them. Once
// it is gone they climb down again.
//
// person.wary.hang, while they do:
//   window          which one, see js/town/barred-windows.js
//   up              from 0, on the ground, to 1, feet on the sill
//   time            seconds since they made up their mind
//   glance          how far the head is turned to the car: they no longer move it once they hang
//   isLettingGo     the car is gone, down again
//
// No graphics: the pose is in hanging-pose.js. making-room.js calls all this.

import { clamp, dice, wrapAngle } from '../numbers.js';
import { stride } from './gait.js';
import { turnTowards } from './walking.js';

const DARES = 0.65; // share of those with bars close by who go for them
const REACH = 2.3; // metres to the window
const IN_THE_WAY = 0.5; // metres beside the car: farther out it won't hit them
const LAST_MINUTE = 1.25; // seconds before the car is here
const SLOWEST_CAR = 1.4; // metres per second: a slower one hurts nobody
const RUN = 3; // metres per second
const GETS_GOING = 0.2; // seconds lost on starting to run and turning to the wall
const PULL_UP = 0.42; // seconds
const CLIMB_DOWN = 0.75;
const HANGS_FOR = 1.3; // seconds at least
const GIVES_UP = 1.4; // seconds: somebody was in the way
const OUT_OF_REACH = 0.45; // from this part of the way up the car goes by below them
const STANDS_OFF = 0.42; // metres from the wall to the middle of the body
const ROOM_TO_LAND = 0.5; // metres to the car before they let go

const approach = (value, goal, step) => value + clamp(goal - value, -step, step);

const standingPlace = ({ n, x, z }) => [x + n[0] * STANDS_OFF, z + n[1] * STANDS_OFF];

const isOutOfReach = (person) => person.wary?.hang?.up > OUT_OF_REACH;

/** Dice of its own, so that everything else in town goes on as it would have. */
function chance(traffic, person) {
  traffic.grip ??= dice(90373);
  return traffic.diceFor(person, traffic.grip)();
}

/**
 * Makes up their mind, once for each time a car comes. "car" is how they see it, "look" gives the
 * same for another place, "isBlocked" says whether something stands there: all from making-room.js.
 */
function considerBars(traffic, person, car, look, isBlocked) {
  const { wary } = person;
  const isDue =
    traffic.canHangOn &&
    !wary.hang &&
    !wary.kind &&
    !wary.hasThoughtOfBars &&
    !person.bag && // no hand free
    car.pace > SLOWEST_CAR &&
    !car.isPast &&
    car.beside < IN_THE_WAY &&
    (car.secondsLeft < LAST_MINUTE || car.gap < 1);
  if (!isDue) {
    return;
  }

  const window = findWindow(traffic, person, car, look, isBlocked);
  if (!window) {
    return;
  }

  wary.hasThoughtOfBars = true;
  if (chance(traffic, person) < DARES) {
    wary.hang = { window, up: 0, time: 0 };
    person.pace = Math.max(person.pace, 1);
  }
}

/** The nearest free window that they can still get to. */
function findWindow(traffic, person, car, look, isBlocked) {
  let best = null;
  let nearest = REACH;
  for (const window of traffic.barredWindows) {
    if (Math.abs(window.x - person.x) > REACH + 1 || Math.abs(window.z - person.z) > REACH + 1) {
      continue;
    }

    const [x, z] = standingPlace(window);
    const distance = Math.hypot(x - person.x, z - person.z);
    if (distance >= nearest) {
      continue;
    }

    const there = look({ x, z });
    const isAcross = there.side * car.side < 0 && Math.abs(car.side) > 0.4; // past the bumper
    const seconds = distance / RUN + GETS_GOING + PULL_UP * OUT_OF_REACH;
    const isTaken = traffic.people.some(({ wary }) => wary?.hang?.window === window);
    const isFree = !isAcross && !isTaken && !there.isPast && there.secondsLeft > seconds;
    const middle = [(x + person.x) / 2, (z + person.z) / 2];
    if (isFree && !isBlocked(traffic, x, z, 0.15) && !isBlocked(traffic, ...middle, 0.1)) {
      best = window;
      nearest = distance;
    }
  }

  return best;
}

/** One step of time. The car is wary.car. */
function hangOn(person, dt) {
  const { wary } = person;
  const { car, hang } = wary;
  hang.time += dt;
  wary.time = Math.max(wary.time, 0.5); // the car stays on their mind
  wary.lean = approach(wary.lean, 0, dt * 5);
  wary.flat = approach(wary.flat, 0, dt * 7);
  wary.isFlat = false;
  person.turnRate ??= 0;
  const [x, z] = standingPlace(hang.window);
  const { n } = hang.window;
  const toWall = Math.atan2(-n[0], n[1]);
  if (!hang.up && !hang.isLettingGo) {
    const off = turnTowards(person, toWall, dt, 14);
    if (runTo(person, x, z, dt) > 0.06 || off > 0.5) {
      if (hang.time > GIVES_UP) {
        wary.hang = null;
      }

      return;
    }
  }

  const part = Math.min(1, dt * 12);
  person.x += (x - person.x) * part;
  person.z += (z - person.z) * part;
  Object.assign(person, { vx: 0, vz: 0, pace: 0, drift: 0, turnRate: 0 });
  person.step = approach(person.step || 0, 0, dt * 8);
  person.face += wrapAngle(toWall - person.face) * Math.min(1, dt * 16);
  hang.glance ??= clamp(-wrapAngle(car.bearing - toWall), -1.1, 1.1);
  const isGone = car.isPast || car.beside > 1.5 || car.front > 12 || car.pace < 0.3;
  if (isGone && car.gap > ROOM_TO_LAND && hang.time > HANGS_FOR) {
    hang.isLettingGo = true;
  } else if (hang.up > 0.7 && !isGone && car.front < 6) {
    hang.isLettingGo = false; // it comes back
  }

  hang.up = clamp(hang.up + (hang.isLettingGo ? -dt / CLIMB_DOWN : dt / PULL_UP), 0, 1);
  if (hang.isLettingGo && !hang.up) {
    wary.hang = null;
    wary.side = wary.start = wary.way = null;
  }
}

/** A few quick steps, whichever way the body faces. Gives how far it still is. */
function runTo(person, x, z, dt) {
  const [dx, dz] = [x - person.x, z - person.z];
  const distance = Math.hypot(dx, dz);
  person.pace = approach(person.pace, Math.min(RUN, 0.8 + distance * 5), dt * 14);
  const part = distance ? Math.min(1, (person.pace * dt) / distance) : 0;
  person.x += dx * part;
  person.z += dz * part;
  person.vx = distance ? (dx / distance) * person.pace : 0;
  person.vz = distance ? (dz / distance) * person.pace : 0;
  person.drift = wrapAngle(Math.atan2(dx, -dz) - person.face);
  person.step = approach(person.step || 0, person.pace, dt * 14);
  person.shortened = 0.8;
  person.phase +=
    (person.step * dt * 2 * Math.PI) / (stride(person.step, person.size) * person.shortened);
  return distance * (1 - part);
}

export { considerBars, hangOn, isOutOfReach };
