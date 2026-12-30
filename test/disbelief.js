// node test/disbelief.js : what people do who see the player drive into something. Near by they walk
// away and look back, from ten metres on they turn to the car and make gestures, and in the end
// everybody is back at what they were doing.

import { CARS, WEATHER } from '../js/driving/cars.js';
import * as Crash from '../js/driving/crash.js';
import { Vehicle } from '../js/driving/vehicle.js';
import { fromText, Recording, toText } from '../js/game/recording.js';
import RAPIER from '../lib/rapier.mjs';
import { dice, wrapAngle } from '../js/numbers.js';
import { GESTURES } from '../js/people/disbelief.js';
import { newPerson } from '../js/people/person.js';
import { knockDown } from '../js/people/reactions.js';
import { LIMB, jointPlaces } from '../js/people/skeleton.js';
import { standing } from '../js/people/standing.js';
import { turnVector } from '../js/people/turns.js';
import { makeCity, SCENARIOS } from '../js/town/city.js';
import { Traffic } from '../js/traffic/traffic.js';
import { readPerson, writePerson } from '../js/traffic/whole-state.js';

const STEP = 1 / 120;
const { x: X, z: Z } = SCENARIOS[0].city.straight; // the street runs north from here
let failed = 0;
const check = (isRight, text) => {
  failed += isRight ? 0 : 1;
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

const distanceTo = (car, { x, z }) => Math.hypot(x - car.position[0], z - car.position[2]);

/**
 * The car stands in the street and has just run into something. Somebody is "north" metres up the
 * street. "each" is called after every step of time.
 */
function crash({ north, side = 1.5, face = Math.PI, seed = 1, speed = 3, known = {}, ...options }) {
  const { seconds = 40, isMinded = true, each, kind = 'wall', isRolling = true } = options;
  const traffic = new Traffic(city, CARS, dice(seed));
  traffic.areCrashesMinded = isMinded;
  traffic.riders.length = traffic.people.length = 0;
  const about = { x: X + side, z: Z - 12 - north, face, look: seed % 10, state: 'stay' };
  const person = newPerson({ ...about, ...known }, traffic.random);
  traffic.people.push(person);
  const car = new Vehicle(CARS.city65, city, X, Z - 12, 0);
  const run = { go: true, wait: 9, green: 5, time: 20 };
  const seen = { person, traffic, car, gestures: new Set(), farthest: 0, isInWall: false };
  car.velocity = [0, 0, isRolling ? -2 : 0];
  traffic.step(STEP, car, run);
  car.velocity = [0, 0, 0];
  car.hits.push({ speed, kind, x: X, z: Z - 14, normal: [0, 1], obstacle: { kind } });
  for (let time = 0; time < seconds; time += STEP) {
    traffic.step(STEP, car, run);
    const { dismay } = person;
    seen.isMoved ||= !!dismay;
    seen.farthest = Math.max(seen.farthest, distanceTo(car, person));
    seen.isInWall ||= city.inside(person.x, person.z);
    if (dismay?.arms === 1) {
      seen.gestures.add(dismay.gesture);
      seen.nearest = Math.min(seen.nearest ?? 99, distanceTo(car, person));
    }

    const { root, turns } = standing(person, city);
    seen.isBroken ||= [...root, ...turns.flat()].some((value) => !Number.isFinite(value));
    each?.(person, car, turns, time);
  }

  return seen;
}

/** Radians between where the head looks and the car. */
function lookingPast(car, person, turns) {
  const [x, , z] = turnVector(turns[LIMB.head], [0, 0, -1]);
  const bearing = Math.atan2(car.position[0] - person.x, person.z - car.position[2]);
  return Math.abs(wrapAngle(Math.atan2(x, -z) - bearing));
}

{
  let worst = 0;
  let hasTurned = 0; // seconds since they set off
  let isAwayAlways = true;
  let last = 0;
  const seen = crash({
    north: 5,
    each(person, car, turns) {
      const distance = distanceTo(car, person);
      hasTurned += person.pace > 1 ? STEP : 0;
      if (person.dismay?.isLeaving && hasTurned > 0.7) {
        worst = Math.max(worst, lookingPast(car, person, turns));
        isAwayAlways &&= distance > last;
      }

      last = distance;
    },
  });
  check(
    seen.farthest > 10 && isAwayAlways,
    `5 m from the crash: walks off, to ${seen.farthest.toFixed(1)} m`,
  );
  check(
    worst > 0 && worst < 0.7,
    `and looks back at the car, ${worst.toFixed(2)} radians off at most`,
  );
  check(seen.nearest > 10, `the hands speak only from 10 m on (${seen.nearest?.toFixed(1)} m)`);
  check(
    GESTURES.every((name) => seen.gestures.has(name)),
    `with ${[...seen.gestures].join(', ')}`,
  );
  const { person } = seen;
  const off = Math.hypot(person.x - X - 1.5, person.z - Z + 17);
  check(
    !person.dismay && off < 0.2 && Math.abs(wrapAngle(person.face - Math.PI)) < 0.1,
    `afterwards back in their place, ${off.toFixed(2)} m off`,
  );
}

{
  const all = Array.from({ length: 20 }, (_, i) =>
    crash({ north: i - 9.5, side: i % 2 ? 2 : -2, face: i, seed: i + 1, seconds: 20 }),
  );
  check(
    all.every((seen) => seen.isMoved && !seen.isInWall && !seen.isBroken),
    `${all.length} people all around it react, nobody goes into a wall`,
  );
  check(
    all.every((seen) => seen.gestures.size && seen.nearest > 9.9),
    'and all get to their gestures, none too near',
  );
}

{
  // From 15 m off: no walking, and the hands are where they should be.
  let pointsPast = 9;
  let nearHead = 9;
  let widest = 0;
  const seen = crash({
    north: 15,
    each(person, car, turns) {
      if (person.dismay?.arms !== 1 || person.dismay.gestureFor < 0.2) {
        return;
      }

      const { root } = standing(person, city);
      const joints = jointPlaces(root, turns, person.size);
      const hand = (forearm) => {
        const way = turnVector(turns[forearm], [0, -0.3 * person.size, 0]);
        return joints[forearm].map((value, i) => value + way[i]);
      };

      const right = hand(LIMB.rightForearm);
      const left = hand(LIMB.leftForearm);
      const head = joints[LIMB.head];
      if (person.dismay.gesture === 'point') {
        const heading = Math.atan2(right[0] - head[0], head[2] - right[2]);
        const bearing = Math.atan2(car.position[0] - person.x, person.z - car.position[2]);
        const reach = Math.hypot(right[0] - head[0], right[2] - head[2]);
        pointsPast = reach > 0.35 ? Math.abs(wrapAngle(heading - bearing)) : pointsPast;
      } else if (person.dismay.gesture === 'head') {
        nearHead = Math.hypot(...right.map((value, i) => value - head[i]));
      } else {
        widest = Math.max(widest, Math.hypot(...right.map((value, i) => value - left[i])));
      }
    },
  });
  check(seen.farthest < 15.2, '15 m off they stay where they are');
  check(pointsPast < 0.5, `point at the car, ${pointsPast.toFixed(2)} radians off`);
  check(nearHead < 0.3, `a hand on the head, ${nearHead.toFixed(2)} m from the neck`);
  check(widest > 0.65, `and both hands go ${widest.toFixed(2)} m apart from the temples`);
}

{
  const calm = [
    ['a soft touch', { speed: 0.4 }],
    ['a car that stood still', { isRolling: false }],
    ['a crash behind their back, 20 m off', { north: 20, face: 0 }],
    ['a crash in an old replay', { isMinded: false }],
  ];
  for (const [text, options] of calm) {
    check(!crash({ north: 8, seconds: 2, ...options }).isMoved, `${text}: nobody minds`);
  }
}

{
  const isStill = (seen) => Math.hypot(seen.person.x - X - 1.5, seen.person.z - Z + 17) < 0.01;
  const sitting = crash({ north: 5, known: { pose: 'sit' }, seconds: 12 });
  check(
    isStill(sitting) && sitting.gestures.size && !sitting.person.dismay,
    'somebody on a chair stays seated, only the arms move',
  );
  const busy = crash({ north: 5, known: { act: 'dig' }, seconds: 12 });
  check(isStill(busy) && !busy.gestures.size, 'somebody with a shovel only looks');
}

{
  // Somebody is hit: the others mind, the victim has other worries.
  const { traffic, person, car } = crash({ north: 5, speed: 0, seconds: 0.1 });
  const victim = newPerson({ x: X, z: Z - 14.2, face: 0, look: 3, state: 'stay' }, traffic.random);
  traffic.people.push(victim);
  car.velocity = [0, 0, -4];
  for (let i = 0; i < 30; i++) {
    car.step(STEP);
    traffic.step(STEP, car, { go: true, wait: 9, green: 5, time: 20 });
  }

  check(victim.struck && !victim.dismay && !!person.dismay, 'they also mind when somebody is hit');
  knockDown(traffic, person, [0, -3]);
  check(!person.dismay, 'and forget about it when they are hit themselves');
}

{
  const seen = crash({ north: 5, seconds: 2 });
  const { person, traffic } = seen;
  person.luck = 5;
  const town = { people: traffic.people, places: [], lines: {} };
  const sent = JSON.parse(JSON.stringify(writePerson(person, town)));
  const { dismay } = readPerson(sent, town, person);
  check(
    dismay.isLeaving && dismay.gesture === person.dismay.gesture && dismay.trail.length > 0,
    'in a match the other phone hears of it',
  );
  delete sent.dismay.time;
  let isRefused = false;
  try {
    readPerson(sent, town, person);
  } catch {
    isRefused = true;
  }

  check(isRefused, 'and refuses what makes no sense');
}

{
  const car = new Vehicle(CARS.city65, city, X, Z, 0);
  const recording = new Recording({ seed: 7, green: 5 });
  recording.before(car);
  recording.after(car);
  recording.finish(car);
  const text = toText(recording);
  const older = btoa(String.fromCharCode(6) + atob(text).slice(1)); // twice the format
  check(
    fromText(text).areCrashesMinded && !fromText(older).areCrashesMinded,
    'replays from before play with the people of that time',
  );
  check(fromText(older).canHangOn, 'who may have hung on to window bars already');
}

console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
