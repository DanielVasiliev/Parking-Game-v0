// Turn signals. When to blink, for everybody on wheels: a line knows where it turns into another
// street, and a driver signals from a little before until the car is round. The player's car does
// it by itself too: along the way home, or when the wheel is turned far.
(function (root) {
  'use strict';
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const BEFORE = 17;
  const RATE = 1.45;

  // Where a line turns sharply enough to be a corner and not just a bend in the street: [{ from,
  // to, side }], side 1 is right.
  function corners(line) {
    if (line.corners) {
      return line.corners;
    }

    const n = Math.floor(line.len);
    const h = [];
    const d = [];
    const out = [];
    const at = (i) => (line.closed ? ((i % n) + n) % n : Math.max(0, Math.min(n - 1, i)));
    for (let i = 0; i < n; i++) {
      const [x, z] = line.at(i);
      const [u, w] = line.at(Math.min(line.closed ? 1e9 : line.len, i + 1));
      h[i] = Math.hypot(u - x, w - z) > 0.2 ? Math.atan2(u - x, z - w) : h[i - 1] || 0;
    }

    for (let i = 0; i < n; i++) {
      d[i] = !line.closed && i === n - 1 ? 0 : wrap(h[at(i + 1)] - h[i]);
    }

    let now = null;
    for (let i = 0; i < n; i++) {
      let sum = 0;
      for (let k = -5; k <= 5; k++) {
        if (line.closed || (i + k >= 0 && i + k < n)) {
          sum += d[at(i + k)];
        }
      }

      const side = Math.abs(sum) > 0.85 ? Math.sign(sum) : 0;
      if (side && now?.side === side) {
        now.to = i;
      } else if (side) {
        out.push((now = { from: i, to: i, side }));
      } else {
        now = null;
      }
    }

    // A winding alley has sharp bends too. If the line knows where streets meet, only turns near
    // such a place count.
    if (line.meets) {
      for (let k = out.length; k--;) {
        const s = (out[k].from + out[k].to) / 2;
        const [x, z] = line.at(line.closed ? ((s % line.len) + line.len) % line.len : s);
        if (!line.meets.some((m) => Math.hypot(m[0] - x, m[1] - z) < 16)) {
          out.splice(k, 1);
        }
      }
    }

    for (const c of out) {
      c.from += 3;
      c.to = Math.max(c.from + 2, c.to - 2);
    }

    return (line.corners = out);
  }

  // Which way to signal at s on this line, for a car whose nose is "nose" metres ahead of s.
  function due(line, s, nose = 1.8) {
    for (const c of corners(line)) {
      for (const k of line.closed ? [0, line.len, -line.len] : [0]) {
        if (s + nose > c.from + k - BEFORE && s - nose < c.to + k) {
          return c.side;
        }
      }
    }

    return 0;
  }

  // The player's driver.
  class Habit {
    constructor(line) {
      Object.assign(this, { line, side: 0, s: 0, own: 0, idle: 0, wait: 0 });
    }

    step(dt, car) {
      this.wait -= dt;
      const v = car.speed;
      const x = car.p[0];
      const z = car.p[2];
      if (v > 0.8 && Math.abs(car.steer) > 0.5) {
        this.own = Math.sign(car.steer);
        this.idle = 0;
      } else if (this.own && (this.idle += dt) > 0.5) {
        this.own = 0;
      } // the lever springs back

      if (this.wait <= 0) {
        this.wait = 0.1;
        const { line } = this;
        let best = 1e9;
        for (let s = Math.max(0, this.s - 12); s < Math.min(line.len, this.s + 12); s += 0.5) {
          const [a, b] = line.at(s);
          const d = Math.hypot(a - x, b - z);
          if (d < best) {
            best = d;
            this.s = s;
          }
        }

        if (best > 12) {
          this.s = line.nearest([x, z]);
        }

        const [a, b] = line.at(this.s);
        const [c, d] = line.at(Math.min(line.len, this.s + 1));
        const along = Math.cos(Math.atan2(c - a, b - d) - car.heading) > 0.5;
        const near = Math.hypot(a - x, b - z) < 4 && along;
        this.way = !near || v < -0.3 ? 0 : due(line, this.s);
      }

      this.side = this.own || this.way || 0;
      return this.side;
    }
  }

  // The relay: on, off, on, off. Bulbs of the time take a moment to glow and to die away. Gives the
  // brightness of [left, right].
  class Relay {
    constructor() {
      this.t = 0;
      this.lit = [0, 0];
      this.on = false;
      this.side = 0;
    }

    step(dt, side) {
      if (side !== this.side) {
        this.side = side;
        this.t = 0;
      }

      const was = this.on;
      this.t += dt * RATE;
      this.on = !!side && this.t % 1 < 0.55;
      for (const i of [0, 1]) {
        const to = this.on && side === (i ? 1 : -1) ? 1 : 0;
        this.lit[i] += (to - this.lit[i]) * Math.min(1, dt * (to ? 26 : 16));
        if (this.lit[i] < 0.01) {
          this.lit[i] = 0;
        }
      }

      return this.on !== was;
    }
  }
  root.Signals = { corners, due, Habit, Relay };
})(typeof module === 'object' ? module.exports : window);
