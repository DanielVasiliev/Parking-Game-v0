// node test/commuters.js : at sunrise people walk to the station and take the train, at sunset they
// come with it and walk home. There are never more of them than the streets have room for, nobody
// walks through a wall, and older drives are replayed without them.

import { CARS, WEATHER } from '../js/driving/cars.js';
import { Vehicle } from '../js/driving/vehicle.js';
import { Recording, fromText, toText } from '../js/game/recording.js';
import { dice } from '../js/numbers.js';
import { SCENARIOS, makeCity } from '../js/town/city.js';
import { listDoors } from '../js/town/doors.js';
import { keepOffKerbs } from '../js/traffic/off-the-kerb.js';
import { Traffic } from '../js/traffic/traffic.js';

const TIME_STEP = 1 / 120;
const SECONDS = 75;
const ROOM = 10; // metres of street for each of them, at least
let failures = 0;

function check(passed, text) {
  if (!passed) {
    failures++;
  }

  console.log((passed ? 'ok   ' : 'FAIL ') + text);
}

function makeTown(time) {
  const [{ city: def }] = SCENARIOS;
  const city = makeCity(def, WEATHER.clear);
  city.doors = listDoors(city)
    .filter(({ kind }) => kind === 'door')
    .map((door) => ({ ...door, y: city.ground(door.x, door.z) + 0.05, w: 0.56, h: 2.2 }));
  const traffic = new Traffic(city, CARS, dice(5));
  traffic.addMoreCars();
  traffic.addLoopTram();
  traffic.addCommuters(time);
  traffic.addVisitors();
  keepOffKerbs(traffic);
  const { x, z } = city.def.station;
  const car = new Vehicle(CARS.city65, city, x, z - 16, Math.PI / 2);
  car.hold = true;
  return { car, city, traffic };
}

const isOutdoors = (person) => person.plan && !person.away && person.floor == null;

const metresOfStreet = (city) =>
  city.def.streets.reduce((sum, { line }) => sum + lengthOf(line), 0);

function lengthOf(line) {
  return line.reduce(
    (sum, [x, z], i) => (i ? sum + Math.hypot(x - line[i - 1][0], z - line[i - 1][1]) : 0),
    0,
  );
}

/** The closest that two of them are while both are in the streets. */
function closest(people) {
  let least = Infinity;
  people.forEach((person, i) => {
    for (const other of people.slice(i + 1)) {
      least = Math.min(least, Math.hypot(person.x - other.x, person.z - other.z));
    }
  });
  return least;
}

/** Lets the town live, with the car beside the station, and notes what happens. */
function watch(time) {
  const { car, city, traffic } = makeTown(time);
  const { commuters, railway } = traffic;
  const run = { go: true, time: 0, wait: 0, green: 5 };
  const atStart = commuters.guests.filter(isOutdoors);
  const seen = {
    city,
    atStart: atStart.length,
    closest: closest(atStart),
    most: 0,
    inWalls: 0,
    fastest: 0,
    gone: 0,
    phases: [],
    arrived: 0,
  };
  const { retire } = commuters;
  commuters.retire = (person) => {
    seen.gone++;
    retire.call(commuters, person);
  };

  for (let step = 0; step < SECONDS / TIME_STEP; step++) {
    const before = commuters.guests.map(({ away, x, z }) => ({ away, x, z }));
    traffic.step(TIME_STEP, car, run);
    traffic.events.length = 0;
    run.time += TIME_STEP;
    if (seen.phases.at(-1) !== railway.phase) {
      seen.phases.push(railway.phase);
    }

    commuters.guests.forEach((person, i) => {
      const { away, x, z } = before[i];
      if (!away && !person.away && person.plan) {
        const speed = Math.hypot(person.x - x, person.z - z) / TIME_STEP;
        seen.fastest = Math.max(seen.fastest, speed);
      }
    });
    if (step % 40 === 0) {
      const outdoors = commuters.guests.filter(isOutdoors);
      seen.most = Math.max(seen.most, outdoors.length);
      seen.inWalls += outdoors.filter(({ x, z }) => city.inside(x, z)).length;
    }
  }

  seen.leftBehind = railway.commuters.filter(({ away }) => !away).length;
  seen.place = commuters.guests.map(({ x, z }) => [x, z]);
  seen.railway = railway;
  seen.people = traffic.people.length;
  return seen;
}

function testTown(time, seen) {
  const limit = Math.floor(metresOfStreet(seen.city) / ROOM);
  check(
    seen.atStart >= 12 && seen.closest >= ROOM,
    `${time}: ${seen.atStart} are on their way, at least ${seen.closest.toFixed(0)} m apart`,
  );
  check(
    seen.people <= limit,
    `${time}: ${seen.people} people in the whole town, the streets have room for ${limit}`,
  );
  check(seen.gone >= 3, `${time}: ${seen.gone} got to the end of their way and went in at a door`);
  check(!seen.inWalls, `${time}: nobody walks through a wall`);
  check(seen.fastest < 4, `${time}: nobody jerks: ${seen.fastest.toFixed(1)} m/s at most`);
}

const [morning, evening] = ['sunrise', 'sunset'].map(watch);
testTown('sunrise', morning);
testTown('sunset', evening);
check(
  morning.phases.join().startsWith('stand,board,shut,leave,away'),
  'the morning train takes them along and leaves',
);
check(morning.leftBehind === 2, 'those who only came to say goodbye stay behind');
check(
  evening.phases.join().startsWith('come,open,fill,stand,board'),
  'the evening train comes in when the player is near, and they get out',
);
const again = watch('sunrise');
check(
  JSON.stringify(again.place) === JSON.stringify(morning.place),
  'the same again the second time, or replays would not fit',
);

const recording = new Recording({ seed: 7, green: 5 });
const { car } = makeTown('sunrise');
for (let step = 0; step < 300; step++) {
  recording.before(car);
  recording.after(car);
}

recording.finish(car);
const text = toText(recording);
check(fromText(text).hasCommuters, 'a new drive is replayed with them');
// The first byte of a drive is twice its format.
const before = btoa(`${String.fromCharCode(2 * 16)}${atob(text).slice(1)}`);
check(!fromText(before).hasCommuters, 'one from before they came without');
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
