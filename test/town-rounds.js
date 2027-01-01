// node test/town-rounds.js : everybody who walks about in town has a home and a day of five minutes.
// They come out of their door at the same time each day, go to shops, benches and the church, and are
// at home for more than half of it. Older drives are replayed without it.

import { CARS, WEATHER } from '../js/driving/cars.js';
import { Vehicle } from '../js/driving/vehicle.js';
import { Recording, fromText, toText } from '../js/game/recording.js';
import { dice } from '../js/numbers.js';
import { SCENARIOS, makeCity } from '../js/town/city.js';
import { listDoors } from '../js/town/doors.js';
import { keepOffKerbs } from '../js/traffic/off-the-kerb.js';
import { Traffic } from '../js/traffic/traffic.js';

const TIME_STEP = 1 / 60;
const DAY = 300; // seconds
const SECONDS = DAY + 75;
const SETTLED = 60; // seconds until those who start in the streets have been home
const PUNCTUAL = 12; // seconds
const ROOM = 10; // metres of street for each person, at least
let failures = 0;

function check(passed, text) {
  if (!passed) {
    failures++;
  }

  console.log((passed ? 'ok   ' : 'FAIL ') + text);
}

function makeTown() {
  const [{ city: def, start }] = SCENARIOS;
  const city = makeCity(def, WEATHER.clear);
  city.doors = listDoors(city)
    .filter(({ kind }) => kind === 'door')
    .map((door) => ({ ...door, y: city.ground(door.x, door.z) + 0.05, w: 0.56, h: 2.2 }));
  const traffic = new Traffic(city, CARS, dice(5));
  traffic.addMoreCars();
  traffic.addLoopTram();
  traffic.addVisitors();
  keepOffKerbs(traffic);
  traffic.addRounds(false);
  const car = new Vehicle(CARS.city65, city, start.x, start.z, start.heading);
  car.hold = true;
  return { car, city, traffic };
}

const metresOfStreet = (city) =>
  city.def.streets.reduce(
    (sum, { line }) =>
      sum +
      line
        .slice(1)
        .reduce((length, [x, z], i) => length + Math.hypot(x - line[i][0], z - line[i][1]), 0),
    0,
  );

const { car, city, traffic } = makeTown();
const people = traffic.people.filter(({ round }) => round);
const run = { go: true, time: 20, wait: 9, green: 5, hits: [] };
const diaries = people.map(() => ({ left: [], isHome: null, types: new Set() }));
const atHome = [];
let most = 0;
let inWalls = 0;
for (let i = 0; i < SECONDS / TIME_STEP; i++) {
  traffic.step(TIME_STEP, car, run);
  const time = i * TIME_STEP;
  people.forEach((person, number) => {
    const { away, plan, round } = person;
    const diary = diaries[number];
    const isHome = !!away && plan.place === round.home;
    if (diary.isHome && !isHome) {
      diary.left.push(time);
    }

    diary.isHome = isHome;
    if (plan.phase === 'do') {
      diary.types.add(plan.place.type);
    }

    if (i % 60 === 0 && !away && person.floor == null && !person.doll) {
      inWalls += city.inside(person.x, person.z) ? 1 : 0;
    }
  });
  if (i % 60 === 0) {
    most = Math.max(most, traffic.people.filter((p) => p.plan && !p.away).length);
    if (time > SETTLED) {
      atHome.push(diaries.filter(({ isHome }) => isHome).length / people.length);
    }
  }
}

const walkers = traffic.people.filter(
  // Whoever came by car keeps a timetable of their own, see js/people/visitor.js.
  ({ guest, officer, plan, traveller, visitor }) =>
    plan && !guest && !officer && !traveller && !visitor,
);
check(
  walkers.every(({ round }) => round?.outings.every(({ stops }) => stops.length)),
  `all ${walkers.length} who walk about have a home and go out once or twice a day`,
);
const homes = new Set(people.map(({ round }) => round.home));
check(homes.size === people.length, 'everybody has a door of their own');

const isRepeated = ({ left }) =>
  left
    .filter((time) => time < SECONDS - DAY - PUNCTUAL)
    .every((time) => left.some((again) => Math.abs(again - time - DAY) < PUNCTUAL));
const early = diaries.filter(({ left }) => left[0] < SECONDS - DAY - PUNCTUAL);
const punctual = early.filter(isRepeated).length;
check(
  early.length > 2 && punctual >= early.length * 0.8,
  `${punctual} of ${early.length} who left home early do so again after five minutes`,
);
const share = atHome.reduce((sum, part) => sum + part, 0) / atHome.length;
check(share > 0.5, `they are at home ${Math.round(share * 100)}% of the time`);
const limit = Math.floor(metresOfStreet(city) / ROOM);
check(most < limit, `at most ${most} people are about in the streets, with room for ${limit}`);
check(!inWalls, 'nobody walks through a wall');
const went = (type) => diaries.filter(({ types }) => types.has(type)).length;
for (const type of ['shop', 'bench', 'church']) {
  check(went(type) > 2, `${went(type)} of them go to a ${type}`);
}

const recording = new Recording({ seed: 7, green: 5 });
for (let step = 0; step < 300; step++) {
  recording.before(car);
  recording.after(car);
}

recording.finish(car);
const text = toText(recording);
check(fromText(text).hasRounds, 'a new drive is replayed with their day');
// The first byte of a drive is twice its format.
const before = btoa(`${String.fromCharCode(2 * 19)}${atob(text).slice(1)}`);
check(!fromText(before).hasRounds, 'one from before it without');
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
