// node test/road-sides.js : people walk at the sides of the streets, not in the middle, and move over
// in good time when they see the player's car come. Old replays keep the people of their time.

import { CARS, WEATHER } from '../js/driving/cars.js';
import { Vehicle } from '../js/driving/vehicle.js';
import { dice } from '../js/numbers.js';
import { howFarAlong, partOf } from '../js/town/curves.js';
import { makeCity, SCENARIOS } from '../js/town/city.js';
import { Traffic } from '../js/traffic/traffic.js';

const STEP = 1 / 60;
const [HOME] = SCENARIOS;
const { bay, straight, streets } = HOME.city;
let failures = 0;

function check(isRight, text) {
  if (!isRight) {
    failures++;
  }

  console.log((isRight ? 'ok   ' : 'FAIL ') + text);
}

/** Is somebody who walks along a street without a sidewalk in the middle of it? Null: neither. */
function isInMiddle(city, { x, z, face }) {
  if (city.walkAt(x, z)) {
    return null;
  }

  for (const { line, wide, foot } of streets) {
    const along = howFarAlong(line, [x, z]);
    const [from, to] = partOf(line, Math.max(0, along - 0.5), along + 0.5);
    const heading = Math.atan2(to[0] - from[0], from[1] - to[1]);
    const distance = Math.hypot(from[0] - x, from[1] - z);
    if (!foot && distance < wide / 2 && Math.abs(Math.cos(face - heading)) > 0.75) {
      return distance < wide / 2 - 1.5;
    }
  }

  return null;
}

/** The share of their walk that people spend in the middle, while the player's car is parked. */
function shareInMiddle(options) {
  const city = makeCity(HOME.city, WEATHER.clear);
  const car = new Vehicle(CARS.city65, city, bay.x, bay.z, bay.heading);
  const traffic = new Traffic(city, CARS, dice(5), options);
  const run = { go: true, wait: 9, green: 5, time: 0 };
  const seen = [];
  for (let step = 0; step < 90 / STEP; step++) {
    run.time += STEP;
    traffic.step(STEP, car, run);
    if (step % 60 === 0 && run.time > 10) {
      const walkers = traffic.people.filter(
        ({ floor, mount, pace, plan }) =>
          plan?.phase === 'go' && floor == null && !mount && pace > 0.4,
      );
      seen.push(...walkers.map((person) => isInMiddle(city, person)));
    }
  }

  const alongStreets = seen.filter((answer) => answer !== null);
  return alongStreets.filter(Boolean).length / alongStreets.length;
}

/**
 * Somebody walks down the straight street, "side" metres right of its middle, and the car comes up
 * from the south. Gives how much room there was when they met.
 */
function meet({ side, face, kmh = 15 }, options) {
  const city = makeCity(HOME.city, WEATHER.clear);
  city.obstacles.splice(0, Infinity, ...city.obstacles.filter(({ kind }) => kind === 'wall'));
  const traffic = new Traffic(city, CARS, dice(5), options);
  const [person] = traffic.people.filter(({ plan }) => plan && !plan.scripted);
  traffic.riders.length = 0;
  traffic.people.splice(0, Infinity, person);
  const isComing = face !== 0;
  const x = straight.x + side;
  const from = straight.z - (isComing ? 34 : 14);
  Object.assign(person, { x, z: from, face, pace: person.speed });
  const way = [
    [x, from],
    [x, from + (isComing ? 30 : -30)],
  ];
  Object.assign(person.plan, { phase: 'go', way, next: 1, place: null, sinceMet: 0 });
  const car = new Vehicle(CARS.city65, city, straight.x, straight.z, 0);
  const speed = kmh / 3.6;
  car.hold = false;
  car.velocity = [0, 0, -speed];
  let slowest = person.speed;
  for (let step = 0; step < 1800 && car.position[2] > person.z; step++) {
    car.throttle = car.speed < speed ? 0.6 : 0;
    car.step(1 / 300);
    traffic.step(1 / 300, car, { go: true, wait: 9, green: 5, time: 20 });
    slowest = Math.min(slowest, person.pace);
  }

  const room = Math.abs(person.x - car.position[0]) - car.spec.width / 2;
  return { room, slowest, isStopped: !!person.wary?.side };
}

const percent = (share) => `${(share * 100).toFixed(0)}%`;
const now = shareInMiddle();
const before = shareInMiddle({ keepsAside: false });
check(now < 0.15, `people spend ${percent(now)} of their walk along streets in the middle`);
check(before > 0.4, `in old replays it is still ${percent(before)}`);

const SOUTH = Math.PI;
for (const side of [-1.2, -0.6, 0.6, 1.2]) {
  const { room, slowest, isStopped } = meet({ side, face: SOUTH });
  check(
    room > 1.3 && slowest > 0.6 && !isStopped,
    `${side} m from the middle, they see the car: ${room.toFixed(1)} m of room, walking on at ${slowest.toFixed(1)} m/s`,
  );
}

const unseen = meet({ side: 1.2, face: 0 });
check(
  unseen.room < 0.8,
  `with their back to the car they walk on: ${unseen.room.toFixed(1)} m of room`,
);
const old = meet({ side: 1.2, face: SOUTH }, { keepsAside: false });
check(
  old.isStopped || old.room < 1.3,
  `in old replays they did not move over early: ${old.room.toFixed(1)} m`,
);

console.log(failures ? `${failures} failed` : 'all passed');
process.exitCode = failures ? 1 : 0;
