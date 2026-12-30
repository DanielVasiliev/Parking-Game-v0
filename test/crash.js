// node test/crash.js : checks what happens to parked cars, pots and scooters after a hit, with the
// Rapier library.

import { CARS, WEATHER } from '../js/driving/cars.js';
import * as Crash from '../js/driving/crash.js';
import * as Physics from '../js/driving/vehicle.js';
import { makeCity, SCENARIOS } from '../js/town/city.js';
import { places, truckObstacle, TRUCKS } from '../js/town/deliveries.js';

const dt = 1 / 300;
let bad = 0;
const check = (ok, text) => {
  if (!ok) {
    bad++;
  }

  console.log((ok ? 'ok   ' : 'FAIL ') + text);
};

(async () => {
  const warn = console.warn;
  console.warn = () => {};
  const R = (await import('../lib/rapier.mjs')).default;
  await R.init();
  console.warn = warn;
  Crash.useLibrary(R);
  const fresh = (wk = 'clear') => {
    const city = makeCity(SCENARIOS[0].city, WEATHER[wk]);
    Crash.start(city);
    return city;
  };

  {
    const c = fresh();
    const t = performance.now();
    fresh();
    console.log('     setup', (performance.now() - t).toFixed(0), 'ms');
    let worst = 0;
    c.loose.world.step();
    for (const [x, z] of SCENARIOS[0].path.filter((_, i) => i % 6 === 3).slice(0, 8)) {
      const hit = c.loose.world.castRay(
        new R.Ray({ x, y: 60, z }, { x: 0, y: -1, z: 0 }),
        200,
        true,
      );
      worst = Math.max(worst, hit ? Math.abs(60 - hit.timeOfImpact - c.smooth(x, z)) : 99);
    }

    check(worst < 0.05, `street surface matches (${(worst * 100).toFixed(1)} cm)`);
  }

  const ram = (o, city, kmh, id = 'saloon66', from = 0) => {
    // drive straight into it from behind, then brake
    const h = o.a || 0;
    const d = o.hz + CARS[id].length / 2 + 1.7;
    const s = Math.sin(h + from);
    const k = Math.cos(h + from);
    const car = new Physics.Vehicle(CARS[id], city, o.x - s * d, o.z + k * d, h + from);
    car.hold = false;
    car.velocity = [(s * kmh) / 3.6, 0, (-k * kmh) / 3.6];
    for (const w of car.wheels) {
      w.spin = kmh / 3.6 / CARS[id].radius;
    }

    const at = [o.x, o.z];
    let ms = 0;
    let top = 0;
    let still = 0;
    for (let t = 0; t < 7; t += dt) {
      car.brake = car.hits.length || o.gone ? 1 : 0;
      const n = performance.now();
      car.step(dt);
      const e = performance.now() - n;
      ms += e;
      top = Math.max(top, e);
      if (o.body && !o.body.awake && car.hits.length && !still) {
        still = t;
      }
    }

    return {
      moved: Math.hypot(o.x - at[0], o.z - at[1]),
      car,
      ms: ((ms / 7000) * 1000) / 1000,
      top,
      still,
      pose: o.pose,
    };
  };

  for (const wk of ['clear', 'snow']) {
    for (const kmh of [6, 15, 28]) {
      const c = fresh(wk);
      const o = c.obstacles.find((o) => o.parked);
      const r = ram(o, c, kmh);
      const up = 1 - 2 * (r.pose.q[0] ** 2 + r.pose.q[2] ** 2);
      check(
        r.car.hits.length &&
          r.moved > 0.02 &&
          r.moved < 9 &&
          r.still &&
          up > 0.9 &&
          Math.abs(r.pose.p[1] - c.ground(o.x, o.z)) < 0.2,
        `${wk}: parked car hit at ${kmh} km/h moves ${r.moved.toFixed(2)} m, turns ${(Math.asin(Math.sin(o.a - o.parked.heading)) * 57.3).toFixed(0)} deg, rests after ${r.still.toFixed(1)} s, height off ${(r.pose.p[1] - c.ground(o.x, o.z)).toFixed(2)}, ${(r.ms * 1000).toFixed(0)} us/ms-of-play, slowest ${r.top.toFixed(1)} ms`,
      );
    }
  }

  for (const type of Object.keys(TRUCKS)) {
    const c = fresh();
    const place = places.find(({ shop }) => shop === 'macelleria');
    const o = truckObstacle({ ...place, type, paint: '#fff' });
    c.obstacles.push(o);
    const r = ram(o, c, 28);
    const up = 1 - 2 * (r.pose.q[0] ** 2 + r.pose.q[2] ** 2);
    check(
      r.car.hits.length && r.moved > 0.02 && r.moved < 2 && r.still && up > 0.97,
      `delivery truck (${type}) hit at 28 km/h moves ${r.moved.toFixed(2)} m and stays on its wheels, rests after ${r.still.toFixed(1)} s`,
    );
  }

  for (const kind of ['pot', 'table', 'scooter']) {
    const c = fresh();
    const o = c.obstacles.find((o) => o.kind === kind);
    if (!o) {
      console.log('     no', kind);
      continue;
    }

    for (const q of c.obstacles) {
      if (q !== o && q.kind !== 'wall') {
        q.x = 900;
      }
    }

    o.x = SCENARIOS[0].city.straight.x;
    o.z = SCENARIOS[0].city.straight.z - 10;
    o.a = 0; // alone in the middle of an alley
    const r = ram(o, c, 14, 'city65');
    check(
      o.gone &&
        r.pose &&
        r.pose.p[1] > c.ground(o.x, o.z) - 0.3 &&
        r.pose.p[1] < c.ground(o.x, o.z) + 1.2 &&
        !c.inside(o.x, o.z),
      `${kind} knocked ${r.moved.toFixed(2)} m, tilt ${(Math.acos(Math.min(1, 1 - 2 * (r.pose.q[0] ** 2 + r.pose.q[2] ** 2))) * 57.3).toFixed(0)} deg, settled ${o.done}`,
    );
  }

  {
    const c = fresh();
    let near = null;
    for (const p of c.obstacles.filter((o) => o.parked)) {
      for (const q of c.obstacles.filter((o) => o.parked)) {
        if (p !== q && (!near || Math.hypot(p.x - q.x, p.z - q.z) < near[2])) {
          near = [p, q, Math.hypot(p.x - q.x, p.z - q.z)];
        }
      }
    }

    const [p, q] = near;
    const dir = Math.atan2(q.x - p.x, p.z - q.z);
    const at = [q.x, q.z];
    p.body.awake = true;
    p.body.vx = Math.sin(dir) * 7;
    p.body.vz = -Math.cos(dir) * 7;
    const car = new Physics.Vehicle(CARS.city65, c, 0, 20, 0);
    for (let t = 0; t < 6; t += dt) {
      car.step(dt);
    }

    check(
      Math.hypot(q.x - at[0], q.z - at[1]) > 0.02,
      `a sliding car passes the push on to the next one (${near[2].toFixed(1)} m away, moved ${Math.hypot(q.x - at[0], q.z - at[1]).toFixed(2)} m)`,
    );
  }

  console.log(bad ? `${bad} failed` : 'all passed');
  process.exit(bad ? 1 : 0);
})();
