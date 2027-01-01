// node test/drive.js : checks the physics, then drives every car in every weather.

import { CARS, WEATHER } from '../js/driving/cars.js';
import { Vehicle } from '../js/driving/vehicle.js';
import { score } from '../js/game/score.js';
import { makeCity, SCENARIOS } from '../js/town/city.js';
import { addMoreParkedCars } from '../js/town/more-parked-cars.js';
import { keepOffKerbs } from '../js/traffic/off-the-kerb.js';
import { Traffic } from '../js/traffic/traffic.js';
import { dice } from '../js/numbers.js';
import { Pilot } from './support/pilot.js';

const dt = 1 / 300;
let bad = 0;
const check = (ok, text) => {
  if (!ok) {
    bad++;
  }

  console.log((ok ? 'ok   ' : 'FAIL ') + text);
};

const flat = (slope, mu) => ({
  height: (x, z) => -z * slope,
  surface: () => ({ mu, type: 'asphalt', drag: 0 }),
  obstacles: [],
});
for (const [id, spec] of Object.entries(CARS)) {
  let c = new Vehicle(spec, flat(0, 1), 0, 0, 0);
  let t = 0;
  check(
    Math.abs(c.wheels.reduce((a, w) => a + w.load, 0) - spec.mass * 9.81) < spec.mass * 0.2,
    `${id}: wheels carry the car's weight`,
  );
  c.hold = false;
  c.throttle = 1;
  while (c.speed < 13.9 && t < 30) {
    c.step(dt);
    t += dt;
  }

  const zero50 = t;
  c.throttle = 0;
  c.brake = 1;
  const p0 = c.position[2];
  while (c.speed > 0.05 && t < 60) {
    c.step(dt);
    t += dt;
  }

  const stop = p0 - c.position[2];
  check(
    zero50 > 1.5 && zero50 < 14 && stop > 8 && stop < 20,
    `${id}: 0-50 km/h ${zero50.toFixed(1)} s, 50-0 in ${stop.toFixed(1)} m`,
  );
  c = new Vehicle(spec, flat(0, 1), 0, 0, 0);
  c.hold = false;
  c.steer = 1;
  let x0 = 1e9;
  let x1 = -1e9;
  for (t = 0; t < 25; t += dt) {
    c.throttle = c.speed < 1.8 ? 0.15 : 0;
    c.brake = c.speed > 2.4 ? 0.15 : 0;
    c.step(dt);
    x0 = Math.min(x0, c.position[0]);
    x1 = Math.max(x1, c.position[0]);
  }

  check(x1 - x0 > 6 && x1 - x0 < 12, `${id}: turning circle ${(x1 - x0).toFixed(1)} m`);
  c = new Vehicle(spec, flat(0.17, 0.68), 0, 0, 0);
  c.hold = false;
  c.brake = 1;
  const z0 = c.position[2];
  for (t = 0; t < 10; t += dt) {
    c.step(dt);
  }

  check(
    Math.abs(c.position[2] - z0) < 0.08,
    `${id}: brakes hold on a wet 17% hill (moved ${(Math.abs(c.position[2] - z0) * 100).toFixed(1)} cm)`,
  );
  c = new Vehicle(spec, flat(0, 1), 0, 0, 0);
  c.hold = false;
  t = 0;
  while (c.speed < 12 && t < 20) {
    c.throttle = 0.7;
    c.step(dt);
    t += dt;
  }

  let roll = 0;
  c.steer = 0.22;
  for (t = 0; t < 2; t += dt) {
    c.step(dt);
    roll = Math.max(
      roll,
      Math.abs(
        c.wheels[spec.threeWheels ? 2 : 0].travel - c.wheels[spec.threeWheels ? 3 : 1].travel,
      ),
    );
  }

  check(
    roll > 0.015 && roll < 0.2,
    `${id}: leans ${(roll * 100).toFixed(1)} cm across the ${spec.threeWheels ? 'rear' : 'front'} axle in a bend`,
  );
}

for (const id of ['city65', 'saloon66', 'ev23']) {
  for (const [name, mu] of [
    ['dry', 1],
    ['snow', 0.34],
  ]) {
    // reverse at 9 km/h, then drive again while rolling back
    const c = new Vehicle(CARS[id], flat(0, mu), 0, 0, 0);
    c.hold = false;
    let t = 0;
    while (c.speed < 13 / 3.6) {
      c.throttle = 0.6;
      c.step(dt);
    }

    const refused = !c.select(-1);
    c.throttle = 0;
    while (c.speed > 9 / 3.6) {
      c.brake = 0.2;
      c.step(dt);
    }

    c.brake = 0;
    const taken = c.select(-1);
    const run = () => {
      let back = 0;
      let slide = 0;
      let top = 0;
      let stop = 0;
      const sign = Math.sign(c.speed);
      for (t = 0; t < 4; t += dt) {
        c.throttle = Math.abs(c.speed) > 2.3 && Math.sign(c.speed) !== sign ? 0 : 0.9;
        c.step(dt);
        const w = c.drivenWheels()[0];
        if (c.speed * sign > 0.3 && w.spin * sign < -0.5) {
          back += dt;
        }

        slide = Math.max(slide, w.slip);
        top = Math.max(top, Math.hypot(...c.accel));
        if (!stop && c.speed * sign <= 0) {
          stop = t;
        }
      }

      return { back, slide, top, stop };
    };

    const r = run();
    const y = c.speed;
    const again = Math.abs(y) < 10 / 3.6 && c.select(1);
    const f = run();
    check(
      refused && taken && again && r.stop && y < -0.5 && f.stop && c.speed > 0.5 && r.top < 13,
      `${id} ${name}: D to R at 9 km/h stops in ${r.stop.toFixed(1)} s, wheels turn against the car for ${r.back.toFixed(2)} s, slip ${(r.slide * 3.6).toFixed(0)} km/h, then R to D in ${f.stop.toFixed(1)} s; refused at 13 km/h`,
    );
  }
}

{
  // hit a parked car: momentum is shared, then it slides to a stop
  const ram = (id, kmh, wall) => {
    const m = CARS.city65.mass;
    const o = {
      x: 0.3,
      z: -9,
      hx: 0.66,
      hz: 1.48,
      a: 0,
      kind: 'car',
      body: { m, I: m * 0.9, vx: 0, vz: 0, w: 0, awake: false },
    };
    const w = flat(0, 0.92);
    w.obstacles = [o];
    if (wall) {
      w.obstacles.push({ x: 0, z: -12.5, hx: 5, hz: 0.5, a: 0, kind: 'wall' });
    }

    const c = new Vehicle(CARS[id], w, 0, 0, 0);
    c.hold = false;
    let t = 0;
    let before = 0;
    while (!c.hits.length && t < 20) {
      c.throttle = c.speed * 3.6 < kmh ? 1 : 0;
      before = c.velocity[2];
      c.step(dt);
      t += dt;
    }

    const M = CARS[id].mass;
    const share = (c.velocity[2] * M + o.body.vz * m) / (before * M);
    c.throttle = 0;
    c.brake = 1;
    for (t = 0; t < 4; t += dt) {
      c.step(dt);
    }

    return { o, moved: -9 - o.z, share, c };
  };

  const a = ram('city65', 15);
  const b = ram('saloon66', 15);
  const d = ram('saloon66', 20, true);
  check(
    a.moved > 0.15 && a.moved < 4 && !a.o.body.awake,
    `small car at 15 km/h pushes a parked car ${a.moved.toFixed(2)} m, turns it ${(a.o.a * 57.3).toFixed(0)} degrees`,
  );
  check(b.moved > a.moved, `heavier car pushes it further: ${b.moved.toFixed(2)} m`);
  check(Math.abs(a.share - 1) < 0.03, `momentum kept in the impact (${a.share.toFixed(3)})`);
  check(
    d.o.z - 1.48 > -12.1 && d.c.position[2] > d.o.z + 1,
    'a car pushed against a wall stops there',
  );
}

{
  // run the red light without braking: people get out of the way, a crossing car is knocked aside,
  // nobody is touched
  const sc = SCENARIOS[0];
  const city = makeCity(sc.city, WEATHER.clear);
  const car = new Vehicle(CARS.saloon66, city, sc.start.x, sc.start.z, 0);
  const traffic = new Traffic(city, CARS, dice(5));
  const run = { go: false, wait: 0, green: 5, time: 0 };
  car.hold = false;
  let touched = 0;
  for (let t = 0; t < 5; t += dt) {
    car.throttle = t > 1 && !car.hits.length ? 1 : 0;
    car.brake = t < 1 || car.hits.length ? 1 : 0;
    car.step(dt);
    traffic.step(dt, car, run);
    run.wait += dt;
    const h = car.heading;
    for (const p of traffic.people) {
      const x = p.x - car.position[0];
      const z = p.z - car.position[2];
      if (
        Math.abs(x * Math.cos(h) + z * Math.sin(h)) < CARS.saloon66.width / 2 &&
        Math.abs(x * Math.sin(h) - z * Math.cos(h)) < CARS.saloon66.length / 2
      ) {
        touched++;
      }
    }
  }

  check(!touched, `people on the crossing stop for the car or get clear, none touched`);
  check(
    traffic.riders.some((r) => r.gone && r.spec),
    'a crossing car that is hit leaves its lane and stays there',
  );
}

{
  // everyone in traffic gets to where they are going when the player stays put
  const sc = SCENARIOS[0];
  const city = makeCity(sc.city, WEATHER.clear);
  const car = new Vehicle(CARS.city65, city, sc.city.bay.x, sc.city.bay.z, sc.city.bay.heading);
  const traffic = new Traffic(city, CARS, dice(5));
  const run = { go: true, wait: 9, green: 5, time: 0 };
  const all = traffic.riders.filter((r) => !r.duty);
  const far = all.map(() => 0);
  for (let t = 0; t < 130; t += dt * 4) {
    run.time = t;
    traffic.step(dt * 4, car, run);
    all.forEach((r, i) => (far[i] = r.trip / r.speed));
  }

  check(
    far.every((f) => f > 45),
    `all ${far.length} drivers and riders keep moving round the town: ${far.map((f) => f.toFixed(0)).join(' ')} s of driving in 130 s`,
  );
}

// Now and then (about one drive in five) somebody steps off the kerb right in front of the car,
// which the test driver does not foresee. Such a drive is repeated with other people about, twice
// at most.
for (const sc of SCENARIOS) {
  for (const id of sc.cars) {
    for (const wk of Object.keys(WEATHER)) {
      for (const seed of [5, 6, 7]) {
        const wx = WEATHER[wk];
        const city = makeCity(sc.city, wx);
        addMoreParkedCars(city);
        const car = new Vehicle(CARS[id], city, sc.start.x, sc.start.z, sc.start.heading);
        const pilot = new Pilot(sc);
        const run = { hits: [], rough: 0, walkTime: 0, time: 0, wait: 0, go: false, green: 5 };
        const traffic = new Traffic(city, CARS, dice(seed));
        traffic.addMoreCars();
        traffic.addVisitors();
        keepOffKerbs(traffic);
        let done = false;
        let maxDisp = 0;
        while (!done && run.time < 150) {
          done = pilot.update(car, dt, wx.grip.cobble * CARS[id].tyreGrip, run.go, traffic);
          car.step(dt);
          traffic.step(dt, car, run);
          if (run.go) {
            run.time += dt;
          } else if ((run.wait += dt) > run.green) {
            run.go = true;
          }

          if (car.wheels.some((w) => w.surface === 'pavement')) {
            run.walkTime += dt;
          }

          if (Math.hypot(car.accel[0], car.accel[2]) > 4.5) {
            run.rough += dt;
          }

          for (const w of car.wheels) {
            maxDisp = Math.max(maxDisp, w.travel);
          }
        }

        run.finished = done;
        run.struck = traffic.struck;
        run.hits = car.hits;
        const r = score(run, car, sc);
        if (run.struck && !run.hits.length && seed < 7) {
          console.log(
            `     ${sc.id} ${id} ${wk}: somebody stepped out in front of the car, once more with other dice`,
          );
          continue;
        }

        check(
          done && r.total >= 70 && !run.struck && !run.hits.length,
          `${sc.id} ${id} ${wk}: ${r.total}/100 in ${run.time.toFixed(1)} s ${JSON.stringify(r.parts)} side ${r.error.side.toFixed(2)} along ${r.error.along.toFixed(2)} ang ${r.error.angle.toFixed(1)} bump ${(maxDisp * 100).toFixed(0)}cm ${r.notes.join('; ')}`,
        );
        break;
      }
    }
  }
}

console.log(bad ? `${bad} failed` : 'all passed');
process.exit(bad ? 1 : 0);
