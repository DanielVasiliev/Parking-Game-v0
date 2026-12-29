// node test/rally.js : the rally in front of the bank. They call and answer, walk their ring, hold
// their poles with both hands, and go back to their places after a car drove through.

import fs from 'node:fs';
import { CARS, WEATHER } from '../js/driving/cars.js';
import * as Physics from '../js/driving/vehicle.js';
import { jointPlaces } from '../js/people/skeleton.js';
import { standing } from '../js/people/standing.js';
import { turnVector } from '../js/people/turns.js';
import { resume } from '../js/people/reactions.js';
import { makeCity, SCENARIOS } from '../js/town/city.js';
import { Traffic } from '../js/traffic/traffic.js';
import { dice } from '../js/numbers.js';

const sc = SCENARIOS[0];
const dt = 1 / 60;
let bad = 0;
const check = (ok, text) => {
  if (!ok) {
    bad++;
  }

  console.log((ok ? 'ok   ' : 'FAIL ') + text);
};

const city = makeCity(sc.city, WEATHER.clear);
const traffic = new Traffic(city, CARS, dice(5));
const car = new Physics.Vehicle(CARS.city65, city, sc.start.x, sc.start.z, 0);
const go = () => traffic.step(dt, car, { go: false, wait: 0, green: 5, time: 0 });
const all = traffic.rally.people;
const words = JSON.parse(
  fs.readFileSync(`${import.meta.dirname}/../sounds/it-people.json`, 'utf8'),
);
const hand = (p, pose, b) => {
  const P = jointPlaces(pose.root, pose.turns, p.size);
  const d = turnVector(pose.turns[b], [0, -0.3 * p.size, 0]);
  return P[b].map((v, i) => v + d[i]);
};

const apart = (a, d, q) => {
  const v = q.map((x, i) => x - a[i]);
  const k = v[0] * d[0] + v[1] * d[1] + v[2] * d[2];
  return Math.hypot(...v.map((x, i) => x - d[i] * k));
};

{
  let off = 0;
  let jump = 0;
  let close = 9;
  const calls = [];
  const last = new Map();
  const went = new Map(all.map((p) => [p, 0]));
  const was = new Map();
  for (let t = 0; t < 60; t += dt) {
    go();
    for (const p of all) {
      const pose = standing(p, city);
      const o = last.get(p);
      const w = was.get(p);
      if (p.holds.kind !== 'horn') {
        off = Math.max(
          off,
          apart(pose.held.place, pose.held.direction, hand(p, pose, 6)),
          apart(pose.held.place, pose.held.direction, hand(p, pose, 5)),
        );
      }

      if (o) {
        jump = Math.max(jump, Math.hypot(...o.map((v, i) => v - pose.held.place[i])));
      }

      last.set(p, pose.held.place);
      if (w) {
        went.set(p, went.get(p) + Math.hypot(p.x - w[0], p.z - w[1]));
      }

      was.set(p, [p.x, p.z]);
    }

    for (const p of all) {
      for (const q of all) {
        if (p !== q) {
          close = Math.min(close, Math.hypot(p.x - q.x, p.z - q.z));
        }
      }
    }

    for (const e of traffic.events.splice(0)) {
      if (e.type === 'chant') {
        calls.push(e);
      }
    }
  }

  check(
    calls.length > 12 && calls.filter((e) => e.many).length === calls.length / 2,
    `${calls.length} shouts in a minute, half of them from everyone`,
  );
  check(
    calls.every((e) => words.some((w) => w.word === e.word && w.mood.includes('chant'))),
    'there is a recording for each word: ' + [...new Set(calls.map((e) => e.word))].join(', '),
  );
  check(off < 0.02, `both hands stay on the pole (${(off * 100).toFixed(1)} cm off at most)`);
  check(jump / dt < 2.5, `nothing jerks: ${(jump / dt).toFixed(1)} m/s at most`);
  check(close > 0.7, `nobody walks through another (${close.toFixed(2)} m)`);
  check(
    all.every((p) => (p.ring ? went.get(p) > 30 : went.get(p) < 0.1)),
    'four walk the ring, the others stand',
  );
}

{
  // pushed away from their places: they walk back, turn round and stand as before
  const stand = all.filter((p) => p.post);
  const walk = all.filter((p) => p.ring);
  for (const p of all) {
    p.x += 3;
    p.z += 1.5;
    p.face += 2;
    resume(traffic, p);
  }

  for (let t = 0; t < 25; t += dt) {
    go();
  }

  check(
    stand.every(
      (p) =>
        p.state === 'stay' &&
        Math.hypot(p.x - p.post[0], p.z - p.post[1]) < 0.15 &&
        Math.abs(Math.atan2(Math.sin(p.face - p.post[2]), Math.cos(p.face - p.post[2]))) < 0.1,
    ),
    'those who stand are back at their places',
  );
  check(
    walk.every((p) => p.line === p.ring),
    'the others are back in the ring',
  );
}

{
  let n = 0;
  const o = car.position.slice();
  car.position[0] = -20.5;
  car.position[2] = -14;
  traffic.rally.time = -9;
  traffic.honk(car);
  for (let t = 0; t < 4; t += dt) {
    go();
    n += traffic.events.splice(0).filter((e) => e.type === 'chant').length;
  }

  car.position = o;
  check(n >= 2, 'a horn makes them start at once');
}

console.log(bad ? `${bad} failed` : 'all passed');
process.exit(bad ? 1 : 0);
