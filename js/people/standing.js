// The pose of anybody who is on their feet or on a seat: this decides which of the
// other files knows how. Falling and getting up are in falling.js.

import { ease } from '../numbers.js';
import { withDismay } from './disbelief-poses.js';
import { withFright } from './fright.js';
import { walking } from './gait.js';
import { riding } from './in-vehicles.js';
import { howLow } from './postman.js';
import { withHeldThing } from './rally-poses.js';
import { sitting, sittingDown } from './sitting.js';
import { LIMB, restingHeight, turnsOf } from './skeleton.js';
import { allBetween, combine, facing, turnBy } from './turns.js';
import { waiting } from './waiting.js';

// How a postman gets through the low door of the van.
const STOOPED = {
  chest: -1.1,
  head: 0.45,
  leftArm: [0.75, 0, -0.1],
  leftForearm: 0.9,
  rightArm: [0.9, 0, 0.1],
  rightForearm: 0.6,
  leftThigh: 1.35,
  leftCalf: -1.75,
  rightThigh: 0.9,
  rightCalf: -1.65,
};

function standing(person, city) {
  const calm = bodyPose(person, city);
  const wary = person.wary && !person.doll ? withFright(person, calm, city) : calm;
  const pose = person.dismay && !person.doll ? withDismay(person, wary, city) : wary;
  return person.holds && !person.doll ? withHeldThing(person, pose) : pose;
}

function bodyPose(person, city) {
  if (person.mount > 0) {
    return gettingOff(person, city);
  }

  const { floor } = person;
  const ground = floor != null ? () => floor : (x, z) => city.ground(x, z);
  if (person.pose === 'sit' && (person.state === 'stay' || person.sit > 0)) {
    const seated = sitting(person, city, ground);
    if (person.party || person.state === 'stay' || person.sit >= 1) {
      return seated;
    }

    return sittingDown(person, standing({ ...person, pose: '', sit: 0, act: '' }, city), seated);
  }

  return onFeet(person, ground);
}

/** From the saddle (person.mount is 1) to the ground (0), a leg over the frame. */
function gettingOff(person, city) {
  const inSaddle = riding(person.ride, city);
  const onGround = standing({ ...person, mount: 0 }, city);
  const part = ease(1 - person.mount);
  const turns = allBetween(inSaddle.turns, onGround.turns, part);
  const lift = Math.sin(part * Math.PI);
  turns[LIMB.rightThigh] = combine(turns[LIMB.rightThigh], turnBy(0.5 * lift, 0, -0.35 * lift));
  turns[LIMB.rightCalf] = combine(turns[LIMB.rightCalf], turnBy(0.25 * lift, 0, -0.35 * lift));
  const root = inSaddle.root.map((value, i) => value + (onGround.root[i] - value) * part);
  return { root, turns };
}

/** Walking or waiting, and all that is between: at very low speed they do a little of both. */
function onFeet(person, ground) {
  const { face } = person;
  const speed = person.step ?? person.pace ?? 0;
  const idle = 1 - ease(speed / 0.38);
  let { x, z } = person;
  let turns = null;
  if (speed > 0.01) {
    const walk = walking(person, speed);
    turns = person.sore ? holdingHead(walk.turns) : walk.turns;
    x += Math.cos(face) * walk.shift;
    z += Math.sin(face) * walk.shift;
  }

  if (idle > 0) {
    const still = waiting(person, facing(face));
    turns = turns ? allBetween(turns, still, idle) : still;
  }

  if (person.postman && person.floor != null) {
    const stooped = turnsOf(facing(face), STOOPED);
    turns = allBetween(turns, stooped, ease(howLow(person)));
  }

  return { root: [x, restingHeight(x, z, turns, person.size || 1, ground), z], turns };
}

/** Right after a fall. */
function holdingHead(walkTurns) {
  const turns = [...walkTurns];
  turns[LIMB.rightForearm] = combine(turns[LIMB.rightArm], turnBy(1.12));
  turns[LIMB.chest] = combine(turns[LIMB.chest], turnBy(-0.175));
  return turns;
}

export { standing };
