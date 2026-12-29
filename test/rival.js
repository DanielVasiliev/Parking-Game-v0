// node test/rival.js [calm|wild] : an online match without the internet. Two towns with the same dice,
// a driver in each, and reports of where the cars are that arrive late. Measures how well each phone
// knows where the other car is, and how far the two towns drift apart. In a wild match one driver minds
// nobody and leans on the horn.

import rapier from '../lib/rapier.mjs';
import { CARS, WEATHER } from '../js/driving/cars.js';
import * as Crash from '../js/driving/crash.js';
import { RivalCar, readReport, report } from '../js/driving/rival-car.js';
import { Vehicle } from '../js/driving/vehicle.js';
import { dice } from '../js/numbers.js';
import * as City from '../js/town/city.js';
import { Traffic } from '../js/traffic/traffic.js';
import { Pilot } from './support/pilot.js';

const STEP = 1 / 300;
const REPORT_EVERY = 30; // steps
const DELAY = [0.05, 0.13]; // seconds a report takes, from ... to
const GREEN = 4;
const SEATS = [129.8, 128];
const LONGEST = 100; // seconds
const [scenario] = City.SCENARIOS;
const spec = CARS[scenario.cars[0]];
let failures = 0;

function check(passed, text) {
  if (!passed) {
    failures++;
  }

  console.log((passed ? 'ok   ' : 'FAIL ') + text);
}

function makePhone(seat, seed) {
  const def = Object.create(scenario.city); // the map that people walk by is kept for each of these
  const city = City.makeCity(def, WEATHER.clear);
  Crash.start(city);
  const { z, heading } = scenario.start;
  const traffic = new Traffic(city, CARS, dice(seed));
  const car = new Vehicle(spec, city, SEATS[seat], z, heading);
  const rival = new RivalCar(spec, city, SEATS[1 - seat], z, heading);
  traffic.rival = rival;
  const run = { time: 0, wait: 0, green: GREEN, go: false };
  return { car, rival, traffic, run, pilot: new Pilot(scenario), parkedAt: null };
}

function step(phone, time, { grip, isWild }) {
  const { car, pilot, rival, run, traffic } = phone;
  const isParked = pilot.update(car, STEP, grip, run.go, isWild ? null : traffic);
  if (isParked && !phone.parkedAt) {
    phone.parkedAt = run.time;
  }

  car.step(STEP);
  rival.follow(STEP, time);
  traffic.step(STEP, car, run);
  if (run.go) {
    run.time += STEP;
  } else {
    run.wait += STEP;
    run.go = run.wait > run.green;
  }
}

const apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const placesOf = ({ traffic }) => ({
  people: traffic.people.map(({ x, z }) => [x, z]),
  riders: traffic.riders.map(({ obstacle }) => [obstacle.x, obstacle.z]),
});

/** How many are more than 2 metres from where the other phone has them. */
const countAstray = (a, b) => a.filter((place, i) => !b[i] || apart(place, b[i]) > 2).length;

function playMatch(seed, drivers) {
  const phones = [makePhone(0, seed), makePhone(1, seed)];
  const chance = dice(seed + 1);
  const post = [[], []];
  let farthest = 0;
  let sum = 0;
  let count = 0;
  let astray = 0; // the share of everybody in town, at the end
  for (let i = 0; i < LONGEST / STEP && phones.some(({ parkedAt }) => !parkedAt); i++) {
    const time = i * STEP;
    phones.forEach((phone, seat) => {
      if (i % REPORT_EVERY === 0) {
        const text = JSON.stringify(report(phone.car, { time, isHonking: false, gestures: 0 }));
        post[1 - seat].push([time + DELAY[0] + chance() * (DELAY[1] - DELAY[0]), text]);
      }

      post[seat] = post[seat].filter(([due, text]) => {
        if (due <= time) {
          phone.rival.receive(readReport(JSON.parse(text)));
        }

        return due > time;
      });
      step(phone, time, drivers[seat]);
      if (drivers[seat].isWild && i % 1500 === 0) {
        phones[seat].traffic.honk(phone.car);
        phones[1 - seat].traffic.honk(phones[1 - seat].rival);
      }
    });

    if (i % 30 === 0) {
      phones.forEach(({ car }, seat) => {
        const { position } = phones[1 - seat].rival;
        const off = apart([car.position[0], car.position[2]], [position[0], position[2]]);
        farthest = Math.max(farthest, off);
        sum += off;
        count++;
      });
    }

    if (i % 3000 === 0) {
      const [a, b] = phones.map(placesOf);
      const people = countAstray(a.people, b.people);
      const riders = countAstray(a.riders, b.riders);
      astray = (people + riders) / (a.people.length + a.riders.length);
      console.log(
        `     ${time.toFixed(0)} s: elsewhere on the other phone are ${people} of ${a.people.length} people and ${riders} of ${a.riders.length} drivers; hit: ${phones.map(({ traffic }) => traffic.struck)}`,
      );
    }
  }

  return { phones, farthest, mean: sum / count, astray };
}

await rapier.init();
Crash.useLibrary(rapier);
const isWild = process.argv[2] === 'wild';
const { phones, farthest, mean, astray } = playMatch(isWild ? 21 : 7, [
  { grip: 0.5 },
  { grip: 0.62, isWild },
]);
const times = phones.map(({ parkedAt }) => parkedAt?.toFixed(1));
check(
  !!phones[0].parkedAt && (isWild || !!phones[1].parkedAt),
  `they park after ${times.join(' and ')} s`,
);
check(
  mean < 0.2 && farthest < 2,
  `each sees the other car where it is: ${mean.toFixed(2)} m off on average, ${farthest.toFixed(2)} m at most`,
);
check(
  astray < (isWild ? 0.25 : 0.05),
  `the two towns stay alike: ${Math.round(astray * 100)}% are elsewhere on the other phone`,
);

const good = report(makePhone(0, 1).car, { time: 1, isHonking: true, gestures: 2 });
check(readReport(good).isHonking && readReport(good).gestures === 2, 'horn and gestures are told');
const bad = [null, {}, [1], good.with(1, 1e9), good.with(4, 500), good.with(0, 'x'), [...good, 1]];
check(
  bad.every((list) => readReport(list) === null),
  'reports that make no sense are thrown away',
);
console.log(failures ? `${failures} failed` : 'all passed');
process.exitCode = failures ? 1 : 0;
