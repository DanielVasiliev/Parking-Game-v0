// What people do when the player honks at them. They turn their head to the car, or first the body
// if they are facing the other way, lean away from it and back off towards the walls. If the car
// then comes dangerously close they duck with their arms over their head and one leg up, press
// themselves flat against a wall with their face turned away, or clutch their chest.
//
// Nothing here happens without the horn. No graphics: the poses are in figure.js, under "flinch".
// Whoever stands right in the way of a fast car still leaps clear, see "walk" in traffic.js.

import { clamp, wrapAngle } from '../numbers.js';
import * as Doll from './figure.js';

const LASTS = 3.2; // seconds a person stays wary after a honk, longer while the car comes closer
const EARSHOT = 17; // metres: farther away they only look up
const NECK = 1.15; // radians the head can turn
const ROOM = 1.5; // metres they like to have between themselves and the side of the car
const TOO_CLOSE = 0.9; // metres between person and car, for a car that hardly moves
const TOO_FAST = 0.17; // metres more for each metre per second
const STEP_BACK = 1.15; // metres per second
const HURRY_BACK = 1.75;
const STEP_LENGTH = 0.6; // of a normal step, when walking backwards or sideways
const WALL_NEAR = 1.3; // metres to a wall that is worth pressing against
const FLAT = 0.17; // metres from the wall to the middle of a flattened body
const BUSY = ['trowel', 'dig', 'lean', 'write', 'place', 'door'];

const approach = (value, goal, step) => value + clamp(goal - value, -step, step);

/** Chance of its own, so that a honk changes nothing for people who did not hear it. */
function chance(traffic) {
  traffic.nerves = ((traffic.nerves ?? 7919) * 16807) % 2147483647;
  return traffic.nerves / 2147483647;
}

/** The horn sounds. "distance" is how far the person is from the car, "ahead" how far in front. */
function hear(person, distance, ahead) {
  if (distance > EARSHOT || ahead < -3) {
    return;
  }

  person.wary ??= { lean: 0, fear: 0, away: [0, 0], home: [person.x, person.z, person.face] };
  person.wary.time = LASTS;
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

const isComing = (car) => car.pace > 0.5 && !car.isPast && car.front < 15;

const isDangerous = (car) =>
  car.pace > 0.8 &&
  !car.isPast &&
  car.beside < TOO_CLOSE + car.pace * TOO_FAST &&
  (car.gap < TOO_CLOSE || car.secondsLeft < 0.7);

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

/** The direction to back off in, or null when there is room enough or no way on. */
function wayBack(traffic, person, car) {
  const { wary } = person;
  if (car.beside > ROOM || car.isPast || car.front > 14) {
    return null;
  }

  wary.side ??= car.beside > -0.1 ? Math.sign(car.side) || 1 : chooseSide(traffic, person, car);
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

/** The nearest wall: which way it faces and how far off it is. */
function findWall(traffic, person) {
  let best = null;
  for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 12) {
    const x = Math.sin(angle);
    const z = -Math.cos(angle);
    let distance = 0.1;
    while (
      distance < WALL_NEAR &&
      !traffic.city.inside(person.x + x * distance, person.z + z * distance)
    ) {
      distance += 0.03;
    }

    if (distance < WALL_NEAR && (!best || distance < best.distance - 0.001)) {
      best = { distance, x, z, face: Math.atan2(-x, z) };
    }
  }

  return best;
}

function chooseFright(traffic, person) {
  const { wary } = person;
  const canMove = canStepBack(person);
  wary.wall = canMove ? findWall(traffic, person) : null;
  const luck = chance(traffic);
  if (wary.wall && luck < 0.5) {
    return 'flat';
  }

  const half = wary.wall ? (luck - 0.5) * 2 : luck;
  return half < 0.5 ? 'duck' : 'chest';
}

/** Knocked over: that is all they think of now. */
function forget(person) {
  person.wary = null;
  person.drift = 0;
}

/** Lean and fear come and go here, also while the person does something else. Before anything moves them. */
function feel(traffic, person, dt, player) {
  const { wary } = person;
  if (!wary) {
    return;
  }

  if (person.state !== 'walk' && person.state !== 'stay') {
    person.drift = 0; // running or leaping now
  }

  const car = look(person, player);
  wary.car = car;
  wary.time = isComing(car) && wary.time > 0 ? Math.max(wary.time, 0.8) : wary.time - dt;
  const isWary = wary.time > 0;
  if (isWary) {
    person.heard = Math.max(person.heard || 0, 0.3);
    person.peek = 0;
  }

  const isAfraid = isWary && isDangerous(car);
  if (isAfraid && !wary.kind) {
    wary.kind = chooseFright(traffic, person);
  }

  wary.shock = isAfraid ? 0.7 : Math.max(0, (wary.shock || 0) - dt);
  wary.fear = approach(wary.fear, wary.shock > 0 ? 1 : 0, dt * (wary.shock > 0 ? 5.5 : 1.8));
  if (!wary.fear) {
    wary.kind = null;
  }

  const close = clamp(1.3 - car.gap / 12, 0.45, 1);
  wary.lean = approach(wary.lean, isWary ? close : 0, dt * 2.6);
  if (isWary) {
    wary.away = [-Math.sin(car.bearing), Math.cos(car.bearing)];
  }

  if (!isWary && !wary.fear && !wary.lean && !wary.isGoingHome) {
    endReaction(person);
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
function faceCar(traffic, person, dt, bearing) {
  const { wary } = person;
  const turned = wrapAngle(bearing - person.face);
  if (Math.abs(turned) > NECK) {
    wary.neck ??= Math.max(0.3, Math.abs(turned) / 4);
  }

  const want = wary.neck ? bearing - Math.sign(turned) * wary.neck : person.face;
  if (traffic.errands.turn(person, want, dt, 5) < 0.06) {
    wary.neck = null;
  }
}

/** One step in any direction, whichever way the body faces. */
function stepTowards(traffic, person, dt, way, speed) {
  person.pace = approach(person.pace, way ? speed : 0, dt * 5);
  if (way) {
    person.wary.way = way;
  }

  const [wx, wz] = person.wary.way ?? [Math.sin(person.face), -Math.cos(person.face)];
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

  const shuffle = Math.min(0.42, Math.abs(person.rate || 0) * 0.2); // turning on the spot
  person.step = approach(person.step || 0, Math.max(person.pace, shuffle), dt * 6);
  person.short = 1 - (1 - STEP_LENGTH) * Math.abs(Math.sin(person.drift / 2));
  const length = Doll.stride(person.step, person.size) * person.short;
  person.phase += (person.step * dt * 2 * Math.PI) / length;
}

function pressAgainstWall(traffic, person, dt) {
  const { wall } = person.wary;
  const nearest = findWall(traffic, person) ?? wall;
  traffic.errands.turn(person, wall.face, dt, 8);
  const isThere = nearest.distance < FLAT + 0.03;
  person.wary.isFlat = isThere;
  person.pace = isThere ? 0 : approach(person.pace, 1.5, dt * 8);
  person.vx = person.vz = 0;
  if (!isThere) {
    const x = person.x + nearest.x * person.pace * dt;
    const z = person.z + nearest.z * person.pace * dt;
    if (!isBlocked(traffic, x, z, 0.12)) {
      person.x = x;
      person.z = z;
    }
  }

  person.drift = Math.PI;
  person.step = approach(person.step || 0, person.pace, dt * 8);
  person.short = STEP_LENGTH;
  person.phase +=
    (person.step * dt * 2 * Math.PI) / (Doll.stride(person.step, person.size) * STEP_LENGTH);
}

function walkHome(traffic, person, dt) {
  const { car, home } = person.wary;
  const dx = home[0] - person.x;
  const dz = home[1] - person.z;
  const distance = Math.hypot(dx, dz);
  person.wary.patience = (person.wary.patience ?? 8) - dt;
  if (distance < 0.08 || person.wary.patience < 0) {
    person.faced = home[2]; // turns back to what they were looking at, see "walk" in traffic.js
    person.wary = null;
    person.drift = person.pace = person.step = 0;
    return;
  }

  const isFree = car.gap > 2 || car.pace < 0.3;
  traffic.errands.turn(person, Math.atan2(dx, -dz), dt, 3);
  const way = isFree ? [dx / distance, dz / distance] : null;
  stepTowards(traffic, person, dt, way, Math.min(1, 0.25 + distance));
}

/** Turns and moves the person while the horn is on their mind. True if it did. */
function makeRoom(traffic, person, dt) {
  const { wary } = person;
  if (!wary) {
    return false;
  }

  if (wary.isGoingHome) {
    person.rate ??= 0;
    walkHome(traffic, person, dt);
    return true;
  }

  const { car } = wary;
  if (!canStepBack(person)) {
    return false;
  }

  const isWary = wary.time > 0;
  const way = isWary ? wayBack(traffic, person, car) : null;
  const isBusyWithCar = isWary && (way || isComing(car) || wary.time > LASTS - 0.9);
  if (!isBusyWithCar && !wary.fear && !(wary.way && person.pace > 0.05)) {
    if (wary.way) {
      wary.way = wary.side = wary.neck = null;
      person.drift = 0;
    }

    return false;
  }

  person.rate ??= 0;
  person.hurry = Math.max(0, (person.hurry || 0) - dt);
  if (wary.kind === 'flat' && wary.shock > 0) {
    pressAgainstWall(traffic, person, dt);
    return true;
  }

  wary.isFlat = false;
  faceCar(traffic, person, dt, car.bearing);
  const isFrozen = wary.fear > 0.4 && car.beside > 0.35;
  const speed = car.pace > 1 && car.secondsLeft < 2.5 ? HURRY_BACK : STEP_BACK;
  stepTowards(traffic, person, dt, isFrozen ? null : way, speed * person.quick);
  return true;
}

/** How near the side of the car may come before this person leaps for their life, in metres. */
const leapMargin = (person) => (person.wary?.isFlat ? 0.15 : 0.32);

/** Is there time to back off, instead of running? */
const hasTime = (person, secondsLeft, distance) =>
  !!person.wary && person.wary.time > 0 && canStepBack(person) && secondsLeft > distance / 1.3 + 1;

export { feel, forget, hasTime, hear, leapMargin, makeRoom };
