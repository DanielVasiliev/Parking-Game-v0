// node test/tram-loop.js : the tram between the station and the market. It fits through the streets,
// its wire is held everywhere, it stops, rings and drives on, people get in and out through its
// doors, it waits at a red light and for a car in its way, nothing can push it, and the rest of the
// traffic still gets along.

import rapier from '../lib/rapier.mjs';
import { CARS, WEATHER } from '../js/driving/cars.js';
import * as Crash from '../js/driving/crash.js';
import { Vehicle } from '../js/driving/vehicle.js';
import { dice } from '../js/numbers.js';
import { isAtDoor } from '../js/people/travellers.js';
import { makeCity, SCENARIOS } from '../js/town/city.js';
import { addMoreParkedCars } from '../js/town/more-parked-cars.js';
import { TRAM, besideTram } from '../js/town/tram-line.js';
import { atLoop, tramLoop } from '../js/town/tram-loop.js';
import { keepOffKerbs } from '../js/traffic/off-the-kerb.js';
import { Traffic } from '../js/traffic/traffic.js';

const STEP = 1 / 60;
const { hangers, signs, stops, track } = tramLoop;
let failures = 0;

function check(passed, text) {
  if (!passed) {
    failures++;
  }

  console.log((passed ? 'ok   ' : 'FAIL ') + text);
}

const [{ city: town, start, path }] = SCENARIOS;
const [, second] = SCENARIOS;
const city = makeCity(town, WEATHER.clear);
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

// ---------- the line

function poseAt(s) {
  const front = track.at(s + TRAM.toBogie);
  const rear = track.at(s - TRAM.toBogie);
  const heading = Math.atan2(front[0] - rear[0], rear[1] - front[1]);
  return { x: (front[0] + rear[0]) / 2, z: (front[1] + rear[1]) / 2, heading };
}

/** Places around the tram, a little further out than its walls. */
function around(pose, margin) {
  const places = [];
  for (let back = -TRAM.halfLength; back <= TRAM.halfLength; back += 0.5) {
    const isEnd = Math.abs(back) > 5.5;
    for (const side of [-1, 1]) {
      places.push(besideTram(pose, side * (TRAM.halfWidth - (isEnd ? 0.2 : 0) + margin), back));
    }
  }

  return places;
}

const standing = city.obstacles.filter(
  ({ kind, onlyPeople }) => !onlyPeople && !['car', 'truck', 'scooter', 'bike'].includes(kind),
);
const tight = [];
for (let s = 0; s < track.len; s += 0.5) {
  const places = around(poseAt(s), 0.15);
  const isTight = places.some(
    ([x, z]) =>
      city.inside(x, z) ||
      city.walkAt(x, z) ||
      standing.some(({ a = 0, hx, hz, x: thingX, z: thingZ }) => {
        const [dx, dz] = [x - thingX, z - thingZ];
        return (
          Math.abs(dx * Math.cos(a) + dz * Math.sin(a)) < hx &&
          Math.abs(dx * Math.sin(a) - dz * Math.cos(a)) < hz
        );
      }),
  );
  if (isTight) {
    tight.push(s);
  }
}

check(!tight.length, `it passes houses, sidewalks and things ${tight.join(' ')}`);

const nearestRoute = Math.min(
  ...[path, second.path].flatMap((route) =>
    route.flatMap((place) => track.points.map((point) => distance(place, point))),
  ),
);
check(nearestRoute > 15, `the marked routes stay ${nearestRoute.toFixed(0)} m away from the track`);

let farthestWire = 0;
hangers.forEach(({ s }, i) => {
  const to = hangers[i + 1]?.s ?? track.len;
  const [a, b] = [track.at(s), track.at(to)];
  for (let between = s; between < to; between += 0.5) {
    const [x, z] = track.at(between);
    const off = ((b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0])) / distance(a, b);
    farthestWire = Math.max(farthestWire, Math.abs(off));
  }
});
check(
  farthestWire < 0.45,
  `the wire hangs over the track, ${farthestWire.toFixed(2)} m off at most`,
);
const hasWall = (s) =>
  [1, -1].some((side) => {
    for (let o = 1; o < tramLoop.farthestWall; o += 0.1) {
      if (city.inside(...atLoop(s, o * side))) {
        return true;
      }
    }

    return false;
  });
check(
  hangers.every(({ s }) => hasWall(s)),
  'there is a house for each of its cables',
);
const spots = [...signs.map(({ place }) => place), ...stops.flatMap(({ waiting }) => waiting)];
check(
  spots.every(
    ([x, z]) => !city.inside(x, z) && distance([x, z], track.at(track.nearest([x, z]))) > 2,
  ),
  'signs and waiting people stand clear of it',
);

// ---------- a few rounds

const middleOf = (x, z, hx = 0.6, hz = 1.5) => [
  [x - hx, z - hz],
  [x + hx, z - hz],
  [x + hx, z + hz],
  [x - hx, z + hz],
];
const far = {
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
  corners: () => middleOf(start.x, start.z),
};

/** Lets the town live. "each" is called after every step. */
function letDrive(
  seconds,
  { hasTram = true, stopsHalfway = true, each = () => {}, seed = 5, player = far } = {},
) {
  const place = makeCity(town, WEATHER.clear);
  addMoreParkedCars(place);
  Crash.start(place);
  const traffic = new Traffic(place, CARS, dice(seed));
  traffic.addMoreCars();
  traffic.addMail();
  if (hasTram) {
    traffic.addLoopTram(stopsHalfway);
  }

  traffic.addVisitors();
  keepOffKerbs(traffic);

  const run = { time: 0, wait: 0, green: 5, go: true };
  for (let i = 0; i < seconds / STEP; i++) {
    traffic.step(STEP, player, run);
    place.loose?.step(STEP, player);
    run.time += STEP;
    each(traffic, i * STEP);
    traffic.events.length = 0;
  }

  return traffic;
}

await rapier.init();
Crash.useLibrary(rapier);
const visits = [];
const wrong = new Set();
const rides = new Map();
let rings = 0;
let fastest = 0;
let wasParked = false;
let waitedForRed = false;
let last = new Map();
const usual = letDrive(240, {
  each(traffic, time) {
    const { loopTram: tram } = traffic;
    const { rider } = tram;
    rings += traffic.events.filter(({ type }) => type === 'trambell').length;
    if (rider.parked && !wasParked) {
      visits.push({ stop: rider.served, time });
    }

    wasParked = rider.parked;
    waitedForRed ||= rider.held && rider.pace === 0 && !traffic.isGreen(rider);
    if (tram.doorsOpen > 0 && tram.speed > 0) {
      wrong.add('moves with open doors');
    }

    const now = new Map();
    for (const person of rider.travellers) {
      const isRiding = person.state === 'ride';
      if (isRiding !== (rides.get(person)?.isRiding ?? isRiding)) {
        rides.get(person).changes++;
      }

      rides.set(person, { changes: 0, ...rides.get(person), isRiding });
      if (isRiding === traffic.people.includes(person)) {
        wrong.add('somebody is in the tram and in the street');
      }

      if (isRiding) {
        continue;
      }

      const { x, z } = person;
      now.set(person, [x, z]);
      if (last.has(person) && person.plan.place?.type === 'tram') {
        fastest = Math.max(fastest, distance(last.get(person), [x, z]) / STEP);
      }

      if (isAtDoor(person) && tram.doorsOpen < 0.9) {
        wrong.add('somebody goes through a closed door');
      }

      const pose = poseAt(rider.along);
      const right = (x - pose.x) * Math.cos(pose.heading) + (z - pose.z) * Math.sin(pose.heading);
      const back = (z - pose.z) * Math.cos(pose.heading) - (x - pose.x) * Math.sin(pose.heading);
      const width = TRAM.halfWidth - (Math.abs(back) > 5.5 ? 0.2 : 0); // it is narrower at the ends
      const isInside = Math.abs(right) < width && Math.abs(back) < 6.4;
      // Whoever crosses the street right behind the moving tram may brush its tail.
      const isPasserBy = tram.speed > 1 && person.plan.place?.type !== 'tram';
      if (isInside && !isPasserBy && !TRAM.doors.some((door) => Math.abs(back - door) < 0.4)) {
        wrong.add(`somebody stands in its wall at ${time.toFixed(0)} s`);
      }
    }

    last = now;
  },
});
check(
  visits.length >= 4 && visits.every(({ stop }, i) => stop === i % stops.length),
  `in 240 s it calls at ${visits.map(({ stop }) => stops[stop].name).join(', ')}`,
);
check(rings >= visits.length - 1, `it rings its bell before it leaves (${rings})`);
check(waitedForRed, 'it waits at a red light');
check(!wrong.size, `people only get in and out through open doors ${[...wrong].join(', ')}`);
check(fastest < 2.5, `nobody jumps at its doors: ${fastest.toFixed(1)} m/s at most`);
const changes = [...rides.values()].map(({ changes }) => changes);
check(
  changes.every((number) => number >= 1) && changes.reduce((a, b) => a + b) >= 12,
  `all of them get in or out, and again and again (${changes.join(', ')} times)`,
);
const wayOf = ({ riders }) =>
  riders.filter((rider) => !rider.stops).reduce((sum, { trip }) => sum + (trip || 0), 0);
const [driven, usually] = [wayOf(usual), wayOf(letDrive(240, { hasTram: false }))];
check(
  driven > usually * 0.92,
  `everybody else drives ${Math.round(driven)} m, without it ${Math.round(usually)} m`,
);
const older = letDrive(20, { stopsHalfway: false }).loopTram.rider;
check(
  older.stops.length === 2 && older.travellers.every(({ goal }) => goal < 2),
  'replays of older drives go without the stop halfway',
);
const placesOf = ({ people, riders }) =>
  JSON.stringify([...people, ...riders.map(({ obstacle }) => obstacle)].map(({ x, z }) => [x, z]));
const [once, again] = [letDrive(20), letDrive(20)];
check(placesOf(once) === placesOf(again), 'the same drive goes the same way again');

// ---------- a car in its way, and one that runs into it

const [inTheWayX, inTheWayZ] = track.at(60);
let nearest = Infinity;
let isRung = false;
letDrive(50, {
  player: {
    ...far,
    position: [inTheWayX, 0, inTheWayZ],
    corners: () => middleOf(inTheWayX, inTheWayZ),
  },
  each({ events, loopTram }) {
    const front = track.at(loopTram.rider.along + TRAM.halfLength);
    nearest = Math.min(nearest, distance(front, [inTheWayX, inTheWayZ]) - 1.5);
    isRung ||= nearest < 6 && events.some(({ type }) => type === 'trambell');
  },
});
check(
  nearest > 0.4 && nearest < 6,
  `it stops ${nearest.toFixed(1)} m in front of a car on the rails`,
);
check(isRung, 'and rings its bell at it');

{
  const place = makeCity(town, WEATHER.clear);
  Crash.start(place);
  const traffic = new Traffic(place, CARS, dice(5));
  traffic.addLoopTram();
  const { obstacle } = traffic.loopTram.rider;
  const before = [obstacle.x, obstacle.z];
  const car = new Vehicle(CARS.city65, place, obstacle.x + 1, obstacle.z + 9, 0);
  let closest = Infinity;
  for (let i = 0; i < 300 * 6; i++) {
    Object.assign(car, { throttle: 1, hold: false });
    car.step(1 / 300);
    traffic.step(1 / 300, car, { time: i / 300, wait: 0, green: 5, go: true });
    place.loose?.step(1 / 300, car);
    closest = Math.min(closest, car.position[2] - obstacle.z);
  }

  check(car.hits.length > 0, 'a car that runs into it counts as a crash');
  check(distance(before, [obstacle.x, obstacle.z]) < 0.001, 'the tram does not move');
  check(closest > TRAM.halfWidth + 0.8, `the car stays outside (${closest.toFixed(2)} m)`);
}

console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
