// How people on foot react to cars. They make room for the player if they notice in time, see
// making-room.js. Whoever is hit tumbles (falling.js), lies
// still for a moment, gets up slowly and goes on, a little sore. The horn upsets them, and so does
// what the car does to others, see disbelief.js.
//
// Added to a person (see person.js):
//   notice, untilLook   how aware they are of the car, and seconds until they look again. "notice"
//                       fills up to 1, then they "saw" it, turn their head and need a moment to act
//                       ("react" seconds)
//   glance              how far the head is turned towards it
//   safeFor, scoldAgainIn    seconds until they can be hit, or complain about a close call, again
//   heardFor, hurryFor  seconds since a horn that they still look up, or hurry
//   angryFor, angerDelay, keptWalking   seconds they stay upset, until it shows, and that they
//                       walked on first
//   anger               0 to 1, how far the arms are up; "gestureKind" is what the hands say
//   timesAnnoyed, willShout, turnBackTo   how often so far, whether they shout, and which way they
//                       looked before

import { clamp, wrapAngle } from '../numbers.js';
import { Line } from '../traffic/line.js';
import { feelDismay, seeCrash, showDismay } from './disbelief.js';
import { stride } from './gait.js';
import { isOutOfReach } from './hanging-on.js';
import { feel, forget, makeRoom } from './making-room.js';
import { standing } from './standing.js';
import { placeOnLine, rejoin, walkBack } from './rally.js';
import { resumeRoutine, stepRoutine } from './routine.js';
import { turnTowards } from './walking.js';

const LOOK_TIME = 0.06; // seconds between two looks
const PERSON_MASS = 70;
const AT_THE_EDGE = -0.12; // of their view, compare "facing" below

/** One step of time for everybody on foot. */
function stepPeople(traffic, dt, run) {
  const { city } = traffic;
  const rollingCars = city.loose ? city.obstacles.filter((obstacle) => obstacle.body?.awake) : [];
  for (const person of traffic.people) {
    if (!person.rail) {
      stepSomebody(traffic, person, dt, run, rollingCars); // the others: see railway.js
    }
  }
}

function stepSomebody(traffic, person, dt, run, rollingCars = []) {
  const { errands } = traffic;
  person.clock += dt;
  const player = traffic.carNear(person);
  if (person.floor != null) {
    // indoors, or up on a scaffold
    person.glance = 0;
    if (person.plan) {
      errands.step(person, dt, player);
    }
  } else if (person.mount > 0) {
    errands.step(person, dt, player);
  } else {
    stepPerson(traffic, person, dt, player, run, rollingCars);
  }
}

function stepPerson(traffic, person, dt, player, run, rollingCars) {
  const at = whereFrom(player, person);
  const isUpright = !person.doll || person.doll.isOnFeet;
  if (isUpright && !isOutOfReach(person)) {
    hitByPlayer(traffic, person, player, at);
    hitByRollingCars(traffic, person, rollingCars);
  }

  person.safeFor = Math.max(0, (person.safeFor || 0) - dt);
  if (person.doll) {
    tumble(traffic, person, dt, player);
    return;
  }

  watchCar(traffic, person, dt, player, at);
  feel(traffic, person, dt, player);
  if (person.doll) {
    person.dismay = null;
    return; // fell over with fright
  }

  complainAboutCloseCall(traffic, person, dt, at);
  feelDismay(traffic, person, dt, player);
  const isBusyWithCar =
    makeRoom(traffic, person, dt) ||
    showAnger(traffic, person, dt, player) ||
    showDismay(traffic, person, dt);
  if (!isBusyWithCar) {
    carryOn(traffic, person, dt, player, run, at);
  }
}

/** Where somebody is, seen from the player's car. */
function whereFrom(player, person) {
  const { length, width, bodyBack = 0 } = player.spec;
  const sin = Math.sin(player.heading);
  const cos = Math.cos(player.heading);
  const apartX = person.x - player.position[0] + sin * bodyBack;
  const apartZ = person.z - player.position[2] - cos * bodyBack;
  const ahead = apartX * sin - apartZ * cos;
  const right = apartX * cos + apartZ * sin;
  const direction = Math.sign(player.speed) || 1;
  const inFront = ahead * direction - length / 2; // of the bumper that comes towards them
  return {
    sin,
    cos,
    apartX,
    apartZ,
    ahead,
    right,
    direction,
    inFront,
    halfWidth: width / 2,
    length,
    speed: Math.abs(player.speed),
  };
}

// ---------- hit

/** They did not get away in time. */
function hitByPlayer(traffic, person, player, at) {
  const { velocity, angularVelocity } = player;
  const speed = Math.hypot(velocity[0], velocity[2]);
  const isHit =
    traffic.city.loose &&
    speed > 1.4 &&
    !(person.safeFor > 0) &&
    at.inFront < 0.16 &&
    at.inFront > -at.length - 0.16 &&
    Math.abs(at.right) < at.halfWidth + 0.14;
  if (!isHit) {
    return;
  }

  const loss = (PERSON_MASS / (player.spec.mass + PERSON_MASS)) * 0.8;
  knockDown(traffic, person, [velocity[0], velocity[2]], undefined, player === traffic.rival);
  seeCrash(traffic, player, person);
  velocity[0] *= 1 - loss;
  velocity[2] *= 1 - loss;
  angularVelocity[0] += at.cos * speed * 0.02 * at.direction;
  angularVelocity[2] += at.sin * speed * 0.02 * at.direction;
  person.safeFor = 1;
}

/** Cars that were pushed into them. */
function hitByRollingCars(traffic, person, rollingCars) {
  for (const { a, body, hx, hz, x, z } of rollingCars) {
    const apartX = person.x - x;
    const apartZ = person.z - z;
    const canHit =
      body?.awake &&
      !(person.safeFor > 0) &&
      Math.abs(apartX) < 3 &&
      Math.abs(apartZ) < 3 &&
      Math.hypot(body.vx, body.vz) > 1.4;
    if (!canHit) {
      continue;
    }

    const sin = Math.sin(a);
    const cos = Math.cos(a);
    if (
      Math.abs(apartX * cos + apartZ * sin) < hx + 0.15 &&
      Math.abs(apartX * sin - apartZ * cos) < hz + 0.15
    ) {
      knockDown(traffic, person, [body.vx, body.vz]);
      person.safeFor = 1;
    }
  }
}

/**
 * Hit by something that moves at "push" [x, z]. "pose" is how they were, if not standing. What the
 * other player does in a match ("isByRival") is not counted here.
 */
function knockDown(traffic, person, push, pose, isByRival = false) {
  const { loose } = traffic.city;
  forget(person);
  person.dismay = null;
  if (!person.struck) {
    person.struck = true;
    traffic.struck += isByRival ? 0 : 1;
  }

  if (person.doll) {
    person.doll.fall(push);
  } else if (loose) {
    const before = pose || standing(person, traffic.city);
    person.doll = loose.knock(person, before, push, traffic.diceFor(person));
  }

  const distance = (other) => Math.hypot(other.x - person.x, other.z - person.z);
  const [witness] = traffic.people
    .filter((other) => other !== person && !other.doll && distance(other) < 16)
    .sort((a, b) => distance(a) - distance(b));
  if (witness) {
    traffic.yell(witness, witness.look, 'shock', 0.5 + traffic.diceFor(person)() * 0.4);
  }

  const { x, z } = person;
  traffic.events.push({ type: 'struck', speed: Math.hypot(...push), isByRival, x, z });
}

function tumble(traffic, person, dt, player) {
  const { doll } = person;
  doll.step(dt, player);
  person.x = doll.pose.root[0];
  person.z = doll.pose.root[2];
  person.state = 'down';
  person.pace = 0;
  if (doll.phase === 'done') {
    doll.removeBodies();
    person.doll = null;
    person.sore = 1;
    person.phase = 0;
    resume(traffic, person);
  }
}

/** Back on their feet: on to where they were going, slower than before. */
function resume(traffic, person) {
  person.vx = person.vz = 0;
  if (person.rally) {
    walkBack(person);
    return;
  }

  if (person.routine) {
    resumeRoutine(person);
    return;
  }

  if (person.plan) {
    traffic.errands.again(person);
    return;
  }

  if (!person.line) {
    person.state = 'stay';
    person.pose = '';
    return;
  }

  const { points } = person.line;
  const goal = person.direction > 0 ? points.at(-1) : points[0];
  person.line = new Line([[person.x, person.z], goal]);
  person.along = 0;
  person.direction = 1;
  person.once = true;
  person.state = person.line.len > 0.3 ? 'walk' : 'stay';
}

// ---------- noticing the car

/**
 * Do they know the car is coming? They see it in front and, more slowly, at the edge of view, and
 * hear it. Behind their back they don't notice it, however loud it is: only the horn turns them
 * round.
 */
function watchCar(traffic, person, dt, player, { apartX, apartZ, speed }) {
  const distance = Math.hypot(apartX, apartZ);
  const aheadOfThem = -apartX * Math.sin(person.face) + apartZ * Math.cos(person.face);
  person.untilLook = (person.untilLook ?? 0) - dt;
  if (person.untilLook <= 0) {
    person.untilLook = LOOK_TIME;
    const isBeside = { distance, speed, facing: aheadOfThem / (distance || 1) };
    const attention =
      howWellSeen(traffic.city, person, { apartX, apartZ, ...isBeside }) +
      howWellHeard(traffic.city, person, player, isBeside);
    person.notice = attention
      ? Math.min(1.6, (person.notice || 0) + attention * LOOK_TIME)
      : Math.max(0, (person.notice || 0) - 0.03);
  }

  if (!person.saw && person.notice >= 1) {
    person.saw = true;
    const delay = 0.14 + traffic.diceFor(person)() * 0.2;
    person.react = (delay + (person.pose === 'sit' ? 0.35 : 0)) / person.quick;
  } else if (person.saw && person.notice < 0.4) {
    person.saw = false;
  }

  if (person.react > 0) {
    person.react -= dt;
  }

  const looksAtIt = (person.saw && speed > 0.5 && distance < 16) || person.heardFor > 0;
  const towards = Math.atan2(-apartX, apartZ);
  const goal = looksAtIt ? clamp(-wrapAngle(towards - person.face), -1.15, 1.15) : 0;
  const glance = person.glance || 0;
  person.glance = glance + (goal - glance) * Math.min(1, dt * 8);
}

/** "facing": 1 when they look straight at the car, -1 when it is behind them. */
function howWellSeen(city, person, { apartX, apartZ, distance, facing, speed }) {
  const sight = { Fog: 15, Snow: 24, Rain: 28 }[city.weather] || 38;
  const isHidden = [0.25, 0.5, 0.75].some((part) =>
    city.inside(person.x - apartX * part, person.z - apartZ * part),
  );
  if (distance >= sight || speed <= 0.5 || facing <= AT_THE_EDGE || isHidden) {
    return 0;
  }

  const view = facing > 0.5 ? 3.4 : 1.5;
  return view * clamp(speed / 4, 0.5, 1.3) * (1 - (0.6 * distance) / sight);
}

function howWellHeard(city, person, player, { distance, facing, speed }) {
  const sight = { Fog: 15, Snow: 24, Rain: 28 }[city.weather] || 38;
  if (distance >= sight || speed <= 0.5 || facing <= AT_THE_EDGE) {
    return 0;
  }

  const engine = player.spec.engine.electric ? 0.1 : 0.3 + 0.5 * player.throttle;
  const squeals = player.wheels.some((wheel) => wheel.slip > 2 && wheel.load > 200);
  const loud = engine + Math.min(0.6, speed * 0.03) + (squeals ? 0.6 : 0);
  const reach = (5 + 11 * loud) * (city.weather === 'Rain' ? 0.65 : 1);
  return distance < reach ? 4 * person.wits * (1 - distance / reach) : 0;
}

// ---------- close calls

/** Too fast or too close past people. */
function complainAboutCloseCall(traffic, person, dt, at) {
  const { ahead, halfWidth, length, right, speed } = at;
  person.scoldAgainIn = Math.max(0, (person.scoldAgainIn || 0) - dt);
  if (person.scoldAgainIn) {
    return;
  }

  const gap = Math.hypot(
    Math.max(0, Math.abs(right) - halfWidth),
    Math.max(0, Math.abs(ahead) - length / 2),
  );
  if ((speed > 9 && gap < 3.5) || (speed > 3 && gap < 0.9)) {
    person.scoldAgainIn = 9;
    const chance = traffic.diceFor(person, traffic.chance);
    if (chance() < 0.65) {
      traffic.yell(person, person.look, 'near', 0.12 + chance() * 0.25);
    }
  }
}

function turnFace(person, goal, part) {
  person.face += wrapAngle(goal - person.face) * Math.min(1, part);
}

/** The feet go as fast as the body does. */
function moveFeet(person, dt) {
  person.step = person.pace;
  person.phase += (person.pace * dt * 2 * Math.PI) / stride(person.pace, person.size);
}

// ---------- the horn

/**
 * Upset by the horn: stop, face the car, let the hands speak. True while nothing else is on their
 * mind.
 */
function showAnger(traffic, person, dt, player) {
  const { errands } = traffic;
  person.heardFor = Math.max(0, (person.heardFor || 0) - dt);
  person.hurryFor = Math.max(0, (person.hurryFor || 0) - dt);
  if (!(person.angryFor > 0) && !person.anger) {
    return false;
  }

  if (person.angerDelay > 0) {
    person.angerDelay -= dt;
    return false;
  }

  if (
    !person.anger &&
    person.pace > 0.2 &&
    person.keptWalking < 3.5 &&
    errands.map.isRoad(person.x, person.z)
  ) {
    person.keptWalking += dt; // off the road first
    return false;
  }

  if (!hasHandsFree(person)) {
    person.angryFor = person.anger = 0;
    return false;
  }

  if (person.willShout) {
    person.willShout = false;
    traffic.later.push({
      time: traffic.time + 0.15,
      at: person,
      look: person.look,
      mood: 'angry',
      voices: 'drivers',
      soft: person.timesAnnoyed > 2 ? 1 : 0.7,
    });
  }

  person.angryFor -= dt;
  const change = person.angryFor > 0.3 ? dt * 4.5 : -dt * 3;
  person.anger = clamp((person.anger || 0) + change, 0, 1);
  if (person.angryFor <= 0 && !person.anger) {
    person.angryFor = 0;
    return false;
  }

  if (person.pose === 'sit') {
    return false; // stays seated, only the arms move
  }

  faceCar(traffic, person, dt, player);
  return true;
}

function hasHandsFree(person) {
  const { plan } = person;
  if (['trowel', 'dig', 'lean', 'write', 'place'].includes(person.act)) {
    return false;
  }

  const stays = person.state === 'stay';
  if (person.pose === 'sit') {
    return stays || plan?.stage === 'sits'; // not while sitting down or getting up
  }

  const canStop =
    !plan || plan.phase !== 'do' || ['window', 'fountain', 'beat'].includes(plan.place?.type);
  return stays || (person.state === 'walk' && canStop);
}

function faceCar(traffic, person, dt, player) {
  const { city } = traffic;
  const stays = person.state === 'stay';
  if (stays) {
    person.turnBackTo ??= person.face;
  }

  const [playerX, , playerZ] = player.position;
  const goal =
    person.angryFor > 0.3 || !stays
      ? Math.atan2(playerX - person.x, person.z - playerZ)
      : person.turnBackTo;
  person.turnRate ??= 0;
  turnTowards(person, goal, dt, 5);
  person.pace = Math.max(0, person.pace - 3.2 * dt);
  const step = person.step || 0;
  const feet = Math.max(person.pace, Math.min(0.42, Math.abs(person.turnRate) * 0.2));
  person.step = step + (feet - step) * Math.min(1, dt * 10);
  person.phase += (person.step * dt * 2 * Math.PI) / stride(person.step, person.size);
  person.vx = Math.sin(person.face) * person.pace;
  person.vz = -Math.cos(person.face) * person.pace;
  const x = person.x + person.vx * dt;
  const z = person.z + person.vz * dt;
  if (!city.inside(x + person.vx * 0.12, z + person.vz * 0.12)) {
    person.x = x;
    person.z = z;
  }
}

// ---------- nothing special

/** On with what they were doing. */
function carryOn(traffic, person, dt, player, run, at) {
  const { errands } = traffic;
  if (person.state === 'stay') {
    if (person.turnBackTo !== undefined && turnTowards(person, person.turnBackTo, dt, 2.5) < 0.03) {
      person.turnBackTo = undefined;
    }

    if (person.routine && person.turnBackTo === undefined) {
      stepRoutine(person, dt);
    }

    return;
  }

  if (person.plan && person.state !== 'wait') {
    errands.step(person, dt, player);
    return;
  }

  if (person.state === 'wait') {
    // "when": they set off once the player is this close to a spot
    const [x, z, near] = person.when;
    if (run.go && Math.hypot(player.position[0] - x, player.position[2] - z) < near) {
      person.state = 'walk';
    }

    if (person.plan || person.state === 'wait') {
      return;
    }
  }

  if (person.rest > 0) {
    person.rest -= dt;
    person.pace = 0;
    return;
  }

  walkOnLine(traffic, person, dt, at);
}

function walkOnLine(traffic, person, dt, { halfWidth, inFront, right }) {
  const { city, rally } = traffic;
  if (person.sore) {
    person.sore = Math.max(0, person.sore - dt * 0.05);
  }

  const wouldWalkIntoCar =
    (!city.loose || person.saw) &&
    !person.once &&
    inFront > 0 &&
    inFront < 2.5 &&
    Math.abs(right) < halfWidth + 0.5;
  person.pace = wouldWalkIntoCar ? 0 : person.speed * (1 - 0.45 * (person.sore || 0));
  const isInRing = person.ring && person.line === person.ring;
  if (isInRing && rally.isBehindSomeone(person)) {
    person.pace *= 0.45;
  }

  person.along += person.pace * person.direction * dt;
  moveFeet(person, dt);
  if (person.rally) {
    if (person.rejoinAt !== undefined && person.along >= person.line.len) {
      rejoin(person);
      return;
    }

    const faceBefore = person.face;
    placeOnLine(person);
    const goal = person.face;
    person.face = faceBefore;
    turnFace(person, goal, dt * 4);
    return;
  }

  if (person.along >= person.line.len || person.along <= 0) {
    person.along = clamp(person.along, 0, person.line.len);
    if (person.once) {
      person.state = 'stay';
      person.pace = 0;
    } else {
      person.direction = -person.direction;
      person.rest = 1 + traffic.diceFor(person)() * 3;
    }
  }

  placeOnLine(person);
}

export { knockDown, resume, stepPeople, stepSomebody };
