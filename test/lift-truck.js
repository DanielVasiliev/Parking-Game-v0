// node test/lift-truck.js : the truck of the electricity company stands clear of the scored routes,
// the traffic and the people, it stops a car, and its basket hangs beside the cables, not in a house.

import { CARS, WEATHER } from '../js/driving/cars.js';
import { Vehicle } from '../js/driving/vehicle.js';
import { dice } from '../js/numbers.js';
import { SCENARIOS, makeCity } from '../js/town/city.js';
import { listHouses } from '../js/town/house-fronts.js';
import { liftTruck, placeOfBasket } from '../js/town/lift-truck.js';
import { Traffic } from '../js/traffic/traffic.js';

const STEP = 1 / 50;
const SECONDS = 80;
let failures = 0;

function check(passed, text) {
  if (!passed) {
    failures++;
  }

  console.log((passed ? 'ok   ' : 'FAIL ') + text);
}

const newCity = () => makeCity(SCENARIOS[0].city, WEATHER.clear);
const city = newCity();
const { solid } = liftTruck;

/** Metres from a place to the truck, 0 inside it. */
function distanceTo(x, z) {
  const [cos, sin] = [Math.cos(solid.a), Math.sin(solid.a)];
  const [dx, dz] = [x - solid.x, z - solid.z];
  return Math.hypot(
    Math.max(0, Math.abs(dx * cos + dz * sin) - solid.hx),
    Math.max(0, Math.abs(dz * cos - dx * sin) - solid.hz),
  );
}

for (const { id, path } of SCENARIOS) {
  const nearest = Math.min(...path.map(([x, z]) => distanceTo(x, z)));
  check(nearest > 5, `${id}: the way passes ${nearest.toFixed(0)} m from it`);
}

const things = [...city.def.props, ...city.def.parked].filter(({ x }) => x !== undefined);
const closest = Math.min(...things.map(({ x, z }) => distanceTo(x, z)));
check(closest > 1.5, `the nearest thing on the square is ${closest.toFixed(1)} m away`);

let person = Infinity;
let driver = Infinity;
const { start } = SCENARIOS[0];
for (const seed of [2, 5, 11]) {
  const place = newCity();
  const traffic = new Traffic(place, CARS, dice(seed));
  const player = new Vehicle(CARS.city65, place, start.x, start.z, start.heading);
  const run = { time: 0, wait: 9, green: 5, go: true };
  for (let time = 0; time < SECONDS; time += STEP) {
    run.time += STEP;
    traffic.step(STEP, player, run);
    person = Math.min(person, ...traffic.people.map(({ x, z }) => distanceTo(x, z)));
    driver = Math.min(driver, ...traffic.riders.map(({ obstacle: { x, z } }) => distanceTo(x, z)));
  }
}

check(person > 0.25, `people stay ${person.toFixed(1)} m away from it`);
check(driver > 2, `drivers stay ${driver.toFixed(1)} m away from it`);

const car = new Vehicle(CARS.city65, city, solid.x, solid.z - 7, Math.PI);
car.hold = false;
car.velocity = [0, 0, 5];
car.wheels.forEach((wheel) => (wheel.spin = 5 / car.spec.radius));
for (let time = 0; time < 2.5; time += 1 / 300) {
  car.step(1 / 300);
}

check(car.hits.length > 0 && car.position[2] < solid.z - 1.5, 'it stops a car');

const basket = placeOfBasket(city, listHouses(city));
const up = basket.y - city.smooth(basket.x, basket.z);
check(up > 4, `the basket hangs ${up.toFixed(1)} m above the street`);
const isFree = [-1, 0, 1].every((i) =>
  [-1, 0, 1].every((j) => !city.inside(basket.x + i, basket.z + j)),
);
check(isFree, 'and clear of the houses');

console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
