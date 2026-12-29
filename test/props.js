// node test/props.js : drives at the things that stand in the streets, with and without the crash
// library. Whatever is hit has to give way or stop the car, and a car never ends up inside it.

import { CARS, WEATHER } from '../js/driving/cars.js';
import * as Crash from '../js/driving/crash.js';
import * as Physics from '../js/driving/vehicle.js';
import * as Papers from '../js/scenery/newspapers.js';
import { makeCity, SCENARIOS } from '../js/town/city.js';

const dt = 1 / 200;
let bad = 0;
const check = (ok, text) => {
  if (!ok) {
    bad++;
  }

  console.log((ok ? 'ok   ' : 'FAIL ') + text);
};

const city = makeCity(SCENARIOS[0].city, WEATHER.clear);
const all = city.obstacles.map((o) => ({ ...o }));

// One drive at a thing: from 3 m away, in direction h, "off" to the side.
function run(first, id, kmh, h, off) {
  const S = Math.sin(h);
  const K = Math.cos(h);
  const x = first.x - S * 3 + K * off;
  const z = first.z + K * 3 + S * off;
  const near = (o) =>
    o.kind === 'wall'
      ? Math.hypot(o.x - first.x, o.z - first.z) < 25
      : Math.hypot(o.x - first.x, o.z - first.z) < 12;
  const world = Object.assign({}, city, {
    lumps: city.lumps,
    obstacles: all.filter(near).map((o) => ({ ...o, body: o.body && { ...o.body } })),
  });
  const o = world.obstacles.find((q) => q.prop === first.prop);
  city.lumps.length = 0;
  for (let d = -1.7; d < 1.7; d += 0.4) {
    for (const t of [-0.75, 0, 0.75]) {
      if (city.inside(x + S * d + K * t, z - K * d + S * t)) {
        return null;
      }
    }
  }

  if (world.obstacles.some((q) => q.kind !== 'wall' && Math.hypot(q.x - x, q.z - z) < 1.9)) {
    return null;
  }

  const loose = Crash.start(world);
  const car = new Physics.Vehicle(CARS[id], world, x, z, h);
  const v = kmh / 3.6;
  car.hold = false;
  car.velocity = [S * v, 0, -K * v];
  for (const w of car.wheels) {
    w.spin = v / car.spec.radius;
  }

  let inside = 0;
  for (let t = 0; t < 2.5; t += dt) {
    car.throttle = 0.5;
    car.step(dt);
    if (!o.gone) {
      continue;
    }

    const [px, , pz] = o.pose ? o.pose.p : [o.x, 0, o.z];
    const H = car.heading;
    const a = px - car.position[0];
    const b = pz - car.position[2];
    if (
      Math.min(
        car.spec.width / 2 - Math.abs(a * Math.cos(H) + b * Math.sin(H)),
        car.spec.length / 2 -
          Math.abs(a * Math.sin(H) - b * Math.cos(H) + (car.spec.bodyBack || 0)),
      ) > 0.2
    ) {
      inside += dt;
    }
  }

  const far = Math.hypot(o.x - first.x, o.z - first.z);
  loose?.free();
  return { hit: !!o.gone, inside: inside > 0.1, far, sane: Number.isFinite(o.x + car.position[0]) };
}

function round(name, share) {
  for (const [id, kmh] of [
    ['city65', 25],
    ['truck64', 12],
  ]) {
    const count = {};
    const sum = { runs: 0, hit: 0, inside: 0, far: 0, wild: 0 };
    for (const o of all) {
      if (!o.mass || !o.prop || (count[o.kind] = (count[o.kind] || 0) + 1) > 5) {
        continue;
      }

      for (let d = 0; d < 8; d++) {
        const r = run(o, id, kmh, (d * Math.PI) / 4 + 0.12, (d % 2) * 0.55);
        if (!r) {
          continue;
        }

        sum.runs++;
        sum.hit += r.hit;
        sum.inside += r.inside;
        sum.far = Math.max(sum.far, r.far);
        sum.wild += !r.sane;
      }
    }

    check(
      sum.runs > 100 &&
        sum.hit > sum.runs * 0.95 &&
        sum.inside <= sum.runs * share &&
        sum.far < 25 &&
        !sum.wild,
      `${name}, ${id} at ${kmh} km/h: ${sum.hit} of ${sum.runs} drives hit one of ${Object.keys(count).length} kinds of things, ${sum.inside} ended up inside the car, the furthest went ${sum.far.toFixed(0)} m`,
    );
  }
}

(async () => {
  round('without the library', 0);
  const warn = console.warn;
  console.warn = () => {};
  const R = (await import('../lib/rapier.mjs')).default;
  await R.init();
  console.warn = warn;
  Crash.useLibrary(R);
  round('with the library', 0.08);
  // Over a kerb: no wheel leaves its arch, the body goes up instead.
  const kerb = (x, z) =>
    z < -10 && z > -16 ? 0.13 * Math.min(1, (-10 - z) / 0.07, (z + 16) / 0.07) : 0;
  const road = {
    height: kerb,
    ground: kerb,
    smooth: kerb,
    surface: () => ({ mu: 0.8, type: 'cobble', drag: 0 }),
    obstacles: [],
  };
  for (const id of ['city65', 'truck64']) {
    let most = 0;
    let up = 0;
    let shift = 0;
    for (const kmh of [20, 35, 50]) {
      for (const a of [0, 0.6]) {
        const c = new Physics.Vehicle(CARS[id], road, 0, 0, a);
        const v = kmh / 3.6;
        c.hold = false;
        c.velocity = [Math.sin(a) * v, 0, -Math.cos(a) * v];
        for (const w of c.wheels) {
          w.spin = v / c.spec.radius;
        }

        for (let t = 0; t < 4; t += 1 / 300) {
          const y = c.position[1];
          c.step(1 / 300);
          shift = Math.max(shift, Math.abs(c.position[1] - y));
          for (const w of c.wheels) {
            most = Math.max(most, w.travel);
          }

          up = Math.max(up, c.position[1] - c.spec.cgHeight);
        }
      }
    }

    check(
      most <= Physics.ARCH.up + 1e-9 && up > 0.1 && up < 0.25 && shift < 0.03,
      `${id} over a kerb: wheels at most ${(most * 100).toFixed(1)} cm up in the arch, the body rises ${(up * 100).toFixed(0)} cm`,
    );
  }

  // Newspapers in the wind of a passing car.
  const way = SCENARIOS[0].path;
  const S = city.def.straight;
  const blow = (kmh, weather) => {
    const s = new Papers.Sheets(city, way, [way], weather);
    s.list.length = 1;
    const q = s.list[0];
    Object.assign(q, { x: S.x + 1.1, z: S.z - 10 });
    q.y = city.ground(q.x, q.z);
    let z = q.z + 12;
    let top = 0;
    const v = kmh / 3.6;
    for (let t = 0; t < 12; t += 1 / 60) {
      z -= v / 60;
      s.step(1 / 60, [{ x: S.x, z, vx: 0, vz: -v, hx: 0.66, hz: 1.48 }]);
      top = Math.max(top, q.y - city.ground(q.x, q.z));
    }

    return { top, far: Math.hypot(q.x - S.x - 1.1, q.z - S.z + 10), rest: !q.air && !q.vx };
  };

  const slow = blow(10, 'clear');
  const fast = blow(45, 'clear');
  const wet = blow(45, 'rain');
  check(
    slow.far < 0.05 &&
      fast.top > 0.4 &&
      fast.far > 1.5 &&
      fast.far < 12 &&
      fast.rest &&
      wet.far < 0.05,
    `newspapers: still at 10 km/h, ${fast.top.toFixed(1)} m up and ${fast.far.toFixed(1)} m on at 45 km/h, then they lie again; soaked by rain they stay`,
  );
  const s = new Papers.Sheets(city, way, Object.values(city.def.traffic.lines), 'clear');
  check(
    s.list.length === 16 && s.list.every((q) => !city.inside(q.x, q.z)),
    `${s.list.length} newspapers lie in the streets`,
  );
  console.log(bad ? `${bad} failed` : 'all passed');
  process.exit(bad ? 1 : 0);
})();
