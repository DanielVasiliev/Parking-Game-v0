// The hand on the handle when somebody goes in or out at a door. They push it open in front of them,
// and on the way out they reach back and pull it shut. Only picture: it changes the pose they are drawn
// in, not where they are. What they do at the door is in doing.js, how it swings in moving-doors.js.

import { clamp, ease, wrapAngle } from '../numbers.js';
import { putHand } from './hands.js';
import { LIMB, jointPlaces } from './skeleton.js';
import { allBetween, combine, facing, inverse, turnBy } from './turns.js';

const REACH_TIME = 0.3; // seconds until the hand is there, or back
const WIDE_ENOUGH = 0.6; // of the swing: from here on the door goes on by itself
const ARM = 0.52; // metres from the shoulder to the hand, not quite stretched
const UPPER_BODY = ['chest', 'head', 'leftArm', 'rightArm', 'leftForearm', 'rightForearm'];

/** What the hand is doing: 'push', 'pull', or nothing. */
function workOf(person, swing) {
  const { place, stage } = person.plan;
  if (!place?.n || person.plan.phase !== 'do' || person.plan.hold) {
    return '';
  }

  switch (stage) {
    case 'arrives':
      return person.act === 'door' ? 'push' : '';
    case 'goes in':
      return swing < WIDE_ENOUGH ? 'push' : '';
    case 'goes out':
      return !place.wanted && swing > 0.02 ? 'pull' : '';
    default:
      return '';
  }
}

class HandsOnDoors {
  constructor(doors) {
    this.doors = doors;
    this.reaches = new Map(); // by person: { work, place, side, part }, "part" from 0 to 1
  }

  /** Changes the pose of somebody at a door. */
  update(person, pose, dt) {
    const { place } = person.plan;
    const work = workOf(person, place ? this.doors.swingOf(place) : 0);
    let reach = this.reaches.get(person);
    if (work && reach?.work !== work) {
      reach = { work, place, side: this.nearerHand(person, place, work), part: 0 };
      this.reaches.set(person, reach);
    }

    if (!reach) {
      return;
    }

    reach.part = clamp(reach.part + (work ? dt : -dt) / REACH_TIME, 0, 1);
    if (!reach.part || person.doll) {
      this.reaches.delete(person);
      return;
    }

    this.reachOut(person, pose, reach);
  }

  /** 1 is the right hand. Whoever pulls with a full right hand takes the left. */
  nearerHand(person, place, work) {
    if (work === 'pull' && person.bag) {
      return -1;
    }

    const handle = this.doors.handleOf(place, 1);
    const right = Math.cos(person.face) * (handle[0] - person.x);
    return right + Math.sin(person.face) * (handle[2] - person.z) > 0 ? 1 : -1;
  }

  reachOut(person, pose, { part, place, side, work }) {
    const handle = this.doors.handleOf(place, 1);
    const reaching = { root: pose.root, turns: [...pose.turns] };
    const isPull = work === 'pull';
    if (isPull) {
      const back = wrapAngle(Math.atan2(handle[0] - person.x, person.z - handle[2]) - person.face);
      turnUpperBody(reaching, person.face, 0, clamp(Math.abs(back), 0, 0.75) * side, 0.5 * side);
    } else {
      turnUpperBody(reaching, person.face, -0.2, -0.3 * side, 0.2 * side);
    }

    const elbow = isPull ? [1, -0.6, 0] : [0.45, -1, 0];
    const size = person.size || 1;
    const shoulder = jointPlaces(pose.root, reaching.turns, size)[
      side > 0 ? LIMB.rightArm : LIMB.leftArm
    ];
    putHand(reaching, withinReach(shoulder, handle, ARM * size), size, person.face, side, elbow);
    pose.turns = allBetween(pose.turns, reaching.turns, ease(part));
  }
}

/** The same place, or if that is too far, one towards it at the same height. */
function withinReach([x, y, z], [toX, toY, toZ], arm) {
  const sideways = Math.sqrt(Math.max(0.01, arm * arm - (toY - y) ** 2));
  const distance = Math.hypot(toX - x, toZ - z);
  const part = Math.min(1, sideways / (distance || 1));
  return [x + (toX - x) * part, toY, z + (toZ - z) * part];
}

/** Bends everything above the hips forward and turns it to the right, the head a little further. */
function turnUpperBody(pose, face, bend, twist, headTwist) {
  const turnInWorld = (turn) => combine(combine(facing(face), turn), inverse(facing(face)));
  const body = turnInWorld(turnBy(bend, -twist));
  const head = turnInWorld(turnBy(-bend / 2, -headTwist));
  for (const name of UPPER_BODY) {
    const limb = LIMB[name];
    pose.turns[limb] = combine(body, pose.turns[limb]);
  }

  pose.turns[LIMB.head] = combine(head, pose.turns[LIMB.head]);
}

export { HandsOnDoors, turnUpperBody };
