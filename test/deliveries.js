// node test/deliveries.js : the delivery trucks beside shops. Every place leaves doors, traffic and
// both scored routes free, trucks come and go from drive to drive but are the same again in a replay,
// and older drives are replayed without them.

import { CARS, WEATHER } from '../js/driving/cars.js';
import { fromText, Recording, toText } from '../js/game/recording.js';
import { dice } from '../js/numbers.js';
import { makeCity, SCENARIOS } from '../js/town/city.js';
import { withPointEvery } from '../js/town/curves.js';
import {
  addDeliveries,
  chooseDeliveries,
  places,
  TRUCKS,
  truckObstacle,
} from '../js/town/deliveries.js';
import { blocksDoor, listDoors } from '../js/town/doors.js';
import { isOpenAtNight } from '../js/town/opening-hours.js';
import { Traffic } from '../js/traffic/traffic.js';

const ROOM_FOR_TRAFFIC = 1; // metres from the middle of a lane to a truck; the widest car needs 0.9
const ROOM_FOR_PLAYER = 2.2; // the same on the scored routes, where trucks must not matter
const ROOM_FOR_PEOPLE = 0.5;
const UMBRELLA = 1.45; // metres from the middle of a table to a truck
let failures = 0;

function check(passed, text) {
  if (!passed) {
    failures++;
  }

  console.log((passed ? 'ok   ' : 'FAIL ') + text);
}

const { city: town } = SCENARIOS[0];
const newCity = () => makeCity(town, WEATHER.clear);

function distanceTo({ a, hx, hz, x, z }, [pointX, pointZ]) {
  const [dx, dz] = [pointX - x, pointZ - z];
  const across = Math.abs(dx * Math.cos(a) + dz * Math.sin(a)) - hx;
  const along = Math.abs(dx * Math.sin(a) - dz * Math.cos(a)) - hz;
  return Math.hypot(Math.max(0, across), Math.max(0, along));
}

/** Points on the outline of a box, close together. */
function outlineOf({ a, hx, hz, x, z }) {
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

// ---------- the places

const city = newCity();
const doors = listDoors(city);
const lanes = Object.values(town.traffic.lines).flatMap((line) => withPointEvery(line, 0.4));
const routes = SCENARIOS.flatMap(({ path }) => withPointEvery(path, 0.4));
const standing = city.obstacles.filter(({ isLater, kind }) => kind !== 'wall' || isLater);
const traffic = new Traffic(newCity(), CARS, dice(5));
const goals = traffic.errands.places.map(({ n, x, z }) =>
  n ? [x + n[0] * 0.62, z + n[1] * 0.62] : [x, z],
);
const people = traffic.people.map(({ x, z }) => [x, z]);

const widest = Object.values(TRUCKS).reduce((most, { width }) => Math.max(most, width), 0);
const longest = Object.values(TRUCKS).reduce((most, { length }) => Math.max(most, length), 0);
const boxes = places.map(({ heading, x, z }) => ({
  x,
  z,
  a: heading,
  hx: widest / 2,
  hz: longest / 2,
}));
const wrong = (test) =>
  boxes.flatMap((box, i) => (test(box, i) ? [`${places[i].shop} ${box.x}, ${box.z}`] : []));
const checkPlaces = (test, text) => {
  const found = wrong(test);
  check(!found.length, `${text} ${found.join(' | ')}`);
};

checkPlaces((box) => outlineOf(box).some((point) => city.inside(...point)), 'none is in a wall');
checkPlaces((box) => doors.some((door) => blocksDoor(door, box)), 'none is in front of a door');
checkPlaces((box) => nearest(box, lanes) < ROOM_FOR_TRAFFIC, 'the traffic can pass everywhere');
checkPlaces((box) => nearest(box, routes) < ROOM_FOR_PLAYER, 'none is near a scored route');
checkPlaces(
  (box) => nearest(box, [...goals, ...people]) < ROOM_FOR_PEOPLE,
  'none stands where people want to go',
);
const tables = town.props.filter(({ type }) => type === 'table').map(({ x, z }) => [x, z]);
checkPlaces((box) => nearest(box, tables) < UMBRELLA, 'none reaches under an umbrella');
checkPlaces(
  (box) =>
    standing.some((thing) => {
      const other = { ...thing, a: thing.a || 0 };
      return nearest(box, outlineOf(other)) < 0.1 || nearest(other, outlineOf(box)) < 0.1;
    }),
  'none touches a thing in the street',
);
checkPlaces(
  (box, i) => boxes.some((other, j) => i !== j && nearest(box, outlineOf(other)) < 1.5),
  'they leave each other room',
);
checkPlaces(
  (box, i) =>
    !town.shops.some(
      ({ kind, x, z }) => kind === places[i].shop && Math.hypot(x - box.x, z - box.z) < 7.5,
    ),
  'each is beside its shop',
);

// ---------- who comes when

const drives = Array.from({ length: 400 }, (_, i) => chooseDeliveries(1 + i * 5368709));
const counts = drives.map(({ length }) => length);
const mean = counts.reduce((sum, count) => sum + count, 0) / counts.length;
check(
  mean > 6 && mean < 11 && Math.min(...counts) < 5,
  `${mean.toFixed(1)} trucks in a drive on average, ${Math.min(...counts)} to ${Math.max(...counts)}`,
);
const shares = places.map(
  (place) => drives.filter((trucks) => trucks.some(({ x }) => x === place.x)).length / 400,
);
check(
  shares.every((share) => share > 0.25 && share < 0.45),
  `every place has one in ${Math.round(100 * Math.min(...shares))} to ${Math.round(100 * Math.max(...shares))} % of the drives`,
);
const kinds = Object.keys(TRUCKS).map((kind) => [
  kind,
  drives.filter((trucks) => trucks.some(({ type }) => type === kind)).length / 4,
]);
check(
  kinds.length === 5 && kinds.every(([, share]) => share > 30),
  `all 5 kinds come: ${kinds.map(([kind, share]) => `${kind} in ${Math.round(share)} %`).join(', ')}`,
);
check(
  JSON.stringify(chooseDeliveries(12345)) === JSON.stringify(chooseDeliveries(12345)),
  'the same drive has the same trucks again',
);
check(
  drives.every((_, i) =>
    chooseDeliveries(1 + i * 5368709, true).every(({ shop }) => isOpenAtNight(shop)),
  ),
  'at night they only stop where it is open',
);

// ---------- replays

const recording = new Recording({ seed: 9, green: 5 });
const still = { position: [0, 0, 0], heading: 0, direction: 1, hold: true };
Object.assign(still, { steer: 0, throttle: 0, brake: 0 });
recording.before(still);
recording.after(still);
recording.finish(still);
const text = toText(recording);
const asFormat = (format) => btoa(String.fromCharCode(format * 2) + atob(text).slice(1));
check(fromText(text).hasDeliveries, 'a new drive is replayed with the trucks');
check(
  !fromText(asFormat(6)).hasDeliveries && fromText(asFormat(6)).hasTownLights,
  'one from before them without',
);
check(
  fromText(text).hasBarbers && !fromText(asFormat(8)).hasBarbers,
  'and one from before the barbers without those',
);

// ---------- the town goes on around them

/** How far all drivers get in two minutes, and how many are stuck at the end. */
function letDrive(change) {
  const place = newCity();
  change(place);
  const life = new Traffic(place, CARS, dice(5));
  const { start } = SCENARIOS[0];
  const player = {
    position: [start.x, 0, start.z],
    velocity: [0, 0, 0],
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
  const run = { time: 0, wait: 0, green: 5, go: false };
  let walked = 0;
  for (let i = 0; i < 120 * 60; i++) {
    life.step(1 / 60, player, run);
    walked += life.people.reduce((sum, { pace }) => sum + Math.abs(pace || 0) / 60, 0);
    if (run.go) {
      run.time += 1 / 60;
    } else {
      run.wait += 1 / 60;
      run.go = run.wait > run.green;
    }
  }

  const trips = life.riders.map(({ trip }) => trip || 0);
  return { driven: trips.reduce((sum, trip) => sum + trip, 0), walked, place, life };
}

const before = letDrive(() => {});
const everywhere = letDrive((place) => {
  const trucks = places.map((spot) => truckObstacle({ ...spot, type: 'meat', paint: '#fff' }));
  place.obstacles.push(...trucks);
  place.deliveries = trucks;
});
check(
  everywhere.driven > before.driven * 0.93,
  `with a truck at every place drivers get ${Math.round(everywhere.driven)} m, without ${Math.round(before.driven)} m`,
);
check(
  everywhere.walked > before.walked * 0.9,
  `and people walk ${Math.round(everywhere.walked)} m, without ${Math.round(before.walked)} m`,
);
check(
  everywhere.place.deliveries.every(({ body }) => !body.awake),
  'nobody runs into one',
);

const usual = newCity();
addDeliveries(usual, 12345, false);
check(
  usual.deliveries.length > 0 && usual.deliveries.every((truck) => usual.obstacles.includes(truck)),
  'the trucks of a drive can be hit',
);

console.log(failures ? `${failures} failed` : 'all passed');
process.exitCode = failures ? 1 : 0;
