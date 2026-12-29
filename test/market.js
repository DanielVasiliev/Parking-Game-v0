// node test/market.js : what happens at the market when a car drives into it. Stalls resist a
// nudge, tip when hit hard, and lose their trays and produce.

import { CARS, WEATHER } from '../js/driving/cars.js';
import * as Crash from '../js/driving/crash.js';
import * as Physics from '../js/driving/vehicle.js';
import { makeCity, SCENARIOS } from '../js/town/city.js';

const dt = 1 / 300;
let bad = 0;
const check = (ok, text) => {
  if (!ok) {
    bad++;
  }

  console.log((ok ? 'ok   ' : 'FAIL ') + text);
};

const up = (q) => 1 - 2 * (q[0] ** 2 + q[2] ** 2);
(async () => {
  const warn = console.warn;
  console.warn = () => {};
  const R = (await import('../lib/rapier.mjs')).default;
  await R.init();
  console.warn = warn;
  Crash.useLibrary(R);
  const ram = (pick, kmh, id, from, secs = 6, brake = true) => {
    const city = makeCity(SCENARIOS[0].city, WEATHER.clear);
    Crash.start(city);
    const o = pick(city);
    const h = (o.a || 0) + from;
    const s = Math.sin(h);
    const k = Math.cos(h);
    const d =
      Math.abs(Math.cos(from)) * o.hz + Math.abs(Math.sin(from)) * o.hx + CARS[id].length / 2 + 0.5;
    const car = new Physics.Vehicle(CARS[id], city, o.x - s * d, o.z + k * d, h);
    car.hold = false;
    car.velocity = [(s * kmh) / 3.6, 0, (-k * kmh) / 3.6];
    for (const w of car.wheels) {
      w.spin = kmh / 3.6 / CARS[id].radius;
    }

    const at = [o.x, o.z];
    let top = 0;
    let all = 0;
    let n = 0;
    let worst = 0;
    for (let t = 0; t < secs; t += dt) {
      car.brake = brake && car.hits.length ? 1 : 0;
      const a = performance.now();
      car.step(dt);
      const e = performance.now() - a;
      all += e;
      n++;
      top = Math.max(top, e);
      for (const q of city.loose.pieces) {
        worst = Math.max(worst, city.ground(q.p[0], q.p[2]) - q.p[1]);
      }
    }

    return {
      city,
      o,
      car,
      bits: city.loose.pieces,
      moved: Math.hypot(o.x - at[0], o.z - at[1]),
      top,
      ms: (((all / n) * dt ** -1) / 1000) * 100,
      worst,
    };
  };

  const stall =
    (goods, nth = 0) =>
    (c) =>
      c.obstacles.filter((o) => o.kind === 'stall' && (!goods || o.prop.goods === goods))[nth];
  {
    const r = ram(stall('frutta'), 2.6, 'city65', Math.PI);
    check(
      r.car.hits.length && !r.o.gone && !r.bits.length,
      `a stall stands when nudged at 2.6 km/h (moved ${r.moved.toFixed(2)} m)`,
    );
  }

  for (const goods of [
    'frutta',
    'verdura',
    'formaggi',
    'fiori',
    'pane',
    'pesce',
    'panni',
    'vasi',
  ]) {
    const r = ram(stall(goods), 25, goods.length % 2 ? 'city65' : 'truck64', Math.PI);
    const t = r.bits.filter((q) => q.kind === 'tray');
    const far = t.map((q) => Math.hypot(q.p[0] - r.o.prop.x, q.p[2] - r.o.prop.z));
    const rest = r.bits.filter((q) => q.rigid.isSleeping()).length;
    check(
      r.o.gone &&
        r.moved > 0.3 &&
        r.moved < 9 &&
        t.length >= 8 &&
        Math.max(...far) > 0.7 &&
        Math.max(...far) < 14 &&
        r.worst < 0.6 &&
        r.car.velocity.every(isFinite),
      `${goods} at 25 km/h: stall moved ${r.moved.toFixed(1)} m, tilt ${(Math.acos(Math.max(-1, Math.min(1, up(r.o.pose.q)))) * 57.3).toFixed(0)} deg, ${r.bits.length} pieces up to ${Math.max(...far).toFixed(1)} m away, ${rest} at rest, deepest ${r.worst.toFixed(2)}, slowest step ${r.top.toFixed(1)} ms, ${r.ms.toFixed(1)}% of the time`,
    );
  }

  {
    const a = ram(stall('frutta'), 25, 'city65', Math.PI, 0.6, false);
    const b = ram(
      (c) => {
        const o = c.obstacles.find((o) => o.kind === 'crate' && o.prop.fill && !o.prop.plant);
        for (const q of c.obstacles) {
          if (q !== o && q.kind !== 'wall') {
            q.x = 900;
          }
        }

        o.x = SCENARIOS[0].city.straight.x;
        o.z = SCENARIOS[0].city.straight.z - 10;
        o.a = 0;
        return o;
      },
      25,
      'city65',
      0,
      5,
    );
    const v = (r) => Math.hypot(r.car.velocity[0], r.car.velocity[2]) * 3.6;
    check(v(a) < 22, `the stall slows a car from 25 to ${v(a).toFixed(0)} km/h`);
    check(
      b.o.gone && b.bits.length === 5,
      `a crate goes over and ${b.bits.length} pieces roll out`,
    );
  }

  {
    const r = ram(stall('frutta'), 45, 'saloon66', Math.PI / 2, 7, false);
    check(
      r.bits.length <= 200 && r.top < 25 && r.worst < 0.6,
      `a run along the stalls at 45 km/h: ${r.city.obstacles.filter((o) => o.kind === 'stall' && o.gone).length} stalls, ${r.bits.length} pieces, slowest step ${r.top.toFixed(1)} ms, ${r.ms.toFixed(1)}% of the time`,
    );
  }

  console.log(bad ? `${bad} failed` : 'all passed');
  process.exit(bad ? 1 : 0);
})();
