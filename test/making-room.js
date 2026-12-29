// node test/making-room.js : what people on a straight street do when the car comes: they back off to
// the walls, the farther the closer it is, and are frightened when it is about to hit them. Behind
// their back it takes the horn.

import { CARS, WEATHER } from '../js/driving/cars.js';
import * as Crash from '../js/driving/crash.js';
import { Vehicle } from '../js/driving/vehicle.js';
import RAPIER from '../lib/rapier.mjs';
import { wrapAngle, dice } from '../js/numbers.js';
import { newPerson } from '../js/people/person.js';
import { LIMB, jointPlaces } from '../js/people/skeleton.js';
import { standing } from '../js/people/standing.js';
import { turnVector } from '../js/people/turns.js';
import { makeCity, SCENARIOS } from '../js/town/city.js';
import { Traffic } from '../js/traffic/traffic.js';

const STEP = 1 / 120;
const { x: X, z: Z } = SCENARIOS[0].city.straight; // the street runs north from here
let failed = 0;
const check = (isRight, text) => {
  if (!isRight) {
    failed++;
  }

  console.log((isRight ? 'ok   ' : 'FAIL ') + text);
};

const city = makeCity(SCENARIOS[0].city, WEATHER.clear);
city.obstacles.splice(0, Infinity, ...city.obstacles.filter((thing) => thing.kind === 'wall'));

const { warn } = console;
console.warn = () => {};
await RAPIER.init();
console.warn = warn;
Crash.useLibrary(RAPIER);
Crash.start(city);

/** The car rolls up the street towards one person. "each" is called after every step. */
function meet(options) {
  const {
    side,
    face,
    speed,
    honkAt = [],
    seconds = 6,
    seed = 1,
    lane = 0,
    from = 12,
    each,
  } = options;
  const traffic = new Traffic(city, CARS, dice(seed));
  traffic.riders.length = traffic.people.length = 0;
  traffic.nerves = 1 + seed * 1234567;
  const person = newPerson(
    { x: X + side, z: Z - 12, face, look: seed % 10, state: 'stay' },
    traffic.random,
  );
  traffic.people.push(person);
  const car = new Vehicle(CARS.city65, city, X + lane, Z - 12 + from, 0);
  const run = { go: true, wait: 9, green: 5, time: 20 };
  car.hold = false;
  car.velocity = [0, 0, -speed];
  for (const wheel of car.wheels) {
    wheel.spin = speed / car.spec.radius;
  }

  const seen = { person, traffic, most: 0, lean: 0, kinds: new Set(), inWall: false, jerk: 0 };
  for (let time = 0; time < seconds; time += STEP) {
    if (honkAt.some((moment) => moment >= time && moment < time + STEP)) {
      traffic.honk(car);
    }

    car.throttle = car.speed < speed ? 0.5 : 0;
    car.step(STEP);
    const [x, z] = [person.x, person.z];
    traffic.step(STEP, car, run);
    if (person.doll) {
      seen.hasFallen = true;
      seen.fell ??= !person.struck;
      continue;
    }

    if (!seen.hasFallen) {
      seen.jerk = Math.max(seen.jerk, Math.hypot(person.x - x, person.z - z) / STEP);
    }

    seen.most = Math.max(seen.most, Math.abs(person.x - X));
    seen.lean = Math.max(seen.lean, person.wary?.lean ?? 0);
    seen.inWall ||= city.inside(person.x, person.z);
    if (person.wary?.fear > 0.9) {
      seen.kinds.add(person.wary.kind);
    }

    const { root, turns } = standing(person, city);
    seen.isBroken ||= [...root, ...turns.flat()].some((value) => !Number.isFinite(value));
    each?.(person, car, time);
  }

  if (person.doll) {
    person.doll.removeBodies();
    person.doll.phase = 'done';
  }

  return seen;
}

const NORTH = 0; // the way the car goes
const SOUTH = Math.PI;
const degrees = (angle) => ((angle * 180) / Math.PI).toFixed(0);

{
  const back = meet({ side: 0.9, face: NORTH, speed: 3, seconds: 4 });
  check(
    !back.lean && back.person.x === X + 0.9,
    'back to the car, no horn: they know nothing of it',
  );
  const honked = meet({ side: 0.4, face: NORTH, speed: 3, honkAt: [0.1, 1], seconds: 5 });
  check(!honked.person.struck && honked.most > 2, 'back to the car: the horn makes them back off');
}

{
  let turned;
  let head;
  meet({
    side: -1,
    face: NORTH + 0.1,
    speed: 0,
    honkAt: [0.1],
    seconds: 1.5,
    each(person, car) {
      const bearing = Math.atan2(car.position[0] - person.x, person.z - car.position[2]);
      turned = Math.abs(wrapAngle(person.face - 0.1));
      head = Math.abs(wrapAngle(bearing - person.face));
    },
  });
  check(
    turned > 1.8 && head > 0.3 && head < 1.15,
    `facing away: the body turns ${degrees(turned)} degrees, the head the last ${degrees(head)}`,
  );
}

{
  // No horn, looking the car's way: the way to the wall shrinks with the distance to the car.
  const toWall = {};
  let isFlat = false;
  const seen = meet({
    side: 1.2,
    face: SOUTH,
    speed: 3,
    from: 16,
    each(person, car) {
      const gap = Math.round(person.z * -1 + car.position[2] - CARS.city65.length / 2);
      toWall[gap] ??= 3.5 - Math.abs(person.x - X);
      isFlat ||= gap < 2 && person.wary?.flat > 0.9;
    },
  });
  const way = [10, 7, 5, 3, 1].map((gap) => toWall[gap]);
  check(
    way.every((left, i) => !i || left <= way[i - 1] + 0.01) && way[0] > 2 && way[4] < 0.6 && isFlat,
    `without the horn, car 10, 7, 5, 3 and 1 m off: ${way.map((left) => left.toFixed(1)).join(', ')} m to the wall, then flat against it`,
  );
  check(!seen.kinds.size && !seen.traffic.scared.size, 'and no fright, because there is room');
}

{
  const all = [-1.2, -0.6, 0.1, 0.6, 1.2].flatMap((side, i) =>
    [SOUTH, SOUTH - 1.3, 2.2].map((face, j) =>
      meet({ side, face, speed: 3 + j * 2, from: 18, seconds: 6 - j, seed: 1 + i * 4 + j }),
    ),
  );
  check(
    !all.some((seen) => seen.person.struck),
    `${all.length} who saw it coming got out of the way`,
  );
  check(
    all.every((seen) => seen.lean > 0.5 && !seen.inWall && !seen.isBroken),
    'all leaned away, nobody went into a wall',
  );
  const fastest = Math.max(...all.map((seen) => seen.jerk));
  check(fastest < 3.2, `nobody jumped: fastest step ${fastest.toFixed(1)} m/s`);
}

{
  // The car brushes along the wall, a hand's width or two from whoever stands there.
  const kinds = {};
  let fell = 0;
  let touched = 0;
  let wrong = 0;
  let uncounted = 0;
  const TIMES = 60;
  for (let seed = 1; seed <= TIMES; seed++) {
    const seen = meet({ side: 3.3, face: -1.6, speed: 5, lane: 2.24, from: 7, seconds: 1.4, seed });
    seen.kinds.forEach((kind) => (kinds[kind] = (kinds[kind] ?? 0) + 1));
    fell += seen.fell ? 1 : 0;
    uncounted += seen.traffic.scared.size === 1 ? 0 : 1;
    touched += seen.person.struck ? 1 : 0;
    wrong += seen.inWall || seen.isBroken || !(seen.kinds.size || seen.fell) ? 1 : 0;
  }

  check(
    kinds.curl > 5 && kinds.grab > 5 && kinds.heart > 5 && !wrong,
    `about to be hit: ${JSON.stringify(kinds)}`,
  );
  check(!uncounted, 'each of them counts as scared, once');
  check(fell > 1 && fell < 14, `${fell} of ${TIMES} fell over, ${touched} were hit`);
}

{
  // Stiff with fear: neither the body nor the head follows the car as it drives by.
  const swivels = { atTheWall: 0, inTheOpen: 0 };
  let cases = 0;
  const places = {
    atTheWall: { side: 3.3, face: -1.6, speed: 5, lane: 2.24, from: 7, seconds: 2.4 },
    inTheOpen: { side: 1, face: SOUTH + 0.6, speed: 6, from: 5, seconds: 2.4 },
  };
  for (const [place, options] of Object.entries(places)) {
    for (let seed = 1; seed <= 20; seed++) {
      let scaredFor = 0;
      let first = null;
      meet({
        ...options,
        seed,
        each(person) {
          scaredFor = person.wary?.fear === 1 ? scaredFor + STEP : 0;
          if (scaredFor < 0.4) {
            return; // still getting into the pose
          }

          const { turns } = standing(person, city);
          const ahead = [turns[0], turns[LIMB.head]].map((turn) => turnVector(turn, [0, 0, -1]));
          cases += first ? 0 : 1;
          first ??= ahead;
          ahead.forEach((now, limb) => {
            const off = Math.hypot(...now.map((value, axis) => value - first[limb][axis]));
            swivels[place] = Math.max(swivels[place], off);
          });
        },
      });
    }
  }

  check(
    cases > 20 && Object.values(swivels).every((swivel) => swivel < 0.1),
    `${cases} scared people hold still while the car drives by: ${JSON.stringify(swivels)}`,
  );
}

{
  const seen = meet({ side: 0.8, face: 2, speed: 3, seconds: 14 });
  const { person } = seen;
  const off = Math.hypot(person.x - X - 0.8, person.z - Z + 12);
  check(
    !person.wary && off < 0.2 && Math.abs(wrapAngle(person.face - 2)) < 0.1,
    `afterwards they go back to their place (${off.toFixed(2)} m off) and look where they looked`,
  );
}

{
  // Arms spread along the wall: the hands at half past four and half past seven on a clock face.
  const person = newPerson({ x: 0, z: 0, face: 0, size: 1, state: 'stay' }, () => 0.5);
  person.wary = { fear: 1, flat: 1, lean: 1, kind: 'grab', away: [0, 1], time: 9 };
  const { root, turns } = standing(person, { ground: () => 0 });
  const joints = jointPlaces(root, turns, 1);
  const angleOf = (shoulder, elbow) => {
    const forearm = turnVector(turns[elbow], [0, -0.3, 0]);
    const [x, y] = [0, 1].map((i) => joints[elbow][i] + forearm[i] - joints[shoulder][i]);
    return (Math.atan2(-y, Math.abs(x)) * 180) / Math.PI;
  };

  const angles = [
    angleOf(LIMB.leftArm, LIMB.leftForearm),
    angleOf(LIMB.rightArm, LIMB.rightForearm),
  ];
  check(
    angles.every((angle) => Math.abs(angle - 45) < 5),
    `arms along the wall point down at ${angles.map(Math.round).join(' and ')} degrees`,
  );
}

console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
