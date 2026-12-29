// node test/toasts.js : at the tables with Prosecco the glasses go up, meet in the middle and come
// down again. Nobody does it in the rain or after the table is hit.

import { CARS, WEATHER } from '../js/driving/cars.js';
import * as Physics from '../js/driving/vehicle.js';
import { jointPlaces } from '../js/people/skeleton.js';
import { standing } from '../js/people/standing.js';
import { turnVector } from '../js/people/turns.js';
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

const start = (w) => {
  const city = makeCity(sc.city, WEATHER[w]);
  const traffic = new Traffic(city, CARS, dice(5));
  const car = new Physics.Vehicle(CARS.city65, city, sc.start.x, sc.start.z, 0);
  return {
    city,
    traffic,
    go: () => traffic.step(dt, car, { go: false, wait: 0, green: 5, time: 0 }),
  };
};

const hand = (p, city) => {
  const pose = standing(p, city);
  const P = jointPlaces(pose.root, pose.turns, p.size);
  const d = turnVector(pose.turns[6], [0, -0.3 * p.size, 0]);
  return P[6].map((v, i) => v + d[i]);
};

{
  const { city, traffic, go } = start('clear');
  const tables = traffic.parties.slice();
  const low = tables.map(() => 9);
  const rest = tables.map(() => 0);
  const clinks = tables.map(() => 0);
  const words = [];
  let jump = 0;
  const last = new Map();
  for (let t = 0; t < 60; t += dt) {
    go();
    tables.forEach((b, i) => {
      const H = b.people.map((p) => hand(p, city));
      b.people.forEach((p, k) => {
        const o = last.get(p);
        if (o) {
          jump = Math.max(jump, Math.hypot(...o.map((v, q) => v - H[k][q])));
        }

        last.set(p, H[k]);
      });
      const far = Math.max(...H.map((h) => Math.hypot(h[0] - H[0][0], h[2] - H[0][2])));
      low[i] = Math.min(low[i], far);
      rest[i] = Math.max(rest[i], far);
    });
    for (const e of traffic.events.splice(0)) {
      if (e.type === 'clink') {
        clinks[tables.findIndex((b) => b.x === e.x && b.z === e.z)]++;
      }

      if (e.mood === 'toast') {
        words.push(e);
      }
    }
  }

  check(
    tables.length === 3 && clinks.every((n) => n > 1 && n < 8),
    `toasts in a minute at ${tables.length} tables: ${clinks.join(', ')}, with ${words.length} calls`,
  );
  check(
    low.every((d) => d < 0.2) && rest.every((d) => d > 0.35),
    `hands meet (${low.map((d) => (d * 100).toFixed(0) + ' cm').join(', ')} apart) and part again (${rest.map((d) => (d * 100).toFixed(0) + ' cm').join(', ')})`,
  );
  check(jump < 0.045, `hands move smoothly, at most ${(jump / dt).toFixed(1)} m/s`);
  const b = traffic.parties[0];
  b.table.moved = true;
  go();
  check(
    traffic.parties.length === 2 && !b.people.length,
    'the party is over when its table is hit',
  );
}

check(
  !start('rain').traffic.parties.length && !start('snow').traffic.parties.length,
  'no toasts in rain and snow',
);
console.log(bad ? `${bad} failed` : 'all passed');
process.exit(bad ? 1 : 0);
