// node test/street-services.js : fire hydrants, mailboxes and phone booths. Every place leaves doors,
// windows, traffic, people and both scored routes free, a car is stopped by them, the town goes on
// around them, and older drives are replayed without them.

import { CARS, WEATHER } from '../js/driving/cars.js';
import { Vehicle } from '../js/driving/vehicle.js';
import { fromText, Recording, toText } from '../js/game/recording.js';
import { dice } from '../js/numbers.js';
import { makeCity, SCENARIOS } from '../js/town/city.js';
import { withPointEvery } from '../js/town/curves.js';
import { places as truckPlaces, truckObstacle } from '../js/town/deliveries.js';
import { placeSigns } from '../js/town/direction-signs.js';
import { blocksDoor, listDoors } from '../js/town/doors.js';
import { groundFloor, listHouses, pointOn } from '../js/town/house-fronts.js';
import { placeRoundSigns } from '../js/town/round-signs.js';
import { addStreetServices, services } from '../js/town/street-services.js';
import { Traffic } from '../js/traffic/traffic.js';

const ROOM_FOR_TRAFFIC = 1; // metres from the middle of a lane; the widest car needs 0.9
const ROOM_FOR_PLAYER = 2.2; // the same on the scored routes, where none of them must matter
const ROOM_FOR_PLAYER_AT_WALL = 1.3; // for mailboxes, which reach 22 cm out of the wall
const ROOM_FOR_PEOPLE = 0.35;
const LEAST = { hydrant: 20, mailbox: 12, booth: 8 };
let failures = 0;

function check(passed, text) {
  if (!passed) {
    failures++;
  }

  console.log((passed ? 'ok   ' : 'FAIL ') + text);
}

const { city: town } = SCENARIOS[0];
const newCity = (hasServices = true) => {
  const city = makeCity(town, WEATHER.clear);
  if (hasServices) {
    addStreetServices(city);
  }

  return city;
};

function distanceTo({ a = 0, hx, hz, x, z }, [pointX, pointZ]) {
  const [dx, dz] = [pointX - x, pointZ - z];
  const across = Math.abs(dx * Math.cos(a) + dz * Math.sin(a)) - hx;
  const along = Math.abs(dx * Math.sin(a) - dz * Math.cos(a)) - hz;
  return Math.hypot(Math.max(0, across), Math.max(0, along));
}

/** Points on the outline of a box, close together. */
function outlineOf({ a = 0, hx, hz, x, z }) {
  const points = [];
  for (let i = -1; i <= 1; i += 0.2) {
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

// ---------- the places

const city = newCity();
const boxes = city.services;
for (const [kind, least] of Object.entries(LEAST)) {
  const count = boxes.filter((box) => box.kind === kind).length;
  check(count >= least, `${count} of the kind ${kind}`);
}

const doors = listDoors(city);
const lanes = Object.values(town.traffic.lines).flatMap((line) => withPointEvery(line, 0.4));
const routes = SCENARIOS.flatMap(({ path }) => withPointEvery(path, 0.4));
const standing = [
  ...city.obstacles.filter((thing) => !thing.service && (thing.kind !== 'wall' || thing.isLater)),
  ...truckPlaces.map((place) => truckObstacle({ ...place, type: 'canvas' })),
];
const traffic = new Traffic(newCity(false), CARS, dice(5));
const goals = traffic.errands.places.map(({ n, x, z }) =>
  n ? [x + n[0] * 0.62, z + n[1] * 0.62] : [x, z],
);
const people = traffic.people.map(({ x, z }) => [x, z]);
const directions = placeSigns(city);
const signs = [...directions, ...placeRoundSigns(city, [], directions)];
const windows = listHouses(city).flatMap((house) =>
  groundFloor(city, house)
    .openings.filter((opening) => opening?.kind === 'window')
    .map(({ c, half }) => ({ at: pointOn(house.wall, c), half })),
);

const checkPlaces = (isWrong, text) => {
  const wrong = boxes.filter(isWrong);
  const list = wrong.map(({ kind, x, z }) => `${kind} ${x.toFixed(1)}, ${z.toFixed(1)}`);
  check(!wrong.length, `${text} ${list.join(' | ')}`);
};

checkPlaces(({ service: { n }, ...box }) => {
  const isInWall = ([x, z]) => city.inside(x + n[0] * 0.03, z + n[1] * 0.03);
  const behind = [box.x - n[0] * (box.hz + 0.4), box.z - n[1] * (box.hz + 0.4)];
  return outlineOf(box).some(isInWall) || !city.inside(behind[0], behind[1]);
}, 'each stands in front of a wall and not in it');
checkPlaces((box) => doors.some((door) => blocksDoor(door, box)), 'none is in front of a door');
checkPlaces(
  (box) => windows.some(({ at, half }) => Math.hypot(at[0] - box.x, at[1] - box.z) < half + box.hx),
  'none is in front of a window',
);
checkPlaces((box) => nearest(box, lanes) < ROOM_FOR_TRAFFIC, 'the traffic can pass everywhere');
checkPlaces(
  (box) =>
    nearest(box, routes) < (box.kind === 'mailbox' ? ROOM_FOR_PLAYER_AT_WALL : ROOM_FOR_PLAYER),
  'none is in the way on a scored route',
);
checkPlaces(
  (box) => nearest(box, [...goals, ...people]) < ROOM_FOR_PEOPLE,
  'none stands where people want to go',
);
checkPlaces(
  (box) =>
    standing.some(
      (other) => nearest(box, outlineOf(other)) < 0.1 || nearest(other, outlineOf(box)) < 0.1,
    ),
  'none touches a thing in the street or a delivery truck',
);
checkPlaces(
  (box) => boxes.some((other) => other !== box && nearest(box, outlineOf(other)) < 1.5),
  'they leave each other room',
);
checkPlaces(
  (box) => signs.some(({ x, z }) => Math.hypot(x - box.x, z - box.z) < 0.8),
  'none hangs or stands at a street sign',
);

// ---------- hitting them

for (const id of ['city65', 'truck64']) {
  for (const kind of ['hydrant', 'booth']) {
    const place = newCity();
    const box = place.services.find((one) => one.kind === kind);
    const [outX, outZ] = box.service.n;
    const heading = Math.atan2(-outX, outZ); // towards the wall
    const far = kind === 'booth' ? 4 : 3.5;
    const car = new Vehicle(CARS[id], place, box.x + outX * far, box.z + outZ * far, heading);
    car.hold = false;
    car.velocity = [-outX * 5, 0, -outZ * 5];
    car.wheels.forEach((wheel) => (wheel.spin = 5 / car.spec.radius));
    const kinds = new Set();
    for (let i = 0; i < 600; i++) {
      car.step(1 / 300);
      car.hits.forEach((hit) => kinds.add(hit.kind ?? hit.obstacle?.kind));
    }

    const gap = nearest(box, car.corners());
    const middle = distanceTo(box, [car.position[0], car.position[2]]);
    check(
      kinds.has(kind) && middle > 0.6,
      `${id} at 18 km/h is stopped by the ${kind} (${gap.toFixed(2)} m from a corner of the car)`,
    );
  }
}

// ---------- replays

const recording = new Recording({ seed: 9, green: 5 });
const still = { position: [0, 0, 0], heading: 0, direction: 1, hold: true };
Object.assign(still, { steer: 0, throttle: 0, brake: 0 });
recording.before(still);
recording.after(still);
recording.finish(still);
const text = toText(recording);
const asFormat = (format) => btoa(String.fromCharCode(format * 2) + atob(text).slice(1));
check(fromText(text).hasStreetServices, 'a new drive is replayed with them');
check(
  !fromText(asFormat(7)).hasStreetServices && fromText(asFormat(7)).hasDeliveries,
  'one from before them without',
);

// ---------- the town goes on around them

/** How far drivers and people get in a minute and a half, and how near people come to one. */
function letLive(hasServices) {
  const place = newCity(hasServices);
  const life = new Traffic(place, CARS, dice(5));
  const { start } = SCENARIOS[0];
  const player = new Vehicle(CARS.city65, place, start.x, start.z, start.heading);
  const run = { time: 0, wait: 9, green: 5, go: true };
  let walked = 0;
  let inside = 0;
  for (let i = 0; i < 90 * 60; i++) {
    run.time += 1 / 60;
    life.step(1 / 60, player, run);
    walked += life.people.reduce((sum, { pace }) => sum + Math.abs(pace || 0) / 60, 0);
    if (i % 10 === 0) {
      inside += life.people.filter(({ x, z }) =>
        boxes.some((box) => Math.abs(box.x - x) < 1 && distanceTo(box, [x, z]) === 0),
      ).length;
    }
  }

  const driven = life.riders.reduce((sum, { trip }) => sum + (trip || 0), 0);
  return { driven, inside, walked };
}

const before = letLive(false);
const now = letLive(true);
check(
  now.driven > before.driven * 0.93,
  `drivers get ${Math.round(now.driven)} m, without them ${Math.round(before.driven)} m`,
);
check(
  now.walked > before.walked * 0.9,
  `people walk ${Math.round(now.walked)} m, without them ${Math.round(before.walked)} m`,
);
check(now.inside === 0, 'nobody walks through one');
check(services.length === boxes.length, 'all of them can be hit');

console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
