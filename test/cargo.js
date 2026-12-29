// node test/cargo.js : the loose boxes on the three-wheeled pickup slide, but only one can ever
// fall off, and only when it is thrown about.

import * as Cargo from '../js/driving/cargo.js';
import { CARS, WEATHER } from '../js/driving/cars.js';
import * as Crash from '../js/driving/crash.js';
import { Vehicle } from '../js/driving/vehicle.js';
import { makeCity, SCENARIOS } from '../js/town/city.js';
import { Traffic } from '../js/traffic/traffic.js';
import { dice } from '../js/numbers.js';
import { Pilot } from './support/pilot.js';

const dt = 1 / 300;
const spec = CARS.truck64;
const sc = SCENARIOS.find((s) => s.cars.includes('truck64'));
let bad = 0;
const check = (ok, text) => {
  if (!ok) {
    bad++;
  }

  console.log((ok ? 'ok   ' : 'FAIL ') + text);
};

const flat = {
  height: () => 0,
  surface: () => ({ mu: 0.85, type: 'asphalt', drag: 0 }),
  obstacles: [],
};
// Where each box is, and how far the furthest has moved since the start.
const spots = (k) => k.boxes.map((b) => (b.rigid ? Object.values(b.rigid.translation()) : null));
const inside = (k, but) =>
  k.boxes.every((b, i) => {
    if (!b.rigid) {
      return i === but;
    }

    const p = b.rigid.translation();
    return (
      Math.abs(p.x) < Cargo.BED.half + 0.1 &&
      p.y > Cargo.BED.floor &&
      p.y < 1.5 &&
      p.z > k.frontAxle + Cargo.BED.from - 0.1 &&
      p.z < k.frontAxle + Cargo.BED.to + 0.1
    );
  });
const moved = (a, k) =>
  Math.max(...spots(k).map((p, i) => (p ? Math.hypot(...p.map((v, j) => v - a[i][j])) : 0)));
(async () => {
  const warn = console.warn;
  console.warn = () => {};
  const R = (await import('../lib/rapier.mjs')).default;
  await R.init();
  console.warn = warn;
  Crash.useLibrary(R);
  {
    const c = new Vehicle(spec, flat, 0, 0, 0);
    const k = (c.cargo = Cargo.make(spec));
    const a = spots(k);
    for (let t = 0; t < 5; t += dt) {
      c.step(dt);
    }

    check(
      moved(a, k) < 0.01,
      `standing still, the boxes stay put (${(moved(a, k) * 100).toFixed(1)} cm)`,
    );
  }

  for (const [wk, seed] of [
    ['clear', 5],
    ['clear', 11],
    ['fog', 5],
    ['rain', 5],
    ['snow', 5],
  ]) {
    // a normal drive along the whole route
    const wx = WEATHER[wk];
    const city = makeCity(sc.city, wx);
    const car = new Vehicle(spec, city, sc.start.x, sc.start.z, sc.start.heading);
    const pilot = new Pilot(sc);
    const run = { hits: [], time: 0, wait: 0, go: false, green: 5 };
    const traffic = new Traffic(city, CARS, dice(seed));
    const k = (car.cargo = Cargo.make(spec));
    const a = spots(k);
    let done = false;
    while (!done && run.time < 150) {
      done = pilot.update(car, dt, wx.grip.cobble * spec.tyreGrip, run.go, traffic);
      car.step(dt);
      traffic.step(dt, car, run);
      if (run.go) {
        run.time += dt;
      } else if ((run.wait += dt) > run.green) {
        run.go = true;
      }
    }

    check(
      done && !k.lost && inside(k) && moved(a, k) > 0.02,
      `${wk} ${seed}: driven with care, all boxes arrive; the furthest slid ${(moved(a, k) * 100).toFixed(0)} cm`,
    );
  }

  let fell = 0;
  let all = 0;
  for (let seed = 0; seed < 12; seed++) {
    // thrown about: full throttle, the bars from side to side, hard braking, holes
    const c = new Vehicle(
      spec,
      { ...flat, height: (x, z) => -0.09 * Math.max(0, Math.sin(z * 0.55 + seed)) ** 12 },
      0,
      0,
      0,
    );
    const k = (c.cargo = Cargo.make(spec));
    c.hold = false;
    let ok = true;
    for (let t = 0; t < 40; t += dt) {
      c.throttle = Math.sin(t * 0.5 + seed) > -0.6 ? 1 : 0;
      c.brake = c.throttle ? 0 : 1;
      c.steer = Math.sign(Math.sin(t * (1.1 + seed * 0.07))) * 0.5;
      c.step(dt);
      ok &&= inside(k, 5);
    }

    all++;
    if (k.lost) {
      fell++;
    }

    if (!ok) {
      check(false, `rough drive ${seed}: another box left the bed`);
    }
  }

  check(
    fell >= 3,
    `thrown about for 40 s, the top box falls off in ${fell} of ${all} drives, the other five never`,
  );
  console.log(bad ? `${bad} failed` : 'all passed');
  process.exit(bad ? 1 : 0);
})();
