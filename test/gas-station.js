// node test/gas-station.js : the pumps and the kiosk stop a car, there is room to drive through on
// both sides of the pumps, the lanes lead in from the main street and out to it, and it all
// stands clear of the scored routes, the traffic and the people. Those who work there keep to their
// work, make room for a car and come back. Replays of older drives find the houses that stood there.

import { CARS, WEATHER } from '../js/driving/cars.js';
import { Vehicle } from '../js/driving/vehicle.js';
import { dice } from '../js/numbers.js';
import { makeCity, SCENARIOS } from '../js/town/city.js';
import { fromText, toText } from '../js/game/recording.js';
import { beside, howFarAlong, partOf } from '../js/town/curves.js';
import { ISLAND, LANE, gasStation, placeAtStation } from '../js/town/gas-station.js';
import { listDoors } from '../js/town/doors.js';
import { townBeforeStation } from '../js/town/town-before-station.js';
import { Traffic } from '../js/traffic/traffic.js';

const STEP = 1 / 300;
const TOWN_STEP = 1 / 100;
const ALONG = -Math.PI / 2 - gasStation.turn; // along the front of the station, in driving direction
const [KIOSK, PUMPS, AIR, SIGN] = gasStation.solids;
const AIR_OUT = -1.1; // from the front of the kiosk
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

/** Metres from the edge of a box to a car or scooter in the traffic. */
function distanceToRider(box, { obstacle }) {
  const { a, hx, hz, x, z } = obstacle;
  const [cos, sin] = [Math.cos(a), Math.sin(a)];
  const corners = [-1, 0, 1].flatMap((right) =>
    [-1, 0, 1].map((back) => [
      x + right * hx * cos - back * hz * sin,
      z + right * hx * sin + back * hz * cos,
    ]),
  );
  return Math.min(...corners.map((corner) => distanceTo(box, corner)));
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

const TOWARDS = -gasStation.turn; // the front of the station
for (const id of ['city65', 'truck64']) {
  for (const [name, out] of [
    ['between the pumps and the kiosk', 1.6],
    ['on the outer side of the pumps', ISLAND.out + 1.7],
  ]) {
    const { car, distance } = driveFrom(id, [8, out], ALONG, 4, 3);
    check(
      !car.hits.length && distance > 9,
      `${id} drives through ${name}: ${distance.toFixed(1)} m, ${car.hits.length} hits`,
    );
  }

  for (const [name, start, heading, box] of [
    ['the pumps', [0, 5.9], TOWARDS, PUMPS],
    ['the air', [7, AIR_OUT], ALONG, AIR],
    ['the tall sign', [-1.5, 17], TOWARDS, SIGN],
  ]) {
    const { car } = driveFrom(id, start, heading, 5, 3);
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
const isOnTar = ([x, z]) => city.isTarred(x, z);
check(!gasStation.solids.some(isSolid), 'nothing of it stands in a house');
const things = [...town.props, ...town.parked].filter(({ x }) => x !== undefined);
const closest = Math.min(
  ...things.flatMap(({ x, z }) => gasStation.solids.map((box) => distanceTo(box, [x, z]))),
);
check(closest > 1.5, `the nearest thing in the street is ${closest.toFixed(1)} m away`);

// Only those who work there know of it, so nobody else may have to go round it.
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
      const others = traffic.people.filter(({ routine }) => !routine);
      person = Math.min(person, ...others.map(({ x, z }) => distanceTo(box, [x, z])));
      driver = Math.min(driver, ...traffic.riders.map((rider) => distanceToRider(box, rider)));
    }
  }
}

check(person > 0.4, `people stay ${person.toFixed(1)} m away from it`);
check(driver > 2, `drivers stay ${driver.toFixed(1)} m away from it`);

// ---------- the lanes

const headingAt = (line, along) => {
  const [[x, z], [nextX, nextZ]] = partOf(line, along, along + 0.5);
  return Math.atan2(nextX - x, z - nextZ);
};

for (const [name, lane, end] of [
  ['in', gasStation.laneIn, gasStation.laneIn[0]],
  ['out', gasStation.laneOut, gasStation.laneOut.at(-1)],
]) {
  const { path, wide } = town.surfaces[0];
  const along = howFarAlong(path, end);
  const [[x, z]] = partOf(path, along, along + 0.5);
  const fromMiddle = Math.hypot(x - end[0], z - end[1]);
  check(fromMiddle < wide / 2, `the lane ${name} reaches the tar of the main street`);
  const solids = [...gasStation.solids, ...town.poles];
  const nearest = Math.min(...lane.flatMap((at) => solids.map((box) => distanceTo(box, at))));
  check(nearest > LANE / 2, `nothing solid stands in the lane ${name}: ${nearest.toFixed(1)} m`);
  const isTarred = lane.every(isOnTar);
  check(isTarred, `the lane ${name} is tarred all the way`);
}

// Cars drive on the right. From the town one turns left into the first lane, and the second one leads
// back towards the town.
const { laneIn, laneOut } = gasStation;
const lastOf = (lane) => headingAt(lane, howFarAlong(lane, lane.at(-1)) - 0.6);
check(Math.cos(headingAt(laneIn, 0) - Math.PI) > 0.9, 'the lane in leads straight off the street');
check(Math.sin(lastOf(laneOut)) > 0.3, 'the lane out turns towards the town');
const isRoomy = [-LANE, LANE].every((side) =>
  [laneIn, laneOut].every((lane) => beside(lane, side / 2).every(([x, z]) => !city.inside(x, z))),
);
check(isRoomy, 'no house stands in a lane');

// ---------- the people who work there

const { workers } = traffic;
const awayFrom = (worker, { x, z }) => Math.hypot(worker.x - x, worker.z - z);
const homeOf = (worker) => worker.routine.stops;
const isHome = (worker) => homeOf(worker).some((stop) => awayFrom(worker, stop) < 6);
check(workers.length === 2 && workers.every(isHome), 'two people are at work outside');

function watchWorkers(seconds, car, eachStep = () => {}) {
  const seen = workers.map(() => new Set());
  let throughThings = 0;
  for (let time = 0; time < seconds; time += TOWN_STEP) {
    eachStep(time);
    traffic.step(TOWN_STEP, car, run);
    workers.forEach((worker, i) => {
      const { act, doll, routine } = worker;
      if (act && !routine.way) {
        seen[i].add(routine.next);
      }

      if (
        !doll &&
        !worker.wary &&
        [KIOSK, PUMPS].some((box) => !distanceTo(box, [worker.x, worker.z]))
      ) {
        throughThings++;
      }
    });
  }

  return { seen, throughThings };
}

const calm = watchWorkers(75, player);
check(
  calm.seen.every((stops, i) => stops.size === homeOf(workers[i]).length),
  `they do everything in turn: ${calm.seen.map(({ size }) => size).join(' and ')} things`,
);
check(!calm.throughThings, 'they never walk through the pumps or the kiosk');

// A car comes along between the pumps and the street, and later stands far away again.
const [startX, startZ] = placeAtStation([8, 5.2]);
const visitor = new Vehicle(CARS.city65, city, startX, startZ, ALONG);
let wasWary = 0;
watchWorkers(5, visitor, (time) => {
  const [x, z] = placeAtStation([8 - time * 3.5, 5.2]);
  visitor.position = [x, visitor.position[1], z];
  visitor.velocity = [Math.sin(visitor.heading) * 3.5, 0, -Math.cos(visitor.heading) * 3.5];
  wasWary = Math.max(wasWary, workers.filter(({ saw }) => saw).length);
});
check(wasWary > 0, `${wasWary} of them noticed the car`);
// One who stepped back onto the edge of the island may step down from it again.
const later = watchWorkers(75, player);
check(
  later.seen.every((stops) => stops.size >= 4) && later.throughThings < 0.5 / TOWN_STEP,
  'afterwards they are back at work',
);

const old = new Traffic(makeCity(town, WEATHER.clear), CARS, dice(23));
const count = old.people.length;
old.leaveOutWorkers();
check(old.people.length === count - 2, 'replays of older drives go without them');
const drive = { seed: 5, green: 4.5, steps: 5, events: [], controls: [[0, 0, 0]] };
const sample = { x: 0, z: 0, heading: 0 };
const text = toText({ ...drive, samples: [sample, sample] });
check(fromText(text).hasStationPlot, 'a new drive is replayed with them');
const before = btoa(String.fromCharCode(13 * 2) + atob(text).slice(1));
check(!fromText(before).hasStationPlot, 'one from before the station moved without');

// ---------- the town before the station had its plot

const houses = makeCity(townBeforeStation, WEATHER.clear);
const onPlot = [PUMPS, KIOSK, SIGN];
check(
  onPlot.every(({ x, z }) => houses.inside(x, z) && !city.inside(x, z)),
  'older drives find houses there',
);
const near = ({ x, z }) => Math.hypot(x - gasStation.x, z - gasStation.z) < 14;
const doors = [houses, city].map((where) => listDoors(where).filter(near).length);
check(doors[0] > 2 && !doors[1], `${doors[0]} doors then, and none on the plot now`);

console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
