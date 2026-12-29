// People on a chair or a bench, how they sit down and get up, and the toasts at the tables.

import { clamp, ease } from '../numbers.js';
import { withAnger } from './anger.js';
import { putHand } from './hands.js';
import { LIMB, jointPlaces, reachWithLeg, turnsOf } from './skeleton.js';
import { TOAST, lateFor } from './toasts.js';
import { allBetween, combine, facing, turnBy } from './turns.js';

const SEAT = 0.55; // metres from the floor to the pelvis of somebody who sits
const [THIGH, KNEE] = reachWithLeg(0.36, 0.45);
const LEGS = {
  leftThigh: [THIGH, 0.1],
  rightThigh: [THIGH, -0.1],
  leftCalf: KNEE,
  rightCalf: KNEE - 0.12,
  leftFoot: -THIGH - KNEE,
};

/** Chest, head and arms of somebody who sits. */
function upperBody(person) {
  const time = person.clock || 0;
  const nod = Math.sin((person.phase || 0) + time * 0.7) * 0.05;
  const looksRound = person.anger || person.heardFor > 0;
  const angles = {
    chest: 0.06,
    head: [-0.05 + nod, nod * 4 + (looksRound ? person.glance || 0 : 0)],
    leftArm: 0.55,
    leftForearm: 1,
    rightArm: 0.4,
    rightForearm: 1.15,
  };
  return person.anger ? withAnger(person, angles, time) : angles;
}

function sitting(person, city, ground) {
  const angles = upperBody(person);
  const root = [person.x, ground(person.x, person.z) + SEAT, person.z];
  const pelvis = facing(person.face);
  const sit = (changes) => ({ root, turns: turnsOf(pelvis, { ...angles, ...changes, ...LEGS }) });
  if (!person.party) {
    return sit();
  }

  const toast = toasting(person, angles, sit, city);
  if (!person.anger) {
    return toast;
  }

  const anger = clamp(person.anger * 3, 0, 1);
  return { root, turns: allBetween(toast.turns, sit().turns, anger), glassTilt: 0 };
}

/** Between standing up ("upright" is that pose) and sitting: the chest goes forward meanwhile. */
function sittingDown(person, upright, seated) {
  const part = ease(person.sit);
  const lean = Math.sin(person.sit * Math.PI) * 0.42;
  const turns = allBetween(upright.turns, seated.turns, part);
  turns[LIMB.chest] = combine(turns[LIMB.chest], turnBy(-lean));
  turns[LIMB.head] = combine(turns[LIMB.head], turnBy(-lean * 0.6));
  const [x, y, z] = seated.root;
  return { root: [x, upright.root[1] + (y - upright.root[1]) * part, z], turns };
}

// ---------- toasts

/** How far the hand is on its way to the middle of the table ("up"), and to the lips ("sip"). */
function toastOf(person) {
  // The table keeps time, each hand a moment apart.
  const time = person.party.time - lateFor(person.party, person);
  if (time < 0 || time > TOAST) {
    return { up: 0, sip: 0 };
  }

  return {
    up: ease(time / 0.95) * (1 - ease((time - 1.9) / 0.85)),
    sip: ease((time - 1.95) / 0.9) * (1 - ease((time - 4.1) / 1.1)),
  };
}

/** Raises the glass, lets it touch the others, drinks, puts it down. "sit" makes the pose. */
function toasting(person, angles, sit, city) {
  const { face, party, x, z } = person;
  const { sip, up } = toastOf(person);
  const size = person.size || 1;
  const sin = Math.sin(face);
  const cos = Math.cos(face);
  const ground = city.ground(x, z);
  const pose = sit({
    chest: 0.06 - up * 0.5 + sip * 0.05,
    head: [angles.head[0] + (up * 0.3 + sip * 0.16), angles.head[1] * (1 - up), 0],
  });
  const head = jointPlaces(pose.root, pose.turns, size)[LIMB.head];
  const onTable = [x + sin * 0.37 + cos * 0.15, ground + 0.82, z - cos * 0.37 + sin * 0.15];
  const middle = [
    party.x - sin * 0.055,
    ground + 1.13 + Math.sin(party.time * 9) * 0.006 * up,
    party.z + cos * 0.055,
  ];
  const lips = [
    head[0] + sin * 0.235 + cos * 0.03,
    head[1] + 0.035,
    head[2] - cos * 0.235 + sin * 0.03,
  ];
  const down = 1 - Math.max(up, sip);
  const share = 1 / (down + up + sip);
  const hand = onTable.map((value, i) => (value * down + middle[i] * up + lips[i] * sip) * share);
  putHand(pose, hand, size, face);
  pose.glassTilt = sip * 1.15;
  return pose;
}

export { sitting, sittingDown };
