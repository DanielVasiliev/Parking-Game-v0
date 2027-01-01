// node test/traffic.js : do people notice the car the way real ones would, and do other cars find
// their way out of a jam?

import { CARS, WEATHER } from '../js/driving/cars.js';
import * as Crash from '../js/driving/crash.js';
import { overlapOf } from '../js/driving/boxes.js';
import * as Physics from '../js/driving/vehicle.js';
import { newPerson } from '../js/people/person.js';
import { makeCity, SCENARIOS } from '../js/town/city.js';
import { addMoreParkedCars } from '../js/town/more-parked-cars.js';
import { keepOffKerbs } from '../js/traffic/off-the-kerb.js';
import { Traffic } from '../js/traffic/traffic.js';
import { dice } from '../js/numbers.js';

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
  const sc = SCENARIOS[0];
  const { x: X, z: Z } = sc.city.straight;
  const fresh = (seed, wk = 'clear') => {
    const city = makeCity(sc.city, WEATHER[wk]);
    addMoreParkedCars(city);
    Crash.start(city);
    const traffic = new Traffic(city, CARS, dice(seed));
    traffic.addMoreCars();
    traffic.addVisitors();
    keepOffKerbs(traffic);
    return { city, traffic };
  };

  {
    // one person on the road, the car keeps its speed: how many get away, and how
    const go = (face, kmh, wk, times = 12) => {
      const n = { safe: 0, hit: 0 };
      for (let k = 1; k <= times; k++) {
        const { city, traffic } = fresh(k * k * 613 + k * 97, wk);
        for (const q of city.obstacles) {
          if (q.kind !== 'wall') {
            q.x = 900;
          }
        }

        traffic.riders.length = traffic.people.length = 0;
        const p = newPerson(
          { x: X + 0.05, z: Z - 20, face, look: k % 8, state: 'stay' },
          traffic.random,
        );
        traffic.people.push(p);
        const car = new Physics.Vehicle(CARS.city65, city, X, Z, 0);
        const v = kmh / 3.6;
        car.hold = false;
        car.velocity = [0, 0, -v];
        for (const w of car.wheels) {
          w.spin = v / car.spec.radius;
        }

        for (let t = 0; t < 22 / v; t += dt) {
          car.throttle = car.speed < v ? 0.9 : 0;
          car.step(dt);
          traffic.step(dt, car, { go: true, wait: 9, green: 5, time: 20 });
        }

        n[p.struck ? 'hit' : 'safe']++;
        city.loose.free();
      }

      return n;
    };

    const say = (n) => `${n.safe} get out of the way, ${n.hit} are hit`;
    const f = go(Math.PI, 20);
    const f2 = go(Math.PI, 40);
    const b = go(0, 20, 'clear', 24);
    const b2 = go(0, 40);
    check(!f.hit, `facing the car at 20 km/h: ${say(f)}`);
    check(f2.hit < 4, `facing the car at 40 km/h: ${say(f2)}`);
    check(b.hit === 24, `back turned at 20 km/h: ${say(b)}`);
    check(b2.hit === 12, `back turned at 40 km/h: ${say(b2)}`);
  }

  const jam = (name, setup, limit, seed = 5) => {
    // the player stands still somewhere; does everybody else get through?
    const { city, traffic } = fresh(seed);
    const at = setup(city, traffic);
    const car = new Physics.Vehicle(CARS.city65, city, ...at);
    const run = { go: true, wait: 9, green: 5, time: 0 };
    const done = traffic.riders.map(() => 0);
    let touch = 0;
    let slow = 0;
    let worst = '';
    for (let t = 0; t < limit; t += dt * 3) {
      run.time = t;
      const n = performance.now();
      traffic.step(dt * 3, car, run);
      slow = Math.max(slow, performance.now() - n);
      traffic.riders.forEach((r, i) => {
        if (r.trip > 150) {
          done[i] = 1;
        }
      });
      if (t < 110 && Math.round(t / dt / 3) % 30 === 0) {
        const live = traffic.riders.filter((r) => r.spec);
        for (const r of live) {
          for (const o of city.obstacles) {
            if (
              o !== r.obstacle &&
              o.kind === 'car' &&
              Math.hypot(o.x - r.obstacle.x, o.z - r.obstacle.z) < 5
            ) {
              const q = overlapOf(o, r.obstacle);
              if (q && q.depth > 0.25) {
                touch++;
                worst = `${r.lineName} ${r.obstacle.x.toFixed(1)},${r.obstacle.z.toFixed(1)} ${q.depth.toFixed(2)}`;
              }
            }
          }
        }
      }
    }

    const left = traffic.riders.filter((r, i) => !done[i] && r.spec);
    check(
      left.length <= (limit > 200 ? 1 : 0) && touch < 3,
      `${name}: ${traffic.riders.filter((r) => r.spec).length - left.length} of ${traffic.riders.filter((r) => r.spec).length} cars got through in ${limit} s, touching ${touch} ${worst}, slowest step ${slow.toFixed(1)} ms ${left.map((r) => `[${r.lineName} at ${r.obstacle.x.toFixed(1)},${r.obstacle.z.toFixed(1)} v ${r.pace.toFixed(1)} ${r.detour ? 'detour ' + r.detour.offset + ' room ' + r.detour.room.toFixed(1) : 'jammed ' + (r.jammed || 0).toFixed(1)}]`).join(' ')}`,
    );
    city.loose.free();
  };

  jam('player parked in the bay', () => [sc.city.bay.x, sc.city.bay.z, sc.city.bay.heading], 70);
  jam('player stopped across the intersection', () => [127.4, 174.6, 0.5], 240);
  jam('player stopped in the alley', () => [131, 146, 0.3], 240);
  jam('player sideways in the far street', () => [150, 32, 1.9], 110);
  {
    // crossing cars are hit hard; every driver has to set off again and drive on
    const say = [];
    let ok = true;
    for (const seed of [8, 3, 14, 27, 31, 40]) {
      const { city, traffic } = fresh(seed);
      const car = new Physics.Vehicle(CARS.saloon66, city, sc.start.x, sc.start.z, 0);
      const run = { go: false, wait: 0, green: 6, time: 0 };
      const from = 0.4 + (seed % 4) * 0.25;
      car.hold = false;
      let hit = null;
      let at = 0;
      let back = 0;
      let trip = 0;
      let t = 0;
      for (; t < 130 && !(hit && back && hit.trip - trip > 15); t += dt) {
        car.throttle = t > from && !hit && t < 6 ? 1 : 0;
        car.brake = hit || t > 6 ? 1 : 0;
        car.step(dt);
        traffic.step(dt, car, run);
        run.wait += dt;
        if (run.wait > run.green) {
          run.go = true;
          run.time += dt;
        }

        if (t > 12 && !hit) {
          break;
        }

        hit ??= traffic.riders.find((r) => r.spec && r.gone);
        if (hit && !at) {
          at = t;
        }

        if (hit && !hit.gone && !back) {
          back = t - at;
          trip = hit.trip;
        }
      }

      if (hit) {
        const on = back && hit.trip - trip > 15;
        if (!on) {
          ok = false;
        }

        say.push(
          on
            ? `${back.toFixed(1)} s, 15 m on after ${(t - at).toFixed(0)} s`
            : `stuck at ${hit.obstacle.x.toFixed(0)}, ${hit.obstacle.z.toFixed(0)}`,
        );
      }

      city.loose.free();
    }

    check(
      ok && say.length > 2,
      `${say.length} cars that were hit set off again after: ${say.join('; ')}`,
    );
  }

  console.log(bad ? `${bad} failed` : 'all passed');
  process.exit(bad ? 1 : 0);
})();
