// node test/comings.js : people who go into a house near the player and are gone, and people who
// come out of one and go to a shop.

import { CARS, WEATHER } from '../js/driving/cars.js';
import { makeCity, SCENARIOS } from '../js/town/city.js';
import * as Fronts from '../js/town/house-fronts.js';
import { Line } from '../js/traffic/line.js';
import { Traffic } from '../js/traffic/traffic.js';

let failed = 0;
const check = (ok, text) => {
  console.log((ok ? 'ok   ' : 'FAIL ') + text);
  if (!ok) {
    failed++;
  }
};

for (const sc of SCENARIOS) {
  const city = makeCity(sc.city, WEATHER.clear);
  city.doors = Fronts.doors(city)
    .filter((d) => d.kind === 'door')
    .map((d) => ({
      ...d,
      y: city.ground(d.x + d.n[0] * 0.4, d.z + d.n[1] * 0.4) + 0.05,
      w: 0.56,
      h: 2.2,
    }));
  let luck = 4711;
  const t = new Traffic(city, CARS, () => (luck = (luck * 16807) % 2147483647) / 2147483647);
  const line = new Line(sc.path);
  const car = {
    position: [0, 0, 0],
    velocity: [0, 0, 0],
    angularVelocity: [0, 0, 0],
    heading: 0,
    speed: 0,
    throttle: 0.2,
    wheels: [],
    spec: CARS[Object.keys(CARS)[0]],
    corners() {
      const s = Math.sin(this.heading);
      const c = Math.cos(this.heading);
      const f = this.spec.length / 2;
      const r = this.spec.width / 2;
      return [
        [r, f],
        [-r, f],
        [-r, -f],
        [r, -f],
      ].map(([a, b]) => [this.position[0] + c * a + s * b, this.position[2] + s * a - c * b]);
    },
  };
  const did = { in: 0, out: 0, shop: 0, home: 0 };
  const C = t.houseVisits;
  let s = 0;
  let pop = 0;
  let open = 0;
  let most = 0;
  let first = 0;
  let early = 0;
  const was = new Map(C.guests.map((p) => [p, { away: true, x: 0, z: 0 }]));
  const dt = 1 / 60;
  // twice round: along the route at town speed, then parked at the end for a while
  for (let k = 0; k < 60 * 240; k++) {
    const time = k * dt;
    const v = time < 5 || s >= line.len - 1 ? 0 : 5.5;
    s = Math.min(line.len - 1, s + v * dt);
    if (time > 90 && time < 90.02) {
      s = 0;
    }

    const a = line.at(s);
    const b = line.at(s + 0.6);
    Object.assign(car, {
      heading: Math.atan2(b[0] - a[0], a[1] - b[1]),
      speed: v,
      position: [a[0], city.ground(...a), a[1]],
    });
    car.velocity = [Math.sin(car.heading) * v, 0, -Math.cos(car.heading) * v];
    t.step(dt, car, { go: time > 1, time, wait: 0, green: 1 });
    const seen = C.seenCount;
    if (seen && !first) {
      first = time;
    }

    if (time < 60) {
      early = seen;
    }

    let about = 0;
    for (const p of C.guests) {
      const o = was.get(p);
      const q = p.plan?.place;
      if (!p.away) {
        about++;
      }

      if (!p.away && o.away) {
        if (p.floor != null) {
          did.out++;
          if (q.open < 0.02) {
            pop++;
          }
        } else if (C.wouldBeNoticed(p.x, p.z, car)) {
          pop++;
        }
      }

      if (p.away && !o.away) {
        if (o.floor != null) {
          did.home++;
          if (o.q.open > 0.05) {
            open++;
          }
        }
      }

      if (!p.away && !o.away && Math.hypot(p.x - o.x, p.z - o.z) > 0.12) {
        pop++;
      }

      if (q?.type === 'shop' && o.q === q && p.plan.stage === 'inside' && o.stage !== 'inside') {
        did.shop++;
      }

      was.set(p, { away: p.away, x: p.x, z: p.z, floor: p.floor, q, stage: p.plan?.stage });
    }

    most = Math.max(most, about);
  }

  console.log(sc.id, JSON.stringify(did), 'seen', C.seenCount);
  check(
    early >= 1 && early <= 3,
    `${sc.id}: ${early} at a door near the player in the first minute, the first after ${first.toFixed(0)} s`,
  );
  check(
    C.seenCount >= 1 && C.seenCount <= 9,
    `${C.seenCount} in four minutes, never more than ${most} about`,
  );
  check(!pop, `nobody turns up or is gone in plain view (${pop})`);
  check(
    did.home > 0 && !open,
    `${did.home} went in and shut the door behind them (${open} left it open)`,
  );
  check(
    did.out > 0 && did.shop > 0,
    `${did.out} came out, ${did.shop} of them were in a shop so far`,
  );
}

console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
