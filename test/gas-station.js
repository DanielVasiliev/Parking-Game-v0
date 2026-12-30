// node test/gas-station.js : the pumps and the kiosk stop a car, there is room to drive through on
// both sides of the pumps, and it all stands clear of the scored routes, the traffic and the people.

import { CARS, WEATHER } from '../js/driving/cars.js';
import { Vehicle } from '../js/driving/vehicle.js';
import { dice } from '../js/numbers.js';
import { makeCity, SCENARIOS } from '../js/town/city.js';
import { ISLAND, gasStation, placeAtStation } from '../js/town/gas-station.js';
import { Traffic } from '../js/traffic/traffic.js';

const STEP = 1 / 300;
const TOWN_STEP = 1 / 100;
const EAST = Math.PI / 2 - gasStation.turn; // along the front of the station
const [KIOSK, PUMPS, AIR, SIGN] = gasStation.solids;
let failures = 0;

function check(passed, text) {
  if (!passed) {
    failures++;
  }

  console.log((passed ? 'ok   ' : 'FAIL ') + text);
}

const [{ city: town }] = SCENARIOS;

/** Metres from a place to the nearest edge of a box; 0 inside it. */
function distanceTo({ a, hx, hz, x, z }, [placeX, placeZ]) {
  const [cos, sin] = [Math.cos(a), Math.sin(a)];
  const [dx, dz] = [placeX - x, placeZ - z];
  const beside = Math.max(0, Math.abs(dx * cos + dz * sin) - hx);
  const before = Math.max(0, Math.abs(dz * cos - dx * sin) - hz);
  return Math.hypot(beside, before);
}

/** Drives straight on from a place at the station. Gives the car once some seconds have passed. */
function driveFrom(id, place, heading, speed, seconds) {
  const city = makeCity(town, WEATHER.clear);
  const [x, z] = placeAtStation(place);
  const car = new Vehicle(CARS[id], city, x, z, heading);
  car.hold = false;
  car.velocity = [Math.sin(heading) * speed, 0, -Math.cos(heading) * speed];
  car.wheels.forEach((wheel) => (wheel.spin = speed / car.spec.radius));
  for (let time = 0; time < seconds; time += STEP) {
    car.throttle = 0.15;
    car.step(STEP);
  }

  return { car, distance: Math.hypot(car.position[0] - x, car.position[2] - z) };
}

const NORTH = -gasStation.turn; // from the street towards the station
for (const id of ['city65', 'truck64']) {
  for (const [name, out] of [
    ['between the pumps and the kiosk', 1.6],
    ['on the outer side of the pumps', ISLAND.out + 1.7],
  ]) {
    const { car, distance } = driveFrom(id, [-8, out], EAST, 4, 3);
    check(
      !car.hits.length && distance > 9,
      `${id} drives through ${name}: ${distance.toFixed(1)} m, ${car.hits.length} hits`,
    );
  }

  for (const [name, along, box] of [
    ['the pumps', 0, PUMPS],
    ['the tall sign', -1.5, SIGN],
    ['the air', 3.4, AIR],
  ]) {
    const start = name === 'the tall sign' ? 17 : 7;
    const { car } = driveFrom(id, [along, start], NORTH, 5, 3);
    const nose = Math.min(...car.corners().map((corner) => distanceTo(box, corner)));
    check(car.hits.length > 0 && nose < 1.5, `${id} is stopped by ${name}`);
  }
}

for (const { id, path } of SCENARIOS) {
  const nearest = Math.min(
    ...path.flatMap((place) => gasStation.solids.map((box) => distanceTo(box, place))),
  );
  check(nearest > 25, `${id}: the way passes ${nearest.toFixed(0)} m from it`);
}

const city = makeCity(town, WEATHER.clear);
const isSolid = (box) => city.inside(box.x, box.z);
check(!gasStation.solids.some(isSolid), 'nothing of it stands in a house');
const things = [...town.props, ...town.parked].filter(({ x }) => x !== undefined);
const closest = Math.min(
  ...things.flatMap(({ x, z }) => gasStation.solids.map((box) => distanceTo(box, [x, z]))),
);
check(closest > 1.5, `the nearest thing in the street is ${closest.toFixed(1)} m away`);

// Nobody in town knows of it, so nobody may have to go round it.
const { start } = SCENARIOS[0];
const traffic = new Traffic(city, CARS, dice(23));
const player = new Vehicle(CARS.city65, city, start.x, start.z, start.heading);
const run = { time: 0, wait: 9, green: 5, go: true };
let person = Infinity;
let driver = Infinity;
for (let i = 0; i < 90 / TOWN_STEP; i++) {
  run.time += TOWN_STEP;
  traffic.step(TOWN_STEP, player, run);
  if (i % 10 === 0) {
    for (const box of [KIOSK, PUMPS, AIR, SIGN]) {
      person = Math.min(person, ...traffic.people.map(({ x, z }) => distanceTo(box, [x, z])));
      const places = traffic.riders.map(({ obstacle: { x, z } }) => [x, z]);
      driver = Math.min(driver, ...places.map((place) => distanceTo(box, place)));
    }
  }
}

check(person > 0.4, `people stay ${person.toFixed(1)} m away from it`);
check(driver > 2, `drivers stay ${driver.toFixed(1)} m away from it`);

console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
