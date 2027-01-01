// node test/town-tram.js : the tram across town fits everywhere on its way, comes through the road
// works where no car can, turns out of sight, stops at its four stops with people getting in and
// out, never meets the other tram on the switch, and the traffic keeps moving.

import rapier from '../lib/rapier.mjs';
import { CARS, WEATHER } from '../js/driving/cars.js';
import * as Crash from '../js/driving/crash.js';
import { Vehicle } from '../js/driving/vehicle.js';
import { dice } from '../js/numbers.js';
import { makeCity, SCENARIOS } from '../js/town/city.js';
import { path } from '../js/town/street-plan.js';
import { addMoreParkedCars } from '../js/town/more-parked-cars.js';
import { townBeforeTramway } from '../js/town/town-before-tramway.js';
import { TRAM, besideTram } from '../js/town/tram-line.js';
import { isOutOfTown, tramRoute, tramTurn } from '../js/town/tram-route.js';
import { Line } from '../js/traffic/line.js';
import { keepOffKerbs } from '../js/traffic/off-the-kerb.js';
import { Traffic } from '../js/traffic/traffic.js';

const STEP = 1 / 60;
const MINUTES = 6;
const CORNERS = [-1, 1].flatMap((right) =>
  [-1, -0.5, 0, 0.5, 1].map((back) => [right * TRAM.halfWidth, back * TRAM.halfLength]),
);
let failures = 0;

function check(passed, text) {
  if (!passed) {
    failures++;
  }

  console.log((passed ? 'ok   ' : 'FAIL ') + text);
}

await rapier.init();
Crash.useLibrary(rapier);

function newCity(town = SCENARIOS[0].city) {
  const city = makeCity(town, WEATHER.clear);
  addMoreParkedCars(city);
  Crash.start(city);
  return city;
}

function letDrive(city) {
  const traffic = new Traffic(city, CARS, dice(8));
  traffic.addMoreCars();
  traffic.addMail();
  traffic.addLoopTram();
  traffic.addVisitors();
  keepOffKerbs(traffic);
  traffic.addTownTram();
  return traffic;
}

// ---------- its way

const city = newCity();
const { track } = tramRoute;
const [first, last] = [track.at(0), track.at(track.len)];
check(Math.hypot(first[0] - last[0], first[1] - last[1]) < 0.01, 'its way is closed');
let sharpest = 0;
for (let s = 0; s < track.len; s += 0.5) {
  const turn = track.heading(s, s + 1) - track.heading(s + 1, s + 2);
  sharpest = Math.max(sharpest, Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))));
}

const degrees = (sharpest * 180) / Math.PI;
check(degrees < 9, `no bend turns more than ${degrees.toFixed(1)} degrees in a metre`);

const { trackBed } = city.def;
const inWay = new Set();

/** How the tram stands when its middle is at s, see tramPose in js/town/tram-line.js. */
function poseAt(s) {
  const front = track.at(Math.min(track.len, s + TRAM.toBogie));
  const rear = track.at(Math.max(0, s - TRAM.toBogie));
  const heading = Math.atan2(front[0] - rear[0], rear[1] - front[1]);
  return { heading, x: (front[0] + rear[0]) / 2, z: (front[1] + rear[1]) / 2 };
}

for (let s = 0; s < track.len; s += 0.5) {
  if (isOutOfTown(s) || isOutOfTown(s + 2)) {
    continue;
  }

  const pose = poseAt(s);
  for (const [x, z] of CORNERS.map(([right, back]) => besideTram(pose, right, back))) {
    if (city.inside(x, z) || city.walkAt(x, z)) {
      inWay.add(`${x.toFixed(0)}, ${z.toFixed(0)}`);
    }
  }
}

check(inWay.size === 0, `no house or sidewalk is in its way ${[...inWay].join('; ')}`);
check(tramTurn.hangers.length > 1, 'the wire over the switch is held');

// ---------- a car can't follow it through the road works

/** How far west a car gets that drives along the track from the small square. */
function driveWest(town) {
  const ground = newCity(town);
  const street = new Line(path.ponente);
  const [x, z] = street.at(5);
  const heading = street.heading(4, 6);
  const car = new Vehicle(CARS.city65, ground, x, z, heading);
  car.hold = false;
  let farthest = 0;
  for (let i = 0; i < 300 * 25; i++) {
    const along = street.nearest([car.position[0], car.position[2]]);
    const [aimX, aimZ] = street.at(along + 6);
    const want = Math.atan2(aimX - car.position[0], car.position[2] - aimZ);
    const turn = want - car.heading;
    car.steer = Math.max(-1, Math.min(1, 2 * Math.atan2(Math.sin(turn), Math.cos(turn))));
    car.throttle = 0.5;
    car.step(1 / 300);
    farthest = Math.max(farthest, along);
  }

  return farthest;
}

const reached = driveWest();
const bedEnds = trackBed.along[1];
check(reached < bedEnds, `a car gets ${reached.toFixed(0)} m into the closed street, no farther`);
check(townBeforeTramway.trackBed === null, 'older drives have the road works as they were');

// ---------- six minutes with everybody

const traffic = letDrive(city);
const { loopTram, tram } = traffic;
const { rider } = tram;
const [x, z] = [SCENARIOS[0].start.x + 600, SCENARIOS[0].start.z];
const farAway = {
  position: [x, 0, z],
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
  corners: () => [-1, 1].flatMap((dx) => [-2, 2].map((dz) => [x + dx, z + dz])),
};
const served = new Set();
const rode = new Set();
let travelled = 0;
let before = rider.along;
let bothOnSwitch = 0;
let goneFor = 0;
let blocked = 0;
let isLost = false;
let met = 0;
const isOn = ({ along }, { from, to }) =>
  along + TRAM.halfLength > from && along - TRAM.halfLength < to;
for (let i = 0; i < (MINUTES * 60) / STEP; i++) {
  traffic.step(STEP, farAway, { go: true, time: i * STEP, wait: 9, green: 5 });
  traffic.events.length = 0;
  travelled += ((rider.along - before + track.len * 1.5) % track.len) - track.len / 2;
  before = rider.along;
  if (rider.parked) {
    served.add(rider.served);
  }

  rider.travellers.filter(({ state }) => state === 'ride').forEach((person) => rode.add(person));
  const areBoth = isOn(rider, rider.switch) && isOn(loopTram.rider, loopTram.rider.switch);
  bothOnSwitch += areBoth ? STEP : 0;
  goneFor += tram.isInTown ? 0 : STEP;
  blocked += !rider.parked && rider.pace < 0.1 ? STEP : 0;
  const [onX, onZ] = track.at(rider.along);
  isLost ||= Math.hypot(rider.obstacle.x - onX, rider.obstacle.z - onZ) > 0.5;
  const apart = Math.hypot(
    rider.obstacle.x - loopTram.rider.obstacle.x,
    rider.obstacle.z - loopTram.rider.obstacle.z,
  );
  met += apart < 2 ? 1 : 0;
}

const rounds = travelled / track.len;
check(rounds > 1, `it drives ${rounds.toFixed(1)} rounds in ${MINUTES} minutes`);
check(served.size === tramRoute.stops.length, `it stops at all ${served.size} stops`);
check(rode.size >= 4, `${rode.size} people ride in it`);
check(!isLost, 'it stays on its rails');
check(bothOnSwitch === 0 && met === 0, 'and never comes near the other tram on the switch');
check(goneFor > 5, `it is out of town for ${goneFor.toFixed(0)} s and comes back`);
check(blocked < 90, `it waits behind others and at lights for ${blocked.toFixed(0)} s in all`);
const stuck = traffic.riders.filter((other) => other.detour && other.stuck > 40);
check(stuck.length === 0, `nobody is stuck at the end ${stuck.map((r) => r.lineName).join(', ')}`);

console.log(failures ? `${failures} failed` : 'all good');
process.exit(failures ? 1 : 0);
