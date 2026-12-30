// node test/training-ground.js : the fence of the football ground stops a car, nobody in town gets in
// or stands in it, the scored routes pass far away, and the youths and their balls move smoothly.

import { CARS, WEATHER } from '../js/driving/cars.js';
import { Vehicle } from '../js/driving/vehicle.js';
import { dice } from '../js/numbers.js';
import { BALL, TEAM, training } from '../js/scenery/training-ground/drills.js';
import { makeCity, SCENARIOS } from '../js/town/city.js';
import {
  BACK,
  SIDE,
  groundPlaceOf,
  isOnTrainingGround,
  placeOnGround,
  trainingGround,
} from '../js/town/training-ground.js';
import { Traffic } from '../js/traffic/traffic.js';

const STEP = 1 / 300;
const TOWN_STEP = 1 / 100;
let failures = 0;

function check(passed, text) {
  if (!passed) {
    failures++;
  }

  console.log((passed ? 'ok   ' : 'FAIL ') + text);
}

const [{ city: town, start }] = SCENARIOS;
const city = makeCity(town, WEATHER.clear);
const isOn = ([x, z]) => isOnTrainingGround(city, x, z);

const INWARDS = -trainingGround.turn; // from the street through the gate
for (const id of ['city65', 'truck64']) {
  for (const right of [-6, 0, 6]) {
    const [x, z] = placeOnGround([right, 9]);
    const car = new Vehicle(CARS[id], makeCity(town, WEATHER.clear), x, z, INWARDS);
    car.hold = false;
    car.velocity = [Math.sin(INWARDS) * 9, 0, -Math.cos(INWARDS) * 9];
    car.wheels.forEach((wheel) => (wheel.spin = 9 / car.spec.radius));
    for (let time = 0; time < 3; time += STEP) {
      car.throttle = 0.4;
      car.step(STEP);
    }

    const middle = [car.position[0], car.position[2]];
    const isStopped = car.hits.length > 0 && !isOn(middle);
    check(isStopped, `the fence stops ${id} ${right} m from the gate`);
  }
}

const [middleX, middleZ] = trainingGround.middle;
for (const { id, path } of SCENARIOS) {
  const nearest = Math.min(...path.map(([x, z]) => Math.hypot(x - middleX, z - middleZ)));
  check(nearest > 30, `${id}: the way passes ${nearest.toFixed(0)} m from it`);
}

const fences = city.walls.filter((wall) => trainingGround.isFence(wall));
check(
  fences.length === trainingGround.front.length - 1,
  `the fence stands for ${fences.length} walls of the town`,
);

const things = [...town.props, ...town.parked].filter(({ x }) => x !== undefined);
check(!things.some(({ x, z }) => isOn([x, z])), 'nothing of the street stands on it');

const traffic = new Traffic(city, CARS, dice(23));
const player = new Vehicle(CARS.city65, city, start.x, start.z, start.heading);
const run = { time: 0, wait: 9, green: 5, go: true };
let inside = 0;
for (let i = 0; i < 60 / TOWN_STEP; i++) {
  run.time += TOWN_STEP;
  traffic.step(TOWN_STEP, player, run);
  if (i % 10 === 0) {
    inside += traffic.people.filter(({ x, z }) => isOn([x, z])).length;
  }
}

check(inside === 0, 'nobody who walks through town gets in');

// The practice: all shots, all shooters and a walk of the coach fit into this time.
const FRAME = 1 / 60;
const LONGEST = 260;
const FASTEST = 9; // metres per second on foot, the keeper's dive too
const FASTEST_BALL = 24;
let firstJump = '';
let [outside, jumps, ballJumps, broken] = [0, 0, 0, 0];
let before = training(0);
for (let time = FRAME; time < LONGEST; time += FRAME) {
  const now = training(time);
  now.players.forEach(({ x, z, face, phase }, i) => {
    broken += [x, z, face, phase].every(Number.isFinite) ? 0 : 1;
    const isInside = Math.abs(x) < SIDE - 0.3 && z > BACK + 0.4;
    const place = placeOnGround([x, z]);
    outside += isInside && isOn(place) ? 0 : 1;
    const moved = Math.hypot(x - before.players[i].x, z - before.players[i].z);
    jumps += moved > FASTEST * FRAME ? 1 : 0;
  });
  now.balls.forEach(({ x, y, z, inHands }, i) => {
    broken += [x, y, z].every(Number.isFinite) && y > BALL - 0.01 ? 0 : 1;
    const last = before.balls[i];
    const moved = Math.hypot(x - last.x, y - last.y, z - last.z);
    if (!inHands && !last.inHands && moved > FASTEST_BALL * FRAME) {
      ballJumps++;
      firstJump ||= `ball ${i} at ${time.toFixed(2)} s: ${moved.toFixed(2)} m`;
    }
  });
  before = now;
}

check(before.players.length === TEAM.length, `${TEAM.length} are on the ground`);
check(broken === 0, 'every place is a number, and no ball sinks into the earth');
check(outside === 0, `all stay on the ground (${outside} moments outside)`);
check(jumps === 0, `nobody jumps from place to place (${jumps} times)`);
check(ballJumps === 0, `no ball does either (${ballJumps} times) ${firstJump}`);

const [x, z] = placeOnGround(groundPlaceOf([middleX, middleZ]));
check(Math.hypot(x - middleX, z - middleZ) < 1e-9, 'places there and back agree');

console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
