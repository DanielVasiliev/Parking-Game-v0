// node test/horn.js : what the player's horn does to the street: whoever is in front hurries, the
// nearest get upset, drivers honk back, and it all blows over.

import { CARS, WEATHER } from '../js/driving/cars.js';
import * as Physics from '../js/driving/vehicle.js';
import { makeCity, SCENARIOS } from '../js/town/city.js';
import { Traffic } from '../js/traffic/traffic.js';
import { dice } from '../js/numbers.js';

const dt = 1 / 120;
const sc = SCENARIOS[0];
let bad = 0;
const check = (ok, text) => {
  if (!ok) {
    bad++;
  }

  console.log((ok ? 'ok   ' : 'FAIL ') + text);
};

function go(seed, honks) {
  const city = makeCity(sc.city, WEATHER.clear);
  const traffic = new Traffic(city, CARS, dice(seed));
  const car = new Physics.Vehicle(CARS.city65, city, sc.start.x, sc.start.z, sc.start.a || 0);
  const run = { go: false, wait: 0, green: sc.green || 5, time: 0 };
  car.hold = true;
  const out = { mad: new Set(), shouts: 0, horns: 0, left: 0, inside: 0, far: 0 };
  for (let t = 0; t < 24; t += dt) {
    if (t > 5) {
      run.go = true;
      run.time += dt;
    } else {
      run.wait += dt;
    }

    if (honks && t > 3 && t < 7 && Math.floor(t) !== Math.floor(t - dt)) {
      traffic.honk(car);
    }

    traffic.step(dt, car, run);
    for (const p of traffic.people) {
      if (p.anger > 0.5) {
        out.mad.add(p);
        out.far = Math.max(out.far, Math.hypot(p.x - car.position[0], p.z - car.position[2]));
      }

      if (p.floor == null && !p.mount && !p.rail && city.inside(p.x, p.z)) {
        out.inside++;
      }
    }

    for (const e of traffic.events.splice(0)) {
      if (t < 10) {
        if (e.type === 'yell' && e.mood === 'angry') {
          out.shouts++;
        }

        if (e.type === 'horn') {
          out.horns++;
        }
      }
    }
  }

  out.left = traffic.people.filter((p) => p.angryFor > 0 || p.anger).length;
  return out;
}

const quiet = [1, 2, 3].map((k) => go(k * 97, false));
const loud = [1, 2, 3].map((k) => go(k * 97, true));
const sum = (l, f) => l.reduce((n, q) => n + f(q), 0);
check(!sum(quiet, (q) => q.mad.size), 'nobody is upset without the horn');
check(
  loud.every((q) => q.mad.size >= 2 && q.mad.size <= 14),
  `upset by four seconds of horn: ${loud.map((q) => q.mad.size).join(', ')} people, the farthest ${Math.max(...loud.map((q) => q.far)).toFixed(0)} m away`,
);
check(
  sum(loud, (q) => q.shouts) > sum(quiet, (q) => q.shouts),
  `angry words: ${sum(quiet, (q) => q.shouts)} without, ${sum(loud, (q) => q.shouts)} with the horn`,
);
check(
  sum(loud, (q) => q.horns) > sum(quiet, (q) => q.horns),
  `horns of others: ${sum(quiet, (q) => q.horns)} without, ${sum(loud, (q) => q.horns)} with the horn`,
);
check(!sum(loud, (q) => q.left), 'everybody has calmed down after 17 seconds');
check(!sum(loud, (q) => q.inside), 'nobody was driven into a wall');
console.log(bad ? `${bad} failed` : 'all passed');
process.exit(bad ? 1 : 0);
