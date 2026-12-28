// The timetable of the little station: a railcar stands at the platform, people get in when
// somebody comes by to see it, the guard whistles, it leaves; after a while it is back, some get
// out, and the next ones are waiting. No graphics here (see station.js). Places are (s, o): metres
// along the station's front from its middle, and out from it towards the square. The platform is
// behind the front, so "o" is below 0.
(function (root) {
  'use strict';
  const Doll = root.Doll || require('./doll.js').Doll;
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const ease = (t) => {
    t = clamp(t, 0, 1);
    return t * t * (3 - 2 * t);
  };

  const PLAN = {
    half: 22,
    // half the width of the square, and where the track goes into the hill on either side
    end: 27.5,
    up: 0.42,
    edge: -8.2,
    track: -9.9,
    rail: -0.12,
    floor: 1.1,
    // the platform's height and edge, the middle of the track, heights of rail and carriage floor,
    // the wall behind
    wall: -12.7,
    stop: 7,
    long: 12.28,
    doors: [-9.3, 9.3],
    // where the railcar stops, half its length, its doors, and the door from the platform into the
    // building
    hall: [-14.2, -4.75],
  };

  function frame(def) {
    const [nx, nz] = def.n;
    const u = [nz, -nx];
    return {
      at: (s, o) => [def.x + u[0] * s + nx * o, def.z + u[1] * s + nz * o],
      face: (s, o) => Math.atan2(u[0] * s + nx * o, -(u[1] * s + nz * o)),
      way: Math.atan2(nx, nz),
    };
  }

  // The strip of platform for the city's sidewalks.
  function platform(def) {
    const { at } = frame(def);
    const S = PLAN.end + 0.5;
    return {
      height: PLAN.up,
      wall: [at(-S, -0.05), at(S, -0.05)],
      kerb: [at(-S, PLAN.edge), at(S, PLAN.edge)],
    };
  }

  const WAITING = [
    // where they wait, which way they look, which door they take
    { s: -4.9, o: -5.6, to: [1, 0.2], look: 1, bag: 'suitcase', door: 0 },
    { s: -3.7, o: -5.4, to: [-1, 0.1], look: 6, act: 'talk', door: 0 },
    { s: -0.6, o: -6.4, to: [0.2, -1], look: 9, door: 0 },
    { s: 1.7, o: -4.1, to: [-0.4, -1], look: 3, bag: 'suitcase', door: 0 },
    { s: 11.6, o: -5.2, to: [1, -0.3], look: 7, bag: 'suitcase', door: 1 },
    { s: 12.7, o: -5.5, to: [-1, 0.3], look: 2, act: 'talk', door: 1 },
    { s: 15.1, o: -6.1, to: [-0.3, -1], look: 4, bag: 'bag', door: 1 },
    { s: 18.8, o: -4.6, to: [-1, -0.6], look: 0, door: 1 },
  ];

  class Railway {
    constructor(traffic, def, Line, size) {
      this.traffic = traffic;
      this.city = traffic.city;
      this.f = frame(def);
      this.Line = Line;
      this.def = def;
      this.y = this.city.smooth(def.x, def.z);
      this.off = 0;
      this.v = 0;
      this.open = 1;
      this.phase = 'stand';
      this.t = 0;
      this.luck = 90217;
      const person = (q) => {
        const [x, z] = this.f.at(q.s, q.o);
        return {
          x,
          z,
          face: this.f.face(...q.to),
          state: 'stay',
          clock: this.dice() * 9,
          phase: this.dice() * 6,
          quick: 1,
          wits: 1,
          jump: 0,
          pace: 0,
          step: 0,
          notice: 0,
          saw: false,
          react: 0,
          rest: 0,
          way: 1,
          rail: true,
          speed: 1.12 + this.dice() * 0.2,
          look: q.look,
          size: size[q.look % 10],
          home: q,
          bag: q.bag,
          act: q.act,
        };
      };

      this.list = WAITING.map(person);
      this.guard = person({ s: 5.4, o: -7.7, to: [-1, 0.35], look: 10 });
      this.guard.size = size[0];
      traffic.people.push(...this.list, this.guard);
    }

    dice() {
      return (this.luck = (this.luck * 16807) % 2147483647) / 2147483647;
    }

    go(p, spots, then) {
      p.line = new this.Line([[p.x, p.z], ...spots.map((q) => this.f.at(...q))]);
      p.s = 0;
      p.state = 'walk';
      p.act = '';
      p.then = then;
      p.away = false;
    }

    door(p) {
      return PLAN.stop + PLAN.doors[p.home.door];
    }

    next(phase) {
      this.phase = phase;
      this.t = 0;
    }

    // Where the engine is, how fast it goes and whether it pulls, for the sound. Nothing while it
    // is away.
    heard() {
      if (this.phase === 'away') {
        return null;
      }

      const [x, z] = this.f.at(
        clamp(PLAN.stop + this.off, -PLAN.end - 12, PLAN.end + 12),
        PLAN.track,
      );
      return { x, z, v: this.v, pull: this.phase === 'leave', gone: this.off + 99 };
    }

    say(type, more) {
      const [x, z] = this.f.at(5.4, -7.3);
      this.traffic.events.push({ type, x, z, ...more });
    }

    step(dt, player) {
      const { at } = this.f;
      const all = this.list;
      const near = Math.hypot(player.p[0] - this.def.x, player.p[2] - this.def.z) < 58;
      const was = this.t;
      this.t += dt;
      const past = (t) => was < t && this.t >= t;
      if (this.phase === 'stand') {
        if (!near) {
          this.t = 0;
        } else if (past(1.2)) {
          this.say('yell', { on: 'people', look: 0, mood: 'depart', soft: 1.8 });
        } else if (this.t > 2.2) {
          this.next('board');
          all.forEach((p) => {
            const q = all
              .filter((o) => o.home.door === p.home.door)
              .sort(
                (a, b) => Math.abs(a.home.s - this.door(a)) - Math.abs(b.home.s - this.door(b)),
              );
            p.late = q.indexOf(p) * 3.1 + this.dice() * 0.7;
          });
        }
      } else if (this.phase === 'board') {
        for (const p of all) {
          if (p.late !== null && this.t > p.late) {
            p.late = null;
            const d = this.door(p);
            this.go(
              p,
              [
                [d + (p.home.s < d ? -0.35 : 0.35), -6.7],
                [d, -7.9],
                [d, -9.5],
              ],
              () => {
                p.away = true;
              },
            );
          }
        }

        if (all.every((p) => p.away)) {
          this.next('shut');
        }
      } else if (this.phase === 'shut') {
        this.open = 1 - ease((this.t - 0.8) / 1.1);
        if (past(2.4)) {
          this.say('whistle');
        }

        if (past(4.2)) {
          this.say('railhorn');
        }

        if (this.t > 5) {
          this.next('leave');
        }
      } else if (this.phase === 'leave') {
        this.v = Math.min(9, this.v + 0.55 * dt);
        this.off += this.v * dt;
        if (this.off > PLAN.end + PLAN.long + 8) {
          this.v = 0;
          this.next('away');
        }
      } else if (this.phase === 'away') {
        if (this.t > 24) {
          this.off = -(PLAN.stop + PLAN.end + PLAN.long + 2);
          this.v = 7.6;
          this.brake = this.v ** 2 / 2 / -this.off;
          this.next('come');
          this.say('railhorn');
        }
      } else if (this.phase === 'come') {
        this.v = Math.max(0.12, this.v - this.brake * dt);
        this.off += this.v * dt;
        if (this.off >= 0) {
          this.off = this.v = 0;
          this.next('open');
          all.forEach((p, i) => {
            p.late = 1.9 + [1, 3, 0, 2, 0, 1, 3, 2][i] * 2.3;
          });
        }
      } else if (this.phase === 'open') {
        this.open = ease((this.t - 0.6) / 1.1); // out, along the platform and through the hall
        for (const p of all) {
          if (p.late !== null && this.t > p.late) {
            p.late = null;
            const d = this.door(p);
            [p.x, p.z] = at(d, -9.4);
            p.face = this.f.face(0, 1);
            const o = -5.5 - (p.home.look % 3) * 0.45;
            this.go(
              p,
              [
                [d, -8.1],
                [d - 0.5, -6.9],
                [d - 2, o],
                [-11.5, o],
                [PLAN.hall[0], -5.9],
                [PLAN.hall[0], PLAN.hall[1] + 0.9],
              ],
              () => {
                p.away = p.in = true;
              },
            );
          }
        }

        if (all.every((p) => p.in)) {
          this.next('fill');
          all.forEach((p, i) => {
            p.in = false;
            p.late = 5 + [4, 5, 0, 7, 2, 3, 6, 1][i] * 2.4;
          });
        }
      } else if (this.phase === 'fill') {
        for (const p of all) {
          if (p.late !== null && this.t > p.late) {
            p.late = null;
            const h = p.home;
            this.go(
              p,
              [
                [PLAN.hall[0], -6.1],
                [-11.5, -6.9],
                [h.s - 0.4, -6.95],
                [h.s, -6.6],
                [h.s, h.o],
              ],
              () => {
                p.state = 'stay';
                p.turn = this.f.face(...h.to);
                p.act = h.act;
                p.in = true;
              },
            );
          }
        }

        if (all.every((p) => p.in && p.turn === undefined)) {
          all.forEach((p) => {
            p.in = false;
          });
          this.next('stand');
        }
      }

      for (const p of [...all, this.guard]) {
        this.walk(p, dt);
      }

      const g = this.guard;
      const to =
        this.phase === 'leave'
          ? this.f.face(clamp(this.off / 9, 0, 1.6), -1 + clamp(this.off / 20, 0, 0.8))
          : this.phase === 'come'
            ? this.f.face(-1, -0.5)
            : this.phase === 'shut' && this.t > 1.8
              ? this.f.face(0.9, -0.5)
              : this.f.face(...g.home.to);
      g.face += clamp(wrap(to - g.face), -dt * 1.6, dt * 1.6);
    }

    walk(p, dt) {
      p.clock += dt;
      if (p.away) {
        return;
      }

      if (p.state === 'walk') {
        const left = p.line.len - p.s;
        const mate = this.list.some(
          (q) =>
            q !== p &&
            !q.away &&
            q.state === 'walk' &&
            q.s >= 0 &&
            ((f) => f > 0.05 && f < 0.8)(
              (q.x - p.x) * Math.sin(p.face) - (q.z - p.z) * Math.cos(p.face),
            ) &&
            Math.hypot(q.x - p.x, q.z - p.z) < 0.85,
        );
        const want = mate ? 0.15 : Math.min(p.speed, 0.35 + left * 1.6);
        p.pace += clamp(want - p.pace, -dt * 3, dt * 1.8);
        p.s = Math.min(p.line.len, p.s + p.pace * dt);
        const [x, z] = p.line.at(p.s);
        const [u, w] = p.line.at(Math.min(p.line.len, p.s + 0.45));
        if (Math.hypot(u - x, w - z) > 0.02) {
          p.face += clamp(wrap(Math.atan2(u - x, z - w) - p.face), -dt * 4.2, dt * 4.2);
        }

        p.x = x;
        p.z = z;
        p.step = p.pace;
        p.phase += (p.pace * dt * 2 * Math.PI) / Doll.stride(p.pace, p.size);
        const o = (x - this.def.x) * this.def.n[0] + (z - this.def.z) * this.def.n[1];
        const k = clamp((-7.75 - o) / 1.3, 0, 1);
        p.floor = k > 0 ? this.y + PLAN.up + (PLAN.floor - PLAN.up) * k : null; // up the steps
        if (p.s >= p.line.len - 0.005) {
          p.pace = p.step = 0;
          p.line = null;
          const f = p.then;
          p.then = null;
          f();
        }
      } else if (p.turn !== undefined) {
        const d = wrap(p.turn - p.face);
        p.face += clamp(d, -dt * 2.4, dt * 2.4);
        if (Math.abs(d) < 0.03) {
          p.turn = undefined;
        }
      }
    }
  }
  root.Railway = { Railway, PLAN, frame, platform };
})(typeof module === 'undefined' ? window : module.exports);
