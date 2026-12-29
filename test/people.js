// node test/people.js : what happens to people who are hit: they fall, the car bounces over whoever
// lies in its way, and they get up again.

import { CARS, WEATHER } from '../js/driving/cars.js';
import * as Crash from '../js/driving/crash.js';
import { toWorld } from '../js/driving/vectors.js';
import * as Physics from '../js/driving/vehicle.js';
import { jointPlaces } from '../js/people/skeleton.js';
import { newPerson } from '../js/people/person.js';
import { knockDown } from '../js/people/reactions.js';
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

(async () => {
  const warn = console.warn;
  console.warn = () => {};
  const R = (await import('../lib/rapier.mjs')).default;
  await R.init();
  console.warn = warn;
  Crash.useLibrary(R);
  const empty = () => {
    const city = makeCity(SCENARIOS[0].city, WEATHER.clear);
    for (const q of city.obstacles) {
      if (q.kind !== 'wall') {
        q.x = 900;
      }
    }

    let t = performance.now();
    Crash.start(city);
    t = performance.now() - t;
    const traffic = new Traffic(city, CARS, dice(9));
    traffic.riders.length = 0;
    traffic.people.length = 0;
    return { city, traffic, setup: t };
  };

  const sc0 = SCENARIOS[0].start;
  const { x: X, z: Z } = SCENARIOS[0].city.straight; // a straight street that runs north from here
  const run = { go: true, wait: 9, green: 5, time: 20 };
  const gaps = (d) => {
    const P = jointPlaces(d.pose.root, d.pose.turns, d.size);
    return Math.max(
      ...d.bodies.map((b, i) => {
        const t = b.translation();
        return Math.hypot(t.x - P[i][0], t.y - P[i][1], t.z - P[i][2]);
      }),
    );
  };

  {
    const { setup } = empty();
    console.log('     setup', setup.toFixed(0), 'ms');
  }

  const only = process.argv[2]; // "1" and "2" split the work in two
  if (only !== '2') {
    for (const id of ['city65', 'saloon66']) {
      for (const kmh of [8, 20, 35, 55]) {
        for (const brake of [true, false]) {
          const { city, traffic } = empty();
          const s = CARS[id];
          const z0 = Z;
          const p = newPerson(
            {
              x: X,
              z: z0 - 9,
              face: brake ? 1.5 : 3,
              look: 1,
              state: 'stay',
            },
            traffic.random,
          );
          p.notice = -9;
          traffic.people.push(p);
          const car = new Physics.Vehicle(s, city, X, z0, 0);
          const v = kmh / 3.6;
          car.hold = false;
          car.velocity = [0, 0, -v];
          for (const w of car.wheels) {
            w.spin = v / s.radius;
          }

          let hit = 0;
          let top = 0;
          let high = 0;
          let base = 0;
          let gap = 0;
          let up = 0;
          let slow = 0;
          let inWall = false;
          let sunk = 0;
          let fast = 0;
          let lift = 0;
          const at = [p.x, p.z];
          for (let t = 0; t < 20; t += dt) {
            p.notice = p.struck ? 0 : -9;
            // never sees it coming
            car.brake = brake && p.struck ? 0.8 : car.position[2] < Z - 24 ? 1 : 0;
            car.throttle =
              !(brake && p.struck) && car.speed < v && car.position[2] > Z - 24 ? 0.5 : 0;
            const n = performance.now();
            car.step(dt);
            traffic.step(dt, car, run);
            slow = Math.max(slow, performance.now() - n);
            lift = Math.max(lift, ...car.wheels.map((w) => w.travel));
            if (p.doll) {
              const d = p.doll;
              const y = d.pose.root[1] - city.ground(p.x, p.z);
              high = Math.max(high, y);
              sunk = Math.min(sunk, y);
              if (d.bodies) {
                gap = Math.max(gap, gaps(d));
                const l = d.bodies[0].linvel();
                fast = Math.max(fast, Math.hypot(l.x, l.y, l.z));
              }

              if (city.inside(p.x, p.z)) {
                inWall = true;
              }
            }

            if (p.struck && !hit) {
              hit = t;
            }

            if (p.struck && !p.doll && !up) {
              up = t;
            }
          }

          up -= hit;
          check(
            p.struck &&
              up > 6 &&
              up < 14 &&
              gap < 0.12 &&
              high < 4 &&
              sunk > -0.12 &&
              !city.inside(p.x, p.z) &&
              fast < v * 2.2 + 4,
            `${id} ${kmh} km/h ${brake ? 'braking' : 'driving on'}: thrown ${Math.hypot(p.x - at[0], p.z - at[1]).toFixed(1)} m, ${high.toFixed(1)} m high, fastest ${(fast * 3.6).toFixed(0)} km/h, joints open ${(gap * 100).toFixed(0)} cm, lowest ${sunk.toFixed(2)}, wheel pushed up ${(lift * 100).toFixed(0)} cm, on their feet ${up.toFixed(1)} s after the hit${inWall ? ', touched a wall' : ''}, slowest step ${slow.toFixed(1)} ms`,
          );
        }
      }
    }
  }

  if (only !== '1') {
    for (const id of ['city65', 'saloon66']) {
      // someone already on the ground: the car goes over them like over a bump
      const go = (lying) => {
        const { city, traffic } = empty();
        const s = CARS[id];
        const car = new Physics.Vehicle(s, city, X, Z, 0);
        const v = 4;
        car.hold = false;
        car.velocity = [0, 0, -v];
        for (const w of car.wheels) {
          w.spin = v / s.radius;
        }

        let p;
        if (lying) {
          p = newPerson({ x: X - 0.5, z: Z - 8, face: 0, look: 1, state: 'stay' }, traffic.random);
          traffic.people.push(p);
          knockDown(traffic, p, [1, 0]);
          const far = new Physics.Vehicle(s, city, sc0.x, sc0.z, 0);
          for (let t = 0; t < 1.2; t += dt) {
            far.step(dt);
            traffic.step(dt, far, run);
          }

          p.doll.liesFor = 99;
          car.position[0] = p.x + s.track / 2;
        }

        let max = 0;
        let roll = 0;
        let over = 0;
        for (let t = 0; t < 4; t += dt) {
          car.throttle = car.speed < v ? 0.4 : 0;
          car.step(dt);
          traffic.step(dt, car, run);
          max = Math.max(max, ...car.wheels.map((w) => w.travel));
          const u = toWorld(car.rotation, [1, 0, 0]);
          roll = Math.max(roll, Math.abs(u[1]));
          if (
            p &&
            car.wheels.some((w) =>
              city.lumps.some((l) => Math.hypot(w.placeX - l[0], w.placeZ - l[1]) < 0.25),
            )
          ) {
            over++;
          }
        }

        return { max, roll, over, z: car.position[2], p };
      };

      const a = go(false);
      const b = go(true);
      check(
        b.max > a.max + 0.02 && b.over && b.z < Z - 11,
        `${id} over someone who lies on the road: springs pushed in ${(a.max * 100).toFixed(0)} -> ${(b.max * 100).toFixed(0)} cm, sideways tilt ${(a.roll * 57).toFixed(1)} -> ${(b.roll * 57).toFixed(1)} deg, still rolling (${(Z - b.z).toFixed(0)} m)`,
      );
    }
  }

  if (only !== '1') {
    const sc = SCENARIOS[0];
    let struck = 0;
    let stuck = 0;
    for (let k = 1; k < 9; k++) {
      const city = makeCity(sc.city, WEATHER.clear);
      Crash.start(city);
      const traffic = new Traffic(city, CARS, dice(k * 31));
      const car = new Physics.Vehicle(CARS.city65, city, sc.start.x, sc.start.z, 0);
      const r = { go: false, wait: 0, green: 5, time: 0 };
      car.hold = false;
      for (let t = 0; t < 21; t += dt) {
        car.throttle = t > 0.1 * k && !traffic.struck && t < 6 ? 1 : 0;
        car.brake = traffic.struck || t > 6 ? 1 : 0;
        car.step(dt);
        traffic.step(dt, car, r);
        r.wait += dt;
      }

      struck += traffic.struck;
      stuck += traffic.people.filter((p) => p.doll && p.doll.time > 12).length;
      city.loose.free();
    }

    check(
      struck < 4 && !stuck,
      `running the red light 8 times: ${struck} were knocked over, ${stuck} did not get up`,
    );
  }

  console.log(bad ? `${bad} failed` : 'all passed');
  process.exit(bad ? 1 : 0);
})();
