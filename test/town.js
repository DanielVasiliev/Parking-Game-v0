// node test/town.js : do people get where they are going, does traffic pass the road works, and is
// the parking officer on time?

import { CARS, WEATHER } from '../js/driving/cars.js';
import * as Crash from '../js/driving/crash.js';
import * as Physics from '../js/driving/vehicle.js';
import {
  findCourtyards,
  HALF_PASSAGE,
  HALF_YARD,
  PASSAGE_LENGTH,
  YARD_END,
} from '../js/town/courtyards.js';
import { dice } from '../js/numbers.js';
import { makeCity, SCENARIOS } from '../js/town/city.js';
import { listDoors } from '../js/town/doors.js';
import { groundFloor, listHouses } from '../js/town/house-fronts.js';
import { addMoreParkedCars } from '../js/town/more-parked-cars.js';
import * as Plan from '../js/town/street-plan.js';
import { keepOffKerbs } from '../js/traffic/off-the-kerb.js';
import { Traffic } from '../js/traffic/traffic.js';

const dt = 1 / 100;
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
  for (const seed of [3, 8, 21]) {
    const city = makeCity(SCENARIOS[0].city, WEATHER.clear);
    addMoreParkedCars(city);
    const def = city.def;
    const T = (Crash.start(city), new Traffic(city, CARS, dice(seed)));
    T.addMoreCars();
    T.addVisitors();
    keepOffKerbs(T);
    const E = T.errands;
    const bay = def.bay;
    const car = new Physics.Vehicle(CARS.city65, city, 129.55, 185.2, 0);
    const run = { go: true, wait: 9, green: 5, time: 0 };
    T.chance = dice(seed * 7919);
    // The player waits out of sight and comes to the bay after 75 seconds.
    car.position[2] = 215;
    car.position[0] = 136;
    let left = 0;
    let early = false;
    let square = 0;
    const tickets = [];
    const COME = 75;
    const at = new Map();
    const still = new Map();
    const did = {};
    const down = T.riders.find((r) => r.lineName === 'forno');
    const officer = T.riders.find((r) => r.duty);
    const W = officer.person;
    let jumps = 0;
    let wall = 0;
    let arrived = 0;
    let parked = 0;
    let ticket = 0;
    let joined = 0;
    let stuck = 0;
    let road = 0;
    let walked = 0;
    let slow = 0;
    let count = 0;
    let steer = 0;
    for (let t = 0; t < 145; t += dt) {
      if (t >= COME && car.position[0] !== bay.x) {
        car.position[0] = bay.x;
        car.position[2] = bay.z;
      }

      if (W.stop && !left) {
        left = t;
        early = t < COME;
      }

      if (left && officer.parked && !square) {
        square = t;
      }

      run.time = t;
      const n = performance.now();
      T.step(dt, car, run);
      if (t > 1) {
        slow += performance.now() - n;
        count++;
      }

      for (const e of T.events.splice(0)) {
        if (e.type === 'ticket') {
          ticket ||= t;
          tickets.push([t, e.car.x]);
        }
      }

      if (!arrived && Math.hypot(officer.obstacle.x - bay.x, officer.obstacle.z - bay.z) < 22) {
        arrived = t;
      }

      if (!parked && officer.parked) {
        parked = t;
      }

      if (!joined && down.trip > 34) {
        joined = t;
      }

      steer = Math.max(steer, ...T.riders.map((r) => Math.abs(r.steer || 0)));
      if (!officer.parked) {
        at.delete(W);
      }

      for (const { visitor } of T.riders) {
        if (visitor?.state === 'ride') {
          at.delete(visitor); // they get out somewhere else
        }
      }

      for (const p of T.people) {
        if (!p.plan) {
          continue;
        }

        const a = p.plan;
        const o = at.get(p);
        if (o && Math.hypot(o[0] - p.x, o[1] - p.z) > 0.08) {
          jumps++;
        }

        at.set(p, [p.x, p.z]);
        if (p.floor == null && !p.mount && city.inside(p.x, p.z)) {
          wall++;
          if (process.argv[2] === 'why') {
            console.log(
              '      wall',
              t.toFixed(2),
              p.look,
              p.x.toFixed(2),
              p.z.toFixed(2),
              p.state,
              a.phase,
              a.stage,
              a.place?.type,
              p.doll ? 'down' : '',
            );
          }
        }

        if (p.pace > 0.3 && p.floor == null) {
          walked += dt;
          if (E.map.isRoad(p.x, p.z)) {
            road += dt;
          }
        }

        const s = p.state + a.phase + a.stage + (a.place ? a.place.x : '');
        if (a.phase === 'do' && a.stage !== p.lastStage) {
          p.lastStage = a.stage;
          if (a.stage === 'arrives') {
            did[a.place.type] = (did[a.place.type] || 0) + 1;
          }
        }

        const q = still.get(p);
        if (!q || q.s !== s || Math.hypot(q.x - p.x, q.z - p.z) > 1) {
          still.set(p, { s, x: p.x, z: p.z, t });
        } else if (p.state === 'walk' && t - q.t > 45) {
          if (t - q.t > stuck) {
            stuck = t - q.t;
            if (process.argv[2] === 'why') {
              console.log(
                '     ',
                p.look,
                p.x.toFixed(1),
                p.z.toFixed(1),
                a.phase,
                a.place?.type,
                a.place?.x,
                a.place?.z,
                'kerb',
                a.atKerbFor,
                'most',
                a.paceLimit,
                'queued',
                a.isQueued,
                JSON.stringify(a.way),
              );
            }
          }
        }
      }
    }

    const n = Object.values(did).reduce((a, b) => a + b, 0);
    check(
      n > 20 && Object.keys(did).length > 4,
      `town ${seed}: ${n} errands in 145 s: ${JSON.stringify(did)}`,
    );
    check(
      !wall && !jumps && !stuck,
      `nobody walks through walls (${wall}), jumps (${jumps}) or is stuck (${stuck.toFixed(0)} s)`,
    );
    check(
      road / walked < 0.25,
      `${((road / walked) * 100).toFixed(0)}% of the walking is on the carriageway`,
    );
    check(
      left && !early && left < COME + 15,
      `the officer waits for the player at ${COME} s, then rides off at ${left.toFixed(1)} s`,
    );
    check(
      square &&
        square < left + 45 &&
        Math.hypot(officer.obstacle.x - 176.6, officer.obstacle.z - 123.2) < 12 &&
        tickets.some((q) => q[0] > square && q[1] < 180),
      `stops at the square at ${square.toFixed(1)} s and gives tickets there: ${tickets.map((q) => q[0].toFixed(0) + ' s').join(', ')}`,
    );
    check(
      // a little later when somebody crosses in front of the scooter
      arrived > 20 && arrived < 34 && parked && parked < 40,
      `the officer comes round the corner at ${arrived.toFixed(1)} s, stops at ${parked.toFixed(1)} s`,
    );
    check(
      ticket > parked && ticket < 60,
      `the ticket is under the wiper at ${ticket.toFixed(1)} s`,
    );
    check(
      joined > 0 && joined < 60,
      `the car coming up passes the road works by ${joined.toFixed(0)} s`,
    );
    check(
      steer > 0.3 && steer < 0.63,
      `front wheels turn up to ${(steer * 57.3).toFixed(0)} degrees`,
    );
    check(slow / count < 2, `a step takes ${(slow / count).toFixed(2)} ms`);
  }

  {
    // corners: every bit of wall is built, the row has no gaps, and no door or window is wider than
    // its wall
    const city = makeCity(SCENARIOS[0].city, WEATHER.clear);
    const all = listHouses(city);
    const built = new Set(all.map((h) => h.wall));
    const marks = city.def.landmarks;
    const spot = (p) => p.map((v) => v.toFixed(0)).join();
    const atMark = (p) =>
      marks.some((l) => {
        const x = p[0] - l.x;
        const z = p[1] - l.z;
        return (
          Math.abs(x * l.n[1] - z * l.n[0]) < l.w / 2 + 0.3 &&
          Math.abs(x * l.n[0] + z * l.n[1]) < l.step + 0.4
        );
      });
    const bare = city.walls.filter(
      (e) => e.len > 0.11 && !built.has(e) && !(atMark(e.a) && atMark(e.b)),
    );
    const open = city.walls.filter(
      (e) =>
        !atMark(e.b) &&
        !city.walls.some((f) => Math.hypot(f.a[0] - e.b[0], f.a[1] - e.b[1]) < 0.02),
    );
    const tight = all.filter((h) =>
      groundFloor(city, h).openings.some(
        (q) => q && (q.c - q.half < h.from || q.c + q.half > h.to),
      ),
    );
    check(
      !bare.length && !open.length && !tight.length,
      `corners: ${bare.length} walls missing, ${open.length} gaps, ${tight.length} doors too wide ${[
        ...bare,
        ...open,
      ]
        .map((e) => spot(e.b))
        .concat(tight.map((h) => spot(h.wall.a)))
        .join(' ')}`,
    );
  }

  {
    // the main street leaves town at both ends: no car gets past what stands there, and nobody who
    // stands before it sees where the street stops
    const city = makeCity(SCENARIOS[0].city, WEATHER.clear);
    const shut = city.obstacles.filter((o) =>
      ['bus', 'wreck', 'roller', 'pipes', 'heap', 'tools'].includes(o.kind),
    );
    shut.push(city.def.trackBed.solid); // the rails on bare sleepers
    const R = Math.min(...Object.values(CARS).map((c) => c.width)) / 2 - 0.03;
    const S = 0.2;
    const free = (x, z) => {
      for (let i = 0; i < 12; i++) {
        if (city.inside(x + Math.cos((i * Math.PI) / 6) * R, z + Math.sin((i * Math.PI) / 6) * R)) {
          return false;
        }
      }

      return !shut.some((o) => {
        const X = x - o.x;
        const Z = z - o.z;
        const c = Math.cos(o.a);
        const s = Math.sin(o.a);
        return (
          Math.hypot(
            Math.max(0, Math.abs(X * c + Z * s) - o.hx),
            Math.max(0, Math.abs(Z * c - X * s) - o.hz),
          ) < R
        );
      });
    };

    for (const name of ['ponente', 'levante']) {
      const p = Plan.path[name];
      const end = p.at(-1);
      const todo = [Plan.placeOn(name, 0.1)].map((q) => [Math.round(q.x / S), Math.round(q.z / S)]);
      const from = todo[0];
      const seen = new Set();
      let far = false;
      const spots = [];
      while (todo.length && !far) {
        const [i, j] = todo.pop();
        const k = i + ',' + j;
        if (seen.has(k) || Math.hypot(i - from[0], j - from[1]) * S > 60) {
          continue;
        }

        seen.add(k);
        if (!free(i * S, j * S)) {
          continue;
        }

        if (seen.size % 40 === 0) {
          spots.push([i * S, j * S]);
        }

        far = Math.hypot(i * S - end[0], j * S - end[1]) < 12;
        todo.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]);
      }

      const sees = ([x, z]) => {
        const l = Math.hypot(end[0] - x, end[1] - z);
        for (let t = 0; t < l; t += 0.4) {
          if (city.inside(x + ((end[0] - x) * t) / l, z + ((end[1] - z) * t) / l)) {
            return false;
          }
        }

        return true;
      };

      check(
        !far && seen.size > 500 && !spots.some(sees),
        `${name}: closed for cars, its end is out of sight from ${spots.length} places`,
      );
    }
  }

  {
    // broken kerbs: about ten, all over town, with room to walk past, clear of doors and of things
    // that stand about
    const city = makeCity(SCENARIOS[0].city, WEATHER.clear);
    const all = city.broken;
    const doors = listDoors(city);
    const rise = (x, z) => city.height(x, z) - city.smooth(x, z);
    const apart = Math.min(
      ...all.map((a) =>
        Math.min(...all.filter((b) => b !== a).map((b) => Math.hypot(a.x - b.x, a.z - b.z))),
      ),
    );
    const wrong = all.filter((b) => {
      const m = b.length / 2;
      const at = (s, d) => b.spotAt(s, d);
      const [x, z] = at(m, 0.4);
      const low = b.edge.some(([s, d]) => rise(...at(s, d * 0.6)) < 0.09);
      const firm = [0, m, b.length].every((s) => rise(...at(s, 1.05)) > 0.11);
      return (
        !low ||
        !firm ||
        doors.some((d) => Math.hypot(d.x - x, d.z - z) < 1.2) ||
        city.obstacles.some(
          (o) => o.kind !== 'wall' && Math.hypot(o.x - x, o.z - z) < Math.max(o.hx, o.hz) + 0.8,
        )
      );
    });
    check(
      all.length === 10 && new Set(all.map((b) => b.walk)).size >= 8 && apart > 20 && !wrong.length,
      `${all.length} broken kerbs on ${new Set(all.map((b) => b.walk)).size} sidewalks, at least ${apart.toFixed(0)} m apart ${wrong.map((b) => [b.x, b.z].join()).join(' ')}`,
    );
  }

  {
    // sidewalks: both ends meet a wall, no slit between the slabs and the houses, no kink in the
    // kerb
    const { def, walls, inside } = makeCity(SCENARIOS[0].city, WEATHER.clear);
    const wall = (p) =>
      Math.min(
        ...walls.map((e) => {
          const s = Math.min(
            e.len,
            Math.max(0, (p[0] - e.a[0]) * e.u[0] + (p[1] - e.a[1]) * e.u[1]),
          );
          return Math.hypot(p[0] - e.a[0] - e.u[0] * s, p[1] - e.a[1] - e.u[1] * s);
        }),
      );
    const wrong = [];
    for (const w of def.walks.slice(1).filter((w) => !w.island)) {
      for (const p of [w.kerb[0], w.kerb.at(-1)]) {
        if (wall(p) > 0.12) {
          wrong.push(p);
        }
      }

      for (const p of w.wall) {
        if (!inside(...p)) {
          wrong.push(p);
        }
      } // the first one is the station's platform

      for (let i = 1; i < w.kerb.length - 1; i++) {
        const [a, b, c] = w.kerb.slice(i - 1, i + 2);
        if ((b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]) < 0) {
          wrong.push(b);
        }
      }
    }

    check(
      def.walks.length > 15 && !wrong.length,
      `${def.walks.filter((w) => !w.island).length - 1} sidewalks start and end at a wall ${wrong.map((p) => p.map((v) => v.toFixed(0)).join()).join(' ')}`,
    );
  }

  {
    // courtyards: behind a front, inside the block, clear of shops and of the houses on the other
    // side
    const { def, walls, inside } = makeCity(SCENARIOS[0].city, WEATHER.clear);
    const wrong = findCourtyards(def, walls).filter((q) => {
      const at = (a, o) => [q.x + q.u[0] * a - q.n[0] * o, q.z + q.u[1] * a - q.n[1] * o];
      const spots = [-HALF_YARD, 0, HALF_YARD].flatMap((a) =>
        [PASSAGE_LENGTH + 1, 9, YARD_END].map((o) => at(a, o)),
      );
      return (
        !spots.every((p) => inside(...p)) ||
        inside(...at(0, -1)) ||
        def.shops.some((s) => Math.hypot(s.x - q.x, s.z - q.z) < s.w / 2 + HALF_PASSAGE + 0.4) ||
        walls.some(
          (e) =>
            Math.hypot(e.a[0] - q.x, e.a[1] - q.z) > 0.1 &&
            spots.some((p) => {
              const s = Math.min(
                e.len,
                Math.max(0, (p[0] - e.a[0]) * e.u[0] + (p[1] - e.a[1]) * e.u[1]),
              );
              return Math.hypot(p[0] - e.a[0] - e.u[0] * s, p[1] - e.a[1] - e.u[1] * s) < 4.5;
            }),
        )
      );
    });
    check(
      def.courts.length > 9 && !wrong.length,
      `${def.courts.length} courtyards fit behind their houses ${wrong.map((q) => q.x.toFixed(0) + ',' + q.z.toFixed(0)).join(' ')}`,
    );
  }

  if (bad) {
    console.log(bad + ' problems');
    process.exit(1);
  }

  console.log('all fine');
})();
