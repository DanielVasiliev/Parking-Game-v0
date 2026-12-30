// node test/hanging-on.js : people with a barred window close by, when a car is about to hit them.
// Some grab the bars and pull themselves up, the car goes by below, and they climb down again.

import { CARS, WEATHER } from '../js/driving/cars.js';
import * as Crash from '../js/driving/crash.js';
import { Vehicle } from '../js/driving/vehicle.js';
import RAPIER from '../lib/rapier.mjs';
import { dice } from '../js/numbers.js';
import { newPerson } from '../js/people/person.js';
import { LIMB, jointPlaces } from '../js/people/skeleton.js';
import { standing } from '../js/people/standing.js';
import { turnVector } from '../js/people/turns.js';
import { makeCity, SCENARIOS } from '../js/town/city.js';
import { Traffic } from '../js/traffic/traffic.js';
import { readPerson, writePerson } from '../js/traffic/whole-state.js';

const STEP = 1 / 120;
const TIMES = 24;
let failed = 0;
const check = (isRight, text) => {
  if (!isRight) {
    failed++;
  }

  console.log((isRight ? 'ok   ' : 'FAIL ') + text);
};

const city = makeCity(SCENARIOS[0].city, WEATHER.clear);
city.obstacles.splice(0, Infinity, ...city.obstacles.filter((thing) => thing.kind === 'wall'));

const { warn } = console;
console.warn = () => {};
await RAPIER.init();
console.warn = warn;
Crash.useLibrary(RAPIER);
Crash.start(city);

const { barredWindows } = new Traffic(city, CARS, dice(1));

/** A window with a straight, level wall on both sides of it, for the car to brush along. */
const window = barredWindows.find(({ n, u, x, y, z }) =>
  [...Array(19).keys()].every((i) => {
    const along = i - 11;
    const at = (out) => [x + u[0] * along + n[0] * out, z + u[1] * along + n[1] * out];
    return (
      city.inside(...at(-0.1)) &&
      [0.1, 1, 2].every((out) => !city.inside(...at(out))) &&
      Math.abs(city.ground(...at(1)) - y) < 0.6
    );
  }),
);

/** The car comes along the wall towards somebody who stands beside the window. */
function meet({ seed, bag = '', canHangOn = true, along = 0.9, seconds = 6, speed = 5, each }) {
  const { n, u, x, z } = window;
  const at = (far, out) => [x + u[0] * far + n[0] * out, z + u[1] * far + n[1] * out];
  const traffic = new Traffic(city, CARS, dice(seed));
  traffic.riders.length = traffic.people.length = 0;
  traffic.houseVisits = traffic.rally = traffic.railway = null;
  traffic.nerves = 1 + seed * 1234567;
  traffic.grip = dice(seed * 7919);
  traffic.canHangOn = canHangOn;
  const heading = Math.atan2(u[0], -u[1]);
  const [personX, personZ] = at(along, 0.4);
  const person = newPerson(
    { x: personX, z: personZ, face: heading + Math.PI, look: seed % 10, state: 'stay', bag },
    traffic.random,
  );
  traffic.people.push(person);
  const spec = CARS.city65;
  const car = new Vehicle(spec, city, ...at(-10, spec.width / 2 + 0.22), heading);
  car.hold = false;
  car.velocity = [u[0] * speed, 0, u[1] * speed];
  for (const wheel of car.wheels) {
    wheel.spin = speed / spec.radius;
  }

  const seen = { person, traffic, up: 0, fastest: 0 };
  for (let time = 0; time < seconds && !(seen.up && !person.wary?.hang); time += STEP) {
    car.throttle = car.speed < speed ? 0.5 : 0;
    car.step(STEP);
    const before = [person.x, person.z];
    traffic.step(STEP, car, { go: true, wait: 9, green: 5, time: 20 });
    seen.up = Math.max(seen.up, person.wary?.hang?.up ?? 0);
    if (!person.doll) {
      const step = Math.hypot(person.x - before[0], person.z - before[1]);
      seen.fastest = Math.max(seen.fastest, step / STEP);
      const { root, turns } = standing(person, city);
      seen.isBroken ||= [...root, ...turns.flat()].some((value) => !Number.isFinite(value));
      each?.(person, traffic, car, { root, turns });
    }
  }

  if (person.doll) {
    person.doll.removeBodies();
    person.doll.phase = 'done';
  }

  return seen;
}

const seeds = Array.from({ length: TIMES }, (_, i) => i + 1);

{
  check(barredWindows.length > 100 && window, `${barredWindows.length} barred windows in town`);
  const start = performance.now();
  new Traffic(city, CARS, dice(1));
  console.log(`     (setting up all traffic takes ${(performance.now() - start).toFixed(0)} ms)`);
}

{
  const all = seeds.map((seed) => meet({ seed }));
  const hung = all.filter(({ up }) => up === 1);
  check(
    hung.length > TIMES * 0.4 && hung.length < TIMES * 0.9,
    `${hung.length} of ${TIMES} beside a window hung on to it`,
  );
  check(!hung.some(({ person }) => person.struck), 'the car hit none of them');
  check(
    hung.every(({ person }) => !person.wary?.hang && !person.doll),
    'and all are back on the ground a few seconds later',
  );
  check(
    hung.every(({ traffic }) => traffic.scared.size === 1),
    'each counts as scared, once',
  );
  const fastest = Math.max(...hung.map((seen) => seen.fastest));
  check(fastest < 3.6, `nobody flew there: fastest step ${fastest.toFixed(1)} m/s`);
  check(!all.some(({ isBroken }) => isBroken), 'every pose makes sense');
}

{
  const far = seeds.slice(0, 8).map((seed) => meet({ seed, along: 5, seconds: 3 }));
  check(!far.some(({ up }) => up), 'nobody does with the window five metres off');
  const loaded = seeds.slice(0, 8).map((seed) => meet({ seed, bag: 'box', seconds: 3 }));
  check(!loaded.some(({ up }) => up), 'nor with something in their hands');
  const old = seeds.slice(0, 8).map((seed) => meet({ seed, canHangOn: false, seconds: 3 }));
  check(!old.some(({ up }) => up), 'nor in replays of drives from before this');
}

{
  // Hands at the bars, feet above the roof of a small car's bonnet, and clear of the wall.
  let handsOff = 0;
  let lowest = 9;
  let inWall = 0;
  let survives = true;
  const { n, x, y, z } = window;
  const outOf = (place) => (place[0] - x) * n[0] + (place[2] - z) * n[1];
  for (const seed of seeds.slice(0, 12)) {
    meet({
      seed,
      each(person, traffic, car, { root, turns }) {
        if (person.wary?.hang?.up !== 1) {
          return;
        }

        const places = jointPlaces(root, turns, person.size);
        lowest = Math.min(lowest, ...places.map((place) => place[1] - y));
        inWall = Math.max(inWall, ...places.map((place) => 0.02 - outOf(place)));
        for (const arm of [LIMB.leftForearm, LIMB.rightForearm]) {
          const palm = turnVector(turns[arm], [0, -0.3 * person.size, 0]);
          const hand = places[arm].map((value, i) => value + palm[i]);
          handsOff = Math.max(handsOff, Math.abs(outOf(hand) - 0.095));
        }

        const sent = JSON.parse(JSON.stringify(writePerson({ ...person, luck: 5 }, traffic)));
        const { hang } = readPerson(sent, traffic, person).wary;
        survives &&= hang.window === person.wary.hang.window && hang.up === 1;
      },
    });
  }

  check(handsOff < 0.03, `hands on the bars, at most ${(handsOff * 100).toFixed(1)} cm off`);
  check(lowest > 1.2 && lowest < 2, `the lowest joint is ${lowest.toFixed(2)} m above the street`);
  check(inWall <= 0, 'no joint is inside the wall');
  check(survives, 'an online match can send it to the other phone');
}

console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
