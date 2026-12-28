// Who comes home and who goes out. Now and then somebody walks up to a house door near the player,
// opens it, goes in and shuts it behind them; or a door opens, somebody steps out, and goes to a
// shop nearby and home again. Whoever is indoors for good is taken out of the town until they are
// needed again. How they walk and use doors is in errands.js. No graphics here.
(function (root) {
  'use strict';
  const FIRST = [9, 7];
  const NEXT = [26, 26];
  // seconds until the first one and between two: at least, and up to so much more
  const LOOKS = [3, 6, 0, 8];

  class Comings {
    constructor(traffic) {
      this.traffic = traffic;
      let luck = 90173;
      const dice = (this.dice = () => (luck = (luck * 16807) % 2147483647) / 2147483647);
      this.wait = FIRST[0] + dice() * FIRST[1];
      this.now = null;
      this.seen = 0;
      this.last = [];
      this.pool = LOOKS.map((look, i) =>
        traffic.person(
          {
            look,
            guest: this,
            state: 'stay',
            away: true,
            floor: 0,
            x: 0,
            z: 0,
            face: 0,
            line: null,
            s: 0,
            way: 1,
            rest: 0,
            phase: i,
            speed: 1.25 + dice() * 0.2,
          },
          dice,
        ),
      );
      traffic.people.push(...this.pool);
    }

    // Nothing but air between two spots?
    clear(a, b) {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const n = Math.ceil(l / 0.6);
      for (let i = 1; i < n; i++) {
        if (
          this.traffic.city.inside(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n)
        ) {
          return false;
        }
      }

      return true;
    }

    // How a door lies for the player: how far, how much ahead, and whether it is in sight.
    view(q, c) {
      const x = q.x + q.n[0] * 0.7;
      const z = q.z + q.n[1] * 0.7;
      const dx = x - c.p[0];
      const dz = z - c.p[2];
      const d = Math.hypot(dx, dz);
      const ahead = (dx * Math.sin(c.heading) - dz * Math.cos(c.heading)) / (d || 1);
      return {
        d,
        ahead,
        faces: -(dx * q.n[0] + dz * q.n[1]) / (d || 1),
        open: d < 75 && this.clear([c.p[0], c.p[2]], [x, z]),
      };
    }

    // Would the player see somebody turn up here out of nowhere?
    noticed(x, z, c) {
      const s = Math.sin(c.heading);
      const k = Math.cos(c.heading);
      const d = Math.hypot(x - c.p[0], z - c.p[2]);
      return (
        d < 12 ||
        (d < 90 && [0, 7].some((b) => this.clear([c.p[0] - s * b, c.p[2] + k * b], [x, z])))
      );
    }

    retire(p) {
      const q = p.plan?.place;
      if (q) {
        q.by = null;
      }

      p.plan = null;
      p.state = 'stay';
      p.act = p.bag = p.pose = '';
      p.sit = p.pace = p.step = 0;
      p.away = true;
      p.floor = 0;
      if (this.now?.p === p) {
        this.now = null;
      }
    }

    // The next thing somebody who came out wants: first a shop that is open, then home, to
    // whichever door is near.
    next(p) {
      const E = this.traffic.errands;
      const list = E.places
        .filter(
          (q) =>
            !q.by &&
            !q.local &&
            q !== p.from &&
            q.type === (p.stage ? 'home' : 'shop') &&
            Math.hypot(q.x - p.x, q.z - p.z) > 7 &&
            Math.hypot(q.x - p.x, q.z - p.z) < 110,
        )
        .map((q) => [q, Math.hypot(q.x - p.x, q.z - p.z) * (0.6 + 0.8 * this.dice())])
        .sort((a, b) => a[1] - b[1]);
      p.stage = 1;
      return list[0]?.[0] || null;
    }

    start(c) {
      const E = this.traffic.errands;
      const p = this.pool.find((p) => !p.plan && !p.doll);
      if (!p) {
        return false;
      }

      const homes = [];
      for (const q of E.places) {
        if (q.type !== 'home' || q.by || this.last.includes(q)) {
          continue;
        }

        const d = Math.hypot(q.x - c.p[0], q.z - c.p[2]);
        if (d < 20 || d > 75) {
          continue;
        }

        const v = this.view(q, c);
        if (v.ahead < 0.45 || v.faces < 0.05) {
          continue;
        }

        homes.push([q, (v.open ? 3 : 1) * (1.2 - Math.abs(d - 45) / 60)]);
      }

      if (!homes.length) {
        return false;
      }

      let r = this.dice() * homes.reduce((s, h) => s + h[1], 0);
      const q = homes.find((h) => (r -= h[1]) <= 0)?.[0] || homes[0][0];
      const T = E.town;
      const put = (x, z) => {
        p.x = x;
        p.z = z;
        p.stage = 0;
        p.bag = '';
        p.act = '';
        p.pose = '';
        p.scared = p.struck = p.saw = false;
        p.notice = p.sore = p.pace = p.step = 0;
        p.from = q;
        E.enlist(p);
        p.plan.place = q;
        q.by = p;
      };

      if (this.dice() < 0.5) {
        // coming home: from a spot nobody looks at
        let from = null;
        for (let i = 0; i < 40 && !from; i++) {
          const a = this.dice() * 6.283;
          const l = 8 + this.dice() * 18;
          const k = T.near(q.x + q.n[0] + Math.sin(a) * l, q.z + q.n[1] - Math.cos(a) * l, 1);
          if (k < 0) {
            continue;
          }

          const [x, z] = T.at(k);
          if (!T.isRoad(x, z) && !this.noticed(x, z, c)) {
            from = [x, z];
          }
        }

        if (from) {
          put(...from);
          p.floor = null;
          p.away = false;
          p.face = Math.atan2(q.x - from[0], from[1] - q.z);
          p.bag = ['bag', 'bread', '', 'bag'][Math.floor(this.dice() * 4)];
          p.plan.phase = 'plan';
          p.plan.t = 0;
          this.now = { p, q, kind: 'in', t: 0 };
          return true;
        }
      }

      put(q.x - q.n[0] * 0.8, q.z - q.n[1] * 0.8);
      p.floor = q.floor;
      p.away = true;
      p.face = Math.atan2(q.n[0], -q.n[1]);
      Object.assign(p.plan, { phase: 'do', k: 5, t: 0, hold: true });
      this.now = { p, q, kind: 'out', t: 0 };
      return true;
    }

    // They wait for the player to come close, but not for ever: "hold" stops them inside the door,
    // or in front of it looking for the key.
    step(dt, c) {
      if (!c) {
        return;
      }

      const n = this.now;
      if (!n) {
        if ((this.wait -= dt) > 0) {
          return;
        }

        if (!this.start(c)) {
          this.wait = 1;
        }
      } else {
        n.t += dt;
        const { p, q } = n;
        const a = p.plan;
        if (!a || a.place !== q) {
          this.now = null;
          return;
        }

        const v = this.view(q, c);
        const near = v.open && v.d < 34 && v.ahead > 0.3 && (v.d < 26 || Math.abs(c.speed) < 3);
        if (n.kind === 'in' && a.phase === 'do' && a.k === 0 && a.t < 0.1) {
          a.hold = true;
        }

        if (a.hold && (near || (n.kind === 'in' && a.t > 15))) {
          a.hold = false;
          a.t = 0;
          this.last = [q, ...this.last].slice(0, 12);
          if (near) {
            this.seen++;
          }

          this.now = null;
          this.wait = near ? NEXT[0] + this.dice() * NEXT[1] : 4;
        } else if (n.kind === 'out' && (n.t > 22 || v.d > 85 || (v.ahead < -0.2 && v.d > 12))) {
          this.retire(p);
          this.wait = 0.5;
        } else if (n.kind === 'in' && n.t > 60) {
          this.now = null;
          this.wait = 1;
        }
      }

      for (const p of this.pool) {
        if (
          p.plan &&
          !p.away &&
          !p.doll &&
          p.floor == null &&
          this.now?.p !== p &&
          Math.hypot(p.x - c.p[0], p.z - c.p[2]) > 170
        ) {
          this.retire(p);
        }
      }
    }
  }
  root.Comings = { Comings };
})(typeof module === 'undefined' ? window : module.exports);
