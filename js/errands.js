// Where people on foot are going, and how they get there. The town is laid out as a walking map:
// sidewalks and house fronts are easy going, carriageways are not, zebra stripes are fine.
// Everybody has errands: buy something and take it home, look into a window, sit down at the café
// or on a bench, drink at the fountain, stop for a chat. No graphics here.
(function (root) {
  'use strict';
  const Doll = root.Doll || require('./doll.js').Doll;
  const C = 0.5;
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const ease = (t) => {
    t = clamp(t, 0, 1);
    return t * t * (3 - 2 * t);
  };

  // ---------- the walking map: what a step costs in each half metre of town. 0 is a wall.
  class Town {
    constructor(city, lines) {
      const def = city.def;
      const [x0, z0, x1, z1] = def.bounds;
      this.x0 = x0;
      this.z0 = z0;
      const W = (this.W = Math.ceil((x1 - x0) / C));
      const H = (this.H = Math.ceil((z1 - z0) / C));
      const n = W * H;
      this.cost = new Uint8Array(n);
      this.road = new Uint8Array(n);
      const wall = (i, j) => (city.inside(x0 + (i * C) / 2, z0 + (j * C) / 2) ? 1 : 0);
      const w2 = W * 2 + 1;
      const fine = new Uint8Array(w2 * (H * 2 + 1));
      for (let j = 0; j <= H * 2; j++) {
        for (let i = 0; i < w2; i++) {
          if (!(i % 2 === 0 && j % 2 === 0)) {
            fine[i + j * w2] = wall(i, j);
          }
        }
      }

      const lane = new Uint8Array(n);
      for (const k in lines) {
        const L = lines[k];
        for (let s = 0; s < L.len; s += 0.4) {
          const [x, z] = L.at(s);
          const a = Math.floor((x - x0) / C);
          const b = Math.floor((z - z0) / C);
          for (let j = b - 2; j <= b + 2; j++) {
            for (let i = a - 2; i <= a + 2; i++) {
              if (
                i >= 0 &&
                j >= 0 &&
                i < W &&
                j < H &&
                Math.hypot(x0 + (i + 0.5) * C - x, z0 + (j + 0.5) * C - z) < 1.2
              ) {
                lane[i + j * W] = 1;
              }
            }
          }
        }
      }

      for (let j = 1; j < H - 1; j++) {
        for (let i = 1; i < W - 1; i++) {
          const a = 2 * i + 1;
          const b = 2 * j + 1;
          if (
            fine[a + b * w2] ||
            fine[a - 1 + b * w2] ||
            fine[a + 1 + b * w2] ||
            fine[a + (b - 1) * w2] ||
            fine[a + (b + 1) * w2]
          ) {
            continue;
          }

          const x = x0 + (i + 0.5) * C;
          const z = z0 + (j + 0.5) * C;
          const walk = city.walkAt(x, z);
          this.cost[i + j * W] = walk
            ? 10
            : city.zone(x, z) === 'asphalt'
              ? 46
              : lane[i + j * W]
                ? 40
                : 13;
          this.road[i + j * W] =
            !walk && (lane[i + j * W] || city.zone(x, z) === 'asphalt') ? 1 : 0;
        }
      }

      for (const b of def.blocks) {
        for (const [x, z] of b) {
          if (x > x0 && z > z0 && x < x1 && z < z1) {
            this.cost[this.cell(x, z)] = 0;
          }
        }
      } // the tip of a corner can hide between the points looked at

      for (const q of def.zebras || []) {
        for (let j = 0; j < H; j++) {
          for (let i = 0; i < W; i++) {
            const X = x0 + (i + 0.5) * C - q.x;
            const Z = z0 + (j + 0.5) * C - q.z;
            const c = Math.cos(q.a || 0);
            const s = Math.sin(q.a || 0);
            if (
              Math.abs(X * c + Z * s) < q.hx &&
              Math.abs(X * s - Z * c) < q.hz &&
              this.cost[i + j * W] > 14
            ) {
              this.cost[i + j * W] = 14;
            }
          }
        }
      }

      for (let j = 1; j < H - 1; j++) {
        for (let i = 1; i < W - 1; i++) {
          const k = i + j * W;
          if (
            this.cost[k] &&
            (!this.cost[k - 1] || !this.cost[k + 1] || !this.cost[k - W] || !this.cost[k + W])
          ) {
            this.cost[k] += 3;
          }
        }
      } // half a step away from the wall

      this.g = new Float32Array(n);
      this.from = new Int32Array(n);
      this.seen = new Uint32Array(n);
      this.done = new Uint32Array(n);
      this.taken = new Uint32Array(n);
      this.round = 1;
    }

    cell(x, z) {
      return (
        clamp(Math.floor((x - this.x0) / C), 0, this.W - 1) +
        clamp(Math.floor((z - this.z0) / C), 0, this.H - 1) * this.W
      );
    }

    free(x, z) {
      return this.cost[this.cell(x, z)] > 0;
    }

    isRoad(x, z) {
      return this.road[this.cell(x, z)] === 1;
    }

    at(k) {
      return [this.x0 + ((k % this.W) + 0.5) * C, this.z0 + (Math.floor(k / this.W) + 0.5) * C];
    }

    open(k) {
      return this.cost[k] && this.taken[k] !== this.round;
    }

    near(x, z, reach = 5) {
      let k = this.cell(x, z);
      if (this.open(k)) {
        return k;
      }

      let best = 1e9;
      let at = -1;
      const R = Math.ceil(reach / C);
      for (let j = -R; j <= R; j++) {
        for (let i = -R; i <= R; i++) {
          const q = this.cell(x + i * C, z + j * C);
          if (!this.open(q)) {
            continue;
          }

          const [a, b] = this.at(q);
          const d = Math.hypot(a - x, b - z) + this.road[q] * 0.8;
          if (d < best) {
            best = d;
            at = q;
          }
        }
      }

      return at;
    }

    // The nearest spot with no wall right beside it.
    roomy(x, z) {
      let best = 1e9;
      let at = -1;
      const R = 4;
      for (let j = -R; j <= R; j++) {
        for (let i = -R; i <= R; i++) {
          const q = this.cell(x + i * C, z + j * C);
          if (
            ![0, 1, -1, this.W, -this.W, this.W + 1, this.W - 1, 1 - this.W, -this.W - 1].every(
              (d) => this.cost[q + d],
            )
          ) {
            continue;
          }

          const [a, b] = this.at(q);
          const d = Math.hypot(a - x, b - z);
          if (d < best) {
            best = d;
            at = q;
          }
        }
      }

      return at < 0 ? this.near(x, z, 1.5) : at;
    }

    // Finds the way a little at a time: call the iterator until it is done. "solid" lists what
    // stands around now: [x, z, reach].
    *find(from, to, solid) {
      const { W, H, cost, g, seen, done, taken } = this;
      const round = ++this.round;
      for (const [x, z, r] of solid) {
        const R = Math.ceil(r / C);
        for (let j = -R; j <= R; j++) {
          for (let i = -R; i <= R; i++) {
            const k = this.cell(x + i * C, z + j * C);
            const [a, b] = this.at(k);
            if (Math.hypot(a - x, b - z) < r) {
              taken[k] = round;
            }
          }
        }
      }

      const s = this.near(...from, 3);
      const e = this.near(...to, 3);
      if (s < 0 || e < 0) {
        return null;
      }

      const ex = e % W;
      const ez = Math.floor(e / W);
      const guess = (k) => {
        const a = Math.abs((k % W) - ex);
        const b = Math.abs(Math.floor(k / W) - ez);
        return 10.5 * (a + b - 0.586 * Math.min(a, b));
      };

      const heap = [];
      const key = [];
      const push = (k, f) => {
        let i = heap.length;
        heap.push(k);
        key.push(f);
        while (i) {
          const p = (i - 1) >> 1;
          if (key[p] <= f) {
            break;
          }

          heap[i] = heap[p];
          key[i] = key[p];
          i = p;
        }

        heap[i] = k;
        key[i] = f;
      };

      const pop = () => {
        const top = heap[0];
        const k = heap.pop();
        const f = key.pop();
        const n = heap.length;
        if (n) {
          let i = 0;
          for (;;) {
            let c = i * 2 + 1;
            if (c >= n) {
              break;
            }

            if (c + 1 < n && key[c + 1] < key[c]) {
              c++;
            }

            if (key[c] >= f) {
              break;
            }

            heap[i] = heap[c];
            key[i] = key[c];
            i = c;
          }

          heap[i] = k;
          key[i] = f;
        }

        return top;
      };

      g[s] = 0;
      seen[s] = round;
      this.from[s] = -1;
      push(s, guess(s));
      let count = 0;
      while (heap.length) {
        const k = pop();
        if (done[k] === round) {
          continue;
        }

        done[k] = round;
        if (k === e) {
          break;
        }

        if (++count % 160 === 0) {
          yield;
        }

        const i = k % W;
        for (let dj = -1; dj <= 1; dj++) {
          for (let di = -1; di <= 1; di++) {
            if (!di && !dj) {
              continue;
            }

            const a = i + di;
            const q = k + di + dj * W;
            if (
              a < 0 ||
              a >= W ||
              q < 0 ||
              q >= W * H ||
              !cost[q] ||
              taken[q] === round ||
              done[q] === round
            ) {
              continue;
            }

            if (
              di &&
              dj &&
              (!cost[k + di] ||
                !cost[k + dj * W] ||
                taken[k + di] === round ||
                taken[k + dj * W] === round)
            ) {
              continue;
            }

            const n = g[k] + ((cost[k] + cost[q]) / 2) * (di && dj ? 1.414 : 1);
            if (seen[q] !== round || n < g[q] - 0.01) {
              g[q] = n;
              seen[q] = round;
              this.from[q] = k;
              push(q, n + guess(q));
            }
          }
        }
      }

      if (done[e] !== round) {
        return null;
      }

      const cells = [];
      for (let k = e; k >= 0; k = this.from[k]) {
        cells.push(k);
      }

      cells.reverse();
      yield;
      // Pull the string tight wherever the straight line is no dearer than the way round.
      const line = (p, q) => {
        const [ax, az] = this.at(p);
        const [bx, bz] = this.at(q);
        const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.3);
        let sum = 0;
        for (let i = 0; i <= n; i++) {
          const x = ax + ((bx - ax) * i) / n;
          const z = az + ((bz - az) * i) / n;
          const k = this.cell(x, z);
          if (
            !cost[k] ||
            taken[k] === round ||
            !this.free(x - 0.2, z - 0.2) ||
            !this.free(x + 0.2, z - 0.2) ||
            !this.free(x - 0.2, z + 0.2) ||
            !this.free(x + 0.2, z + 0.2)
          ) {
            return 1e9;
          }

          sum += cost[k] * (i && i < n ? 1 : 0.5);
        }

        return ((sum / n) * Math.hypot(bx - ax, bz - az)) / C;
      };

      const out = [this.at(cells[0])];
      let i = 0;
      let work = 0;
      while (i < cells.length - 1) {
        let j = i + 1;
        for (let t = Math.min(cells.length - 1, i + 48); t > i + 1; t -= t - i > 12 ? 4 : 1) {
          if (line(cells[i], cells[t]) <= (g[cells[t]] - g[cells[i]]) * 1.02 + 1) {
            j = t;
            break;
          }
        }

        out.push(this.at(cells[j]));
        i = j;
        if (++work % 2 === 0) {
          yield;
        }
      }

      return out;
    }
  }
  const towns = new WeakMap();

  const BUYS = {
    alimentari: 'bag',
    frutta: 'bag',
    forno: 'bread',
    vino: 'bag',
    scarpe: 'box',
    libri: 'box',
    fiori: 'flowers',
    spaccio: 'bread',
    friggitoria: 'bag',
  };
  const LOCAL = new Set(['spaccio', 'friggitoria', 'osteria']); // what they carry home

  class Errands {
    constructor(traffic) {
      const city = (this.city = traffic.city);
      const def = city.def;
      this.traffic = traffic;
      if (!towns.has(def)) {
        towns.set(def, new Town(city, traffic.lines));
      }

      this.town = towns.get(def);
      this.queue = [];
      this.places = [];
      this.wet = city.weather === 'Rain' || city.weather === 'Snow';
      const add = (p) => {
        this.places.push(p);
        return p;
      };

      for (const s of def.shops || []) {
        const e = city.walls
          .map((w) => ({
            w,
            off: Math.abs((s.x - w.a[0]) * w.n[0] + (s.z - w.a[1]) * w.n[1]),
            s: (s.x - w.a[0]) * w.u[0] + (s.z - w.a[1]) * w.u[1],
          }))
          .filter((q) => q.off < 0.5 && q.s > 0 && q.s < q.w.len)[0];
        if (!e) {
          continue;
        }

        const n = e.w.n;
        const r = [n[1], -n[0]];
        const x = e.w.a[0] + e.w.u[0] * e.s;
        const z = e.w.a[1] + e.w.u[1] * e.s;
        const m = s.w / 2 - 0.57;
        const y =
          Math.max(
            city.ground(x - (r[0] * s.w) / 2 + n[0] * 0.3, z - (r[1] * s.w) / 2 + n[1] * 0.3),
            city.ground(x + (r[0] * s.w) / 2 + n[0] * 0.3, z + (r[1] * s.w) / 2 + n[1] * 0.3),
          ) + 0.05;
        const shop = add({
          type: 'shop',
          kind: s.kind,
          x: x + r[0] * m,
          z: z + r[1] * m,
          n,
          floor: y,
          w: 0.9,
          shop: s,
          spots: [
            [-0.1, 1.15],
            [0.28, 1.05],
          ].map(([k, d]) => ({
            x: x - r[0] * k * s.w - n[0] * d,
            z: z - r[1] * k * s.w - n[1] * d,
          })),
        });
        shop.open = 0;
        shop.local = LOCAL.has(s.kind);
        add({
          type: 'window',
          local: shop.local,
          x: x - r[0] * 0.75 + n[0] * 0.72,
          z: z - r[1] * 0.75 + n[1] * 0.72,
          face: Math.atan2(-n[0], n[1]),
        });
      }

      for (const p of def.props) {
        const o = city.obstacles.find((o) => o.prop === p);
        if (
          p.type === 'chair' &&
          ![...def.traffic.people, ...(def.traffic.locals || [])].some(
            (q) => q.pose === 'sit' && Math.hypot(q.x - p.x, q.z - p.z) < 0.2,
          )
        ) {
          add({ type: 'seat', local: p.local, x: p.x, z: p.z, face: p.heading, o });
        }

        if (p.type === 'bench') {
          for (const k of [-0.36, 0.36]) {
            add({
              type: 'bench',
              x: p.x + Math.cos(p.heading) * k,
              z: p.z + Math.sin(p.heading) * k,
              face: p.heading,
              o,
            });
          }
        }

        if (p.type === 'fountain') {
          for (const a of [0.6, 2.4, 4.3]) {
            add({
              type: 'fountain',
              x: p.x + Math.sin(a) * 1.72,
              z: p.z - Math.cos(a) * 1.72,
              face: a + Math.PI,
            });
          }
        }
      }

      for (const d of city.doors || []) {
        if (
          !def.beyond?.(d.x, d.z) &&
          this.town.near(d.x + d.n[0] * 0.8, d.z + d.n[1] * 0.8, 0.8) >= 0
        ) {
          add({ type: 'home', x: d.x, z: d.z, n: d.n, floor: d.y, door: d, open: 0 });
        }
      }

      if (def.officer) {
        def.officer.stops.forEach((w, stop) => {
          for (const [x, z] of w.cars) {
            const o = city.obstacles.find((o) => o.parked && Math.hypot(o.x - x, o.z - z) < 0.3);
            if (o) {
              const s = Math.sin(o.a);
              const c = Math.cos(o.a);
              const X = o.x + s * 0.62 - c * (o.hx + 0.42);
              const Z = o.z - c * 0.62 - s * (o.hx + 0.42);
              const tx = o.x + s * 0.2;
              const tz = o.z - c * 0.2;
              add({ type: 'ticket', stop, x: X, z: Z, face: Math.atan2(tx - X, Z - tz), o });
            }
          }

          for (const [x, z, face] of w.beat || [w.post]) {
            add({ type: 'beat', stop, post: !!w.post, x, z, face });
          }
        });
      }

      for (const p of this.places) {
        if (p.n) {
          p.face = Math.atan2(-p.n[0], p.n[1]);
        }
      }
    }

    rand() {
      return this.mine ? this.mine() : this.traffic.odd();
    } // "mine": the dice of the one whose turn it is, if they have some

    // Gives someone a life: "first" is a way they are already on.
    enlist(p, first) {
      this.mine = p.guest ? p.guest.dice : p.local ? this.traffic.local : null;
      p.plan = {
        phase: first ? 'go' : 'think',
        t: this.rand() * 2,
        way: first || null,
        i: 1,
        past: [],
        place: null,
        quarter: [p.x, p.z],
        met: 9,
        side: 0,
        sense: this.rand() * 0.05,
        stuck: 0,
      };
      p.state = p.state === 'wait' ? 'wait' : 'walk';
      p.rate = 0;
      p.step = 0;
    }

    // What next? A place that fits what they did last, is free, and not at the other end of town.
    choose(p) {
      if (p.guest) {
        return p.guest.next(p);
      }

      if (p.officer) {
        const o = p.ride.o;
        if (this.due(p)) {
          return {
            type: 'ride',
            x: o.x + Math.cos(o.a) * 0.74,
            z: o.z + Math.sin(o.a) * 0.74,
            face: o.a,
          };
        }

        if (p.ride.gone) {
          p.stop = 1;
        } // no scooter any more: on foot, then

        const free = this.places.filter(
          (q) =>
            q.type === 'ticket' &&
            q.stop === p.stop &&
            !q.done &&
            !q.o.gone &&
            !q.o.moved &&
            !q.o.body?.awake,
        );
        if (free.length) {
          return free[0];
        }

        const beat = this.places.filter(
          (q) => q.type === 'beat' && q.stop === p.stop && !p.plan.past.slice(0, 2).includes(q),
        );
        return beat[Math.floor(this.rand() * beat.length)];
      }

      const a = p.plan;
      const W = {
        ticket: 0,
        beat: 0,
        shop: p.bag ? 0.25 : 2.2,
        window: 0.45,
        seat: this.wet ? 0 : 0.5,
        bench: this.wet ? 0 : p.bag ? 0.8 : 0.45,
        fountain: this.wet ? 0.1 : 0.5,
        home: p.bag ? 6 : 0.5,
      };
      let sum = 0;
      const list = [];
      for (const q of this.places) {
        if (p.local ? q.z < 225 : q.local) {
          continue;
        }

        if (
          q.by ||
          a.past.includes(q) ||
          q.o?.gone ||
          q.o?.moved ||
          (a.last === q.type && q.type !== 'shop')
        ) {
          continue;
        }

        const d = Math.hypot(q.x - p.x, q.z - p.z);
        const far = Math.hypot(q.x - a.quarter[0], q.z - a.quarter[1]);
        if (d < 9 || d > 95) {
          continue;
        }

        const w =
          (W[q.type] * Math.exp(-d / 45 - Math.max(0, far - 45) / 25)) /
          (q.type === 'home' ? 12 : q.type === 'seat' ? 5 : 4);
        if (w > 0) {
          list.push([q, (sum += w)]);
        }
      }

      if (!list.length) {
        return null;
      }

      const r = this.rand() * sum;
      return list.find((q) => q[1] >= r)[0];
    }

    // The officer moves on once a ticket is given and the player is close enough to see it.
    due(p) {
      const c = this.player;
      return (
        p.stop === 0 &&
        !p.ride.gone &&
        !!c &&
        Math.hypot(c.p[0] - p.x, c.p[2] - p.z) < this.city.def.officer.near &&
        this.places.some((q) => q.type === 'ticket' && q.stop === 0 && q.done)
      );
    }

    think(p) {
      const a = p.plan;
      if (a.place) {
        a.place.by = null;
      }

      a.phase = 'think';
      a.way = null;
      a.place = null;
      a.search = null;
      a.t = 0;
      p.act = '';
    }

    // After a leap, a fall or a detour they carry on to the same place.
    again(p) {
      const a = p.plan;
      p.state = 'walk';
      p.pose = '';
      p.sit = 0;
      p.act = '';
      if (p.floor != null) {
        p.floor = null;
      }

      if (a.place) {
        a.phase = 'plan';
        a.t = 0;
        a.way = null;
        a.search = null;
      } else {
        this.think(p);
      }
    }

    solids(p) {
      const out = [];
      for (const o of this.city.obstacles) {
        if (o.kind === 'wall') {
          continue;
        }

        const f = Math.max(0, o.hz - o.hx);
        const n = f > 0.3 ? Math.ceil((f * 2) / 0.5) : 0;
        for (let i = 0; i <= n; i++) {
          const k = n ? -f + (2 * f * i) / n : 0;
          if (!(o.driven && !o.gone && !o.body?.awake && o.kind)) {
            out.push([
              o.x + Math.sin(o.a) * k,
              o.z - Math.cos(o.a) * k,
              Math.min(o.hx, o.hz) + 0.27,
            ]);
          }
        }
      }

      const c = this.player;
      if (c && Math.abs(c.speed) < 0.4) {
        const f = c.spec.length / 2 - c.spec.width / 2;
        for (const k of [-f, -f / 3, f / 3, f]) {
          out.push([
            c.p[0] + Math.sin(c.heading) * k,
            c.p[2] - Math.cos(c.heading) * k,
            c.spec.width / 2 + 0.3,
          ]);
        }
      }

      for (const q of this.traffic.people) {
        if (q !== p && (q.state === 'stay' || q.state === 'down')) {
          out.push([q.x, q.z, 0.45]);
        }
      }

      return out;
    }

    // The spot they walk to: in front of the door, beside the chair, at the window.
    goal(q) {
      if (q.n) {
        return [q.x + q.n[0] * 0.62, q.z + q.n[1] * 0.62];
      }

      if (q.type !== 'seat') {
        return q.type === 'bench'
          ? [q.x + Math.sin(q.face) * 0.55, q.z - Math.cos(q.face) * 0.55]
          : [q.x, q.z];
      }

      const c = Math.cos(q.face);
      const s = Math.sin(q.face);
      let best = null;
      let most = -9;
      for (const [u, f] of [
        [0.62, -0.1],
        [-0.62, -0.1],
        [0.5, -0.5],
        [-0.5, -0.5],
        [0, -0.7],
      ]) {
        const x = q.x + c * u + s * f;
        const z = q.z + s * u - c * f;
        let room = this.town.free(x, z) ? 0.8 : -3;
        for (const o of this.city.obstacles) {
          if (o.kind !== 'wall' && o !== q.o) {
            room = Math.min(room, Math.hypot(o.x - x, o.z - z) - Math.max(o.hx, o.hz) - 0.2);
          }
        }

        if (room > most) {
          most = room;
          best = [x, z];
        }
      }

      return best;
    }

    // One search at a time, a slice of it per step, so nobody's thinking is ever felt in the
    // picture.
    tick(player) {
      this.player = player;
      for (const q of this.places) {
        if (q.open !== undefined) {
          q.open = clamp(q.open + (q.wants ? 0.009 : -0.006), 0, 1);
          q.wants = false;
        }
      }

      if (!this.now) {
        const p = this.queue.shift();
        if (!p) {
          return;
        }

        const a = p.plan;
        if (!a) {
          return;
        }

        if (a.phase !== 'plan' || !a.place) {
          a.queued = false;
          return;
        }

        this.now = { p, a, it: this.town.find([p.x, p.z], this.goal(a.place), this.solids(p)) };
      }

      const { p, it } = this.now;
      const r = it.next();
      if (r.done) {
        const a = this.now.a;
        this.now = null;
        a.queued = false;
        if (p.plan !== a) {
          return;
        }

        if (a.phase !== 'plan') {
          return;
        }

        if (r.value && r.value.length > 1) {
          const g = this.goal(a.place);
          a.way = [[p.x, p.z], ...r.value.slice(1, -1), g];
          a.i = 1;
          a.phase = 'go';
          a.side = 0;
          a.stuck = 0;
        } else {
          a.past = [a.place, ...a.past].slice(0, 6);
          this.think(p);
        }
      }
    }

    // Would a car be where they are about to walk? "pts" are the next steps on the road: [x, z,
    // seconds from now].
    clear(p, pts, margin, bold) {
      // "bold": tired of waiting, no longer put off by cars that only shuffle about
      const cars = this.traffic.riders;
      const c = this.player;
      for (const [x, z, t] of pts) {
        if (c && Math.abs(c.speed) > 0.4) {
          for (const k of [t - margin, t, t + margin]) {
            if (k < 0) {
              continue;
            }

            const r = Math.abs(c.w[1]) > 0.08 ? clamp(-c.w[1] * k, -1.7, 1.7) : 0;
            const f = r ? Math.sin(r) / r : 1;
            const s = r ? (1 - Math.cos(r)) / r : 0;
            if (
              near(
                c.p[0] + (c.v[0] * f - c.v[2] * s) * k,
                c.p[2] + (c.v[2] * f + c.v[0] * s) * k,
                c.heading + r,
                c.spec.length / 2,
                c.spec.width / 2,
              )
            ) {
              return false;
            }
          }
        } // a car in a bend is on its way round it

        for (const a of cars) {
          if (a.gone || a.off || Math.hypot(a.o.x - x, a.o.z - z) > 40) {
            continue;
          }

          const v = Math.max(a.v, a.gap > 20 && !a.held ? a.v + 1.2 : a.v);
          if (v < 0.4 || (bold && Math.abs(a.v) < 1.7)) {
            if (near(a.o.x, a.o.z, a.o.a, a.o.hz, a.o.hx)) {
              return false;
            }

            continue;
          }

          for (const k of [t - margin, t, t + margin]) {
            if (k < 0) {
              continue;
            }

            let X;
            let Z;
            let h = a.o.a;
            if (a.free) {
              X = a.o.x + Math.sin(h) * v * k;
              Z = a.o.z - Math.cos(h) * v * k;
            } else {
              const s = a.s + v * k;
              if (!a.line.closed && s > a.line.len) {
                continue;
              }

              [X, Z] = a.line.at(s);
              const [u, w] = a.line.at(s + 0.5);
              h = Math.atan2(u - X, Z - w);
            }

            if (near(X, Z, h, a.o.hz, a.o.hx)) {
              return false;
            }
          }
        }

        function near(X, Z, h, hz, hx) {
          const dx = x - X;
          const dz = z - Z;
          const f = Math.abs(dx * Math.sin(h) - dz * Math.cos(h));
          const s = Math.abs(dx * Math.cos(h) + dz * Math.sin(h));
          return f < hz + 0.7 && s < hx + 0.45;
        }
      }

      return true;
    }

    // Turns towards "want" the way a body does: it takes a moment to start and to stop turning.
    turn(p, want, dt, most = 3.4) {
      const d = wrap(want - p.face);
      const rate = clamp(d * 4.5, -most, most);
      p.rate += (rate - p.rate) * Math.min(1, dt * 9);
      p.face += p.rate * dt;
      return Math.abs(d);
    }

    step(p, dt, player) {
      this.mine = p.guest ? p.guest.dice : p.local ? this.traffic.local : null;
      const a = p.plan;
      const q = a.place;
      a.met += dt;
      let go = 0;
      p.vx = p.vz = 0;
      const ox = p.x;
      const oz = p.z;
      const out = p.floor == null && !p.mount;
      if (a.phase === 'think') {
        p.rate *= 1 - Math.min(1, dt * 6);
        a.t -= dt;
        if (a.t <= 0) {
          const next = this.choose(p);
          if (next) {
            a.place = next;
            next.by = p;
            a.phase = 'plan';
            a.t = 0;
          } else {
            a.t = 1.5;
            a.past = a.past.slice(0, 2);
          }
        }
      }

      if (
        p.officer &&
        a.place &&
        a.place.type !== 'ride' &&
        !p.mount &&
        (a.phase === 'go' || (a.phase === 'do' && a.place.post)) &&
        this.due(p)
      ) {
        this.think(p);
        a.t = 0.5;
      }

      if (a.phase === 'mount') {
        p.mount = Math.min(1, p.mount + dt / 1.35);
        const o = p.ride.o;
        const k = ease(1 - p.mount);
        p.x = o.x + (Math.cos(o.a) * 0.72 + a.from[0]) * k;
        p.z = o.z + (Math.sin(o.a) * 0.72 + a.from[1]) * k;
        p.pace = p.step = 0;
        if (p.mount === 1) {
          p.ride.ready = true;
        }

        return;
      }

      if (a.phase === 'dismount') {
        p.mount = Math.max(0, p.mount - dt / 1.35);
        const o = p.ride.o;
        const k = ease(1 - p.mount);
        p.x = o.x + Math.cos(o.a) * 0.72 * k;
        p.z = o.z + Math.sin(o.a) * 0.72 * k;
        p.pace = p.step = 0;
        if (!p.mount) {
          this.think(p);
        }

        return;
      }

      if (a.phase === 'plan' && !a.queued) {
        a.queued = true;
        this.queue.push(p);
      }

      if (a.phase === 'go') {
        go = this.follow(p, dt);
      } else if (a.phase === 'do') {
        this.busy(p, dt);
      } else if (a.phase === 'chat') {
        this.chat(p, dt);
      }

      if (a.phase !== 'go') {
        go = a.own || 0;
      }

      // Walking speed builds up and dies away within a step or two; turning on the spot shuffles
      // the feet.
      p.pace += clamp(go - p.pace, -3.2 * dt, 1.9 * dt);
      if (p.pace < 0.01 && !go) {
        p.pace = 0;
      }

      if (p.sore) {
        p.sore = Math.max(0, p.sore - dt * 0.05);
      }

      if (p.pace && a.phase !== 'do') {
        p.vx = Math.sin(p.face) * p.pace;
        p.vz = -Math.cos(p.face) * p.pace;
        const x = p.x + p.vx * dt;
        const z = p.z + p.vz * dt;
        if (!this.city.inside(x + p.vx * 0.12, z + p.vz * 0.12)) {
          p.x = x;
          p.z = z;
        } else if (!this.city.inside(x, p.z)) {
          p.x = x;
        } else if (!this.city.inside(p.x, z)) {
          p.z = z;
        }
      }

      if (out && p.floor == null && this.city.inside(p.x, p.z)) {
        const k = this.town.near(ox, oz, 1.5);
        const [x, z] = k < 0 ? [ox, oz] : this.town.at(k);
        const l = Math.hypot(x - ox, z - oz) || 1;
        const m = Math.min(l, 0.7 * dt);
        p.x = ox + ((x - ox) / l) * m;
        p.z = oz + ((z - oz) / l) * m;
        if (this.city.inside(p.x, p.z) && !this.city.inside(ox, oz)) {
          p.x = ox;
          p.z = oz;
        }
      } // not even a shoulder through the corner of a house

      if (a.phase === 'go') {
        a.snag =
          p.pace > 0.3 && Math.hypot(p.x - ox, p.z - oz) < p.pace * dt * 0.4
            ? (a.snag || 0) + dt
            : 0;
        a.beat = (a.beat || 0) + dt;
        if (a.beat > 2) {
          if (a.mark && p.pace > 0.3 && Math.hypot(p.x - a.mark[0], p.z - a.mark[1]) < 0.25) {
            a.snag = 1;
          }

          a.beat = 0;
          a.mark = [p.x, p.z];
        }

        if (a.snag > 0.7) {
          a.snag = a.side = a.shift = 0;
          p.pace = 0;
          a.mark = null;
          const k = this.town.roomy(ox, oz);
          if (k >= 0) {
            a.way = [[p.x, p.z], this.town.at(k), ...a.way.slice(a.i)];
            a.i = 1;
          }
        }
      } // caught on a corner: one step back, then on

      const feet = Math.max(p.pace, Math.min(0.42, Math.abs(p.rate) * 0.2));
      p.step += (feet - p.step) * Math.min(1, dt * 10);
      p.phase += (p.step * dt * 2 * Math.PI) / Doll.stride(p.step, p.size);
    }

    follow(p, dt) {
      const a = p.plan;
      const w = a.way;
      if (!w) {
        a.phase = 'think';
        return 0;
      }

      while (a.i < w.length - 1) {
        const [x, z] = w[a.i];
        const [u, v] = w[a.i - 1];
        const l = Math.hypot(x - u, z - v) || 1;
        const past = ((p.x - x) * (x - u) + (p.z - z) * (z - v)) / l;
        if (past > -0.35 || Math.hypot(p.x - x, p.z - z) < 0.4) {
          a.i++;
        } else {
          break;
        }
      }

      const end = w[w.length - 1];
      const left = Math.hypot(end[0] - p.x, end[1] - p.z);
      const last = a.i === w.length - 1;
      if (last && left < (a.place ? 0.14 : 0.4) + p.pace * 0.12) {
        a.way = null;
        if (a.place) {
          a.phase = 'do';
          a.t = 0;
          a.k = 0;
        } else {
          this.think(p);
        }

        return 0;
      }

      // Look a little ahead along the way and steer for that point.
      const ahead = 0.55 + p.pace * 0.45;
      const pt = this.along(p, a, ahead);
      const dx = pt[0] - p.x;
      const dz = pt[1] - p.z;
      const l = Math.hypot(dx, dz) || 1;
      a.side += clamp((a.shift || 0) - a.side, -dt * 0.9, dt * 0.9);
      const k = last ? Math.min(1, left / 1.2) : 1;
      const want = Math.atan2(dx - (dz / l) * a.side * k, -(dz + (dx / l) * a.side * k));
      const off = this.turn(p, want, dt);
      a.sense -= dt;
      if (a.sense <= 0) {
        a.sense = 0.05;
        this.sense(p, a, dx / l, dz / l, left);
      }

      let v =
        p.speed *
        (this.wet ? 1.12 : 1) *
        (1 - 0.45 * (p.sore || 0)) *
        (p.bag ? 0.94 : 1) *
        (p.hurry > 0 ? 1.6 : 1);
      v *= off > 1.1 ? 0.12 : 1 - 0.45 * off;
      if (last) {
        v = Math.min(v, 0.25 + left * 1.3);
      }

      v = Math.min(v, a.most ?? 9);
      return Math.max(0, v);
    }

    along(p, a, d) {
      const w = a.way;
      let i = a.i;
      let x = p.x;
      let z = p.z;
      {
        const [u, v] = w[i - 1];
        const [s, t] = w[i];
        const l = Math.hypot(s - u, t - v) || 1;
        const k = clamp(((p.x - u) * (s - u) + (p.z - v) * (t - v)) / (l * l), 0, 1);
        x = u + (s - u) * k;
        z = v + (t - v) * k;
      }

      for (; i < w.length; i++) {
        const [u, v] = w[i];
        const l = Math.hypot(u - x, v - z);
        if (l >= d) {
          return [x + ((u - x) * d) / l, z + ((v - z) * d) / l];
        }

        d -= l;
        x = u;
        z = v;
      }

      return w[w.length - 1];
    }

    // What is in the way: people to pass, things to go round, cars to wait for.
    sense(p, a, ux, uz, left) {
      const city = this.city;
      const town = this.town;
      let shift = 0;
      let most = 9;
      let wait = false;
      const rx = -uz;
      const rz = ux;
      const room = (s) => {
        for (const f of [0.3, 0.8]) {
          if (!town.free(p.x + ux * f + rx * s, p.z + uz * f + rz * s)) {
            return false;
          }
        }

        return true;
      };

      for (const q of this.traffic.people) {
        if (q === p || q.floor != null || (q.state === 'down' && !q.doll)) {
          continue;
        }

        const dx = q.x - p.x;
        const dz = q.z - p.z;
        const f = dx * ux + dz * uz;
        const s = dx * rx + dz * rz;
        const d = Math.hypot(dx, dz);
        if (d > 3.4 || f < -0.1) {
          continue;
        }

        const vf = (q.vx || 0) * ux + (q.vz || 0) * uz;
        const meet = vf < -0.3; // on a meeting course both keep right
        if (Math.abs(s) < 0.62 && f < (meet ? 3.2 : 1.7) && !(vf > p.pace * 0.92)) {
          const to = meet ? 0.42 : s > 0 ? s - 0.62 : s + 0.62;
          shift = room(to) ? to : room(-to) ? -to : 0;
          if (!shift && f < 0.8) {
            most = Math.min(most, Math.max(0, vf));
          }

          if (f < 0.5 && Math.abs(s) < 0.3) {
            most = Math.min(most, 0.25);
          }
        } else if (Math.abs(s) < 0.4 && f < 1.1) {
          most = Math.min(most, Math.max(0.2, vf));
        }

        if (d < 0.42 && d > 0.01) {
          const k = (0.42 - d) * 0.3;
          if (town.free(p.x - (dx / d) * 0.3, p.z - (dz / d) * 0.3)) {
            p.x -= (dx / d) * k;
            p.z -= (dz / d) * k;
          }
        }

        // Someone they know: a word in passing, or a chat.
        const b = q.plan;
        if (p.officer || q.officer) {
          continue;
        }

        if (
          meet &&
          d < 2.3 &&
          a.met > 30 &&
          b &&
          b.met > 30 &&
          b.phase === 'go' &&
          a.phase === 'go' &&
          !town.isRoad(p.x, p.z) &&
          !town.isRoad(q.x, q.z)
        ) {
          a.met = b.met = 0;
          if (this.rand() < 0.4 && !this.wet) {
            const t = 5 + this.rand() * 6;
            for (const [m, o] of [
              [a, q],
              [b, p],
            ]) {
              m.phase = 'chat';
              m.t = t;
              m.with = o;
              m.turn0 = m === a ? 0 : 1;
            }
          }

          this.traffic.yell(p, p.look, 'hello', 0.1);
          if (a.phase === 'chat') {
            return;
          }
        }
      }

      for (const o of city.obstacles) {
        if (o.kind === 'wall' || Math.abs(o.x - p.x) > 4 || Math.abs(o.z - p.z) > 4) {
          continue;
        }

        const c = Math.cos(o.a || 0);
        const n = Math.sin(o.a || 0);
        for (const f of [0.45, 0.9, 1.4]) {
          if (f > left + 0.2) {
            break;
          }

          const x = p.x + ux * f - o.x;
          const z = p.z + uz * f - o.z;
          if (Math.abs(x * c + z * n) < o.hx + 0.2 && Math.abs(x * n - z * c) < o.hz + 0.2) {
            if (o === a.place?.o) {
              continue;
            }

            const s = (o.x - p.x) * rx + (o.z - p.z) * rz;
            const r = Math.min(o.hx, o.hz) + 0.5;
            const to = s > 0 ? Math.max(-1.1, s - r) : Math.min(1.1, s + r);
            if (room(to)) {
              shift = to;
            } else if (room(-to)) {
              shift = -to;
            }

            if (f < 0.6) {
              most = Math.min(most, 0.3);
              wait = true;
            }

            break;
          }
        }
      }

      const c = this.player;
      const tight = a.wedged > 1 && c && Math.abs(c.speed) < 0.3 ? 0.02 : 0.25;
      if (c) {
        const n = Math.sin(c.heading);
        const k = Math.cos(c.heading);
        for (const f of [0.5, 1.1]) {
          const x = p.x + ux * f - c.p[0];
          const z = p.z + uz * f - c.p[2];
          if (
            Math.abs(x * k + z * n) < c.spec.width / 2 + tight &&
            Math.abs(x * n - z * k) < c.spec.length / 2 + tight
          ) {
            most = 0;
            wait = true;
          }
        }
      }

      // About to step on the road: stop at the edge, look both ways, go when there is time.
      const here = town.isRoad(p.x, p.z);
      if (!here && !a.scripted) {
        let d = 0.35;
        for (; d < 0.8; d += 0.2) {
          const [x, z] = this.along(p, a, d);
          if (town.isRoad(x, z)) {
            break;
          }
        }

        if (d < 0.8) {
          const pts = [];
          let gap = 0;
          for (let s = d; s < 14; s += 0.7) {
            const [x, z] = this.along(p, a, s);
            if (!town.isRoad(x, z)) {
              if (++gap > 1) {
                break;
              }

              continue;
            }

            gap = 0;
            pts.push([x, z, s / Math.max(1, p.speed)]);
            if (Math.hypot(x - a.way.at(-1)[0], z - a.way.at(-1)[1]) < 0.2) {
              break;
            }
          }

          if (pts.length > 1 && !this.clear(p, pts, a.kerb > 12 ? 0.35 : 0.9, a.kerb > 5)) {
            most = 0;
            a.kerb = (a.kerb || 0) + 0.05;
            p.peek = Math.sin(a.kerb * 1.5) * 0.95;
            a.waited = (a.waited || 0) + 0.05;
            if (a.waited > 14 && a.place && !p.officer) {
              a.waited = 0;
              a.past = [a.place, ...a.past].slice(0, 6);
              this.think(p);
              return;
            }
          } else {
            p.peek = 0;
          }
        } else {
          a.kerb = 0;
          p.peek = 0;
        }
      } else {
        a.kerb = 0;
        p.peek = 0;
      }

      a.shift = shift;
      a.most = most;
      a.stuck = p.pace < 0.12 && !a.kerb ? a.stuck + 0.05 : 0;
      if (p.pace > 0.5) {
        a.waited = 0;
        a.wedged = Math.max(0, (a.wedged || 0) - 0.01);
      }

      if (a.stuck > (wait ? 1.6 : 3)) {
        a.stuck = 0;
        // in a tight spot more than once: squeeze past the car that stands there
        a.wedged = (a.wedged || 0) + 1;
        if (a.place) {
          a.phase = 'plan';
          a.way = null;
        } else {
          this.think(p);
        }
      }
    }

    chat(p, dt) {
      const a = p.plan;
      const o = a.with;
      const d = Math.hypot(o.x - p.x, o.z - p.z);
      a.t -= dt;
      this.turn(p, Math.atan2(o.x - p.x, p.z - o.z), dt, 2.4);
      a.own = d > 1.15 && !p.doll ? 0.5 : 0;
      const talking = Math.floor((a.t + 20) / 2.2) % 2 === a.turn0;
      {
        const turn = Math.floor((a.t + 20) / 2.2);
        if (talking && turn !== a.said && d < 1.6) {
          a.said = turn;
          if (this.rand() < 0.45) {
            this.traffic.yell(p, p.look, 'talk', 0.1 + this.rand() * 0.4);
          }
        }
      }

      p.act = d < 1.6 ? (talking ? 'talk' : 'listen') : '';
      if (a.t <= 0 || o.plan?.phase !== 'chat' || d > 3.2) {
        p.act = '';
        a.own = 0;
        a.with = null;
        if (a.place) {
          a.phase = 'plan';
        } else {
          this.think(p);
        }
      }
    }

    finish(p, rest = 0.3) {
      const a = p.plan;
      const q = a.place;
      a.past = [q, ...a.past].slice(0, 5);
      a.last = q.type;
      this.think(p);
      a.t = rest;
      a.own = 0;
    }

    slide(p, from, to, t) {
      const k = ease(t);
      p.x = from[0] + (to[0] - from[0]) * k;
      p.z = from[1] + (to[1] - from[1]) * k;
    }

    // Walks them straight to a spot inside a doorway or room, where the map has no cells.
    into(p, x, z, dt, v = 0.85) {
      const dx = x - p.x;
      const dz = z - p.z;
      const d = Math.hypot(dx, dz);
      const a = p.plan;
      if (d < 0.06) {
        a.own = 0;
        return true;
      }

      const off = this.turn(p, Math.atan2(dx, -dz), dt, 4.2);
      a.own = off > 0.9 ? 0 : Math.min(v, 0.2 + d * 2);
      const m = Math.min(d, p.pace * dt);
      p.x += (dx / d) * m;
      p.z += (dz / d) * m;
      return false;
    }

    busy(p, dt) {
      const a = p.plan;
      const q = a.place;
      a.t += dt;
      if (q.o && (q.o.gone || q.o.body?.awake) && !p.sit) {
        this.finish(p);
        return;
      }

      if (q.type === 'window' || q.type === 'fountain') {
        a.own = 0;
        const off = this.turn(p, q.face, dt, 2.6);
        if (!a.long) {
          a.long = q.type === 'window' ? 4 + this.rand() * 6 : 4 + this.rand() * 2;
        }

        p.act = off < 0.3 ? (q.type === 'window' ? 'look' : 'drink') : '';
        if (a.t > a.long) {
          a.long = 0;
          this.finish(p, 0.4);
        }

        return;
      }

      if (q.type === 'seat' || q.type === 'bench') {
        if (a.k === 0) {
          a.own = 0;
          if (this.turn(p, q.face, dt, 3) < 0.15 || a.t > 3) {
            a.k = 1;
            a.t = 0;
            a.from = [p.x, p.z];
            a.long = 14 + this.rand() * 22;
          }

          return;
        }

        if (a.k === 1) {
          p.pose = 'sit';
          p.sit = clamp(a.t / 1.25, 0, 1);
          this.turn(p, q.face, dt);
          this.slide(p, a.from, [q.x, q.z], p.sit);
          if (p.sit === 1) {
            a.k = 2;
            a.t = 0;
          }

          return;
        }

        if (a.k === 2) {
          p.rate = 0;
          if (a.t > a.long || q.o?.gone) {
            a.k = 3;
            a.t = 0;
          }

          return;
        }

        p.sit = clamp(1 - a.t / 1.1, 0, 1);
        this.slide(p, [q.x, q.z], a.from, 1 - p.sit);
        if (!p.sit) {
          p.pose = '';
          a.long = 0;
          this.finish(p, 0.2);
        }

        return;
      }

      if (q.type === 'ride') {
        a.own = 0;
        if (p.ride.gone) {
          this.finish(p);
          return;
        }

        if ((this.turn(p, q.face, dt, 2.8) < 0.12 && p.pace < 0.05) || a.t > 3) {
          p.face = p.ride.o.a;
          a.phase = 'mount';
          p.mount = 0.001;
          const o = p.ride.o;
          a.from = [p.x - o.x - Math.cos(o.a) * 0.72, p.z - o.z - Math.sin(o.a) * 0.72];
        }

        return;
      }

      if (q.type === 'beat' && q.post) {
        a.own = 0;
        this.turn(p, q.face + Math.sin(a.t * 0.35) * 0.5, dt, 0.8);
        return;
      } // keeps an eye on the street, see due()

      if (q.type === 'beat') {
        a.own = 0;
        this.turn(p, q.face, dt, 2.2);
        if (!a.long) {
          a.long = 7 + this.rand() * 8;
        }

        if (a.t > a.long) {
          a.long = 0;
          this.finish(p, 0.2);
        }

        return;
      }

      // The number plate, a few lines, tear it off, under the wiper with it.
      if (q.type === 'ticket') {
        a.own = 0;
        const off = this.turn(p, q.face, dt, 2.6);
        if (off > 0.3 && a.t < 2) {
          return;
        }

        if (a.k === 0) {
          p.act = 'write';
          if (a.t > 5.5) {
            a.k = 1;
            a.t = 0;
            p.act = 'place';
          }
        } else {
          if (a.t > 1 && !q.done) {
            q.done = true;
            this.traffic.events.push({ type: 'ticket', o: q.o });
          }

          if (a.t > 1.7) {
            p.act = '';
            this.finish(p, 0.5);
          }
        }

        return;
      }

      // Doors: wait for it to swing, go in, stay a while, come out again.
      const [x, z] = [q.x, q.z];
      const n = q.n;
      const inside = (d) => [x - n[0] * d, z - n[1] * d];
      const depth = -((p.x - x) * n[0] + (p.z - z) * n[1]);
      if (a.k > 0 && a.k < 7) {
        const f = clamp((depth + 0.55) / 0.5, 0, 1);
        p.floor = this.city.ground(x + n[0] * 0.5, z + n[1] * 0.5) * (1 - f) + q.floor * f;
      }

      if (a.k === 0) {
        a.own = 0;
        if (a.hold) {
          p.act = 'door';
          this.turn(p, q.face, dt, 3);
          a.t = Math.max(0.2, a.t);
          return;
        }

        q.wants = a.t > 0.35;
        p.act = 'door';
        if (this.turn(p, q.face, dt, 3) < 0.25 && q.open > 0.85) {
          a.k = 1;
          p.act = '';
        }

        if (a.t > 6) {
          this.finish(p);
        }
      } else if (a.k === 1) {
        q.wants = true;
        if (this.into(p, ...inside(q.type === 'shop' ? 0.75 : 0.8), dt)) {
          a.k = q.type === 'shop' ? 2 : 3;
          a.t = 0;
          a.spot = q.spots?.[Math.floor(this.rand() * q.spots.length)];
          a.long = q.type === 'shop' ? 7 + this.rand() * 12 : 9 + this.rand() * 24;
        }
      } else if (a.k === 2) {
        if (this.into(p, a.spot.x, a.spot.z, dt, 0.7)) {
          a.k = 3;
          a.t = 0;
        }
      } else if (a.k === 3) {
        a.own = 0;
        if (q.type === 'home') {
          if (q.open > 0.03) {
            p.act = 'door';
            this.turn(p, Math.atan2(n[0], -n[1]), dt, 3.4);
            return;
          }

          p.act = '';
          p.away = true;
          p.bag = '';
          if (p.guest) {
            p.guest.retire(p);
            return;
          }
        } else {
          this.turn(p, q.face + 0.25, dt, 2.4);
          p.act = a.t % 5 < 2.4 ? 'talk' : 'listen';
        }

        if (a.t > a.long) {
          p.act = '';
          a.k = q.type === 'shop' ? 4 : 5;
          a.t = 0;
          if (q.type === 'shop' && BUYS[q.kind]) {
            p.bag = BUYS[q.kind];
          }
        }
      } else if (a.k === 4) {
        if (this.into(p, ...inside(0.75), dt, 0.8)) {
          a.k = 5;
        }
      } else if (a.k === 5) {
        if (a.hold) {
          return;
        }

        q.wants = true;
        if (q.type === 'home' && q.open > 0.02) {
          p.away = false;
        }

        if (q.type === 'home') {
          p.face = Math.atan2(n[0], -n[1]);
        }

        const off = this.turn(p, Math.atan2(n[0], -n[1]), dt, 3.4);
        a.own = 0;
        if (q.open > 0.85 && off < 0.4) {
          a.k = 6;
          p.away = false;
        }
      } else if (a.k === 6) {
        q.wants = depth > -0.35;
        if (this.into(p, x + n[0] * 0.75, z + n[1] * 0.75, dt)) {
          p.floor = null;
          a.k = 7;
          a.long = 0;
          this.finish(p, 0.1);
        }
      }
    }
  }
  root.Errands = { Errands, Town };
})(typeof module === 'undefined' ? window : module.exports);
