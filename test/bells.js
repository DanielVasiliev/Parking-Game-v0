// node test/bells.js : the church bells ring once in a drive, when you come up to the church, and
// the scaffolding beside it is in nobody's way.

import fs from 'node:fs';
import path from 'node:path';
import { WEATHER } from '../js/driving/cars.js';
import * as Bells from '../js/sound/church-bells.js';
import { makeCity, SCENARIOS } from '../js/town/city.js';

const sc = SCENARIOS[0];
const city = makeCity(sc.city, WEATHER.clear);
let bad = 0;
const check = (ok, text) => {
  if (!ok) {
    bad++;
  }

  console.log((ok ? 'ok   ' : 'FAIL ') + text);
};

{
  const long = [0];
  for (let i = 1; i < sc.path.length; i++) {
    long.push(
      long[i - 1] +
        Math.hypot(sc.path[i][0] - sc.path[i - 1][0], sc.path[i][1] - sc.path[i - 1][1]),
    );
  }

  const at = (s) => {
    let i = 1;
    while (i < long.length - 1 && long[i] < s) {
      i++;
    }

    const f = Math.min(1, (s - long[i - 1]) / (long[i] - long[i - 1]));
    return sc.path[i - 1].map((v, k) => v + (sc.path[i][k] - v) * f);
  };

  const peal = new Bells.Peal(sc.city);
  const dt = 1 / 60;
  let from = 0;
  let to = 0;
  let starts = 0;
  let was = null;
  let wide = 0;
  let jump = 0;
  let last = 0;
  for (let t = 0; t < 200; t += dt) {
    const s = t < 60 ? t * 6 : (t - 100) * 6;
    const [x, z] = at(Math.max(0, Math.min(long.at(-1), s)));
    const on = peal.step(dt, x, z);
    if (on && !was) {
      starts++;
      from = t;
    }

    if (!on && was) {
      to = t;
    }

    was = on;
    wide = Math.max(wide, Math.abs(peal.angle));
    jump = Math.max(jump, Math.abs(peal.angle - last));
    last = peal.angle;
  }

  check(
    starts === 1 && from > 5 && from < 30,
    `they start once, ${from.toFixed(0)} s into a drive at 22 km/h, and not again the second time past`,
  );
  check(
    Math.abs(to - from - Bells.LONG) < 0.1 && wide > 0.5 && wide < 1 && jump < 0.05,
    `they ring for ${(to - from).toFixed(0)} s, the bell swings out ${(wide * 57.3).toFixed(0)} degrees without a jerk`,
  );
}

{
  const size = fs.statSync(path.join(import.meta.dirname, '../sounds/bells.mp3')).size;
  const long = (size * 8) / 80000;
  check(Math.abs(long - Bells.LONG) < 1, `the recording is as long as that: ${long.toFixed(1)} s`);
}

{
  const lines = [sc.path, ...Object.values(sc.city.traffic.lines)];
  for (const q of city.sites) {
    const o = city.obstacles.find(
      (o) => o.kind === 'scaffold' && Math.hypot(o.x - q.x, o.z - q.z) < 1,
    );
    const s = Math.sin(o.a);
    const c = Math.cos(o.a);
    let near = 99;
    for (const l of lines) {
      for (const [x, z] of l) {
        const a = x - o.x;
        const b = z - o.z;
        near = Math.min(
          near,
          Math.hypot(
            Math.max(0, Math.abs(a * c + b * s) - o.hx),
            Math.max(0, Math.abs(a * s - b * c) - o.hz),
          ),
        );
      }
    }

    check(
      near > 2,
      `the scaffolding stays ${near.toFixed(1)} m clear of the way home and of all traffic`,
    );
  }
}

console.log(bad ? `${bad} failed` : 'all passed');
process.exit(bad ? 1 : 0);
