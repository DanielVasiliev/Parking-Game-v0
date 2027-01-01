// node test/comings-by-car.js : cars that come, park and go, and the cars parked beside the road.
// Every place leaves the traffic, the doors and both scored routes free; the drivers get out, go into
// a house, come back and drive on without touching anything, also after a knock; the same drive goes
// the same way again, and older drives are replayed without them.

import rapier from '../lib/rapier.mjs';
import { CARS, WEATHER } from '../js/driving/cars.js';
import * as Crash from '../js/driving/crash.js';
import { fromText, Recording, toText } from '../js/game/recording.js';
import { dice } from '../js/numbers.js';
import { knockDown } from '../js/people/reactions.js';
import { makeCity, SCENARIOS } from '../js/town/city.js';
import { withPointEvery } from '../js/town/curves.js';
import { places as deliveryPlaces } from '../js/town/deliveries.js';
import { blocksDoor, listDoors } from '../js/town/doors.js';
import { addMoreParkedCars } from '../js/town/more-parked-cars.js';
import { addStreetServices } from '../js/town/street-services.js';
import { keepOffKerbs } from '../js/traffic/off-the-kerb.js';
import { Traffic } from '../js/traffic/traffic.js';

const ROOM_FOR_TRAFFIC = 0.95; // metres from the middle of a lane to a car; the widest car needs 0.9
const ROOM_FOR_PLAYER = 2.2; // the same on the scored routes
const STEP = 1 / 60;
let failures = 0;

function check(passed, text) {
  if (!passed) {
    failures++;
  }

  console.log((passed ? 'ok   ' : 'FAIL ') + text);
}

const { city: town, start } = SCENARIOS[0];

function distanceTo({ a = 0, hx, hz, x, z }, [pointX, pointZ]) {
  const [dx, dz] = [pointX - x, pointZ - z];
  const across = Math.abs(dx * Math.cos(a) + dz * Math.sin(a)) - hx;
  const along = Math.abs(dx * Math.sin(a) - dz * Math.cos(a)) - hz;
  return Math.hypot(Math.max(0, across), Math.max(0, along));
}

/** Points on the outline of a box, close together. */
function outlineOf({ a = 0, hx, hz, x, z }) {
  const points = [];
  for (let i = -1; i <= 1; i += 0.1) {
    for (const [across, along] of [
      [hx, hz * i],
      [-hx, hz * i],
      [hx * i, hz],
      [hx * i, -hz],
    ]) {
      points.push([
        x + Math.cos(a) * across - Math.sin(a) * along,
        z + Math.sin(a) * across + Math.cos(a) * along,
      ]);
    }
  }

  return points;
}

const nearest = (box, points) => Math.min(...points.map((point) => distanceTo(box, point)));
const isTouching = (box, other) =>
  nearest(box, outlineOf(other)) < 0.02 || nearest(other, outlineOf(box)) < 0.02;

// ---------- the places

const newCity = () => {
  const made = makeCity(town, WEATHER.clear);
  addMoreParkedCars(made);
  addStreetServices(made);
  return made;
};

const city = newCity();
const doors = listDoors(city);
const lanes = Object.values(town.traffic.lines).flatMap((line) => withPointEvery(line, 0.4));
const routes = SCENARIOS.flatMap(({ path }) => withPointEvery(path, 0.4));
const standing = city.obstacles.filter(({ isLater, kind }) => kind !== 'wall' || isLater);

/** People go in and out at the doors of the houses, as in the game. */
function addDoors(place) {
  const ofHouses = listDoors(place).filter(({ kind }) => kind === 'door');
  place.doors = ofHouses.map((door) => ({
    ...door,
    y: place.ground(door.x, door.z),
    w: 0.56,
    h: 2.2,
  }));
}

addDoors(city);
const still = new Traffic(city, CARS, dice(5));
still.addMoreCars();
still.addMail();
still.addLoopTram();
still.addVisitors();
keepOffKerbs(still);
const visitors = still.riders.filter(({ visitor }) => visitor);

const boxOn = ({ line, obstacle }, along) => {
  const [x, z] = line.at(along);
  const a = line.heading(along - 0.5, along + 0.5);
  return { x, z, a, hx: obstacle.hx, hz: obstacle.hz };
};

const stops = visitors.flatMap((rider) =>
  rider.stops.map(({ along, place }) => ({ place, box: boxOn(rider, along) })),
);
const parked = city.moreParked.map((box) => ({ box }));
const report = (places, isWrong, text) => {
  const found = places.filter(isWrong).map(({ box }) => `${box.x.toFixed(1)}, ${box.z.toFixed(1)}`);
  check(!found.length, `${text} ${found.join(' | ')}`);
};

check(
  visitors.length === 7 && parked.length >= 14,
  `${visitors.length} cars come and go, ${parked.length} more are parked`,
);
for (const [name, places] of [
  ['stops', stops],
  ['parked cars', parked],
]) {
  const isInWall = ({ box }) => outlineOf(box).some((point) => city.inside(...point));
  const isAtDelivery = ({ box }) =>
    deliveryPlaces.some(({ x, z }) => Math.hypot(x - box.x, z - box.z) < 5);
  report(places, isInWall, `${name}: none is in a wall`);
  report(places, ({ box }) => nearest(box, lanes) < ROOM_FOR_TRAFFIC, `${name}: traffic can pass`);
  report(places, ({ box }) => nearest(box, routes) < ROOM_FOR_PLAYER, `${name}: off scored routes`);
  report(
    places,
    ({ box }) => standing.some((thing) => thing !== box && isTouching(box, thing)),
    `${name}: none touches a thing in the street`,
  );
  report(
    places,
    ({ box }) => doors.some((door) => blocksDoor(door, box, -0.45)),
    `${name}: none is in front of a door`,
  );
  report(places, isAtDelivery, `${name}: none is where a delivery truck may stand`);
}

report(stops, ({ place }) => !place, 'every stop has a house door to go to');

/** Every car, van and tram passes the parked cars on its way. */
const scraped = new Set();
for (const rider of still.riders.filter(({ spec }) => spec)) {
  for (let along = 0; along < rider.line.len; along += 0.5) {
    const box = boxOn(rider, along);
    for (const car of city.moreParked) {
      if (Math.hypot(car.x - box.x, car.z - box.z) < 9 && isTouching(box, car)) {
        scraped.add(`${rider.lineName} ${car.x}, ${car.z}`);
      }
    }
  }
}

check(!scraped.size, `nobody's way leads through a parked car ${[...scraped].join(' | ')}`);

// ---------- coming and going

const player = {
  position: [start.x, 0, start.z],
  velocity: [0, 0, 0],
  angularVelocity: [0, 0, 0],
  rotation: [0, 0, 0, 1],
  wheels: [],
  throttle: 0,
  speed: 0,
  heading: 0,
  steer: 0,
  spec: CARS.city65,
  hits: [],
  corners: () => [
    [start.x - 0.6, start.z - 1.5],
    [start.x + 0.6, start.z - 1.5],
    [start.x + 0.6, start.z + 1.5],
    [start.x - 0.6, start.z + 1.5],
  ],
};

/** Lets the town live. "each" is called after every step. Returns the traffic and what they did. */
function letDrive(seconds, { hasComings = true, each = () => {}, seed = 5 } = {}) {
  const place = makeCity(town, WEATHER.clear);
  if (hasComings) {
    addMoreParkedCars(place);
  }

  addStreetServices(place);
  addDoors(place);
  Crash.start(place);
  const traffic = new Traffic(place, CARS, dice(seed));
  traffic.addMoreCars();
  traffic.addMail();
  if (hasComings) {
    traffic.addVisitors();
  }

  keepOffKerbs(traffic);

  const cars = traffic.riders.filter((rider) => rider.visitor);
  const log = cars.map(() => ({ arrived: 0, wentIn: 0, left: 0 }));
  const run = { time: 0, wait: 0, green: 5, go: false };
  for (let i = 0; i < seconds / STEP; i++) {
    const before = cars.map(({ parked, visitor }) => ({ parked, stage: visitor.plan.stage }));
    traffic.step(STEP, player, run);
    place.loose?.step(STEP, player);
    cars.forEach(({ parked, visitor }, k) => {
      const isInside = visitor.state !== 'ride' && visitor.plan.stage === 'inside';
      log[k].arrived += Number(parked && !before[k].parked);
      log[k].wentIn += Number(isInside && before[k].stage !== 'inside');
      log[k].left += Number(before[k].parked && !parked);
    });
    each(traffic, cars, i * STEP);
    if (run.go) {
      run.time += STEP;
    } else {
      run.wait += STEP;
      run.go = run.wait > run.green;
    }
  }

  return { traffic, cars, log };
}

const others = ({ riders }) =>
  riders.filter((rider) => !rider.stops).reduce((sum, { trip }) => sum + (trip || 0), 0);
const total = (log, what) => log.reduce((sum, entry) => sum + entry[what], 0);

await rapier.init();
Crash.useLibrary(rapier);
const walks = [];
const usual = letDrive(240, {
  each(_, cars) {
    for (const { visitor } of cars) {
      const isOutside = visitor.state !== 'ride' && visitor.plan.phase === 'go';
      if (isOutside && city.inside(visitor.x, visitor.z)) {
        walks.push(`${visitor.x.toFixed(1)}, ${visitor.z.toFixed(1)}`);
      }
    }
  },
});
check(
  usual.log.every(({ arrived, left }) => arrived >= 1 && left >= 1),
  `in 240 s they arrive ${total(usual.log, 'arrived')} times and drive off ${total(usual.log, 'left')} times`,
);
check(total(usual.log, 'wentIn') >= 7, `and go into a house ${total(usual.log, 'wentIn')} times`);
check(!walks.length, `nobody walks through a wall ${walks[0] ?? ''}`);
check(
  usual.cars.every(({ obstacle }) => !obstacle.gone && !obstacle.pose),
  'nobody runs into one of their cars',
);
const without = letDrive(240, { hasComings: false });
const [driven, usually] = [others(usual.traffic), others(without.traffic)];
check(
  driven > usually * 0.93,
  `everybody else drives ${Math.round(driven)} m, without them ${Math.round(usually)} m`,
);

const placesOf = ({ people, riders }) =>
  JSON.stringify([...people, ...riders.map(({ obstacle }) => obstacle)].map(({ x, z }) => [x, z]));
const [once, again] = [letDrive(20), letDrive(20)];
check(placesOf(once.traffic) === placesOf(again.traffic), 'the same drive goes the same way again');

// ---------- a knock

const knocked = letDrive(75, {
  each(traffic, [car]) {
    const { visitor } = car;
    if (!car.wasKnocked && visitor.state === 'walk' && visitor.plan.phase === 'go') {
      car.wasKnocked = true;
      knockDown(traffic, visitor, [1.5, 0]);
    }
  },
});
check(
  knocked.cars[0].wasKnocked && knocked.log[0].left >= 1,
  'a driver who is knocked over gets up, gets in and drives on',
);

// ---------- replays

const recording = new Recording({ seed: 9, green: 5 });
const standstill = { position: [0, 0, 0], heading: 0, direction: 1, hold: true };
Object.assign(standstill, { steer: 0, throttle: 0, brake: 0 });
recording.before(standstill);
recording.after(standstill);
recording.finish(standstill);
const text = toText(recording);
const asFormat = (format) => btoa(String.fromCharCode(format * 2) + atob(text).slice(1));
check(fromText(text).hasComings, 'a new drive is replayed with them');
check(
  !fromText(asFormat(20)).hasComings && fromText(asFormat(20)).hasMoreCars,
  'one from before them without',
);

console.log(failures ? `${failures} failed` : 'all passed');
process.exitCode = failures ? 1 : 0;
