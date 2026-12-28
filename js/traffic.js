// Other road users. Drivers follow a line, keep their distance and stop for lights and people. Once
// hit, a car becomes a loose body in physics.js; its driver collects themselves and drives on. A
// car that is stuck leaves its line for a while and steers around whatever is in the way, backing
// up if it must (see "free" below). People walk and wait, and get away from the player if they
// notice in time: they see what is in front of them and hear a car close behind. Whoever is hit
// tumbles (doll.js), lies still for a moment, gets up slowly and goes on, a little sore.
(function (root) {
  'use strict';
  const Doll = root.Doll || require('./doll.js').Doll;
  // by "look", see crowd.js
  const SIZE_OF = [0.99, 1.03, 0.94, 1.01, 0.93, 1.05, 0.9, 1.02, 1, 0.95];
  const Errands = root.Errands || require('./errands.js').Errands;
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const Railway = root.Railway || require('./railway.js').Railway;
  const Comings = root.Comings || require('./comings.js').Comings;

  class Line {
    constructor(p) {
      this.p = p;
      this.d = [0];
      for (let i = 1; i < p.length; i++) {
        this.d.push(this.d[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
      }

      this.len = this.d[p.length - 1];
      const a = p[0];
      const b = p.at(-1);
      this.closed = p.length > 9 && Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.01;
    }

    nearest([x, z]) {
      let best = 1e9;
      let at = 0;
      for (let s = 0; s < this.len; s += 0.5) {
        const q = this.at(s);
        const d = Math.hypot(q[0] - x, q[1] - z);
        if (d < best) {
          best = d;
          at = s;
        }
      }

      return at;
    }

    at(s) {
      const { p, d } = this;
      if (this.closed) {
        s = ((s % this.len) + this.len) % this.len;
      }

      let k = 1;
      while (k < p.length - 1 && d[k] < s) {
        k++;
      }

      const t = (s - d[k - 1]) / (d[k] - d[k - 1]);
      return [p[k - 1][0] + (p[k][0] - p[k - 1][0]) * t, p[k - 1][1] + (p[k][1] - p[k - 1][1]) * t];
    }
  }
  const SIZE = {
    scooter: { hx: 0.33, hz: 0.88, mass: 170 },
    bike: { hx: 0.28, hz: 0.85, mass: 85 },
  };

  // How deep two cars, seen from above, reach into each other: 0 while there is a hand's width
  // between them.
  function overlap(a, b) {
    let least = 9;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    for (const [s, c] of [
      [Math.sin(a.a), Math.cos(a.a)],
      [Math.sin(b.a), Math.cos(b.a)],
    ]) {
      for (const [x, z] of [
        [c, s],
        [s, -c],
      ]) {
        const half = (q) =>
          Math.abs((Math.cos(q.a) * x + Math.sin(q.a) * z) * q.hx) +
          Math.abs((Math.sin(q.a) * x - Math.cos(q.a) * z) * q.hz);
        least = Math.min(least, half(a) + half(b) + 0.05 - Math.abs(dx * x + dz * z));
        if (least <= 0) {
          return 0;
        }
      }
    }

    return least;
  }

  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const BEND = 0.23; // tightest turn, 1/m

  class Traffic {
    constructor(city, cars, rand = Math.random) {
      const def = city.def.traffic;
      this.city = city;
      this.rand = rand;
      this.t = 0;
      this.tick = 0;
      this.scared = 0;
      this.struck = 0;
      this.events = [];
      this.soon = [];
      this.lines = {};
      for (const k in def.lines) {
        this.lines[k] = Object.assign(new Line(def.lines[k]), { meets: def.meets });
      }

      this.lights = {};
      for (const k in def.lights) {
        this.lights[k] = def.lights[k].map((l) => ({
          s: this.lines[k].nearest(l.at),
          own: !!l.own,
        }));
      }

      this.riders = def.riders.map((r) => {
        const line = this.lines[r.line];
        const spec = cars[r.type];
        const o = { a: 0, kind: r.type in SIZE ? r.type : 'car', driven: true };
        if (spec) {
          Object.assign(o, {
            hx: spec.width / 2,
            hz: spec.length / 2,
            body: {
              m: spec.mass,
              I: (spec.mass * (spec.length ** 2 + spec.width ** 2)) / 12,
              vx: 0,
              vz: 0,
              w: 0,
              awake: false,
            },
          });
        } else {
          Object.assign(o, SIZE[r.type]);
        }

        const a = {
          ...r,
          way: r.line,
          line,
          spec,
          o,
          s: line.nearest(r.at),
          trip: 0,
          v: r.wait ? 0 : r.speed,
          gap: 99,
          turn: 0,
          stuck: 0,
          gone: false,
          shock: 3.6 + rand() * 2.5,
          patience: (def.riders.indexOf(r) * 0.7) % 2.8,
          driver: [5, 7, 4, 0, 1, 8, 6, 9, 3, 2, 7][def.riders.indexOf(r) % 11],
        };
        if (!spec) {
          a.who = this.person({ look: r.look || 0, state: 'ride' });
        }

        this.place(a);
        city.obstacles.push(o);
        return a;
      });
      if (city.def.officer) {
        const w = city.def.officer;
        const line = this.lines[w.line];
        const o = { a: 0, kind: w.type, driven: true, ...SIZE[w.type] };
        const a = {
          type: w.type,
          paint: w.paint,
          way: w.line,
          line,
          o,
          s: SIZE[w.type].hz + 0.1,
          trip: 0,
          v: 0,
          gap: 99,
          turn: 0,
          stuck: 0,
          gone: false,
          shock: 4,
          patience: 1,
          wait: 0.2,
          speed: 6,
          duty: w,
        };
        a.who = this.person({
          look: 10,
          state: 'ride',
          officer: true,
          speed: 1.25,
          stop: 0,
          ride: a,
        });
        this.place(a);
        city.obstacles.push(o);
        this.riders.push(a);
      }

      this.people = def.people
        .map((p) => (p.deck ? { ...p, floor: city.ground(p.x, p.z) + p.deck } : p))
        .map((p, i) =>
          this.person({
            look: i,
            ...p,
            line: p.path && new Line(p.path),
            s: 0,
            x: p.path ? p.path[0][0] : p.x,
            z: p.path ? p.path[0][1] : p.z,
            face: p.face || 0,
            way: 1,
            pace: 0,
            phase: i,
            speed: p.speed || (p.day ? 1.3 : 1.25 + rand() * 0.25),
            state: p.path ? (p.when ? 'wait' : 'walk') : 'stay',
            rest: 0,
          }),
        );
      this.parties = [];
      if (!['Rain', 'Snow'].includes(city.weather)) {
        for (const q of this.people) {
          if (q.toast) {
            const [x, z] = q.toast;
            let b = this.parties.find((b) => b.x === x && b.z === z);
            if (!b) {
              this.parties.push(
                (b = {
                  x,
                  z,
                  t: -4 - this.parties.length * 5,
                  list: [],
                  table: city.obstacles.find((o) => o.kind === 'table' && o.x === x && o.z === z),
                  late: (p) => b.list.indexOf(p) * 0.13,
                }),
              );
            }

            b.list.push(q);
            q.party = b;
          }
        }
      }

      this.errands = new Errands.Errands(this);
      for (const q of this.people) {
        if (q.line) {
          let way = q.line.p;
          if (q.state === 'walk' && !q.once) {
            q.s = rand() * q.line.len;
            this.walkTo(q);
            way = null;
          }

          if (way) {
            const [u, w] = way[1];
            q.face = Math.atan2(u - q.x, q.z - w);
          }

          this.errands.enlist(q, way);
          q.line = null;
          if (way) {
            q.plan.scripted = true;
          }
        }
      }

      for (const a of this.riders) {
        if (a.duty) {
          this.errands.enlist(a.who);
        }
      }

      // The people of the shacks come last and have their own dice, so nobody else in town does
      // anything different because of them.
      {
        const rest = this.rand;
        let luck = 60623;
        this.rand = this.local = () => (luck = (luck * 16807) % 2147483647) / 2147483647;
        for (const [i, p] of (def.locals || []).entries()) {
          const q = this.person({
            ...p,
            local: true,
            line: null,
            s: 0,
            x: p.path ? p.path[0][0] : p.x,
            z: p.path ? p.path[0][1] : p.z,
            face: p.face || 0,
            way: 1,
            pace: 0,
            phase: i,
            speed: 1.2 + this.local() * 0.2,
            state: p.path ? 'walk' : 'stay',
            rest: 0,
          });
          this.people.push(q);
          if (p.path) {
            this.errands.enlist(q, p.path);
            q.plan.scripted = true;
            const [u, w] = p.path[1];
            q.face = Math.atan2(u - q.x, q.z - w);
          }
        }

        this.rand = rest;
      }

      if (city.doors) {
        this.comings = new Comings.Comings(this);
      }

      if (def.rally) {
        this.gather(def.rally);
      }

      if (city.def.station) {
        this.rail = new Railway.Railway(this, city.def.station, Line, SIZE_OF);
      }
    }

    person(p, rand = p.day ? () => 0.5 : this.rand) {
      return {
        jump: 0,
        pace: 0,
        phase: 0,
        clock: rand() * 9,
        size: SIZE_OF[p.look % 10] * (p.officer ? 1.03 : 1),
        quick: 0.85 + rand() * 0.3,
        wits: 0.35 + rand() * 1.1,
        notice: 0,
        saw: false,
        react: 0,
        ...p,
      };
    }

    place(a) {
      this.set(a);
      const r = a.rest;
      if (r) {
        a.o.x += r.x;
        a.o.z += r.z;
        a.o.a += r.a;
        const k =
          1 -
          Math.min(
            1,
            Math.abs(a.o.x - (a.lx ?? a.o.x)) * 0.5 + Math.abs(a.o.z - (a.lz ?? a.o.z)) * 0.5,
          );
        r.x *= k;
        r.z *= k;
        r.a *= k;
        a.lx = a.o.x;
        a.lz = a.o.z;
        if (Math.abs(r.x) + Math.abs(r.z) + Math.abs(r.a) < 0.004) {
          a.rest = null;
        }
      }
    }

    set(a) {
      const e = a.o.hz * 0.62;
      const f = a.line.at(a.s + e);
      const r = a.line.at(a.s - e);
      a.o.x = (f[0] + r[0]) / 2;
      a.o.z = (f[1] + r[1]) / 2;
      a.o.a = Math.atan2(f[0] - r[0], r[1] - f[1]);
    }

    // Everything that stands or moves near a spot, as circles [x, z, radius, what it is]. "ahead"
    // adds where moving things will be soon.
    solids(mx, mz, reach, me, player, props, ahead) {
      const seen = [];
      const near = (x, z) => Math.abs(x - mx) < reach + 4 && Math.abs(z - mz) < reach + 4;
      const add = (x, z, h, hx, hz, who, soon) => {
        const f = Math.max(0, hz - hx * 0.9);
        const sx = Math.sin(h);
        const cz = Math.cos(h);
        for (const k of f ? [-f, -f / 2, 0, f / 2, f] : [0]) {
          seen.push([x + sx * k, z - cz * k, hx, who, soon]);
        }
      };

      for (const o of this.city.obstacles) {
        if (o === me || o.kind === 'wall' || !near(o.x, o.z)) {
          continue;
        }

        if (o.kind === 'car' || o.kind === 'scooter' || o.kind === 'bike') {
          add(o.x, o.z, o.a, o.hx, o.hz, o);
        } else if (o.gone ? o.mass > 12 : props) {
          seen.push([o.x, o.z, Math.max(o.hx, o.hz), o]);
        }
      }

      if (ahead) {
        for (const b of this.riders) {
          if (b.o !== me && !b.gone && Math.abs(b.v) > 0.5 && b.line !== ahead.line) {
            for (const t of [0.7, 1.4, 2.1, 2.8]) {
              const x = b.o.x + Math.sin(b.o.a) * b.v * t;
              const z = b.o.z - Math.cos(b.o.a) * b.v * t;
              if (near(x, z)) {
                add(x, z, b.o.a, b.o.hx, b.o.hz, b.o, true);
              }
            }
          }
        }
      }

      if (player) {
        const c = player.corners();
        const x = (c[0][0] + c[2][0]) / 2;
        const z = (c[0][1] + c[2][1]) / 2;
        const s = player.spec;
        for (const t of ahead && Math.abs(player.speed) > 0.5 ? [0, 0.6, 1.2, 1.8] : [0]) {
          if (near(x + player.v[0] * t, z + player.v[2] * t)) {
            add(
              x + player.v[0] * t,
              z + player.v[2] * t,
              player.heading,
              s.width / 2,
              s.length / 2,
              player,
              t > 0,
            );
          }
        }
      }

      for (const p of this.people) {
        if (p.floor == null && near(p.x, p.z)) {
          seen.push([p.x, p.z, 0.3, p]);
        }
      }

      return seen;
    }

    // Free distance along a line before something stands in the way, and what that is.
    gapAhead(line, s, half, me, player, reach = 13) {
      const [mx, mz] = line.at(s);
      const seen = this.solids(mx, mz, reach, me, player);
      // people on two wheels leave a moving car more room
      const two = !!me && me.kind !== 'car' && !!player && Math.abs(player.speed) > 0.6;
      for (let d = 0; d < reach; d += 0.5) {
        const [x, z] = line.at(s + d);
        for (const q of seen) {
          if (
            Math.hypot(q[0] - x, q[1] - z) <
            q[2] + half + (two && q[3] === player ? 0.4 : 0.12)
          ) {
            return { d, who: q[3] };
          }
        }
      }

      return { d: 99 };
    }

    // The player comes from the side and will be on this line in a moment: how far it is to there.
    // Whoever drives the same way, or the opposite one, does not count.
    crossing(a, player) {
      if (
        !player ||
        Math.abs(player.speed) < 1 ||
        a.v > 5 ||
        (a.light && Math.abs(a.light - a.s) < 16) ||
        Math.hypot(player.p[0] - a.o.x, player.p[2] - a.o.z) > 14
      ) {
        return 99;
      }

      const side = Math.abs(Math.sin(player.heading - a.o.a));
      const r = player.spec.width / 2 + a.o.hx + 0.25;
      if (side < 0.5) {
        return 99;
      }

      for (let d = 0.5; d < 8; d += 0.5) {
        const [x, z] = a.line.at(a.s + a.o.hz + d);
        for (const t of [0.4, 0.8, 1.2, 1.6]) {
          if (
            Math.hypot(player.p[0] + player.v[0] * t - x, player.p[2] + player.v[2] * t - z) < r
          ) {
            return d;
          }
        }
      }

      return 99;
    }

    // ---------- off the line: around a wreck, out of a jam, back on the way after a knock
    leave(a) {
      a.free = { off: 0, back: 0, k: 0, room: 0, next: 0, stall: 0 };
      a.rest = null;
      a.jam = 0;
      this.near(a);
    }

    // Where along its line the car is now, searched around the last known place.
    near(a, span = 5) {
      const o = a.o;
      let best = 1e9;
      let at = a.s;
      for (
        let s = a.line.closed ? a.s - span : Math.max(0, a.s - span);
        s < (a.line.closed ? a.s + span : Math.min(a.line.len, a.s + span));
        s += 0.25
      ) {
        const [x, z] = a.line.at(s);
        const d = Math.hypot(x - o.x, z - o.z);
        if (d < best) {
          best = d;
          at = s;
        }
      }

      a.s = at;
      return best;
    }

    aim(a, s, off) {
      const [x, z] = a.line.at(s);
      const [u, w] = a.line.at(s + 0.4);
      const l = Math.hypot(u - x, w - z) || 1;
      return [x - ((w - z) / l) * off, z + ((u - x) / l) * off];
    }

    bend(a, x, z, h, s, off) {
      const e = a.o.hz * 0.55;
      const rx = x - Math.sin(h) * e;
      const rz = z + Math.cos(h) * e;
      const [tx, tz] = this.aim(a, s + 3.4, off);
      const dx = tx - rx;
      const dz = tz - rz;
      const side = dx * Math.cos(h) + dz * Math.sin(h);
      const on = dx * Math.sin(h) - dz * Math.cos(h);
      return on < 0.3
        ? BEND * (side < 0 ? -1 : 1)
        : clamp((2 * side) / (dx * dx + dz * dz), -BEND, BEND);
    }

    roll(p, d, k, e) {
      const x = p.x - Math.sin(p.h) * e;
      const z = p.z + Math.cos(p.h) * e;
      const m = p.h + (d * k) / 2;
      p.h += d * k;
      p.x = x + Math.sin(m) * d + Math.sin(p.h) * e;
      p.z = z - Math.cos(m) * d - Math.cos(p.h) * e;
    }

    // Tries a way out in the mind: forward along the line with a sideways offset, or back with a
    // fixed steering angle.
    trial(a, from, off, back, seen, far) {
      const o = a.o;
      const p = { ...from };
      const f = o.hz - o.hx * 0.9;
      const e = o.hz * 0.55;
      const r = o.hx + 0.18;
      const ring = (q) =>
        [-f, -f / 2, 0, f / 2, f].map((k) => [q.x + Math.sin(q.h) * k, q.z - Math.cos(q.h) * k]);
      const start = ring(p);
      const slack = seen
        .map(
          (q) =>
            Math.min(0, ...start.map((c) => Math.hypot(c[0] - q[0], c[1] - q[1]) - q[2] - r)) -
            0.03,
        )
        .map((g, i) => (seen[i][4] && g < -0.03 ? -9 : g));
      const wall = (q) =>
        [
          [1, 1],
          [-1, 1],
          [1, -1],
          [-1, -1],
          [0, 1],
          [0, -1],
        ].reduce(
          (n, [u, w]) =>
            n +
            (this.city.inside(
              q.x + Math.cos(q.h) * o.hx * u + Math.sin(q.h) * o.hz * w,
              q.z + Math.sin(q.h) * o.hx * u - Math.cos(q.h) * o.hz * w,
            )
              ? 1
              : 0),
          0,
        );
      const walls = wall(p);
      let s = a.s;
      let kerb = 0;
      const step = 0.6;
      for (let d = step; d <= far; d += step) {
        const k = back === null ? this.bend(a, p.x, p.z, p.h, s, off) : back;
        this.roll(p, back === null ? step : -step, k, e);
        const [x, z] = a.line.at(s);
        const [u, w] = a.line.at(s + 0.4);
        const t = Math.atan2(u - x, z - w);
        s += (back === null ? step : -step) * Math.cos(wrap(p.h - t));
        if (wall(p) > walls) {
          return { d: d - step, p, kerb };
        }

        for (const c of ring(p)) {
          for (let i = 0; i < seen.length; i++) {
            const q = seen[i];
            const g = Math.hypot(c[0] - q[0], c[1] - q[1]) - q[2] - r;
            if (g < slack[i]) {
              return { d: d - step, p, kerb, who: q[3] };
            }
          }
        }

        if (this.city.walkAt(p.x, p.z)) {
          kerb++;
        }
      }

      return { d: far, p, kerb };
    }

    think(a, player) {
      const o = a.o;
      const F = a.free;
      const from = { x: o.x, z: o.z, h: o.a };
      const seen = this.solids(o.x, o.z, 9, o, player, true, a);
      const FAR = 9;
      let best = null;
      for (const off of [0, 0.7, -0.7, 1.4, -1.4, 2.1, -2.1, 2.8, -2.8, 3.5, -3.5]) {
        const t = this.trial(a, from, off, null, seen, FAR);
        const cost = -t.d * 1.4 + Math.abs(off) * 0.5 + Math.abs(off - F.off) * 0.4 + t.kerb * 0.12;
        if (!best || cost < best.cost) {
          best = { cost, off, t };
        }

        if (!off && t.d >= FAR) {
          break;
        }
      }

      F.off = best.off;
      F.room = best.t.d;
      F.who = best.t.who;
      if (F.room < 1.4) {
        // boxed in: look for the reverse move that opens the most room in front
        let way = null;
        const side = this.bend(a, o.x, o.z, o.a, a.s, F.off) >= 0 ? -1 : 1;
        for (const k of [side * BEND, 0, -side * BEND]) {
          const t = this.trial(a, from, 0, k, seen, 3.2);
          if (t.d < 0.8) {
            continue;
          }

          let open = 0;
          for (const off of [0, 1.4, -1.4, 2.8, -2.8]) {
            open = Math.max(open, this.trial(a, t.p, off, null, seen, 6).d);
          }

          if (!way || open + t.d * 0.2 > way.open) {
            way = { open: open + t.d * 0.2, k, d: t.d };
          }
        }

        F.way = way && way.open > F.room + 0.8 ? way : null;
      } else {
        F.way = null;
      }
    }

    // "stuck" counts the seconds without getting anywhere; whoever waits at a light then lets that
    // car go first. The next light on its way: a.light is where it stands, counted along the line
    // from here.
    ahead(a) {
      const all = this.lights[a.way];
      const hz = a.o.hz;
      if (!all) {
        a.light = 0;
        return;
      }

      let best = 1e9;
      for (const l of all) {
        const left = ((((l.s - a.s - hz + 1) % a.line.len) + a.line.len) % a.line.len) - 1;
        if (left < best) {
          best = left;
          a.light = a.s + hz + left;
          a.own = l.own;
        }
      }
    }

    // Round and round: a closed line has no end, others hand over to the next one.
    turnOver(a) {
      if (a.line.closed) {
        if (a.s >= a.line.len) {
          a.s -= a.line.len;
          a.light -= a.line.len;
        }
      } else if (a.then && a.s > a.line.len - a.o.hz) {
        const [x, z] = a.line.at(a.s);
        a.way = a.then;
        a.line = this.lines[a.then];
        a.then = null;
        a.s = a.line.nearest([x, z]);
        a.s -= 0.5;
        this.near(a, 1);
        a.rest = null;
      }
    }

    detour(a, dt, player) {
      this.ahead(a);
      const o = a.o;
      const F = a.free;
      const e = o.hz * 0.55;
      const turn = a.patience;
      a.stuck = a.v > 2 ? 0 : (a.stuck || 0) + dt;
      F.next -= dt;
      F.hold = Math.max(0, (F.hold || 0) - dt);
      const due = F.next <= 0;
      if (due) {
        F.next = 0.35;
        this.near(a, 2.5);
        if (F.back <= 0) {
          if (this.busy) {
            F.next = 0.02;
          } else {
            this.busy = true;
            this.think(a, player);
            F.next = 0.35;
          }
        } else if (
          this.trial(
            a,
            { x: o.x, z: o.z, h: o.a },
            0,
            F.k,
            this.solids(o.x, o.z, 5, o, player, true, a),
            1.4,
          ).d < 1.2
        ) {
          F.back = 0;
        }
      }

      F.peek = (F.peek || 0) - dt;
      if (F.peek <= 0) {
        // somebody else is squeezing through here too: look again right before moving on
        F.peek = 0.1;
        if (
          Math.abs(a.v) > 0.15 &&
          this.riders.some(
            (b) =>
              b !== a && b.spec && Math.abs(b.v) > 0.1 && Math.hypot(b.o.x - o.x, b.o.z - o.z) < 7,
          )
        ) {
          const at = { x: o.x, z: o.z, h: o.a };
          const seen = this.solids(o.x, o.z, 5, o, player, true);
          if (F.back > 0) {
            if (this.trial(a, at, 0, F.k, seen, 1.2).d < 0.3) {
              F.back = 0;
            }
          } else {
            F.room = Math.min(F.room, this.trial(a, at, F.off, null, seen, 2.4).d);
          }
        }
      }

      let want = 0;
      let k = 0;
      if (F.back > 0) {
        want = -1.4;
        k = F.k;
        F.back -= Math.abs(a.v) * dt;
        if (F.back <= 0) {
          F.next = 0;
          F.stall = 0;
        }
      } else {
        const left = a.light && !this.green(a) ? a.light - a.s - o.hz : 99;
        const room = Math.min(F.room, left > -0.5 ? left + 0.7 : 99);
        F.room -= Math.max(0, a.v) * dt;
        want = Math.min(
          2.8,
          Math.sqrt(
            2 *
              2 *
              Math.max(
                0,
                room - (F.who && this.riders.some((b) => b.o === F.who && b.free) ? 2.4 : 0.55),
              ),
          ),
        );
        k = this.bend(a, o.x, o.z, o.a, a.s, F.off);
        if (F.room < 1.4) {
          F.stall += dt;
          if (F.way && F.stall > turn + (F.tries || 0) * 2.5) {
            F.back = F.way.d - 0.1;
            F.k = F.way.k;
            F.stall = 0;
            F.next = 0.35;
            F.tries = (F.tries || 0) + 1;
          }
        } else {
          F.stall = Math.max(0, F.stall - dt);
          if (a.s > (F.far || 0) + 4) {
            F.far = a.s;
            F.tries = 0;
          }
        }
      }

      a.v += clamp(want - a.v, -4 * dt, 1.6 * dt);
      if (Math.abs(a.v) < 0.02 && Math.abs(want) < 0.05) {
        a.v = 0;
      }

      a.curve = k;
      const p = { x: o.x, z: o.z, h: o.a };
      this.roll(p, a.v * dt, k, e);
      if (
        a.v &&
        a.stuck < 20 &&
        this.riders.some(
          (b) =>
            b !== a &&
            b.spec &&
            !b.gone &&
            Math.hypot(b.o.x - p.x, b.o.z - p.z) < 5 &&
            overlap({ x: p.x, z: p.z, a: p.h, hx: o.hx, hz: o.hz }, b.o) >
              Math.max(0.12, overlap(o, b.o)),
        )
      ) {
        a.v = 0;
        F.next = Math.min(F.next, 0.1);
        p.x = o.x;
        p.z = o.z;
        p.h = o.a;
      }

      o.x = p.x;
      o.z = p.z;
      o.a = p.h;
      a.s += a.v * dt;
      a.turn += a.v * dt;
      a.trip += Math.max(0, a.v) * dt;
      this.turnOver(a);
      const end = !a.line.closed && a.s > a.line.len - o.hz - 1;
      if (due || end) {
        // back on the line, near enough to follow it again
        const was = { x: o.x, z: o.z, a: o.a };
        this.set(a);
        const d = Math.hypot(was.x - o.x, was.z - o.z);
        const t = wrap(was.a - o.a);
        const side = (was.x - o.x) * Math.cos(o.a) + (was.z - o.z) * Math.sin(o.a);
        a.side = side;
        if ((F.off === 0 && a.v > 0.5 && d < 0.3 && Math.abs(t) < 0.1 && F.room > 5) || end) {
          a.free = null;
          a.rest = { x: was.x - o.x, z: was.z - o.z, a: t };
          a.lx = was.x;
          a.lz = was.z;
        }

        Object.assign(o, was);
      }
    }

    // The front wheels point where the front of the car is going: along the line there, or along
    // the curve of a detour.
    point(a, dt) {
      let want;
      if (a.free) {
        want = Math.atan((a.curve || 0) * a.spec.wheelbase);
      } else {
        const e = a.s + a.o.hz * 0.62;
        const [x, z] = a.line.at(e - 0.5);
        const [u, w] = a.line.at(e + 1.1);
        want = wrap(Math.atan2(u - x, z - w) - a.o.a);
      }

      a.steer =
        (a.steer || 0) +
        clamp(
          (clamp(want, -0.62, 0.62) - (a.steer || 0)) * Math.min(1, dt * 7),
          -1.6 * dt,
          1.6 * dt,
        );
    }

    // The officer swings off the scooter on the street side and goes to work.
    dismount(a) {
      const o = a.o;
      const q = a.who;
      a.off = true;
      a.v = 0;
      o.driven = false;
      Object.assign(q, { x: o.x, z: o.z, face: o.a, state: 'walk', ride: a, mount: 1 });
      q.plan.phase = 'dismount';
      this.people.push(q);
    }

    // Back in the saddle and on to the next stop.
    rideOn(a) {
      const o = a.o;
      const q = a.who;
      const i = this.people.indexOf(q);
      a.off = a.ready = false;
      o.driven = true;
      if (i >= 0) {
        this.people.splice(i, 1);
      }

      q.mount = 0;
      q.state = 'ride';
      q.plan.phase = 'think';
      if (q.plan.place) {
        q.plan.place = null;
      }

      q.stop++;
      const at = { x: o.x, z: o.z, a: o.a };
      a.way = a.duty.stops[q.stop].line;
      a.line = this.lines[a.way];
      a.s = a.line.nearest([o.x, o.z]);
      a.v = 0;
      a.speed = 5.4;
      a.light = 0;
      a.jam = 0;
      this.set(a);
      a.rest = { x: at.x - o.x, z: at.z - o.z, a: wrap(at.a - o.a) };
      a.lx = at.x;
      a.lz = at.z;
      Object.assign(o, at);
    }

    walkTo(p) {
      const [x, z] = p.line.at(p.s);
      const [u, w] = p.line.at(p.s + 0.3 * p.way);
      p.x = x;
      p.z = z;
      const t = Math.atan2(u - x, z - w);
      if (Math.hypot(u - x, w - z) > 0.01) {
        p.face = t;
      }
    }

    step(dt, player, run) {
      this.busy = false;
      this.t += dt;
      const think = this.tick++ % 6 === 0;
      // The lights: once the player is through, or has dawdled, the crossing street and the
      // player's street take turns.
      if (
        run.go &&
        this.since === undefined &&
        (player.p[2] < this.city.def.through || run.time > 14)
      ) {
        this.since = run.time;
      }

      const c = this.since === undefined ? -1 : (run.time - this.since) % 21;
      this.crossGreen = run.go ? c > 1.5 && c < 10.5 : run.wait < run.green - 1.7;
      this.ownGreen = run.go && (c < 0 || c > 12.5);
      for (const a of this.riders) {
        const o = a.o;
        if (a.off) {
          a.gone = !!o.gone;
          if (a.ready && !a.gone) {
            this.rideOn(a);
          } else {
            continue;
          }
        } // parked, its rider is on foot

        if (a.gone) {
          // hit: once the car has come to rest its driver takes a few breaths, then finds the way
          // back
          const b = o.body;
          if (!b) {
            continue;
          }

          if (b.awake) {
            a.daze = 0;
            continue;
          }

          a.daze = (a.daze || 0) + dt;
          if (
            a.daze < a.shock ||
            (o.pose && 1 - 2 * (o.pose.q[0] ** 2 + o.pose.q[2] ** 2) < 0.93)
          ) {
            continue;
          }

          this.city.loose?.drop(o);
          a.gone = false;
          a.daze = 0;
          a.shock = 3.6 + this.rand() * 2.5;
          a.v = 0;
          b.vx = b.vz = b.w = 0;
          this.near(a, 14);
          this.leave(a);
          a.free.next = 0;
        }

        if (
          a.free &&
          o.body?.awake &&
          Math.abs(player.speed) < 0.5 &&
          Math.hypot(o.body.vx, o.body.vz) < 1.6
        ) {
          this.city.loose?.drop(o);
          o.body.awake = false;
          a.v = clamp(a.v, -0.7, 0.7);
          a.free.next = 0;
        } // two bumpers rubbing as they part is no new crash

        if (o.gone || o.body?.awake) {
          a.gone = true;
          this.events.push({ type: 'crash', a });
          if (a.spec) {
            this.yell(a.o, a.driver, this.rand() < 0.5 ? 'angry' : 'shock', 1 + this.rand() * 0.8);
          }

          if (a.who) {
            const k = o.gone;
            const q = a.who;
            const h = o.a;
            Object.assign(q, {
              x: o.x,
              z: o.z,
              face: h,
              state: 'stay',
              vx: Math.sin(h) * a.v,
              vz: -Math.cos(h) * a.v,
            });
            this.people.push(q);
            this.knock(q, k ? [k.vx * 1.2, k.vz * 1.2] : [q.vx, q.vz], Doll.riding(a, this.city));
            if (!q.doll) {
              q.state = 'jump';
              q.leap = 0.42;
              q.jx = q.jz = 0;
              q.fx = q.x;
              q.fz = q.z;
            }
          }

          a.v = 0;
          a.free = null;
          continue;
        }

        if (a.wait) {
          if (!run.go || run.time < a.wait) {
            continue;
          }

          a.wait = 0;
        }

        if (a.free) {
          const x = o.x;
          const z = o.z;
          const h = o.a;
          this.detour(a, dt, player);
          if (o.body) {
            o.body.vx = (o.x - x) / dt;
            o.body.vz = (o.z - z) / dt;
            o.body.w = wrap(o.a - h) / dt;
            this.point(a, dt);
          }

          this.irk(a, dt, player, run, a.free?.room < 1.4 ? a.free.who : null, a.free?.room ?? 9);
          continue;
        }

        if (think) {
          this.ahead(a);
          const g = this.gapAhead(a.line, a.s + o.hz, o.hx, o, player);
          a.gap = Math.min(g.d, this.crossing(a, player));
          a.held = false;
          if (a.light) {
            const left = a.light - a.s - o.hz;
            if (
              left > -0.5 &&
              (!this.green(a) ||
                (!a.own &&
                  left < 5 &&
                  (((a.kept || 0) < 6 && this.full(a, player)) ||
                    ((a.kept || 0) < 30 &&
                      this.riders.some(
                        (b) =>
                          b !== a &&
                          b.free &&
                          b.stuck > 8 &&
                          b.stuck > (a.stuck || 0) &&
                          Math.hypot(b.o.x - o.x, b.o.z - o.z) < 22,
                      )))))
            ) {
              if (this.green(a)) {
                a.kept = (a.kept || 0) + dt * 6;
              }

              if (left + 1.2 < a.gap) {
                a.gap = left + 1.2;
                a.held = true;
              }
            } else if (left < -0.5) {
              a.kept = 0;
            }
          }

          // Stuck behind something that will not move by itself: wait a little, then find a way
          // around it.
          const w = g.who;
          const b = w && this.riders.find((q) => q.o === w);
          const queue = b && !b.gone && (b.line === a.line || b.held);
          const still = w === player ? run.go && Math.abs(player.speed) < 0.6 : !!w;
          a.jam =
            a.v < 0.3 && !a.held && g.d < 4 && still
              ? (a.jam || 0) + dt * 6 * (queue ? 0.25 : 1)
              : 0;
          if (a.jam > 2.6 + a.patience && o.body) {
            this.leave(a);
            continue;
          }

          const [x0, z0] = a.line.at(a.s + 2);
          const [x1, z1] = a.line.at(a.s + 5);
          const [x2, z2] = a.line.at(a.s + 8);
          const k = Math.abs(
            Math.atan2(
              Math.sin(Math.atan2(x2 - x1, z1 - z2) - Math.atan2(x1 - x0, z0 - z1)),
              Math.cos(Math.atan2(x2 - x1, z1 - z2) - Math.atan2(x1 - x0, z0 - z1)),
            ),
          );
          if (a.duty) {
            const left = a.line.len - a.s - o.hz;
            if (!a.who.stop) {
              a.speed = clamp(left / Math.max(1, a.duty.arrive - 1.2 - run.time), 3.5, 8);
            }

            a.gap = Math.min(a.gap, left + 1.35);
            if (left < 0.45 && a.v < 0.25) {
              this.dismount(a);
              continue;
            }
          }

          a.want = Math.min(a.speed / (1 + k * 1.6), Math.sqrt(2 * 2.4 * Math.max(0, a.gap - 1.3)));
          this.irk(
            a,
            dt * 6,
            player,
            run,
            a.held &&
              this.green(a) &&
              Math.hypot(
                player.p[0] - this.city.def.cross[0],
                player.p[2] - this.city.def.cross[1],
              ) < 9
              ? player
              : g.d < 4 || a.v > 2.2
                ? g.who
                : null,
            g.d,
          );
        }

        if (a.v > 1.5) {
          a.stuck = 0;
        }

        a.v += clamp((a.want ?? a.speed) - a.v, -7 * dt, 1.8 * dt);
        if (a.v < 0.02 && (a.want ?? 1) < 0.05) {
          a.v = 0;
        }

        const x = o.x;
        const z = o.z;
        const h = o.a;
        const was = a.s;
        const on = a.line;
        a.s += a.v * dt;
        a.turn += a.v * dt;
        a.trip += a.v * dt;
        this.turnOver(a);
        if (!a.line.closed && !a.duty && a.s > a.line.len - o.hz) {
          // out of sight: come round again when the start is free
          if (this.riders.some((b) => b !== a && !b.gone && b.line === a.line && b.s < 9)) {
            a.s = a.line.len - o.hz;
            a.v = 0;
          } else {
            a.s = o.hz;
            a.v = a.speed;
            a.rest = null;
          }

          this.place(a);
          continue;
        }

        this.place(a);
        if (
          a.v > 0 &&
          o.body &&
          (a.shy || 0) < 4 &&
          this.riders.some(
            (b) =>
              b !== a &&
              b.spec &&
              !b.gone &&
              Math.abs(b.o.x - x) < 5 &&
              Math.abs(b.o.z - z) < 5 &&
              ((now) => now > 0.1 && now > overlap({ ...o, x, z, a: h }, b.o) + 1e-6)(
                overlap(o, b.o),
              ),
          )
        ) {
          if (a.line === on) {
            a.s = was;
          }

          a.v = 0;
          a.shy = (a.shy || 0) + dt;
          o.x = x;
          o.z = z;
          o.a = h;
        } else if (a.v > 1) {
          a.shy = 0;
        } // two lines meet here: not into the side of someone else

        if (o.body) {
          o.body.vx = (o.x - x) / dt;
          o.body.vz = (o.z - z) / dt;
          o.body.w = Math.atan2(Math.sin(o.a - h), Math.cos(o.a - h)) / dt;
          this.point(a, dt);
        }
      }

      this.walk(dt, player, run);
      this.soon = this.soon.filter((q) => {
        if (q.t > this.t) {
          return true;
        }

        if (q.horn) {
          if (!q.horn.gone) {
            this.horn(q.horn, q.style);
          }

          return false;
        }

        this.events.push({
          type: 'yell',
          soft: q.soft || 1,
          on: q.as || (this.people.includes(q.at) ? 'people' : 'drivers'),
          x: q.at.x,
          z: q.at.z,
          look: q.look,
          mood: q.mood,
        });
        return false;
      });
    }

    // Horns and shouts. "who" is what stands in the way, "gap" how far off it is.
    irk(a, dt, player, run, who, gap) {
      a.calm = Math.max(0, (a.calm || 0) - dt);
      const d = Math.hypot(player.p[0] - a.o.x, player.p[2] - a.o.z);
      const slow = Math.abs(a.v) < 0.4;
      if (d > 26 || !run.go) {
        a.irk = 0;
        return;
      }

      if (who === player && a.v > 2.2 && gap < a.v * 0.75 && !a.calm) {
        a.calm = 4;
        this.horn(a, 'long');
        if (this.rand() < 0.35) {
          this.yell(a.o, a.driver, 'angry', 0.5);
        }

        return;
      } // cut off by the player

      if (!slow || !who || (a.held && !this.green(a))) {
        a.irk = Math.max(0, (a.irk || 0) - dt * 2);
        return;
      }

      const mine = who === player && Math.abs(player.speed) < 1.2;
      a.irk = (a.irk || 0) + dt * (mine ? 1 : 0.45);
      a.next ??= 2.2 + this.rand();
      if (a.irk < 1) {
        a.next = 2.2 + this.rand();
      }

      if (a.irk < a.next || a.calm) {
        return;
      }

      const n = a.irk;
      a.next = n + 2 + this.rand() * 2.5;
      a.calm = 1.5;
      this.horn(a, n < 4.5 ? 'tap' : n < 9 ? 'double' : this.rand() < 0.5 ? 'long' : 'double');
      if (n > 6 && this.rand() < 0.6) {
        this.yell(a.o, a.driver, 'angry', 0.7);
      }
    }

    horn(a, style) {
      this.events.push({ type: 'horn', x: a.o.x, z: a.o.z, kind: a.type, style });
    }

    // The player's horn, once for every second it is held. Everybody near looks up. Whoever walks
    // in front of the car hurries, and the nearest few stop to say what they think of it. Drivers
    // answer in their own language: with the horn.
    honk(player) {
      const s = Math.sin(player.heading);
      const c = Math.cos(player.heading);
      const half = player.spec.width / 2;
      const reach = this.city.weather === 'Rain' ? 18 : 24;
      const cross = [];
      const from = (x, z) => {
        const dx = x - player.p[0];
        const dz = z - player.p[2];
        const f = dx * s - dz * c;
        const r = dx * c + dz * s;
        const d = Math.hypot(dx, dz);
        return { f, r, d, far: d * (f > 0 ? 1 : 1.7) + Math.abs(r) * 0.3 };
      };

      for (const p of this.people) {
        if (
          p.rail ||
          p.floor != null ||
          p.doll ||
          p.mount > 0 ||
          p.away ||
          p.state === 'jump' ||
          p.state === 'aside'
        ) {
          continue;
        }

        const at = from(p.x, p.z);
        if (at.d > reach) {
          continue;
        }

        p.heard = 1.6 + this.odd();
        p.notice = Math.min(1.6, (p.notice || 0) + 1.1);
        if (at.f > 0 && at.f < 11 && Math.abs(at.r) < half + 0.8) {
          p.hurry = 2.4;
        }

        if (at.far < 17) {
          cross.push([at.far, p]);
        }
      }

      cross
        .sort((a, b) => a[0] - b[0])
        .slice(0, 3)
        .forEach(([, p], i) => {
          p.vexed = (p.vexed || 0) + 1;
          if (p.ire > 0) {
            p.ire = Math.max(p.ire, 1.6);
            return;
          }

          p.ire = 2.1 + this.odd() * 1.1;
          p.fuse = (p.hurry > 0 ? 1.2 : 0.3) + i * 0.45 + this.odd() * 0.25;
          p.manner = Math.floor(this.odd() * 3);
          p.kept = 0;
          p.shout = !i || this.odd() < 0.4;
        });
      if (this.rally && cross.some(([, p]) => p.rally) && this.rally.t < -1.2) {
        this.rally.t = -1.2;
      } // a horn only makes them louder

      const back = this.riders
        .filter((a) => !a.gone && !a.off && !a.wait && this.t > (a.reply || 0))
        .map((a) => [from(a.o.x, a.o.z), a])
        .filter((q) => q[0].far < 19)
        .sort((a, b) => a[0].far - b[0].far)[0];
      if (back) {
        const a = back[1];
        a.vexed = (a.vexed || 0) + 1;
        a.reply = this.t + 2.5 + this.odd() * 2;
        if (this.odd() < 0.75) {
          this.soon.push({
            t: this.t + 0.7 + this.odd() * 0.6,
            horn: a,
            style: ['tap', 'double', 'long'][Math.min(2, a.vexed - 1)],
          });
        }

        if (this.odd() < 0.5) {
          this.yell(a.o, a.spec ? a.driver : a.who.look, 'angry', 1.1 + this.odd() * 0.6);
        }
      }
    }

    // Tables with a bottle of Prosecco: now and then somebody says the word, all glasses go up and
    // touch, and everyone drinks.
    toasts(dt) {
      for (const b of this.parties) {
        if (
          b.list.some((p) => p.doll || p.state !== 'stay') ||
          b.table?.gone ||
          b.table?.moved ||
          b.table?.body?.awake
        ) {
          for (const p of b.list) {
            p.party = null;
          }

          b.list = [];
          continue;
        }

        const was = b.t;
        const busy = b.list.some((p) => p.ire > 0 || p.mad);
        if (busy && b.t < 0) {
          b.t = Math.min(b.t, -2);
          continue;
        }

        b.t += dt;
        const now = (s) => was < s && b.t >= s;
        if (now(0.25)) {
          const p = b.list[Math.floor(this.odd() * b.list.length)];
          this.soon.push({ t: this.t, at: p, look: p.look, mood: 'toast', soft: 1.5 });
        }

        if (now(1.05)) {
          this.events.push({ type: 'clink', x: b.x, z: b.z, many: b.list.length });
        }

        if (now(1.55)) {
          const p = b.list[b.list.length - 1];
          this.yell(p, p.look, 'merry');
        }

        if (b.t > Doll.TOAST + 0.6) {
          b.t = -9 - this.odd() * 12;
        }
      }

      this.parties = this.parties.filter((b) => b.list.length);
    }

    // A rally: some stand, some walk round in a ring. They have their places and go back to them.
    // They have dice of their own: whoever used odd() here would send everybody else in town
    // another way.
    dice() {
      return (this.throws = ((this.throws || 1931) * 16807) % 2147483647) / 2147483647;
    }

    gather(def) {
      const person = (q) => ({
        clock: this.dice() * 9,
        size: SIZE_OF[q.look % 10],
        quick: 0.85 + this.dice() * 0.3,
        wits: 0.5 + this.dice() * 1.1,
        jump: 0,
        pace: 0,
        phase: this.dice() * 6,
        notice: 0,
        saw: false,
        react: 0,
        rest: 0,
        way: 1,
        speed: 0.62,
        rate: 0,
        pump: 0,
        rally: true,
        ...q,
      });
      const all = (this.rally = { t: -3, song: def.songs[0], list: [] });
      for (const q of def.stand) {
        all.list.push(person({ ...q, state: 'stay', post: [q.x, q.z, q.face] }));
      }

      const ring = new Line(def.ring);
      def.walk.forEach((q, i) => {
        const p = person({
          ...q,
          line: ring,
          ring,
          s: (ring.len * i) / def.walk.length,
          state: 'walk',
        });
        this.walkTo(p);
        all.list.push(p);
      });
      this.people.push(...all.list);
      all.songs = def.songs;
    }

    // One calls the first word through the megaphone, everybody answers with the second.
    chant(dt) {
      const r = this.rally;
      const ROUND = 1.9;
      const ANSWER = 0.85;
      const able = r.list.filter((p) => !p.doll && (p.state === 'stay' || p.state === 'walk'));
      const lead = able.find((p) => p.holds.kind === 'horn');
      const was = r.t;
      r.t += dt;
      if (able.length < 5) {
        r.t = Math.min(r.t, -4);
      }

      const on = r.t >= 0;
      const n = Math.floor(r.t / ROUND);
      const q = r.t - n * ROUND;
      const first = was < 0 || Math.floor(was / ROUND) < n;
      if (on && was < 0) {
        r.song = r.songs[Math.floor(this.dice() * r.songs.length)];
      }

      if (on && r.t < ROUND * r.song.times) {
        const [x, z] = [r.list[0].x, r.list[0].z];
        if (first && lead) {
          this.events.push({
            type: 'chant',
            word: r.song.call,
            x: lead.x,
            z: lead.z,
            look: lead.look,
          });
        }

        if (q >= ANSWER && q - dt < ANSWER) {
          this.events.push({ type: 'chant', word: r.song.answer, x, z, many: able.length });
        }
      } else if (on) {
        r.t = -9 - this.dice() * 9;
      }

      for (const p of r.list) {
        const late = Math.abs(Math.sin((p.phase0 ??= this.dice() * 9))) * 0.12;
        const mine = p === lead && p.holds.kind === 'horn';
        const a = r.t < 0 ? -1 : q - late - (mine ? 0 : ANSWER);
        const to = a > 0 && a < 0.7 ? Math.sin((a / 0.7) * Math.PI) : 0;
        p.pump += (to - p.pump) * Math.min(1, dt * 14);
        if (p.holds.kind === 'horn') {
          p.speaks = clamp((p.speaks || 0) + (r.t > -0.6 && mine ? dt * 2.2 : -dt * 1.6), 0, 1);
        }
      }
    }

    // Upset by the horn: stop, face the car, let the hands speak. True while nothing else is on
    // their mind. "mad" is how far the arms are up.
    vent(p, dt, player) {
      p.heard = Math.max(0, (p.heard || 0) - dt);
      p.hurry = Math.max(0, (p.hurry || 0) - dt);
      if (!(p.ire > 0) && !p.mad) {
        return false;
      }

      if (p.fuse > 0) {
        p.fuse -= dt;
        return false;
      }

      if (!p.mad && p.pace > 0.2 && p.kept < 3.5 && this.errands.town.isRoad(p.x, p.z)) {
        p.kept += dt;
        return false;
      } // off the road first

      const a = p.plan;
      const busy =
        p.act === 'trowel' ||
        p.act === 'dig' ||
        p.act === 'lean' ||
        p.act === 'write' ||
        p.act === 'place';
      const sits = p.pose === 'sit';
      const still = p.state === 'stay';
      const free =
        still ||
        (p.state === 'walk' &&
          (!a || a.phase !== 'do' || ['window', 'fountain', 'beat'].includes(a.place?.type)));
      if (busy || (!sits && !free) || (sits && !still && a?.k !== 2)) {
        p.ire = p.mad = 0;
        return false;
      }

      if (p.shout) {
        p.shout = false;
        this.soon.push({
          t: this.t + 0.15,
          at: p,
          look: p.look,
          mood: 'angry',
          as: 'drivers',
          soft: p.vexed > 2 ? 1 : 0.7,
        });
      }

      p.ire -= dt;
      p.mad = clamp((p.mad || 0) + (p.ire > 0.3 ? dt * 4.5 : -dt * 3), 0, 1);
      if (p.ire <= 0 && !p.mad) {
        p.ire = 0;
        return false;
      }

      if (sits) {
        return false;
      }

      if (still && p.faced === undefined) {
        p.faced = p.face;
      }

      const want =
        p.ire > 0.3 || !still ? Math.atan2(player.p[0] - p.x, p.z - player.p[2]) : p.faced;
      p.rate ??= 0;
      this.errands.turn(p, want, dt, 5);
      p.pace = Math.max(0, p.pace - 3.2 * dt);
      p.step =
        (p.step || 0) +
        (Math.max(p.pace, Math.min(0.42, Math.abs(p.rate) * 0.2)) - (p.step || 0)) *
          Math.min(1, dt * 10);
      p.phase += (p.step * dt * 2 * Math.PI) / Doll.stride(p.step, p.size);
      p.vx = Math.sin(p.face) * p.pace;
      p.vz = -Math.cos(p.face) * p.pace;
      const x = p.x + p.vx * dt;
      const z = p.z + p.vz * dt;
      if (!this.city.inside(x + p.vx * 0.12, z + p.vz * 0.12)) {
        p.x = x;
        p.z = z;
      }

      return true;
    }

    yell(at, look, mood, wait = 0) {
      this.soon.push({ t: this.t + wait, at, look, mood });
    }

    // Something banged at [x, z]: whoever stands close and is on their feet may gasp.
    gasp(x, z, speed) {
      if (speed < 1.2 || this.t < (this.hush || 0)) {
        return;
      }

      const p = this.people
        .filter((q) => !q.doll && Math.hypot(q.x - x, q.z - z) < 15)
        .sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0];
      if (p && this.odd() < 0.75) {
        this.hush = this.t + 5;
        this.yell(p, p.look, 'shock', 0.3 + this.odd() * 0.35);
      }
    }

    odd() {
      return (this.luck = ((this.luck || 4711) * 16807) % 2147483647) / 2147483647;
    } // chance that does not disturb what the traffic does

    green(a) {
      return a.own ? this.ownGreen : this.crossGreen;
    }

    // Is the far side of the crossing taken? Then wait at the line instead of blocking it.
    full(a, player) {
      const spots = [9, 11, 13].map((d) => a.line.at(a.light + d));
      return this.solids(...spots[1], 4, a.o, player).some((q) => {
        const b = this.riders.find((r) => r.o === q[3]);
        return (
          !(b && !b.gone && b.v > 1) &&
          spots.some(([x, z]) => Math.hypot(x - q[0], z - q[1]) < q[2] + a.o.hx)
        );
      });
    }

    // Hit by something that moves at [vx, vz].
    knock(p, push, pose) {
      if (!p.struck) {
        p.struck = true;
        this.struck++;
        if (!p.scared) {
          p.scared = true;
          this.scared++;
        }
      }

      if (p.doll) {
        p.doll.fall(push);
      } else if (this.city.loose) {
        p.doll = this.city.loose.knock(p, pose || Doll.standing(p, this.city), push, this.rand);
      }

      const by = this.people
        .filter((q) => q !== p && !q.doll && Math.hypot(q.x - p.x, q.z - p.z) < 16)
        .sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
      if (by) {
        this.yell(by, by.look, 'shock', 0.5 + this.rand() * 0.4);
      }

      this.events.push({ type: 'struck', p, speed: Math.hypot(...push) });
    }

    // Back on their feet: on to where they were going, slower than before.
    resume(p) {
      p.vx = p.vz = 0;
      if (p.rally) {
        // back to the others
        const s = p.ring ? p.ring.nearest([p.x, p.z]) : 0;
        const to = p.ring ? p.ring.at(s) : p.post;
        p.pose = '';
        p.state = 'walk';
        p.pace = 0;
        p.s = 0;
        p.line = new Line([
          [p.x, p.z],
          [to[0] + 0.001, to[1]],
        ]);
        p.back = s;
        if (p.line.len < 0.25) {
          this.rejoin(p);
        }

        return;
      }

      if (p.plan) {
        this.errands.again(p);
        return;
      }

      if (!p.line) {
        p.state = 'stay';
        p.pose = '';
        return;
      }

      p.line = new Line([[p.x, p.z], ...(p.way > 0 ? p.line.p.slice(-1) : p.line.p.slice(0, 1))]);
      p.s = 0;
      p.way = 1;
      p.once = true;
      p.state = p.line.len > 0.3 ? 'walk' : 'stay';
    }

    rejoin(p) {
      if (p.ring) {
        p.line = p.ring;
        p.s = p.back;
        p.state = 'walk';
      } else {
        p.line = null;
        p.state = 'stay';
        p.pace = p.step = 0;
        p.faced = p.post[2];
      }

      p.back = undefined;
    }

    // Do they know the car is coming? Eyes catch it in front and, more slowly, at the edge of view;
    // behind their back only the sound of a close car helps. "notice" fills up to 1, then they turn
    // their head and need a moment to act.
    notice(p, dt, player, dx, dz) {
      const d = Math.hypot(dx, dz);
      const v = Math.abs(player.speed);
      if (p.look1 === undefined) {
        p.look1 = 0;
      }

      p.look1 -= dt;
      if (p.look1 <= 0) {
        p.look1 = 0.06;
        let rate = 0;
        const sight = { Fog: 15, Snow: 24, Rain: 28 }[this.city.weather] || 38;
        if (d < sight && v > 0.5) {
          const front = (-dx * Math.sin(p.face) + dz * Math.cos(p.face)) / (d || 1);
          let open = true;
          for (const t of [0.25, 0.5, 0.75]) {
            if (this.city.inside(p.x - dx * t, p.z - dz * t)) {
              open = false;
            }
          }

          if (open) {
            rate +=
              (front > 0.5 ? 3.4 : front > -0.12 ? 1.5 : 0) *
              clamp(v / 4, 0.5, 1.3) *
              (1 - (0.6 * d) / sight);
          }

          const loud =
            (player.spec.engine.electric ? 0.1 : 0.3 + 0.5 * player.throttle) +
            Math.min(0.6, v * 0.03) +
            (player.wheels.some((w) => w.slip > 2 && w.N > 200) ? 0.6 : 0);
          const far = (5 + 11 * loud) * (this.city.weather === 'Rain' ? 0.65 : 1);
          if (d < far) {
            rate += 4 * p.wits * (1 - d / far);
          }
        }

        p.notice = rate
          ? Math.min(1.6, (p.notice || 0) + rate * 0.06)
          : Math.max(0, (p.notice || 0) - 0.03);
      }

      if (!p.saw && p.notice >= 1) {
        p.saw = true;
        const behind = -dx * Math.sin(p.face) + dz * Math.cos(p.face) < 0;
        p.react =
          (0.14 + this.rand() * 0.2 + (behind ? 0.18 : 0) + (p.pose === 'sit' ? 0.35 : 0)) /
          p.quick;
      } else if (p.saw && p.notice < 0.4) {
        p.saw = false;
      }

      if (p.react > 0) {
        p.react -= dt;
      }

      const rel =
        (p.saw && v > 0.5 && d < 16) || p.heard > 0
          ? clamp(-wrap(Math.atan2(-dx, dz) - p.face), -1.15, 1.15)
          : 0;
      p.glance = (p.glance || 0) + (rel - (p.glance || 0)) * Math.min(1, dt * 8);
    }

    walk(dt, player, run) {
      const s = player.spec;
      const h = player.heading;
      const sn = Math.sin(h);
      const cs = Math.cos(h);
      const v = player.speed;
      const half = s.width / 2;
      const mid = s.centre || 0;
      this.errands.tick(player);
      this.toasts(dt);
      if (this.rally) {
        this.chant(dt);
      }

      this.rail?.step(dt, player);
      this.comings?.step(dt, player);
      const rolling = this.city.loose ? this.city.obstacles.filter((o) => o.body?.awake) : [];
      for (const p of this.people) {
        if (p.rail) {
          continue;
        } // on the platform, see railway.js

        if (p.floor != null) {
          p.clock += dt;
          p.glance = 0;
          if (p.plan) {
            this.errands.step(p, dt, player);
          }

          continue;
        } // indoors, or up on a scaffold

        const dx = p.x - player.p[0] + sn * mid;
        const dz = p.z - player.p[2] - cs * mid;
        const ahead = dx * sn - dz * cs;
        const side = dx * cs + dz * sn;
        const dir = Math.sign(v) || 1;
        const front = ahead * dir - s.length / 2;
        p.clock += dt;
        const upright = !p.doll || (p.doll.phase === 'rise' && p.doll.k > 2);
        const pace = Math.hypot(player.v[0], player.v[2]);
        if (p.mount > 0) {
          this.errands.step(p, dt, player);
          continue;
        }

        if (
          upright &&
          this.city.loose &&
          pace > 1.4 &&
          !(p.safe > 0) &&
          front < 0.16 &&
          front > -s.length - 0.16 &&
          Math.abs(side) < half + 0.14
        ) {
          // did not get away in time
          const k = (70 / (s.mass + 70)) * 0.8;
          this.knock(p, [player.v[0], player.v[2]]);
          player.v[0] *= 1 - k;
          player.v[2] *= 1 - k;
          player.w[0] += cs * pace * 0.02 * dir;
          player.w[2] += sn * pace * 0.02 * dir;
          p.safe = 1;
        }

        if (upright) {
          for (const o of rolling) {
            if (
              o.body?.awake &&
              !(p.safe > 0) &&
              Math.abs(o.x - p.x) < 3 &&
              Math.abs(o.z - p.z) < 3 &&
              Math.hypot(o.body.vx, o.body.vz) > 1.4
            ) {
              const a = Math.sin(o.a);
              const c = Math.cos(o.a);
              const x = p.x - o.x;
              const z = p.z - o.z;
              if (Math.abs(x * c + z * a) < o.hx + 0.15 && Math.abs(x * a - z * c) < o.hz + 0.15) {
                this.knock(p, [o.body.vx, o.body.vz]);
                p.safe = 1;
              }
            }
          }
        } // a car that was pushed into them

        p.safe = Math.max(0, (p.safe || 0) - dt);
        if (p.doll) {
          const d = p.doll;
          d.step(dt, player);
          p.x = d.pose.root[0];
          p.z = d.pose.root[2];
          p.state = 'down';
          p.pace = 0;
          if (d.phase === 'done') {
            d.free();
            p.doll = null;
            p.sore = 1;
            p.phase = 0;
            this.resume(p);
          }

          continue;
        }

        this.notice(p, dt, player, dx, dz);
        const fast = Math.abs(v);
        const sure = !this.city.loose;
        const inWay = fast > 0.7 && front > -s.length && Math.abs(side) < half + 0.32;
        const left = Math.max(0, front) / Math.max(0.1, fast); // seconds until the bumper is here
        const out = (extra) => {
          const room = (q) => {
            const d = half + extra - Math.abs(side) * Math.sign(q * side || 1);
            const x = p.x + cs * q * d;
            const z = p.z + sn * q * d;
            return this.city.inside(x, z) ? 0 : d;
          };

          let q = side >= 0 ? 1 : -1;
          let d = room(q);
          if (!d) {
            q = -q;
            d = room(q);
          }

          if (!d) {
            q = -q;
            d = Math.max(0, half + 0.3 - Math.abs(side));
          }

          return [q, d];
        };

        if (
          sure
            ? inWay && p.state !== 'jump' && front < fast * 0.5 + 0.3
            : inWay && p.state !== 'jump' && p.saw && p.react <= 0 && left < 2.6
        ) {
          const [q, d] = out(sure ? 1.15 : 0.75);
          const need = d / (3.1 * p.quick) + 0.25;
          if (!sure && left > need + 0.75) {
            if (p.state !== 'aside') {
              p.state = 'aside';
              p.pose = '';
              p.idle = 0;
              if (this.rand() < 0.5) {
                this.yell(p, p.look, 'slow', 0.5);
              }
            }

            p.way1 = [cs * q, sn * q];
          } // time enough: a few quick steps
          else {
            // a leap, as far as legs can carry in one go. Too late, and the car catches them in the
            // air
            p.state = 'jump';
            p.pose = '';
            p.jump = 0;
            p.leap = sure ? 0.42 : 0.12 + d / (3.1 * p.quick);
            p.jx = cs * q * d;
            p.jz = sn * q * d;
            p.fx = p.x;
            p.fz = p.z;
            p.vx = p.jx / p.leap;
            p.vz = p.jz / p.leap;
            p.face = Math.atan2(-p.jx, p.jz);
            if (!p.scared) {
              p.scared = true;
              this.scared++;
              this.events.push({ type: 'scare', p });
              if (!sure && this.rand() < 0.8) {
                this.yell(p, p.look, 'warn', 0.25);
              }
            }
          }
        }

        {
          const by = Math.hypot(
            Math.max(0, Math.abs(side) - half),
            Math.max(0, Math.abs(ahead) - s.length / 2),
          ); // too fast or too close past people
          p.told = Math.max(0, (p.told || 0) - dt);
          if (
            !p.told &&
            !inWay &&
            p.state !== 'jump' &&
            ((fast > 9 && by < 3.5) || (fast > 3 && by < 0.9))
          ) {
            p.told = 9;
            if (this.odd() < 0.65) {
              this.yell(p, p.look, 'near', 0.12 + this.odd() * 0.25);
            }
          }
        }

        if (p.state === 'jump') {
          p.jump += dt;
          const t = Math.min(1, p.jump / p.leap);
          const u = sure ? t : Math.max(0, (t - 0.15) / 0.85);
          p.x = p.fx + p.jx * u;
          p.z = p.fz + p.jz * u;
          p.pace = 0;
          if (t === 1) {
            p.vx = p.vz = 0;
            if (!sure) {
              p.face += wrap(Math.atan2(-dx, dz) - p.face) * Math.min(1, dt * 3);
            }
          }

          if (p.jump > 3.4) {
            this.resume(p);
          }

          continue;
        }

        if (p.state === 'aside') {
          // hurry out of the way, then watch the car go by
          const clear = Math.abs(side) > half + 0.62 || !inWay;
          const [ux, uz] = p.way1;
          const go = !clear && !this.city.inside(p.x + ux * 0.35, p.z + uz * 0.35);
          p.pace = go ? 2.3 * p.quick : 0;
          p.x += ux * p.pace * dt;
          p.z += uz * p.pace * dt;
          p.step = p.pace;
          p.phase += (p.pace * dt * 2 * Math.PI) / Doll.stride(p.pace, p.size);
          p.face +=
            wrap((go ? Math.atan2(ux, -uz) : Math.atan2(-dx, dz)) - p.face) *
            Math.min(1, dt * (go ? 9 : 3));
          p.idle = go ? 0 : p.idle + dt;
          if (p.idle > (fast > 0.7 && front > -s.length ? 3 : 1.1)) {
            if (this.odd() < 0.4) {
              this.yell(p, p.look, 'relief', 0.1);
            }

            this.resume(p);
          }

          continue;
        }

        if (this.vent(p, dt, player)) {
          continue;
        }

        if (p.faced !== undefined && p.state === 'stay') {
          if (this.errands.turn(p, p.faced, dt, 2.5) < 0.03) {
            p.faced = undefined;
          }

          continue;
        }

        if (p.state === 'stay') {
          continue;
        }

        if (p.plan && p.state !== 'wait') {
          this.errands.step(p, dt, player);
          continue;
        }

        if (p.state === 'wait') {
          const w = p.when;
          if (run.go && Math.hypot(player.p[0] - w[0], player.p[2] - w[1]) < w[2]) {
            p.state = 'walk';
          }

          if (p.plan || p.state === 'wait') {
            continue;
          }
        }

        if (p.rest > 0) {
          p.rest -= dt;
          p.pace = 0;
          continue;
        }

        const seen =
          // do not stroll into a car
          (sure || p.saw) && !p.once && front > 0 && front < 2.5 && Math.abs(side) < half + 0.5;
        // In the ring of a rally they keep their distance.
        if (p.sore) {
          p.sore = Math.max(0, p.sore - dt * 0.05);
        }

        p.pace = seen ? 0 : p.speed * (1 - 0.45 * (p.sore || 0));
        if (
          p.ring &&
          p.line === p.ring &&
          this.rally.list.some(
            (q) => q !== p && q.line === p.ring && (q.s - p.s + p.ring.len) % p.ring.len < 1.9,
          )
        ) {
          p.pace *= 0.45;
        }

        p.s += p.pace * p.way * dt;
        p.step = p.pace;
        p.phase += (p.pace * dt * 2 * Math.PI) / Doll.stride(p.pace, p.size);
        if (p.rally) {
          if (p.back !== undefined && p.s >= p.line.len) {
            this.rejoin(p);
            continue;
          }

          const f = p.face;
          this.walkTo(p);
          p.face = f + wrap(p.face - f) * Math.min(1, dt * 4);
          continue;
        }

        if (p.s >= p.line.len || p.s <= 0) {
          p.s = clamp(p.s, 0, p.line.len);
          if (p.once) {
            p.state = 'stay';
            p.pace = 0;
          } else {
            p.way = -p.way;
            p.rest = 1 + this.rand() * 3;
          }
        }

        this.walkTo(p);
      }
    }
  }
  root.Traffic = { Traffic, Line };
})(typeof module === 'undefined' ? window : module.exports);
