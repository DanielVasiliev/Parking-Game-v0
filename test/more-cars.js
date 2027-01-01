// node test/more-cars.js : is a car under way in every street and alley at the start of a drive, do
// they start clear of each other, and does the traffic still flow?

import rapier from '../lib/rapier.mjs';
import { overlapOf } from '../js/driving/boxes.js';
import { CARS, WEATHER } from '../js/driving/cars.js';
import * as Crash from '../js/driving/crash.js';
import { dice } from '../js/numbers.js';
import { makeCity, SCENARIOS } from '../js/town/city.js';
import { path, ways } from '../js/town/street-plan.js';
import { keepOffKerbs } from '../js/traffic/off-the-kerb.js';
import { Traffic } from '../js/traffic/traffic.js';

const STEP = 1 / 60;
const SECONDS = 150;
const LONGEST_WAIT = 60; // seconds at one place
let failures = 0;

function check(passed, text) {
  if (!passed) {
    failures++;
  }

  console.log((passed ? 'ok   ' : 'FAIL ') + text);
}

const { city: town } = SCENARIOS[0];
const isForCars = (name) => !ways[name].foot && !ways[name].out; // "out": closed at both ends
const streets = Object.keys(path).filter(isForCars);
const { bay } = town;
const corners = [-0.6, 0.6].flatMap((x) => [-1.5, 1.5].map((z) => [bay.x + x, bay.z + z]));
const player = {
  position: [bay.x, 0, bay.z],
  velocity: [0, 0, 0],
  angularVelocity: [0, 0, 0],
  rotation: [0, 0, 0, 1],
  wheels: [],
  throttle: 0,
  speed: 0,
  heading: bay.heading,
  steer: 0,
  spec: CARS.city65,
  hits: [],
  corners: () => corners,
};

/** The street that a car is in, or null on a square. */
function streetOf({ x, z }) {
  const distanceTo = (name) =>
    Math.min(...path[name].map((point) => Math.hypot(point[0] - x, point[1] - z)));
  const [nearest] = streets
    .map((name) => ({ name, off: distanceTo(name) - ways[name].wide / 2 }))
    .sort((a, b) => a.off - b.off);
  return nearest.off < 1 ? nearest.name : null;
}

const streetsWithCars = (cars) => new Set(cars.map(({ obstacle }) => streetOf(obstacle)));

function letDrive(hasMoreCars) {
  const city = makeCity(town, WEATHER.clear);
  Crash.start(city);
  const traffic = new Traffic(city, CARS, dice(5));
  if (hasMoreCars) {
    traffic.addMoreCars();
  }

  const cars = traffic.riders.filter(({ spec }) => spec);
  const empty = streets.filter((name) => !streetsWithCars(cars).has(name));
  const touching = cars.filter((car, i) =>
    cars.slice(0, i).some((other) => overlapOf(car.obstacle, other.obstacle)?.depth > 0),
  );
  traffic.addMail();
  keepOffKerbs(traffic);
  traffic.addLoopTram();
  const run = { time: 0, wait: 0, green: 5, go: false };
  const waited = cars.map(() => ({ trip: 0, seconds: 0 }));
  let longest = 0;
  let filled = 0;
  for (let i = 0; i < SECONDS / STEP; i++) {
    traffic.step(STEP, player, run);
    city.loose?.step(STEP, player);
    if (run.go) {
      run.time += STEP;
    } else {
      run.wait += STEP;
      run.go = run.wait > run.green;
    }

    if (i % 60 === 0) {
      filled += streets.filter((name) => streetsWithCars(cars).has(name)).length;
      cars.forEach(({ trip }, k) => {
        const moved = trip - waited[k].trip > 0.3;
        waited[k] = { trip, seconds: moved ? 0 : waited[k].seconds + 1 };
        longest = Math.max(longest, waited[k].seconds);
      });
    }
  }

  const perCar = cars.reduce((sum, { trip }) => sum + trip, 0) / cars.length;
  city.loose?.free();
  return { cars, empty, touching, longest, perCar, filled: filled / SECONDS };
}

await rapier.init();
Crash.useLibrary(rapier);
const before = letDrive(false);
const now = letDrive(true);
check(
  !now.empty.length,
  `${now.cars.length} cars, at least one in each of ${streets.length} streets at the start ${now.empty}`,
);
check(!now.touching.length, 'none of them starts inside another one');
check(
  now.filled > before.filled + 2,
  `later ${now.filled.toFixed(1)} streets have one at a time, without the new ones ${before.filled.toFixed(1)}`,
);
check(
  now.perCar > before.perCar * 0.9,
  `each drives ${now.perCar.toFixed(0)} m in ${SECONDS} s, without the new ones ${before.perCar.toFixed(0)} m`,
);
check(now.longest < LONGEST_WAIT, `nobody waits longer than ${now.longest} s at one place`);

console.log(failures ? `${failures} failed` : 'all passed');
process.exitCode = failures ? 1 : 0;
