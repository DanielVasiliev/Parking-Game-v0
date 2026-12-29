// node test/sills.js : women at the windows. How often, where, in which weather, and that every
// movement ends where it should.

import { WEATHER } from '../js/driving/cars.js';
import { WindowLife, durationOf, progressAt } from '../js/people/window-life.js';
import { makeCity, SCENARIOS } from '../js/town/city.js';
import { listHouses } from '../js/town/house-fronts.js';
import { Line } from '../js/traffic/line.js';

let failed = 0;
const check = (ok, text) => {
  console.log((ok ? 'ok   ' : 'FAIL ') + text);
  if (!ok) {
    failed++;
  }
};

const KINDS = ['open', 'wash', 'close', 'water'];
for (const sc of SCENARIOS) {
  const city = makeCity(sc.city, WEATHER.clear);
  const line = new Line(sc.path); // one window for every house front will do here
  const places = listHouses(city)
    .filter((h) => h.to - h.from > 2)
    .map(({ wall: e, from: a, to: b }, i) => {
      const s = (a + b) / 2;
      const x = e.a[0] + e.u[0] * s;
      const z = e.a[1] + e.u[1] * s;
      return { kind: KINDS[i % 4], x, z, y: city.ground(x, z) + 4, n: e.n };
    });
  const drive = (o, minutes = 4) => {
    const L = new WindowLife(city, places, o);
    const seen = [];
    const car = { position: [0, 0, 0], heading: 0 };
    let was = null;
    let s = 0;
    let bad = 0;
    for (let k = 0; k < 30 * 60 * minutes; k++) {
      const v = k < 150 || s >= line.len - 1 ? 0 : 5.5;
      s = Math.min(line.len - 1, s + v / 30);
      if (k === 2700) {
        s = 0;
      }

      const a = line.at(s);
      const b = line.at(s + 0.6);
      car.position = [a[0], 0, a[1]];
      car.heading = Math.atan2(b[0] - a[0], a[1] - b[1]);
      L.step(1 / 30, car);
      if (L.now && L.now !== was) {
        const w = L.now.place;
        const dx = w.x - car.position[0];
        const dz = w.z - car.position[2];
        const d = Math.hypot(dx, dz);
        seen.push([k / 30, w]);
        if (
          d > 45 ||
          d < 12 ||
          dx * w.n[0] + dz * w.n[1] > 0 ||
          dx * Math.sin(car.heading) - dz * Math.cos(car.heading) < 0.6 * d
        ) {
          bad++;
        }
      }

      was = L.now;
    }

    return { seen, bad };
  };

  let counts = [];
  let bad = 0;
  let first = 0;
  for (const seed of [60271, 11, 222, 3333, 44444]) {
    const r = drive({ seed });
    counts.push(r.seen.length);
    bad += r.bad;
    first += r.seen.filter((q) => q[0] < 65).length;
    const all = r.seen.map((q) => q[1]);
    if (new Set(all).size !== all.length) {
      bad++;
    }
  }

  check(
    Math.min(...counts) >= 1 && Math.max(...counts) <= 6,
    `${sc.id}: ${counts.join(', ')} windows in four minutes`,
  );
  check(
    first >= 5 && first <= 10,
    `${first} in the first minute of five drives: once or twice each`,
  );
  check(!bad, `always in front of the car, facing it, and never the same window twice (${bad})`);
  const wet = drive({ isWet: true }).seen.map((q) => q[1].kind);
  const night = drive({ isDark: true }).seen.map((q) => q[1].kind);
  check(wet.length && !wet.some((k) => k === 'wash' || k === 'water'), `rain: ${wet}`);
  check(
    night.every((k) => k === 'close'),
    `night: ${night}`,
  );
}

for (const kind of KINDS) {
  const long = durationOf({ kind, pieces: 4 });
  const a = progressAt(kind, 0, long);
  const z = progressAt(kind, long, long);
  let jump = 0;
  let out = 0;
  for (let t = 0, was = a; t < long; t += 1 / 60) {
    const q = progressAt(kind, t, long);
    for (const k in q) {
      jump = Math.max(jump, Math.abs(q[k] - was[k]));
      if (q[k] < 0 || q[k] > 1) {
        jump = 9;
      }
    }

    if (q.atSill > 0.3 && q.panes < 0.5) {
      out++;
    }

    was = q;
  }

  check(
    a.atSill === 0 && z.atSill < 0.001 && (kind === 'close' || z.panes < 0.001),
    `${kind}: nobody is there before and after, and the window is shut (${long.toFixed(1)} s)`,
  );
  check(jump < 0.05 && !out, `${kind}: no jumps, and nobody walks through glass`);
  if (kind === 'open') {
    check(a.shutters === 0 && z.shutters === 1, 'the shutters end open');
  }

  if (kind === 'close') {
    check(a.shutters === 1 && z.shutters === 0, 'the shutters end shut');
  }
}

console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
