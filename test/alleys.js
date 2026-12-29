// node test/alleys.js : the alleys between the shacks are for people. No car gets in, and one that
// tries gets out again.

import { CARS, WEATHER } from '../js/driving/cars.js';
import * as Physics from '../js/driving/vehicle.js';
import { makeCity, SCENARIOS } from '../js/town/city.js';
import * as Plan from '../js/town/street-plan.js';

const dt = 1 / 300;
let bad = 0;
const check = (ok, text) => {
  if (!ok) {
    bad++;
  }

  console.log((ok ? 'ok   ' : 'FAIL ') + text);
};

for (const id of ['city65', 'truck64']) {
  let deep = -9;
  let stuck = [];
  let n = 0;
  for (const d of Plan.dents.filter((d) => d.kind === 'alley')) {
    for (const lean of [-0.35, 0, 0.35]) {
      n++;
      const city = makeCity(SCENARIOS[0].city, WEATHER.clear);
      for (const o of city.obstacles) {
        if (o.kind !== 'wall') {
          o.x = 900;
        }
      }

      const [x, z] = d.at(0, -3.6);
      const [X, Z] = d.at(0, 2);
      const h = Math.atan2(X - x, z - Z) + lean;
      const car = new Physics.Vehicle(CARS[id], city, x, z, h);
      const L = CARS[id].length / 2;
      const nose = () => {
        const a = car.heading;
        const fx = car.position[0] + Math.sin(a) * L;
        const fz = car.position[2] - Math.cos(a) * L;
        const [ax, az] = d.at(0, 0);
        const [bx, bz] = d.at(0, 1);
        return (fx - ax) * (bx - ax) + (fz - az) * (bz - az);
      };

      car.hold = false;
      for (let t = 0; t < 4; t += dt) {
        car.throttle = 0.8;
        car.step(dt);
        deep = Math.max(deep, nose());
      }

      const from = [car.position[0], car.position[2]];
      car.throttle = 0;
      car.brake = 1;
      for (let t = 0; t < 1; t += dt) {
        car.step(dt);
      }

      car.brake = 0;
      car.select(-1);
      for (let t = 0; t < 4; t += dt) {
        car.throttle = 0.8;
        car.step(dt);
      }

      if (Math.hypot(car.position[0] - from[0], car.position[2] - from[1]) < 0.8) {
        stuck.push(d.way + ' ' + d.t + ' ' + lean);
      }
    }
  }

  check(deep < 0.9, `${id}: ${n} tries, the nose gets at most ${deep.toFixed(2)} m into an alley`);
  check(!stuck.length, `${id}: backs out again every time ${stuck.join('; ')}`);
}

if (bad) {
  console.log(bad + ' failed');
  process.exit(1);
}

console.log('all passed');
