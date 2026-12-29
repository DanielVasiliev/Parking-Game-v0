// node test/scooter.js : knocks parked scooters over, pushes them against a wall and drives over
// them.

import { CARS, WEATHER } from '../js/driving/cars.js';
import * as Crash from '../js/driving/crash.js';
import * as Physics from '../js/driving/vehicle.js';
import { makeCity, SCENARIOS } from '../js/town/city.js';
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

const tilt = (o) => {
  const q = o.pose.q;
  return Math.acos(Math.max(-1, Math.min(1, 1 - 2 * (q[0] ** 2 + q[2] ** 2)))) * 57.3;
};

(async () => {
  const warn = console.warn;
  console.warn = () => {};
  const R = (await import('../lib/rapier.mjs')).default;
  await R.init();
  console.warn = warn;
  Crash.useLibrary(R);
  const { straight } = SCENARIOS[0].city;
  const set = (turned, z = -10) => {
    const city = makeCity(SCENARIOS[0].city, WEATHER.clear);
    Crash.start(city);
    const o = city.obstacles.find((o) => o.kind === 'scooter');
    for (const q of city.obstacles) {
      if (q !== o && q.kind !== 'wall') {
        q.x = 900;
      }
    }

    Object.assign(o, { x: straight.x, z: straight.z + z, a: turned });
    return { city, o };
  };

  // A car comes up the alley at this speed. "gas" keeps the foot down, otherwise it brakes at the
  // blow.
  const run = (s, id, kmh, gas, secs = 5, look) => {
    const { city, o } = s;
    const car = new Physics.Vehicle(CARS[id], city, straight.x + (s.off || 0), o.z + 5, 0);
    const v = kmh / 3.6;
    car.hold = false;
    car.velocity = [0, 0, -v];
    for (const w of car.wheels) {
      w.spin = v / CARS[id].radius;
    }

    const at = [o.x, o.z];
    const r = { top: 0, lift: 0, ms: 0, after: 0 };
    for (let t = 0; t < secs; t += dt) {
      const n = performance.now();
      car.throttle = gas && car.speed < v ? 0.7 : 0;
      car.brake = !gas && o.gone ? 1 : 0;
      car.step(dt);
      r.ms = Math.max(r.ms, performance.now() - n);
      if (o.gone && !r.after) {
        r.after = Math.abs(car.velocity[2]);
      }

      r.lift = Math.max(r.lift, car.position[1] - city.smooth(car.position[0], car.position[2]));
      r.top = Math.max(r.top, o.pose ? o.pose.p[1] - city.ground(o.x, o.z) : 0);
      look?.(car, o, t);
      if (Math.abs(car.position[2] - o.z) > 25) {
        break;
      }
    }

    return { ...r, car, o, moved: Math.hypot(o.x - at[0], o.z - at[1]) };
  };

  {
    const s = set(0);
    const o = s.o;
    o.gone = { vx: 0, vz: 0, t: 0, x: o.x, z: o.z, push: [0, 0] };
    const car = new Physics.Vehicle(CARS.city65, s.city, straight.x, straight.z + 30, 0);
    for (let t = 0; t < 4; t += dt) {
      car.step(dt);
    }

    check(
      tilt(o) < 8 && Math.abs(o.pose.p[1] - s.city.ground(o.x, o.z)) < 0.06,
      `left alone it stands on its stand (tilt ${tilt(o).toFixed(1)}, height off ${(o.pose.p[1] - s.city.ground(o.x, o.z)).toFixed(2)})`,
    );
  }

  // About one blow in twenty leaves it leaning on the bumper instead of on the ground. Then the two
  // blows next to it, 20 cm to either side, must both throw it over.
  for (const id of ['city65', 'truck64']) {
    for (const [name, a] of [
      ['from the side', Math.PI / 2],
      ['from behind', 0],
      ['at an angle', 0.7],
    ]) {
      for (const kmh of [6, 20, 40]) {
        const s = set(a);
        const r = run(s, id, kmh, false);
        const o = r.o;
        const fine = Number.isFinite(o.x) && !s.city.inside(o.x, o.z);
        check(
          fine &&
            o.gone &&
            (kmh < 10
              ? r.moved < 0.6
              : (tilt(o) > 50 ||
                  [-10.2, -9.8].every((z) => tilt(run(set(a, z), id, kmh, false).o) > 50)) &&
                r.moved > 0.3) &&
            r.moved < 2 + (kmh * kmh) / 45 &&
            r.top < 1.5,
          `${id} ${name} at ${kmh}: slides ${r.moved.toFixed(2)} m, tilt ${tilt(o).toFixed(0)}, bent ${((o.crushed || 0) * 100).toFixed(0)} cm, up to ${r.top.toFixed(2)} m, car ${(kmh / 3.6).toFixed(1)} to ${r.after.toFixed(1)} m/s, ${r.ms.toFixed(1)} ms`,
        );
      }
    }
  }

  for (const id of ['city65', 'truck64']) {
    for (const kmh of [15, 30]) {
      const s = set(Math.PI / 2);
      let over = false;
      const r = run(s, id, kmh, true, 12, (car, o) => {
        if (o.loose?.below) {
          over = true;
        }
      });
      check(
        Number.isFinite(r.car.position[2]) &&
          r.lift < 1.6 &&
          r.top < 1.5 &&
          !s.city.inside(r.o.x, r.o.z),
        `${id} keeps its foot down at ${kmh}: pushes it ${r.moved.toFixed(1)} m, ${over ? 'climbs over it' : 'shoves it along'}, bent ${((r.o.crushed || 0) * 100).toFixed(0)} cm, ends ${(r.o.z - r.car.position[2]).toFixed(1)} m past it, car's middle at most ${r.lift.toFixed(2)} m up`,
      );
    }
  }

  {
    // flat on the road, across the way: a real bump, and out on the other side
    const s = set(Math.PI / 2);
    const o = s.o;
    const idle = new Physics.Vehicle(CARS.city65, s.city, straight.x, straight.z + 30, 0);
    o.gone = { vx: 0, vz: 0, t: 0 };
    s.city.loose.add(o);
    o.loose.wasHit = true;
    o.loose.rigid.collider(5).setEnabled(false);
    o.loose.rigid.setTranslation({ x: o.x, y: s.city.ground(o.x, o.z) + 0.3, z: o.z }, true);
    o.loose.rigid.setRotation({ x: 0.5, y: -0.5, z: -0.5, w: 0.5 }, true);
    for (let t = 0; t < 4; t += dt) {
      idle.step(dt);
    }

    const lies = tilt(o);
    let rise = 0;
    const r = run(s, 'city65', 22, true, 8, (car) => {
      for (const w of car.wheels) {
        if (Math.abs(w.placeZ - o.z) < 0.6) {
          rise = Math.max(
            rise,
            s.city.height(w.placeX, w.placeZ) - s.city.smooth(w.placeX, w.placeZ),
          );
        }
      }
    });
    check(
      lies > 60 && (o.crushed || 0) > 0.05 && rise > 0.05 && r.car.position[2] < o.z,
      `lying down (${lies.toFixed(0)}) it lifts the wheels ${(rise * 100).toFixed(0)} cm and is flattened by ${((o.crushed || 0) * 100).toFixed(0)} cm`,
    );
  }

  {
    // squeezed against a house: the wall does not give, so the scooter does and the car stops
    const s = set(0);
    const wall = { x: straight.x, z: s.o.z - 1.6, hx: 3, hz: 0.4, a: 0, kind: 'wall' };
    s.city.obstacles.push(wall);
    Crash.start(s.city);
    s.o.a = Math.PI / 2;
    const r = run(s, 'truck64', 30, true, 5);
    check(
      r.car.position[2] > wall.z + 0.4 + CARS.truck64.length / 2 - 0.35 &&
        r.o.crushed > 0.1 &&
        Math.abs(r.car.speed) < 1.5,
      `against a wall: the pickup stops ${(r.car.position[2] - wall.z - 0.4 - CARS.truck64.length / 2).toFixed(2)} m short, scooter bent ${((r.o.crushed || 0) * 100).toFixed(0)} cm`,
    );
  }

  {
    // a parked scooter and one with a rider take the same blow the same way: averages over five
    // slightly different hits
    const city = makeCity(SCENARIOS[0].city, WEATHER.clear);
    const walls = city.obstacles.filter((o) => o.kind === 'wall');
    const parked = city.obstacles.find((o) => o.kind === 'scooter');
    const mean = (ridden, a, kmh, id) => {
      let far = 0;
      let high = 0;
      for (let j = 0; j < 5; j++) {
        const traffic = ridden && new Traffic(city, CARS, dice(5 + j));
        const rider = ridden && traffic.riders.find((r) => r.type === 'scooter' && !r.duty);
        const o = ridden ? rider.obstacle : { ...parked };
        if (ridden) {
          traffic.people = [];
          traffic.riders = [rider];
          rider.pace = 0;
        }

        city.obstacles.length = 0;
        city.obstacles.push(...walls, o);
        city.loose?.free();
        Crash.start(city);
        Object.assign(o, {
          x: straight.x + [0, 0.25, -0.2, -0.35, 0.3][j],
          z: straight.z - 10,
          a: a + [0, 0.12, -0.15, 0.3, -0.28][j],
        });
        const at = [o.x, o.z];
        const car = new Physics.Vehicle(CARS[id], city, straight.x, o.z + 4, 0);
        const v = kmh / 3.6;
        car.hold = false;
        car.velocity = [0, 0, -v];
        for (const w of car.wheels) {
          w.spin = v / CARS[id].radius;
        }

        let top = 0;
        for (let t = 0; t < 3; t += 1 / 200) {
          car.brake = o.gone ? 1 : 0;
          car.step(1 / 200);
          if (ridden && !rider.gone && o.gone) {
            traffic.step(1 / 200, car, { go: true, time: 0, wait: 9, green: 5 });
          }

          if (o.pose) {
            top = Math.max(top, o.pose.p[1] - city.ground(o.x, o.z));
          }
        }

        far += Math.hypot(o.x - at[0], o.z - at[1]) / 5;
        high += top / 5;
      }

      return [far, high];
    };

    for (const [name, a] of [
      ['behind', 0],
      ['the side', Math.PI / 2],
      ['the front', Math.PI],
    ]) {
      for (const kmh of [8, 20, 40]) {
        const id = kmh === 20 ? 'truck64' : 'city65';
        const p = mean(false, a, kmh, id);
        const r = mean(true, a, kmh, id);
        check(
          Math.abs(p[0] - r[0]) < 0.15 + r[0] * 0.8 && Math.abs(p[1] - r[1]) < 0.8,
          `${id} from ${name} at ${kmh}: a parked one slides ${p[0].toFixed(2)} m and flies ${p[1].toFixed(2)} m high, one with a rider ${r[0].toFixed(2)} and ${r[1].toFixed(2)} m`,
        );
      }
    }
  }

  console.log(bad ? `${bad} failed` : 'all passed');
  process.exit(bad ? 1 : 0);
})();
