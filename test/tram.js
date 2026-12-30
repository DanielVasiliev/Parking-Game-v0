// node test/tram.js : the tram at the road works. It fits between the kerbs, waits until somebody
// comes by, people get in through open doors, it backs away out of sight and comes back, and the
// next ones stand where the first ones stood. Nobody else in town takes notice.

import { CARS, WEATHER } from '../js/driving/cars.js';
import { dice } from '../js/numbers.js';
import { makeCity, SCENARIOS } from '../js/town/city.js';
import { GONE, HANGERS, STOP, TRAM, atTrack, besideTram, tramPose } from '../js/town/tram-line.js';
import { Traffic } from '../js/traffic/traffic.js';

const STEP = 1 / 60;
let failures = 0;

function check(passed, text) {
  if (!passed) {
    failures++;
  }

  console.log((passed ? 'ok   ' : 'FAIL ') + text);
}

const [{ city: town, start }] = SCENARIOS;
const city = makeCity(town, WEATHER.clear);
const traffic = new Traffic(city, CARS, dice(5));
const { tram } = traffic;
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// ---------- the line

/** Places around the tram, a little further out than its walls. */
function around(s, margin) {
  const pose = tramPose(s);
  const places = [];
  for (let back = -TRAM.halfLength; back <= TRAM.halfLength; back += 0.5) {
    const isEnd = Math.abs(back) > 5.5;
    for (const side of [-1, 1]) {
      places.push(besideTram(pose, side * (TRAM.halfWidth - (isEnd ? 0.2 : 0) + margin), back));
    }
  }

  return places;
}

let isFree = true;
for (let s = STOP; s < GONE; s += 0.5) {
  isFree &&= around(s, 0.2).every(([x, z]) => !city.inside(x, z) && !city.walkAt(x, z));
}

check(isFree, 'it passes the houses and the sidewalks');
const nearestWork = Math.min(
  ...town.shut.flatMap(({ x, z }) =>
    around(STOP, 0).map((place) => Math.hypot(x - place[0], z - place[1])),
  ),
);
check(nearestWork > 2, `it stops ${nearestWork.toFixed(1)} m from the nearest thing at the works`);
const poles = HANGERS.filter(({ pole }) => pole).map(({ pole, s }) => atTrack(s, pole));
let nearestPole = Infinity;
for (let s = STOP; s < GONE; s += 0.5) {
  for (const [x, z] of around(s, 0)) {
    nearestPole = Math.min(
      nearestPole,
      ...poles.map((pole) => Math.hypot(x - pole[0], z - pole[1])),
    );
  }
}

check(nearestPole > 0.8, `the poles are ${nearestPole.toFixed(1)} m or more away from it`);

/** Can one look from one place to the other between the houses? */
function sees(from, to) {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  for (let part = 0; part < 1; part += 0.4 / length) {
    if (city.inside(from[0] + (to[0] - from[0]) * part, from[1] + (to[1] - from[1]) * part)) {
      return false;
    }
  }

  return true;
}

let isSeen = false;
for (let x = -14; x < 60; x += 2) {
  for (let z = 170; z < 196; z += 1) {
    if (!city.inside(x, z)) {
      isSeen ||= around(GONE, 0).some((place) => sees([x, z], place));
    }
  }
}

check(!isSeen, 'where it vanishes, nobody at the barriers can see it');

// ---------- the timetable

const far = { position: [start.x, 0, start.z] };
const near = { position: [-4, 0, 186] };
for (let time = 0; time < 60; time += STEP) {
  tram.step(STEP, far);
}

check(
  tram.phase === 'stand' && tram.passengers.every(({ away }) => !away),
  'it waits as long as nobody is near',
);

const { passengers } = tram;
const homes = passengers.map(({ x, z }) => ({ x, z }));
let last = passengers.map(({ away, x, z }) => ({ away, x, z }));
let fastest = 0;
let closest = Infinity;
let isDoorOpen = true;
let isStill = true;
let isOutside = true;
let rings = 0;
let left = 0;
let back = 0;
let round = 0;
let farthest = 0;
for (let time = 0; time < 300 && !round; time += STEP) {
  tram.step(STEP, near);
  rings += traffic.events.splice(0).filter(({ type }) => type === 'trambell').length;
  farthest = Math.max(farthest, tram.s);
  left ||= tram.phase === 'leave' ? time : 0;
  back ||= tram.phase === 'open' ? time : 0;
  round = back && tram.phase === 'stand' ? time : 0;
  isStill &&= tram.doorsOpen === 0 || tram.speed === 0;
  const outside = passengers.filter(({ away }) => !away);
  passengers.forEach((person, i) => {
    if (!person.away && !last[i].away && tram.phase !== 'fill') {
      fastest = Math.max(fastest, distance(person, last[i]) / STEP);
    }

    const { heading, x, z } = tram.pose;
    const right = (person.x - x) * Math.cos(heading) + (person.z - z) * Math.sin(heading);
    const behind = (person.z - z) * Math.cos(heading) - (person.x - x) * Math.sin(heading);
    if (!person.away && right < TRAM.halfWidth + 0.1 && Math.abs(behind) < TRAM.halfLength) {
      isDoorOpen &&= tram.doorsOpen > 0.9;
      isOutside &&= TRAM.doors.some((door) => Math.abs(behind - door) < 0.35);
    }
  });
  for (const person of outside) {
    for (const other of outside) {
      if (person !== other) {
        closest = Math.min(closest, distance(person, other));
      }
    }
  }

  last = passengers.map(({ away, x, z }) => ({ away, x, z }));
}

check(left > 0 && rings >= 2, `it rings its bell and leaves after ${left.toFixed(0)} s`);
check(farthest >= GONE, 'it goes on until it is out of sight');
check(isStill, 'it only moves with its doors shut');
check(isDoorOpen && isOutside, 'people get in and out through open doors, not through the walls');
check(fastest < 2, `nobody jumps: ${fastest.toFixed(1)} m/s at most`);
check(closest > 0.4, `nobody walks through another (${closest.toFixed(2)} m)`);
check(
  back > 0 && round > 0 && Math.abs(tram.s - STOP) < 0.001,
  `it is back after ${back.toFixed(0)} s, and the next people wait after ${round.toFixed(0)} s`,
);
check(
  passengers.every((person, i) => distance(person, homes[i]) < 0.05),
  'they stand where the first ones stood',
);
check(
  passengers.every((person) => !traffic.people.includes(person)),
  'they are not among the people of the town, so older replays still fit',
);

console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
