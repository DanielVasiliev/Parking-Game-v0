// node test/rival.js [calm|wild|crash|nonsense] [apart] : an online match without the internet. Two towns with the same dice,
// a driver in each, and reports of where the cars are that arrive late. Measures how well each phone
// knows where the other car is, and how far the two towns drift apart. In a wild match one driver minds
// nobody and leans on the horn. In a crash match both hit people, cars and things on purpose. With
// "apart" the phones don't put each other right (traffic/same-town.js), to see what that changes.

import rapier from '../lib/rapier.mjs';
import { CARS, WEATHER } from '../js/driving/cars.js';
import * as Crash from '../js/driving/crash.js';
import { RivalCar, readReport, report } from '../js/driving/rival-car.js';
import { Vehicle } from '../js/driving/vehicle.js';
import { dice } from '../js/numbers.js';
import * as City from '../js/town/city.js';
import { addMoreParkedCars } from '../js/town/more-parked-cars.js';
import { keepOffKerbs } from '../js/traffic/off-the-kerb.js';
import { SameTown } from '../js/traffic/same-town.js';
import { Traffic } from '../js/traffic/traffic.js';
import { Pilot } from './support/pilot.js';

const STEP = 1 / 300;
const REPORT_EVERY = 30; // steps
const DELAY = [0.05, 0.13]; // seconds a report takes, from ... to
const GREEN = 4;
const SEATS = [129.8, 128];
const LONGEST = 100; // seconds
const LONGEST_CRASH = 70; // seconds, when nobody means to park
const [scenario] = City.SCENARIOS;
const spec = CARS[scenario.cars[0]];
const [, , part = 'calm', isApart, ownSeed] = process.argv;
const isWild = part === 'wild';
const isCrash = part === 'crash';
const isCorrected = isApart !== 'apart';
let failures = 0;

function check(passed, text) {
  if (!passed) {
    failures++;
  }

  console.log((passed ? 'ok   ' : 'FAIL ') + text);
}

/** Follows the route like the pilot, but steers for whatever stands beside it. */
class Hooligan extends Pilot {
  constructor(sc, traffic) {
    super(sc);
    this.traffic = traffic;
    this.stuckFor = 0;
    this.backFor = 0;
  }

  update(car, dt, grip, green) {
    super.update(car, dt, grip, green, null);
    car.direction = this.backFor > 0 ? -1 : 1;
    if (!green) {
      return false;
    }

    const target = this.backFor > 0 ? null : this.nearestVictim(car);
    if (target) {
      car.steer += Math.max(-dt * 3, Math.min(dt * 3, target.angle * 1.6 - car.steer));
      car.steer = Math.max(-1, Math.min(1, car.steer));
      car.brake = 0;
      car.throttle = car.speed < 7 ? 0.7 : 0;
    }

    this.stuckFor = Math.abs(car.speed) < 0.3 ? this.stuckFor + dt : 0;
    if (this.stuckFor > 1.5) {
      this.backFor = 1.6;
      this.stuckFor = 0;
    }

    if (this.backFor > 0) {
      this.backFor -= dt;
      Object.assign(car, { throttle: 0.6, brake: 0, steer: -car.steer * 0.5 });
    }

    return false;
  }

  nearestVictim(car) {
    const { city, people, riders } = this.traffic;
    const sin = Math.sin(car.heading);
    const cos = Math.cos(car.heading);
    const [nearest] = [
      ...people.filter((person) => person.floor == null && !person.doll && !person.rail),
      ...riders.filter(({ gone }) => !gone).map(({ obstacle }) => obstacle),
      ...city.obstacles.filter(({ gone, mass }) => mass && !gone),
    ]
      .map(({ x, z }) => {
        const ahead = (x - car.position[0]) * sin - (z - car.position[2]) * cos;
        const right = (x - car.position[0]) * cos + (z - car.position[2]) * sin;
        return { ahead, right, angle: Math.atan2(right, ahead) };
      })
      .filter(({ ahead, right }) => ahead > 1.5 && ahead < 14 && Math.abs(right) < 0.3 + ahead / 3)
      .sort((a, b) => a.ahead - b.ahead);
    return nearest;
  }
}

function makePhone(seat, seed, { isRough } = {}) {
  const def = Object.create(scenario.city); // the map that people walk by is kept for each of these
  const city = City.makeCity(def, WEATHER.clear);
  addMoreParkedCars(city);
  Crash.start(city);
  const { z, heading } = scenario.start;
  const traffic = new Traffic(city, CARS, dice(seed));
  traffic.addMoreCars();
  traffic.addMail();
  traffic.addVisitors();
  keepOffKerbs(traffic);
  const car = new Vehicle(spec, city, SEATS[seat], z, heading);
  const rival = new RivalCar(spec, city, SEATS[1 - seat], z, heading);
  traffic.startMatch(rival);
  const run = { time: 0, wait: 0, green: GREEN, go: false };
  const outbox = [];
  const sameTown = isCorrected
    ? new SameTown(traffic, run, (message) => outbox.push(JSON.stringify(message)))
    : null;
  const pilot = isRough ? new Hooligan(scenario, traffic) : new Pilot(scenario);
  return { car, rival, traffic, run, pilot, sameTown, outbox, city, parkedAt: null };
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
  phone.sameTown?.step(STEP);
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
  things: traffic.city.obstacles
    .filter(({ mass, parked }) => mass || parked)
    .map(({ x, z }) => [x, z]),
});
const lying = ({ traffic }) => traffic.people.filter(({ doll }) => doll).length;
const loose = ({ traffic }) =>
  traffic.city.obstacles.filter(({ gone, moved }) => gone || moved).length;

/** How many are more than 2 metres from where the other phone has them. */
const countAstray = (a, b) => a.filter((place, i) => !b[i] || apart(place, b[i]) > 2).length;

/** How many of those near the car were suddenly somewhere else in this step. */
function countJumps({ car, traffic }, last) {
  const { position } = car;
  let jumps = 0;
  for (const who of [...traffic.people, ...traffic.riders.map(({ obstacle }) => obstacle)]) {
    const place = [who.x, who.z];
    const before = last.get(who);
    last.set(who, place);
    if (before && apart(place, [position[0], position[2]]) < 25 && apart(place, before) > 0.4) {
      jumps++;
    }
  }

  return jumps;
}

function playMatch(seed, drivers) {
  const phones = [makePhone(0, seed, drivers[0]), makePhone(1, seed, drivers[1])];
  const chance = dice(seed + 1);
  const post = [[], []];
  let farthest = 0;
  let sum = 0;
  let count = 0;
  const sent = { messages: 0, letters: 0, longest: 0 };
  const lastPlaces = [new Map(), new Map()];
  let jumps = 0;
  const strays = []; // the share of everybody in town, each second
  const longest = isCrash ? LONGEST_CRASH : LONGEST;
  for (let i = 0; i < longest / STEP && phones.some(({ parkedAt }) => !parkedAt); i++) {
    const time = i * STEP;
    phones.forEach((phone, seat) => {
      if (i % REPORT_EVERY === 0) {
        const text = JSON.stringify(report(phone.car, { time, isHonking: false, gestures: 0 }));
        post[1 - seat].push([time + DELAY[0] + chance() * (DELAY[1] - DELAY[0]), text]);
      }

      for (const text of phone.outbox.splice(0)) {
        post[1 - seat].push([time + DELAY[0] + chance() * (DELAY[1] - DELAY[0]), text]);
        sent.messages++;
        sent.letters += text.length;
        sent.longest = Math.max(sent.longest, text.length);
      }

      post[seat] = post[seat].filter(([due, text]) => {
        if (due <= time) {
          const message = JSON.parse(text);
          if (Array.isArray(message)) {
            phone.rival.receive(readReport(message));
          } else {
            phone.sameTown.hear(message);
          }
        }

        return due > time;
      });
      step(phone, time, drivers[seat]);
      jumps += countJumps(phone, lastPlaces[seat]);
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

    if (i % 300 === 0) {
      const [a, b] = phones.map(placesOf);
      const people = countAstray(a.people, b.people);
      const riders = countAstray(a.riders, b.riders);
      const things = countAstray(a.things, b.things);
      strays.push((people + riders) / (a.people.length + a.riders.length));
      if (i % 3000 === 0) {
        console.log(
          `     ${time.toFixed(0)} s: elsewhere on the other phone are ${people} of ${a.people.length} people, ${riders} of ${a.riders.length} drivers and ${things} things; hit: ${phones.map(({ traffic }) => traffic.struck)}; lying: ${phones.map(lying)}; knocked over: ${phones.map(loose)}; put right: ${phones.map(({ sameTown }) => sameTown?.corrected)}`,
        );
      }
    }
  }

  const seconds = strays.length;
  console.log(
    `     sent by each: ${(sent.messages / 2 / seconds).toFixed(1)} messages and ${Math.round(sent.letters / 2 / seconds)} letters a second, the longest ${sent.longest}`,
  );
  const astray = strays.reduce((total, share) => total + share, 0) / seconds;
  return { phones, farthest, mean: sum / count, astray, last: strays.at(-1), jumps };
}

/** One value somewhere in a message is swapped for something that has no business there. */
function spoil(value, chance) {
  const junk = [null, 'x', '__proto__', -1, 1e9, 0.5, [], {}, true, 3];
  if (value === null || typeof value !== 'object' || chance() < 0.12) {
    return junk[Math.floor(chance() * junk.length)];
  }

  const copy = structuredClone(value);
  const keys = Object.keys(copy);
  const key = keys[Math.floor(chance() * keys.length)];
  if (key !== undefined) {
    copy[key] = spoil(copy[key], chance);
  }

  return copy;
}

/** The other phone may be anybody's: whatever it says, this one has to go on driving. */
function testNonsense() {
  const chance = dice(99);
  const ours = makePhone(0, 7);
  const theirs = makePhone(1, 7);
  const COUNT = 1500;
  let heard = 0;
  console.warn = () => {};
  try {
    for (let i = 0; i < COUNT; i++) {
      theirs.outbox.length = 0;
      const { people, riders } = theirs.sameTown;
      theirs.sameTown.answer([
        ['person', Math.floor(chance() * people.length)],
        ['rider', Math.floor(chance() * riders.length)],
      ]);
      const messages = theirs.outbox.map((text) => JSON.parse(text));
      for (const message of messages) {
        ours.sameTown.hear(i % 10 ? (spoil(message, chance) ?? {}) : message);
        heard++;
      }

      for (let k = 0; k < 12; k++) {
        const time = (i * 12 + k) * STEP;
        step(ours, time, { grip: 0.5 });
        step(theirs, time, { grip: 0.5 });
      }
    }
  } catch (error) {
    console.log(error);
  }

  check(heard >= COUNT, `the game goes on whatever the other phone says (${heard} messages)`);
  const everybody = [
    ...ours.traffic.people,
    ...ours.traffic.riders.map(({ obstacle }) => obstacle),
  ];
  check(
    everybody.every(({ x, z }) => Number.isFinite(x) && Number.isFinite(z)),
    'and everybody is still somewhere',
  );
}

await rapier.init();
Crash.useLibrary(rapier);
if (part === 'nonsense') {
  testNonsense();
  process.exit(failures ? 1 : 0);
}

const { phones, farthest, mean, astray, last, jumps } = playMatch(
  Number(ownSeed) || (isWild ? 21 : 7),
  [
    { grip: 0.5, isRough: isCrash },
    { grip: 0.62, isWild, isRough: isCrash },
  ],
);
const times = phones.map(({ parkedAt }) => parkedAt?.toFixed(1));
check(
  isCrash || (!!phones[0].parkedAt && (isWild || !!phones[1].parkedAt)),
  `they park after ${times.join(' and ')} s`,
);
check(
  mean < 0.2 && farthest < 2,
  `each sees the other car where it is: ${mean.toFixed(2)} m off on average, ${farthest.toFixed(2)} m at most`,
);
check(
  astray < 0.02,
  `the two towns stay alike: ${(astray * 100).toFixed(1)}% are elsewhere on the other phone on average, ${(last * 100).toFixed(1)}% at the end`,
);
check(jumps <= 4, `nobody near a car jumps to another place: ${jumps} times`);

const good = report(makePhone(0, 1).car, { time: 1, isHonking: true, gestures: 2 });
check(readReport(good).isHonking && readReport(good).gestures === 2, 'horn and gestures are told');
const bad = [null, {}, [1], good.with(1, 1e9), good.with(4, 500), good.with(0, 'x'), [...good, 1]];
check(
  bad.every((list) => readReport(list) === null),
  'reports that make no sense are thrown away',
);
console.log(failures ? `${failures} failed` : 'all passed');
process.exitCode = failures ? 1 : 0;
