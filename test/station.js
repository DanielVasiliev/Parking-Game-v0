// node test/station.js : the station. People wait until somebody comes by, get in through open
// doors, the guard whistles, the railcar leaves and comes back, and the next ones stand where the
// first ones stood.

import { CARS, WEATHER } from '../js/driving/cars.js';
import { makeCity, SCENARIOS } from '../js/town/city.js';
import { PLAN } from '../js/town/station-plan.js';
import { Traffic } from '../js/traffic/traffic.js';
import { dice } from '../js/numbers.js';

let bad = 0;
const check = (ok, text) => {
  if (!ok) {
    bad++;
  }

  console.log((ok ? 'ok   ' : 'FAIL ') + text);
};

const sc = SCENARIOS[0];
const city = makeCity(sc.city, WEATHER.clear);
const traffic = new Traffic(city, CARS, dice(5));
const rail = traffic.railway;
const dt = 1 / 60;
const far = { position: [0, 0, 0] };
const close = { position: [rail.station.x, 0, rail.station.z - 14] };
const all = rail.passengers;
const home = all.map((p) => [p.x, p.z]);
const o = (p) =>
  (p.x - rail.station.x) * rail.station.n[0] + (p.z - rail.station.z) * rail.station.n[1];
const s = (p) =>
  (p.x - rail.station.x) * rail.station.n[1] - (p.z - rail.station.z) * rail.station.n[0];
for (let t = 0; t < 60; t += dt) {
  rail.step(dt, far);
}

check(
  rail.phase === 'stand' && all.every((p) => !p.away),
  'the railcar waits as long as nobody is near',
);
let jump = 0;
let near = 9;
let shut = 0;
let wide = 0;
let blown = 0;
let left = 0;
let back = 0;
let moving = 0;
let round = 0;
const was = new Map(all.map((p) => [p, [p.x, p.z, p.away]]));
for (let t = 0; t < 220 && !round; t += dt) {
  rail.step(dt, close);
  for (const e of traffic.events.splice(0)) {
    if (e.type === 'whistle') {
      blown = blown || t;
    }
  }

  if (rail.phase === 'leave') {
    left = left || t;
  }

  if (rail.phase === 'open') {
    back = back || t;
  }

  if (back && rail.phase === 'stand') {
    round = t;
  }

  for (const p of all) {
    const q = was.get(p);
    if (!p.away && !q[2]) {
      jump = Math.max(jump, Math.hypot(p.x - q[0], p.z - q[1]) / dt);
    }

    was.set(p, [p.x, p.z, p.away]);
    if (p.away) {
      continue;
    }

    if (o(p) < PLAN.edge + 0.1) {
      shut = Math.max(shut, 1 - rail.doorsOpen);
      wide = Math.max(wide, Math.min(...PLAN.doors.map((d) => Math.abs(s(p) - PLAN.stop - d))));
      if (Math.abs(rail.offset) > 0.01) {
        moving++;
      }
    }

    for (const r of all) {
      if (r !== p && !r.away) {
        near = Math.min(near, Math.hypot(p.x - r.x, p.z - r.z));
      }
    }
  }
}

check(
  blown > 8 && blown < 28,
  `everybody is in and the guard whistles after ${blown.toFixed(0)} s`,
);
check(left > blown, `it leaves ${(left - blown).toFixed(1)} s later`);
check(shut < 0.02 && !moving, 'nobody walks through a closed door or off a moving train');
check(
  wide < 0.3,
  `they go through the middle of the doors (${(wide * 100).toFixed(0)} cm off at most)`,
);
check(jump < 1.6, `nobody jerks: ${jump.toFixed(2)} m/s at most`);
check(near > 0.38, `nobody walks through another (${near.toFixed(2)} m)`);
check(
  back > 0 && round > 0,
  `it is back after ${back.toFixed(0)} s and the next people are waiting after ${round.toFixed(0)} s`,
);
check(
  all.every((p, i) => Math.hypot(p.x - home[i][0], p.z - home[i][1]) < 0.05),
  'they stand where the first ones stood',
);
check(!all.some((p) => city.inside(p.x, p.z) === false), 'the platform is out of reach for cars');
console.log(bad ? `${bad} failed` : 'all passed');
process.exit(bad ? 1 : 0);
