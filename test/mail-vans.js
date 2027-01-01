// node test/mail-vans.js : the mail vans. Every stop leaves traffic, doors and both scored routes
// free and is beside a door or mailbox; the vans get through their rounds without touching anything,
// the postmen bring the mail and get back in, also after a knock; the same drive goes the same way
// again, and older drives are replayed without them.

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
import { mailRounds, VAN } from '../js/town/mail-rounds.js';
import { addStreetServices, services } from '../js/town/street-services.js';
import { Line } from '../js/traffic/line.js';
import { keepOffKerbs } from '../js/traffic/off-the-kerb.js';
import { Traffic } from '../js/traffic/traffic.js';

const ROOM_FOR_TRAFFIC = 0.95; // metres from the middle of a lane to a van; the widest car needs 0.9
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

// ---------- the stops

const newCity = () => {
  const made = makeCity(town, WEATHER.clear);
  addStreetServices(made);
  return made;
};

const city = newCity();
const doors = listDoors(city);
const lanes = Object.values(town.traffic.lines).flatMap((line) => withPointEvery(line, 0.4));
const routes = SCENARIOS.flatMap(({ path }) => withPointEvery(path, 0.4));
const standing = city.obstacles.filter(({ isLater, kind }) => kind !== 'wall' || isLater);
const [hx, hz] = [VAN.width / 2, VAN.length / 2];
const vanAt = (line, along) => {
  const [x, z] = line.at(along);
  return { x, z, a: line.heading(along - 0.5, along + 0.5), hx, hz };
};

const rounds = mailRounds.map((round) => ({ ...round, way: new Line(round.line) }));
const stops = rounds.flatMap(({ name, stops: ofRound, way }) =>
  ofRound.map(({ along, letterbox }) => ({ name, letterbox, box: vanAt(way, along) })),
);
const checkStops = (isWrong, text) => {
  const found = stops.filter(isWrong).map(({ box }) => `${box.x.toFixed(1)}, ${box.z.toFixed(1)}`);
  check(!found.length, `${text} ${found.join(' | ')}`);
};

checkStops(({ box }) => outlineOf(box).some((point) => city.inside(...point)), 'none is in a wall');
checkStops(({ box }) => nearest(box, lanes) < ROOM_FOR_TRAFFIC, 'the traffic can pass everywhere');
checkStops(({ box }) => nearest(box, routes) < ROOM_FOR_PLAYER, 'none is near a scored route');
checkStops(
  ({ box }) => standing.some((thing) => isTouching(box, thing)),
  'none touches a thing in the street',
);
checkStops(
  // people squeeze past, but nobody parks right in front of a door
  ({ box }) => doors.some((door) => blocksDoor(door, box, -0.45)),
  'none is in front of a door',
);
checkStops(
  ({ box }) => deliveryPlaces.some(({ x, z }) => Math.hypot(x - box.x, z - box.z) < 6),
  'none is where a delivery truck may stand',
);
const posts = [...doors, ...services.filter(({ kind }) => kind === 'mailbox')];
checkStops(
  ({ letterbox }) => !posts.some(({ x, z }) => Math.hypot(x - letterbox.x, z - letterbox.z) < 0.3),
  'every one has a door or a mailbox',
);
checkStops(({ letterbox: { n, x, z } }) => {
  const isOnWall = city.inside(x - n[0] * 0.3, z - n[1] * 0.3);
  return !isOnWall || city.inside(x + n[0] * 0.62, z + n[1] * 0.62);
}, 'every letterbox is on a wall, with room in front of it');
checkStops(
  ({ box, letterbox }) => Math.hypot(letterbox.x - box.x, letterbox.z - box.z) > 8,
  'and a few steps from the van',
);

const touched = rounds.flatMap(({ name, way }) => {
  const found = [];
  for (let along = 0; along < way.len; along += 0.5) {
    const box = vanAt(way, along);
    const isInWall = outlineOf(box).some((point) => city.inside(...point));
    const near = standing.filter(({ x, z }) => Math.hypot(x - box.x, z - box.z) < 9);
    if (isInWall || near.some((thing) => isTouching(box, thing))) {
      found.push(`${name} ${box.x.toFixed(0)}, ${box.z.toFixed(0)}`);
    }
  }

  return found;
});
check(!touched.length, `the rounds lead past walls and things ${touched.join(' | ')}`);

// ---------- the rounds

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

/** Lets the town live. "each" is called after every step. Returns the traffic and what the vans did. */
function letDrive(seconds, { hasMail = true, each = () => {}, seed = 5 } = {}) {
  const place = newCity();
  Crash.start(place);
  const traffic = new Traffic(place, CARS, dice(seed));
  traffic.addMoreCars();
  if (hasMail) {
    traffic.addMail();
    keepOffKerbs(traffic);
  }

  const vans = traffic.riders.filter((rider) => rider.stops);
  const log = vans.map(() => ({ delivered: 0, pulledOut: 0 }));
  const run = { time: 0, wait: 0, green: 5, go: false };
  for (let i = 0; i < seconds / STEP; i++) {
    const before = vans.map(({ parked, postman }) => ({ parked, done: postman.hasDelivered }));
    traffic.step(STEP, player, run);
    place.loose?.step(STEP, player);
    vans.forEach(({ parked, postman }, k) => {
      log[k].delivered += Number(postman.hasDelivered && !before[k].done);
      log[k].pulledOut += Number(before[k].parked && !parked);
    });
    each(traffic, vans, i * STEP);
    if (run.go) {
      run.time += STEP;
    } else {
      run.wait += STEP;
      run.go = run.wait > run.green;
    }
  }

  return { traffic, vans, log };
}

const others = ({ riders }) =>
  riders.filter((rider) => !rider.stops).reduce((sum, { trip }) => sum + (trip || 0), 0);

await rapier.init();
Crash.useLibrary(rapier);
const walks = [];
const usual = letDrive(200, {
  each(_, vans) {
    for (const { postman } of vans) {
      if (postman.state !== 'ride' && city.inside(postman.x, postman.z)) {
        walks.push(`${postman.x.toFixed(1)}, ${postman.z.toFixed(1)}`);
      }
    }
  },
});
check(
  usual.log.every(({ delivered, pulledOut }) => delivered >= 4 && pulledOut >= 4),
  `in 200 s they deliver at ${usual.log.map(({ delivered }) => delivered).join(', ')} stops and drive on`,
);
check(!walks.length, `no postman walks through a wall ${walks[0] ?? ''}`);
check(
  usual.vans.every(({ obstacle }) => !obstacle.gone && !obstacle.pose),
  'nobody runs into a van',
);
const without = letDrive(200, { hasMail: false });
const [driven, usually] = [others(usual.traffic), others(without.traffic)];
check(
  driven > usually * 0.95,
  `everybody else drives ${Math.round(driven)} m, without them ${Math.round(usually)} m`,
);

const placesOf = ({ people, riders }) =>
  JSON.stringify([...people, ...riders.map(({ obstacle }) => obstacle)].map(({ x, z }) => [x, z]));
const [once, again] = [letDrive(20), letDrive(20)];
check(placesOf(once.traffic) === placesOf(again.traffic), 'the same drive goes the same way again');

// ---------- knocks

const knocked = letDrive(75, {
  each(traffic, [van], time) {
    const { postman } = van;
    if (time > 6 && !van.wasKnocked && postman.state === 'walk') {
      van.wasKnocked = true;
      knockDown(traffic, postman, [1.5, 0]);
    }
  },
});
check(knocked.vans[0].wasKnocked && !knocked.vans[0].obstacle.gone, 'a postman is knocked over');
check(
  knocked.log[0].delivered >= 1 && knocked.log[0].pulledOut >= 1,
  'gets up, brings the letters all the same and drives on',
);

let wasPushed = false;
const pushed = letDrive(90, {
  each(_, [van], time) {
    const { body } = van.obstacle;
    if (time > 7 && !wasPushed) {
      wasPushed = true;
      Object.assign(body, { awake: true, vx: 1.6, w: 0.3 });
    }
  },
});
check(
  pushed.log[0].pulledOut >= 1 && !pushed.vans[0].obstacle.gone,
  'a van that is pushed while it stands there finds back to its round',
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
check(fromText(text).hasMail, 'a new drive is replayed with the mail vans');
check(
  !fromText(asFormat(10)).hasMail && fromText(asFormat(10)).hasBarbers,
  'one from before them without',
);

console.log(failures ? `${failures} failed` : 'all passed');
process.exitCode = failures ? 1 : 0;
