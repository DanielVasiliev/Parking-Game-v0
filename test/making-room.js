// node test/making-room.js : how people on a straight street take the player's horn: they turn to
// the car, lean away and back off to the walls, and are frightened when it comes too close.

import { CARS, WEATHER } from '../js/driving/cars.js';
import { Vehicle } from '../js/driving/vehicle.js';
import { wrapAngle } from '../js/numbers.js';
import { standing } from '../js/people/figure.js';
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

/** The car rolls up the street towards one person. "each" is called after every step. */
function meet({ side, face, speed, honkAt = [], seconds = 6, seed = 1, stopAt = -99, each }) {
  const traffic = new Traffic(city, CARS, city.random(seed));
  traffic.riders.length = traffic.people.length = 0;
  traffic.nerves = 1 + seed * 1234567;
  const person = traffic.person({ x: X + side, z: Z - 12, face, look: seed % 10, state: 'stay' });
  traffic.people.push(person);
  const car = new Vehicle(CARS.city65, city, X, Z, 0);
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

    const shouldStop = car.position[2] < Z + stopAt;
    car.throttle = !shouldStop && car.speed < speed ? 0.5 : 0;
    car.brake = shouldStop ? 1 : 0;
    car.step(STEP);
    const [x, z] = [person.x, person.z];
    traffic.step(STEP, car, run);
    seen.jerk = Math.max(seen.jerk, Math.hypot(person.x - x, person.z - z) / STEP);
    seen.most = Math.max(seen.most, Math.abs(person.x - X));
    seen.lean = Math.max(seen.lean, person.wary?.lean ?? 0);
    seen.inWall ||= city.inside(person.x, person.z);
    if (person.wary?.fear > 0.9) {
      seen.kinds.add(person.wary.kind);
    }

    const { root, Q } = standing(person, city);
    seen.isBroken ||= [...root, ...Q.flat()].some((value) => !Number.isFinite(value));
    each?.(person, car, time);
  }

  return seen;
}

const NORTH = 0; // the way the car goes
const SOUTH = Math.PI;

{
  const { person, lean } = meet({ side: 0.4, face: SOUTH, speed: 3, seconds: 1, seed: 1 });
  check(!lean && person.x === X + 0.4, 'without the horn nobody leans or backs off');
}

{
  let turned;
  let head;
  let farthest = 0;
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
      farthest = Math.max(farthest, Math.abs(person.glance));
    },
  });
  check(
    turned > 1.8 && head > 0.3 && head < 1.15 && farthest > 0.3,
    `facing away: the body turns ${((turned * 180) / Math.PI).toFixed(0)} degrees, the head the last ${((head * 180) / Math.PI).toFixed(0)}`,
  );
}

{
  let most = 0;
  let glance = 0;
  meet({
    side: 1.9,
    face: SOUTH + 0.7,
    speed: 0,
    honkAt: [0.1],
    seconds: 1.5,
    each(person) {
      most = Math.max(most, Math.abs(wrapAngle(person.face - SOUTH - 0.7)));
      glance = Math.max(glance, Math.abs(person.glance));
    },
  });
  check(most < 0.05 && glance > 0.4, 'the car in view: only the head turns');
}

{
  const all = [-1.2, -0.6, 0.1, 0.6, 1.2].flatMap((side, i) =>
    [NORTH, SOUTH, 1.5, -1.5].map((face, j) =>
      meet({ side, face, speed: 3, honkAt: [0.2, 1.2, 2.2], seed: 1 + i * 4 + j }),
    ),
  );
  const nearest = Math.min(...all.map((seen) => seen.most)) - CARS.city65.width / 2;
  check(
    nearest > 0.7,
    `honked at in good time, everybody of ${all.length} made room: at least ${nearest.toFixed(1)} m from the car`,
  );
  check(!all.some((seen) => seen.traffic.scared), 'nobody had to leap');
  check(
    all.every((seen) => seen.lean > 0.5 && !seen.inWall && !seen.isBroken),
    'all leaned away, nobody went into a wall',
  );
  const fastest = Math.max(...all.map((seen) => seen.jerk));
  check(fastest < 3, `nobody slid or jumped: fastest step ${fastest.toFixed(1)} m/s`);
}

{
  const kinds = new Set();
  let calm = 0;
  let inWall = 0;
  for (let seed = 1; seed < 25; seed++) {
    const seen = meet({
      side: seed % 2 ? 2.5 : -2.5,
      face: seed,
      speed: 7,
      honkAt: [0.2, 0.9],
      seconds: 3,
      seed,
    });
    seen.kinds.forEach((kind) => kinds.add(kind));
    calm += seen.kinds.size ? 0 : 1;
    inWall += seen.inWall || seen.isBroken ? 1 : 0;
  }

  check(
    ['chest', 'duck', 'flat'].every((kind) => kinds.has(kind)),
    `a fast car close by: ${[...kinds].sort().join(', ')}`,
  );
  check(!calm && !inWall, `${calm} of 24 stayed calm, ${inWall} ended up in a wall`);
}

{
  const { person } = meet({ side: 0.8, face: 1, speed: 3, honkAt: [0.2, 1.2], seconds: 14 });
  const off = Math.hypot(person.x - X - 0.8, person.z - Z + 12);
  check(
    !person.wary && off < 0.2 && Math.abs(wrapAngle(person.face - 1)) < 0.1,
    `afterwards they go back to their place (${off.toFixed(2)} m off) and look where they looked`,
  );
}

console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
