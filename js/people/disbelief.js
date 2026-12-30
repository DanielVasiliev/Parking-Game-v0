// People who see the player drive into something or somebody. Those near by walk away and keep
// looking back at the car. Whoever is ten metres off, or gets there, turns to it and lets the hands
// speak: they point at it, hold their head, or ask with both hands what that driver is thinking.
// Then everybody goes back to what they were doing.
//
// No graphics: the gestures are in disbelief-poses.js. While the car is about to hit them, or right
// after a honk, making-room.js and anger come first.
//
// Added to a person as person.dismay:
//   delay          seconds until it sinks in
//   time           seconds of gestures that are left
//   patience       seconds until they have had enough, whatever happens
//   at             where the car is [x, z]
//   gesture, gestureFor   one of GESTURES, and for how many seconds
//   arms, twist    how far the arms are up (0 to 1), and the chest is turned to the car (radians)
//   isLeaving, way, untilWay   walks away, in the direction [x, z]; seconds until they choose anew
//   stuckFor       seconds that somebody has been in their way
//   shoulder       which one they look back over: 1 or -1
//   isCrossing, onRoadFor   first they walk on to get off the road, and for how many seconds
//   trail, homeFace   the way back for those who have a place of their own, and where they looked
//   isGoingHome    they are on it

import { clamp, wrapAngle } from '../numbers.js';
import { canStepBack, forget, isBlocked, stepTowards } from './making-room.js';
import { turnTowards } from './walking.js';

const FAR_ENOUGH = 10; // metres from the car: here they stop and make gestures
const STEP_MORE = 1; // metres farther, so that they don't stop and start again
const SEES = 32; // metres
const HEARS = 14; // metres: a crash this near turns every head
const EDGE_OF_VIEW = -0.12; // 1 is straight ahead of them, -1 behind
const HARD_HIT = 1; // metres per second: a softer touch of a wall or a car is no news
const LIGHT_THING = 0.5; // the same for a chair or a flower pot
const ROLLING = 0.4; // metres per second: a car that stands still is not to blame
const NEXT_CRASH = 0.7; // seconds: grinding along a wall is one crash

const GESTURES = ['point', 'head', 'temples'];
const GESTURE_LASTS = { point: 1.9, head: 2.1, temples: 2.4 }; // seconds
const GESTURES_LAST = 6.4; // seconds: once through all of them
const PATIENCE = 17; // seconds
const WAY_HOME = 25; // seconds they try to get back to their place
const OFF_THE_ROAD = 3.5; // seconds

const WALK_OFF = 1.35; // metres per second
const SIDEWAYS = 0.75; // radians between the way they walk and the way the body faces
const NECK = 1.15; // radians the head can turn, see watchCar in reactions.js
const BACK = 0.7; // and the chest
const LOOK_FOR_WAY = 0.5; // seconds
const CLEAR_WAY = 3.5; // metres
const STUCK = 1.2; // seconds
const WORTH_GOING = 0.7; // metres farther from the car
const TURNS = [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2]; // radians from straight away from the car
const TRAIL_STEP = 0.8; // metres

const approach = (value, goal, step) => value + clamp(goal - value, -step, step);

// ---------- something happens

/** In each step of time: has the player just run into something? People who are hit: seeCrash. */
function watchForCrashes(traffic, player) {
  const before = traffic.playersPace ?? 0;
  traffic.playersPace = Math.abs(player.speed);
  const { hits = [] } = player;
  const seen = Math.min(traffic.hitsSeen ?? 0, hits.length);
  traffic.hitsSeen = hits.length;
  if (before < ROLLING || seen === hits.length) {
    return;
  }

  const isBad = ({ obstacle, speed }) => speed > (obstacle?.mass ? LIGHT_THING : HARD_HIT);
  const hit = hits.slice(seen).find(isBad);
  if (hit && traffic.time > (traffic.nextCrashAt ?? 0)) {
    traffic.nextCrashAt = traffic.time + NEXT_CRASH;
    seeCrash(traffic, player);
  }
}

/** Everybody who sees what this car has just done. "victim" is somebody it hit. */
function seeCrash(traffic, car, victim = null) {
  if (!traffic.areCrashesMinded) {
    return;
  }

  for (const person of traffic.people) {
    if (person !== victim && canReact(person) && witnesses(traffic.city, person, car)) {
      startDismay(traffic, person, car);
    }
  }
}

function canReact(person) {
  return (
    !person.rail &&
    !person.doll &&
    !person.away &&
    !person.wary?.hang &&
    person.floor == null &&
    !(person.mount > 0) &&
    ['stay', 'walk'].includes(person.state)
  );
}

function witnesses(city, person, { position }) {
  const apartX = position[0] - person.x;
  const apartZ = position[2] - person.z;
  const distance = Math.hypot(apartX, apartZ);
  if (distance > SEES) {
    return false;
  }

  const ahead = (apartX * Math.sin(person.face) - apartZ * Math.cos(person.face)) / (distance || 1);
  if (distance > HEARS && ahead < EDGE_OF_VIEW) {
    return false;
  }

  // No house in between. The last bit is left out: the car may touch a wall.
  for (let metres = 0.7; metres < distance - 1.5; metres += 0.7) {
    const part = metres / distance;
    if (city.inside(person.x + apartX * part, person.z + apartZ * part)) {
      return false;
    }
  }

  return true;
}

function startDismay(traffic, person, { position }) {
  const chance = traffic.diceFor(person, traffic.dismayChance);
  const [delay, first] = [chance(), chance()];
  if (person.dismay) {
    Object.assign(person.dismay, { time: GESTURES_LAST, patience: PATIENCE, isGoingHome: false });
    return;
  }

  const hasOwnPlace = person.state === 'stay' && !person.plan;
  const home = person.wary?.home ?? [person.x, person.z, person.turnBackTo ?? person.face];
  person.dismay = {
    delay: 0.25 + delay * 0.6,
    time: GESTURES_LAST,
    patience: PATIENCE,
    at: [position[0], position[2]],
    gesture: GESTURES[Math.floor(first * GESTURES.length)],
    gestureFor: 0,
    arms: 0,
    twist: 0,
    onRoadFor: 0,
    trail: [hasOwnPlace ? home.slice(0, 2) : [person.x, person.z]],
    homeFace: hasOwnPlace ? home[2] : undefined,
  };
}

// ---------- each step of time

/** Time, arms and eyes. Goes on also while something else moves the person. */
function feelDismay(traffic, person, dt, player) {
  const { dismay } = person;
  if (!dismay) {
    return;
  }

  if (dismay.delay > 0) {
    dismay.delay -= dt;
    return;
  }

  if (person.wary?.isGoingHome) {
    forget(person); // the way home is ours now
  }

  if (person.angryFor > 0.3 && !person.wary && !(dismay.arms > 0)) {
    person.angryFor = 0.3; // forgets about the horn
  }

  const { position } = player;
  dismay.at = [position[0], position[2]];
  const distance = Math.hypot(position[0] - person.x, position[2] - person.z);
  dismay.patience -= dt;
  const isOver = dismay.time <= 0 || dismay.patience <= 0 || distance > SEES * 1.3;
  if (isOver && !dismay.isGoingHome) {
    dismay.time = 0;
    dismay.isLeaving = false;
  }

  if (dismay.time > 0) {
    person.heardFor = Math.max(person.heardFor || 0, 0.3); // keeps the eyes on the car
    person.peek = 0;
    decideToLeave(traffic, person, dt, distance);
  }

  const isStaying = dismay.time > 0 && !dismay.isLeaving;
  dismay.isCrossing = isStaying && isStillCrossing(traffic, person, dt);
  const canSpeak = areHandsFree(person);
  const isSpeaking = isStaying && canSpeak && !dismay.isCrossing && !person.wary && !person.anger;
  if (isSpeaking) {
    speakWithHands(dismay, dt);
  } else if (isStaying && !canSpeak) {
    dismay.time -= dt; // they only look
  }

  dismay.arms = approach(dismay.arms, isSpeaking ? 1 : 0, dt * 3.4);
  const toCar = wrapAngle(bearingOf(person) - person.face);
  const beyondNeck = Math.sign(toCar) * clamp(Math.abs(toCar) - NECK, 0, BACK);
  const isTwisted = dismay.isLeaving && !person.wary;
  dismay.twist = approach(dismay.twist, isTwisted ? -beyondNeck : 0, dt * 2);
}

const bearingOf = ({ dismay, x, z }) => Math.atan2(dismay.at[0] - x, z - dismay.at[1]);

/** Nearer than ten metres they would rather be somewhere else, if there is a way. */
function decideToLeave(traffic, person, dt, distance) {
  const { dismay } = person;
  const isNear = distance < FAR_ENOUGH + (dismay.isLeaving ? STEP_MORE : 0);
  dismay.untilWay = (dismay.untilWay ?? 0) - dt;
  const isStuck = dismay.isLeaving && person.pace < 0.2;
  dismay.stuckFor = isStuck ? (dismay.stuckFor ?? 0) + dt : 0;
  if (dismay.stuckFor > STUCK) {
    dismay.untilWay = GESTURES_LAST; // no use: then they say what they think from here
    dismay.isLeaving = false;
  }

  if (!isNear || !canWalkOff(person)) {
    dismay.isLeaving = false;
    return;
  }

  if (dismay.untilWay <= 0 && !person.wary) {
    dismay.untilWay = LOOK_FOR_WAY;
    dismay.way = findWayOff(traffic, person);
    dismay.isLeaving = !!dismay.way;
  }
}

const canWalkOff = (person) =>
  canStepBack(person) && (person.plan?.phase !== 'do' || person.plan.place.type === 'window');

/** The direction [x, z] that takes them farthest from the car, or null when they are hemmed in. */
function findWayOff(traffic, person) {
  const { dismay, x, z } = person;
  const { map } = traffic.errands;
  const awayFromCar = bearingOf(person) + Math.PI;
  let best = null;
  let most = WORTH_GOING;
  for (const turn of TURNS) {
    const heading = awayFromCar + turn;
    const way = [Math.sin(heading), -Math.cos(heading)];
    let metres = 0;
    while (
      metres < CLEAR_WAY &&
      !isTaken(traffic, person, x + way[0] * (metres + 0.35), z + way[1] * (metres + 0.35))
    ) {
      metres += 0.35;
    }

    const goesOn = dismay.way ? way[0] * dismay.way[0] + way[1] * dismay.way[1] : 0;
    const isOnRoad = map.isRoad(x + way[0] * metres * 0.6, z + way[1] * metres * 0.6);
    const worth = Math.cos(turn) * metres - (isOnRoad ? 0.8 : 0) + goesOn;
    if (metres > 0.6 && worth > most) {
      most = worth;
      best = way;
    }
  }

  return best;
}

/** By a wall, a thing, or somebody else who is not walking off too. */
function isTaken(traffic, person, x, z) {
  return (
    isBlocked(traffic, x, z) ||
    traffic.people.some(
      (other) =>
        other !== person &&
        Math.abs(other.x - x) < 0.5 &&
        Math.abs(other.z - z) < 0.5 &&
        other.floor == null &&
        !(other.dismay?.isLeaving && other.pace > 0.5),
    )
  );
}

/** Whoever is crossing the road goes on for a moment instead of stopping there. */
function isStillCrossing(traffic, person, dt) {
  const { dismay, plan, state, x, z } = person;
  if (state !== 'walk' || plan?.phase !== 'go' || dismay.arms > 0) {
    return false;
  }

  if (dismay.onRoadFor > OFF_THE_ROAD || !traffic.errands.map.isRoad(x, z)) {
    return false;
  }

  dismay.onRoadFor += dt;
  return true;
}

function speakWithHands(dismay, dt) {
  dismay.time -= dt;
  dismay.gestureFor += dt;
  if (dismay.gestureFor > GESTURE_LASTS[dismay.gesture] && dismay.time > 1) {
    dismay.gesture = GESTURES[(GESTURES.indexOf(dismay.gesture) + 1) % GESTURES.length];
    dismay.gestureFor = 0;
  }
}

/** Not with a poster, a shovel or a pen in them. */
const canUseHands = ({ act, holds }) =>
  !holds && !['trowel', 'dig', 'lean', 'write', 'place', 'door'].includes(act);

function areHandsFree(person) {
  if (!canUseHands(person)) {
    return false;
  }

  const isSitting = person.pose === 'sit' && (person.state === 'stay' || person.sit >= 1);
  return isSitting || canStepBack(person);
}

/** Moves and turns the person. True while it does, then nothing else should. */
function showDismay(traffic, person, dt) {
  const { dismay } = person;
  if (!dismay || dismay.delay > 0) {
    return false;
  }

  if (!canStepBack(person) || person.wary) {
    return leaveAsTheyAre(person);
  }

  person.turnRate ??= 0;
  if (dismay.isGoingHome) {
    walkHome(traffic, person, dt);
    return true;
  }

  if (dismay.time <= 0) {
    return calmDown(traffic, person, dt);
  }

  if (dismay.isLeaving) {
    walkOff(traffic, person, dt);
    return true;
  }

  if (dismay.isCrossing) {
    return false;
  }

  turnTowards(person, bearingOf(person), dt, 4);
  stepTowards(traffic, person, dt, null, 0, dismay);
  return true;
}

/** Somebody on a chair, or busy: only the arms and the head took part. */
function leaveAsTheyAre(person) {
  const { arms, time, twist } = person.dismay;
  if (time <= 0 && !arms && !twist && !person.wary) {
    person.dismay = null;
  }

  return false;
}

/** The body half turned back to the car; chest and head do the rest. */
function walkOff(traffic, person, dt) {
  const { dismay } = person;
  const [x, z] = dismay.way;
  const heading = Math.atan2(x, -z);
  const toCar = wrapAngle(bearingOf(person) - heading);
  if (!dismay.shoulder || Math.abs(toCar) < 2.4) {
    dismay.shoulder = Math.sign(toCar) || 1;
  }

  const half = Math.min(SIDEWAYS, Math.abs(toCar));
  const isTurning = turnTowards(person, heading + dismay.shoulder * half, dt, 4) > 1.2;
  const speed = WALK_OFF * person.quick * (1 - 0.45 * (person.sore || 0));
  stepTowards(traffic, person, dt, dismay.way, isTurning ? 0.35 : speed, dismay);
  const [lastX, lastZ] = dismay.trail.at(-1);
  if (Math.hypot(person.x - lastX, person.z - lastZ) > TRAIL_STEP && dismay.trail.length < 60) {
    dismay.trail.push([person.x, person.z]);
  }
}

/** Arms down, then back to normal. */
function calmDown(traffic, person, dt) {
  const { dismay } = person;
  stepTowards(traffic, person, dt, null, 0, dismay);
  person.turnRate *= 1 - Math.min(1, dt * 6);
  if (dismay.arms || dismay.twist || person.pace > 0.05) {
    return true;
  }

  person.drift = 0;
  const { homeFace, trail } = dismay;
  const [startX, startZ] = trail[0];
  const hasMoved = Math.hypot(startX - person.x, startZ - person.z) > 0.15;
  if (homeFace !== undefined) {
    dismay.isGoingHome = hasMoved;
    dismay.patience = WAY_HOME;
    if (!hasMoved) {
      endAtHome(person);
    }

    return true;
  }

  person.dismay = null;
  if (hasMoved && person.plan) {
    goOnWithErrand(traffic.errands, person);
  }

  return true;
}

function goOnWithErrand(errands, person) {
  const { phase } = person.plan;
  if (phase === 'do') {
    errands.finish(person);
  } else if (phase === 'go' || phase === 'plan') {
    errands.planAgain(person);
  }
}

/** Back along their own trail. */
function walkHome(traffic, person, dt) {
  const { dismay } = person;
  const { trail } = dismay;
  const [x, z] = trail.at(-1);
  const apartX = x - person.x;
  const apartZ = z - person.z;
  const distance = Math.hypot(apartX, apartZ);
  const isLast = trail.length === 1;
  if (distance < (isLast ? 0.08 : 0.5)) {
    if (isLast) {
      endAtHome(person);
    } else {
      trail.pop();
    }

    return;
  }

  if (dismay.patience <= 0) {
    endAtHome(person); // something stands in the way: this is as good a place
    return;
  }

  const off = turnTowards(person, Math.atan2(apartX, -apartZ), dt, 3);
  const speed = isLast ? Math.min(1.1, 0.25 + distance) : 1.1;
  const way = off > 1 ? null : [apartX / distance, apartZ / distance];
  stepTowards(traffic, person, dt, way, speed, dismay);
}

function endAtHome(person) {
  person.turnBackTo = person.dismay.homeFace; // see carryOn in reactions.js
  person.dismay = null;
  person.drift = person.pace = person.step = 0;
}

export { GESTURES, feelDismay, seeCrash, showDismay, watchForCrashes };
