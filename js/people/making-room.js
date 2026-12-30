// What people do when the player's car comes near. They look at it, turning the body first if they
// are facing the other way, lean away and back off towards a wall: the closer the car, the farther,
// until they stand flat against it. The horn makes them do so earlier.
//
// When the car is about to hit them, a hand's width or two away, fear takes over: they curl up
// sideways with a knee to the chest and the hands on the face, spread their arms and grab the wall,
// or put both hands on the heart. One in ten falls over backwards. Just before that, some of those
// who have a barred window close by hang on to it, see hanging-on.js.
//
// Whoever has their back to the car knows nothing of all this until the driver honks: see "watchCar"
// in reactions.js. No graphics: the poses are in fright.js.

import { clamp, wrapAngle } from '../numbers.js';
import { stride } from './gait.js';
import { considerBars, hangOn } from './hanging-on.js';
import { standing } from './standing.js';
import { turnTowards } from './walking.js';

const LASTS = 3.2; // seconds a person stays wary after a honk, longer while the car comes closer
const EARSHOT = 17; // metres: farther away they only look up
const NECK = 1.15; // radians the head can turn
const ROOM = 1.5; // metres from the side of the car at which people start to back off
const ROOM_AT_MOST = 3.2; // metres from the car at which nobody goes on backing off
const NOTICED = 3.4; // seconds before the car is here: without the horn they start then
const FAR = 7; // metres to the car: this far off they stay where they are
const NEAR = 2; // and this near they are at the wall
const WALL_FAR = 5; // metres to a wall that is worth backing off to
const ABOUT_TO_HIT = 0.3; // metres between car and person
const BODY = 0.16; // metres from the middle of a person to where the car touches them
const TOO_LATE = 0.45; // seconds: a fast car frightens them that long before it is so close
const STEP_BACK = 1.15; // metres per second
const HURRY_BACK = 2.4;
const STEP_LENGTH = 0.6; // of a normal step, when walking backwards or sideways
const WALL_NEAR = 1.3; // metres to a wall at one's back
const FLAT = 0.17; // metres from the wall to the middle of a flattened body
const FALLS = 0.1; // share of the frightened who fall over
const CLUTCH = 0.55; // seconds they hold their chest before that
const BUSY = ['trowel', 'dig', 'lean', 'write', 'place', 'post', 'door'];

const approach = (value, goal, step) => value + clamp(goal - value, -step, step);

/** Chance of its own, so that a honk changes nothing for people who did not hear it. */
function chance(traffic, person) {
  if (person.luck) {
    return traffic.diceFor(person)(); // in an online match
  }

  traffic.nerves = ((traffic.nerves ?? 7919) * 16807) % 2147483647;
  return traffic.nerves / 2147483647;
}

/** The horn sounds. "distance" is how far the person is from the car, "ahead" how far in front. */
function hearHorn(person, distance, ahead) {
  if (distance > EARSHOT || ahead < -3) {
    return;
  }

  alarm(person, LASTS);
  person.wary.hasHeard = true;
}

/** From now on the car is on their mind, for at least that many seconds. */
function alarm(person, seconds) {
  person.wary ??= {
    lean: 0,
    fear: 0,
    flat: 0, // from 0 to 1: how much they stand like somebody with a wall at their back
    away: [0, 0],
    home: [person.x, person.z, person.face],
  };
  person.wary.time = Math.max(person.wary.time ?? 0, seconds);
  person.wary.isGoingHome = false;
}

/** Where the car is, as this person sees it. */
function look(person, player) {
  const { spec, heading, speed } = player;
  const sin = Math.sin(heading);
  const cos = Math.cos(heading);
  const back = spec.bodyBack || 0; // of the middle of the body, behind the centre of gravity
  const x = person.x - player.position[0] + sin * back;
  const z = person.z - player.position[2] - cos * back;
  const direction = Math.sign(speed) || 1;
  const along = x * sin - z * cos;
  const side = x * cos + z * sin;
  const front = along * direction - spec.length / 2; // metres from the bumper that comes closer
  const beside = Math.abs(side) - spec.width / 2;
  const pace = Math.abs(speed);
  return {
    sin,
    cos,
    direction,
    side,
    front,
    beside,
    pace,
    gap: Math.hypot(Math.max(0, beside), Math.max(0, Math.abs(along) - spec.length / 2)),
    secondsLeft: Math.max(0, front) / Math.max(0.1, pace),
    isPast: front < -spec.length - 0.4,
    bearing: Math.atan2(player.position[0] - person.x, person.z - player.position[2]),
  };
}

const isInView = (person, car) => Math.abs(wrapAngle(car.bearing - person.face)) < 1.7;

const isComing = (car) => car.pace > 0.5 && !car.isPast && car.front < 15;

/** Would it pass so near that they had better make room? */
const isTight = (car) =>
  isComing(car) && car.beside < ROOM && (car.secondsLeft < NOTICED || car.gap < 3);

/** Walkers who move over by themselves, see walking.js, are left to it while there is time. */
const isMovingOver = ({ plan, wary }, car) =>
  plan?.phase === 'go' && plan.movesOver && !wary && car.secondsLeft > 1.6 && car.gap > 4;

const isAboutToHit = (car) =>
  car.pace > 0.3 &&
  !car.isPast &&
  car.beside < ABOUT_TO_HIT + BODY &&
  (car.gap < ABOUT_TO_HIT + BODY || car.secondsLeft < TOO_LATE);

/** Is there a wall, a table or a parked car at this spot? */
function isBlocked(traffic, x, z, margin = 0.24) {
  const { city } = traffic;
  if (
    [
      [margin, 0],
      [-margin, 0],
      [0, margin],
      [0, -margin],
    ].some(([dx, dz]) => city.inside(x + dx, z + dz))
  ) {
    return true;
  }

  return city.obstacles.some((thing) => {
    if (thing.kind === 'wall' || Math.abs(thing.x - x) > 4 || Math.abs(thing.z - z) > 4) {
      return false;
    }

    const cos = Math.cos(thing.a || 0);
    const sin = Math.sin(thing.a || 0);
    const dx = x - thing.x;
    const dz = z - thing.z;
    return (
      Math.abs(dx * cos + dz * sin) < thing.hx + margin &&
      Math.abs(dx * sin - dz * cos) < thing.hz + margin
    );
  });
}

/** Can this person walk off now? Some sit, work, wait at a door or stand with the others at the rally. */
function canStepBack(person) {
  if (person.pose === 'sit' || person.sit > 0 || person.party || person.rally) {
    return false;
  }

  if (BUSY.includes(person.act)) {
    return false;
  }

  const { plan } = person;
  return (
    person.state === 'stay' ||
    (person.state === 'walk' && !!plan && !['do', 'mount', 'dismount'].includes(plan.phase)) ||
    (person.state === 'walk' && ['window', 'beat'].includes(plan?.place?.type) && !person.officer)
  );
}

/** The side of the road to back off to: 1 is the car's right. The nearer one, or the one they are walking to. */
function chooseSide(traffic, person, car) {
  const wanted = car.beside + ROOM;
  const costOf = (side) => {
    const goal = side * (wanted - car.beside + Math.abs(car.beside)) - car.side;
    const length = Math.abs(goal);
    let reached = 0;
    while (reached < length) {
      const next = reached + 0.2;
      const x = person.x + car.cos * side * next;
      const z = person.z + car.sin * side * next;
      if (isBlocked(traffic, x, z)) {
        break;
      }

      reached = next;
    }

    const room = (car.side + side * reached) * side - (Math.abs(car.side) - car.beside);
    const heads = (Math.sin(person.face) * car.cos - Math.cos(person.face) * car.sin) * side;
    return length - heads * person.pace * 0.8 + (room < 0.45 ? 20 - room * 5 : 0);
  };

  return costOf(1) < costOf(-1) ? 1 : -1;
}

/** How far it is to the wall, or to whatever else stands there, on the side they back off to. */
function roomBehind(traffic, person, car, side) {
  let distance = 0;
  while (distance < WALL_FAR) {
    const next = distance + 0.15;
    if (isBlocked(traffic, person.x + car.cos * side * next, person.z + car.sin * side * next)) {
      break;
    }

    distance = next;
  }

  return distance;
}

/** The direction to back off in, or null when they are far enough back for now, or can't go on. */
function wayBack(traffic, person, car, dt) {
  const { wary } = person;
  if (car.isPast || car.front > 14 || car.beside > (wary.side ? ROOM_AT_MOST : ROOM)) {
    return null;
  }

  wary.side ??= car.beside > -0.1 ? Math.sign(car.side) || 1 : chooseSide(traffic, person, car);
  wary.pause = (wary.pause ?? 0) - dt;
  if (wary.pause <= 0) {
    wary.pause = 0.1;
    wary.behind = roomBehind(traffic, person, car, wary.side);
    wary.start ??= wary.behind;
  }

  // The closer the car, the less of the way to the wall is left. Right in its way they don't wait.
  const share = clamp((car.gap - NEAR) / (FAR - NEAR), 0, 1);
  if (car.beside > 0.7 && wary.behind < wary.start * share + 0.05) {
    return null;
  }

  const across = [car.cos * wary.side, car.sin * wary.side];
  const onward = [car.sin * car.direction, -car.cos * car.direction];
  for (const slant of [0.45, 0, 1.2]) {
    const length = Math.hypot(1, slant);
    const way = [0, 1].map((i) => (across[i] + onward[i] * slant) / length);
    if (!isBlocked(traffic, person.x + way[0] * 0.12, person.z + way[1] * 0.12)) {
      return way;
    }
  }

  return null;
}

/**
 * The nearest wall: which way it faces and how far off it is. This runs in every step of time, so it
 * remembers the answer while they stand still, and doesn't look farther than the nearest wall so far.
 */
function findWall(traffic, person) {
  const { lastWall } = person;
  if (lastWall && lastWall.x === person.x && lastWall.z === person.z) {
    return lastWall.wall;
  }

  let best = null;
  for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 12) {
    const x = Math.sin(angle);
    const z = -Math.cos(angle);
    let distance = 0.1;
    const farthest = best ? best.distance - 0.001 : WALL_NEAR;
    while (
      distance < farthest &&
      !traffic.city.inside(person.x + x * distance, person.z + z * distance)
    ) {
      distance += 0.03;
    }

    if (distance < farthest) {
      best = { distance, x, z, face: Math.atan2(-x, z) };
    }
  }

  person.lastWall = { x: person.x, z: person.z, wall: best };
  return best;
}

/** What fear does to them. Only somebody with a wall at their back can grab it. */
function chooseFright(traffic, person) {
  if (chance(traffic, person) < FALLS && traffic.city.loose && person.pose !== 'sit') {
    return 'faint';
  }

  const luck = chance(traffic, person);
  if (person.wary.isFlat) {
    return luck < 0.45 ? 'grab' : luck < 0.75 ? 'curl' : 'heart';
  }

  return luck < 0.55 ? 'curl' : 'heart';
}

/** Falls flat on the back, away from the car. Nobody touched them, so it costs no points. */
function fallOver(traffic, person) {
  const { away } = person.wary;
  const pose = standing(person, traffic.city);
  forget(person);
  // The body goes back while the feet stay behind.
  person.vx = away[0] * 1.3;
  person.vz = away[1] * 1.3;
  const push = [away[0] * -0.4, away[1] * -0.4];
  person.doll = traffic.city.loose.knock(person, pose, push, () => 0.5);
}

/** Knocked over: that is all they think of now. */
function forget(person) {
  person.wary = null;
  person.drift = 0;
}

/** Lean and fear come and go here, also while the person does something else. Before anything moves them. */
function feel(traffic, person, dt, player) {
  const near = Math.abs(person.x - player.position[0]) + Math.abs(person.z - player.position[2]);
  if (!person.wary && (near > 30 || !person.saw || person.react > 0)) {
    return;
  }

  const car = look(person, player);
  if (person.saw && isTight(car) && isInView(person, car) && !isMovingOver(person, car)) {
    if (!person.wary && chance(traffic, person) < 0.25) {
      traffic.yell(person, person.look, 'slow', 0.5);
    }

    alarm(person, 0.8);
  }

  const { wary } = person;
  if (!wary) {
    return;
  }

  wary.car = car;
  if (wary.hang) {
    person.heardFor = person.peek = 0;
    return; // busy with that
  }

  wary.time = isComing(car) && wary.time > 0 ? Math.max(wary.time, 0.8) : wary.time - dt;
  const isWary = wary.time > 0;
  if (isWary) {
    person.heardFor = Math.max(person.heardFor || 0, 0.3);
    person.peek = 0;
  }

  if (isWary && person.saw && canStepBack(person)) {
    considerBars(traffic, person, car, (place) => look(place, player), isBlocked);
    if (wary.hang) {
      countAsScared(traffic, person, player);
      traffic.yell(person, person.look, 'warn', 0.1);
      return;
    }
  }

  const isAfraid = isWary && isAboutToHit(car);
  if (isAfraid && !wary.kind) {
    wary.kind = chooseFright(traffic, person);
    holdStill(person);
    countAsScared(traffic, person, player);
    if (chance(traffic, person) < 0.8) {
      const mood = wary.kind === 'faint' || wary.kind === 'heart' ? 'shock' : 'warn';
      traffic.yell(person, person.look, mood, 0.1);
    }
  }

  wary.shock = isAfraid ? 1 : Math.max(0, (wary.shock || 0) - dt);
  wary.fear = approach(wary.fear, wary.shock > 0 ? 1 : 0, dt * (wary.shock > 0 ? 6.5 : 1.8));
  if (!wary.fear) {
    wary.kind = null;
  }

  if (wary.kind === 'faint') {
    wary.clutch = (wary.clutch ?? 0) + dt;
    if (wary.clutch > CLUTCH) {
      fallOver(traffic, person);
      return;
    }
  }

  wary.flat = approach(wary.flat, wary.isFlat && isWary ? 1 : 0, dt * 4);
  const close = clamp(1.3 - car.gap / 12, 0.45, 1);
  wary.lean = approach(wary.lean, isWary ? close : 0, dt * 2.6);
  if (isWary && !wary.kind) {
    wary.away = [-Math.sin(car.bearing), Math.cos(car.bearing)];
  }

  if (!isWary && !wary.fear && !wary.lean && !wary.flat && !wary.isGoingHome) {
    endReaction(person);
  }
}

/** For the numbers after the drive. What the other player does in a match is not counted here. */
function countAsScared(traffic, person, player) {
  if (player !== traffic.rival) {
    traffic.scared.add(person);
  }
}

/** Whoever was standing somewhere goes back there, everybody else just walks on. */
function endReaction(person) {
  const { home } = person.wary;
  const hasMoved = Math.hypot(home[0] - person.x, home[1] - person.z) > 0.15;
  if (person.state === 'stay' && !person.plan && hasMoved && canStepBack(person)) {
    person.wary.isGoingHome = true;
    return;
  }

  forget(person);
}

/** Turns the body only as far as the neck needs: it leaves the last quarter of the turn to the head. */
function faceCar(person, dt, bearing) {
  const { wary } = person;
  const turned = wrapAngle(bearing - person.face);
  if (Math.abs(turned) > NECK) {
    wary.neck ??= Math.max(0.3, Math.abs(turned) / 4);
  }

  const want = wary.neck ? bearing - Math.sign(turned) * wary.neck : person.face;
  if (turnTowards(person, want, dt, 5) < 0.06) {
    wary.neck = null;
  }
}

/** One step in any direction, whichever way the body faces. "mood" remembers the last "way". */
function stepTowards(traffic, person, dt, way, speed, mood = person.wary) {
  person.pace = approach(person.pace, way ? speed : 0, dt * 5);
  if (way) {
    mood.way = way;
  }

  const [wx, wz] = mood.way ?? [Math.sin(person.face), -Math.cos(person.face)];
  person.drift = wrapAngle(Math.atan2(wx, -wz) - person.face);
  person.vx = wx * person.pace;
  person.vz = wz * person.pace;
  const x = person.x + person.vx * dt;
  const z = person.z + person.vz * dt;
  const isTaken = traffic.people.some((other) => {
    const now = Math.hypot(other.x - person.x, other.z - person.z);
    return (
      other !== person &&
      other.floor == null &&
      now < 0.5 &&
      Math.hypot(other.x - x, other.z - z) < now
    );
  });
  if (!isTaken && !traffic.city.inside(x + wx * 0.15, z + wz * 0.15)) {
    person.x = x;
    person.z = z;
  } else {
    person.pace = Math.min(person.pace, 0.15);
  }

  const shuffle = Math.min(0.42, Math.abs(person.turnRate || 0) * 0.2); // turning on the spot
  person.step = approach(person.step || 0, Math.max(person.pace, shuffle), dt * 6);
  person.shortened = 1 - (1 - STEP_LENGTH) * Math.abs(Math.sin(person.drift / 2));
  const length = stride(person.step, person.size) * person.shortened;
  person.phase += (person.step * dt * 2 * Math.PI) / length;
}

/** The last steps, straight back to the wall behind them. */
function pressAgainstWall(traffic, person, dt, wall) {
  const isThere = wall.distance < FLAT + 0.03;
  person.wary.isFlat = isThere;
  // Curled up they stand sideways to the car, otherwise with their back to the wall.
  const isCurled = person.wary.kind === 'curl';
  const face = isCurled ? person.wary.scaredFace : wall.face;
  turnTowards(person, face, dt, 8);
  person.pace = isThere ? 0 : approach(person.pace, Math.min(1.5, 0.3 + wall.distance * 2), dt * 8);
  person.vx = person.vz = 0;
  if (!isThere) {
    const x = person.x + wall.x * person.pace * dt;
    const z = person.z + wall.z * person.pace * dt;
    if (!isBlocked(traffic, x, z, 0.12)) {
      person.x = x;
      person.z = z;
    }
  }

  person.drift = wrapAngle(Math.atan2(wall.x, -wall.z) - person.face);
  person.step = approach(person.step || 0, person.pace, dt * 8);
  person.shortened = STEP_LENGTH;
  person.phase +=
    (person.step * dt * 2 * Math.PI) / (stride(person.step, person.size) * STEP_LENGTH);
}

/**
 * From now on they are stiff with fear and no longer follow the car, neither with the body nor with
 * the head. Only somebody who curls up still turns a shoulder to it first, the nearer one.
 */
function holdStill(person) {
  const { wary } = person;
  const { bearing } = wary.car;
  const shoulder = Math.sign(wrapAngle(person.face - bearing)) || 1;
  wary.scaredFace = wary.kind === 'curl' ? bearing + (shoulder * Math.PI) / 2 : person.face;
  wary.sideOfCar = Math.sign(wrapAngle(bearing - person.face)) || 1;
}

function walkHome(traffic, person, dt) {
  const { car, home } = person.wary;
  const dx = home[0] - person.x;
  const dz = home[1] - person.z;
  const distance = Math.hypot(dx, dz);
  person.wary.patience = (person.wary.patience ?? 8) - dt;
  if (distance < 0.08 || person.wary.patience < 0) {
    person.turnBackTo = home[2]; // turns back to what they were looking at, see carryOn in reactions.js
    person.wary = null;
    person.drift = person.pace = person.step = 0;
    return;
  }

  const isFree = car.gap > 2 || car.pace < 0.3;
  turnTowards(person, Math.atan2(dx, -dz), dt, 3);
  const way = isFree ? [dx / distance, dz / distance] : null;
  stepTowards(traffic, person, dt, way, Math.min(1, 0.25 + distance));
}

/** Turns and moves the person while the car is on their mind. True if it did. */
function makeRoom(traffic, person, dt) {
  const { wary } = person;
  if (!wary) {
    return false;
  }

  if (wary.hang) {
    hangOn(person, dt);
    return true;
  }

  if (wary.isGoingHome) {
    person.turnRate ??= 0;
    walkHome(traffic, person, dt);
    return true;
  }

  const { car } = wary;
  if (!canStepBack(person)) {
    return false;
  }

  const isWary = wary.time > 0;
  const way = isWary ? wayBack(traffic, person, car, dt) : null;
  const isListening = wary.hasHeard && (isComing(car) || wary.time > LASTS - 0.9);
  const isBusyWithCar = isWary && (way || (wary.side && !car.isPast) || isListening);
  if (!isBusyWithCar && !wary.fear && !(wary.way && person.pace > 0.05)) {
    if (wary.side) {
      Object.assign(wary, { way: null, side: null, neck: null, start: null, isFlat: false });
      person.drift = 0;
    }

    return false;
  }

  person.turnRate ??= 0;
  person.hurryFor = Math.max(0, (person.hurryFor || 0) - dt);
  const isAtTheWall = wary.side && !way && wary.behind < 0.3 && car.gap < FAR && isWary;
  const wall = isAtTheWall || wary.isFlat ? findWall(traffic, person) : null;
  if (wall && wall.distance < 0.7) {
    pressAgainstWall(traffic, person, dt, wall);
    return true;
  }

  wary.isFlat = false;
  if (wary.kind) {
    turnTowards(person, wary.scaredFace, dt, 9);
  } else {
    faceCar(person, dt, car.bearing);
  }

  // Fear roots them to the spot, but only once they are out of the car's way.
  const isFrozen = wary.fear > 0.3 && (car.beside > BODY + 0.05 || wary.kind === 'faint');
  const speed =
    car.pace > 1
      ? HURRY_BACK + (STEP_BACK - HURRY_BACK) * clamp(car.secondsLeft / 3, 0, 1)
      : STEP_BACK;
  stepTowards(traffic, person, dt, isFrozen ? null : way, speed * person.quick);
  return true;
}

export { canStepBack, feel, forget, hearHorn, isBlocked, makeRoom, stepTowards };
