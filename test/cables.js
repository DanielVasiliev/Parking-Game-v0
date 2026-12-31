// node test/cables.js : the electric cables go from seam to seam between houses that are high enough,
// high over the street and through no house, and the poles stand where nobody comes by.

import { CARS, WEATHER } from '../js/driving/cars.js';
import { Vehicle } from '../js/driving/vehicle.js';
import { dice } from '../js/numbers.js';
import { SAG, cableRuns, holdCables, poles } from '../js/town/cables.js';
import { SCENARIOS, makeCity } from '../js/town/city.js';
import { listHouses } from '../js/town/house-fronts.js';
import { Traffic } from '../js/traffic/traffic.js';

const STEP = 1 / 50;
const LOWEST = 5; // metres above the ground: over every truck and its load
const LONGEST = 34; // metres that a cable goes without support
let failures = 0;

function check(passed, text) {
  if (!passed) {
    failures++;
  }

  console.log((passed ? 'ok   ' : 'FAIL ') + text);
}

const city = makeCity(SCENARIOS[0].city, WEATHER.clear);
const houses = listHouses(city);
const runs = cableRuns.map((run) => run.map((support) => holdCables(support, houses)));
const onWalls = runs.flat().filter(({ n }) => n);
check(
  onWalls.every(({ distance }) => distance < 0.3),
  `all ${onWalls.length} irons are at the seams they are meant for`,
);
check(
  onWalls.every(({ x, z }) => !city.inside(x, z)),
  'and in front of the wall',
);

const spans = runs.flatMap((run) => run.slice(1).map((to, i) => [run[i], to]));
let lowest = Infinity;
let blocked = 0;
let longest = 0;
for (const [from, to] of spans) {
  const length = Math.hypot(to.x - from.x, to.z - from.z);
  longest = Math.max(longest, length);
  const top = ({ height, x, z }) => city.smooth(x, z) + height - 0.56; // of the lowest cable
  for (let part = 0; part <= 1; part += 0.02) {
    const x = from.x + (to.x - from.x) * part;
    const z = from.z + (to.z - from.z) * part;
    const hanging = 4 * part * (1 - part) * SAG * length;
    const height = top(from) + (top(to) - top(from)) * part - hanging;
    lowest = Math.min(lowest, height - city.smooth(x, z));
    blocked += city.inside(x, z) ? 1 : 0;
  }
}

check(lowest > LOWEST, `the cables hang ${lowest.toFixed(1)} m above the street or higher`);
check(!blocked, 'no cable goes through a house');
check(longest < LONGEST, `the longest of ${spans.length} spans is ${longest.toFixed(0)} m`);

for (const { path, id } of SCENARIOS) {
  const nearest = Math.min(
    ...path.flatMap(([x, z]) => poles.map((pole) => Math.hypot(pole.x - x, pole.z - z))),
  );
  check(nearest > 25, `${id}: the way passes ${nearest.toFixed(0)} m from the poles`);
}

const { start } = SCENARIOS[0];
const player = new Vehicle(CARS.city65, city, start.x, start.z, start.heading);
let person = Infinity;
let driver = Infinity;
for (const seed of [3, 8]) {
  const traffic = new Traffic(makeCity(SCENARIOS[0].city, WEATHER.clear), CARS, dice(seed));
  const run = { time: 0, wait: 9, green: 5, go: true };
  for (let time = 0; time < 120; time += STEP) {
    run.time += STEP;
    traffic.step(STEP, player, run);
    for (const pole of poles) {
      const distance = ({ x, z }) => Math.hypot(pole.x - x, pole.z - z);
      person = Math.min(person, ...traffic.people.map(distance));
      driver = Math.min(driver, ...traffic.riders.map(({ obstacle }) => distance(obstacle)));
    }
  }
}

check(person > 0.4, `people stay ${person.toFixed(1)} m away from the poles`);
check(driver > 1.5, `drivers stay ${driver.toFixed(1)} m away from them`);

console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
