// How someone in a seat is thrown about: back and neck are springs that muscles hold upright.
// Braking tips the driver a little forward, bends lean them out, and a crash throws them at the
// wheel, the head after the chest, then back into the seat. No graphics here. Everything is in the
// car's own space: x right, y up, -z ahead.
(function (root) {
  'use strict';
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const STEP = 1 / 240;
  const G = 9.81;
  // For each part: height over its joint, how fast its muscles pull it back (rad/s), damping, and
  // how far it can go [least, most].
  const CHEST = { up: 0.42, pull: 9.5, damp: 0.42 };
  const HEAD = { up: 0.3, pull: 12, damp: 0.3 };
  const FAR = {
    ahead: [-0.07, 0.48],
    side: [-0.2, 0.34],
    nod: [-0.42, 0.62],
    tilt: [-0.42, 0.42],
    look: [-0.6, 0.6],
  };

  class Jolt {
    constructor() {
      this.v = null;
      this.reset();
    }

    reset() {
      for (const k in FAR) {
        this[k] = { x: 0, v: 0 };
      }

      this.slide = { x: 0, v: 0 };
      this.limp = 0;
      this.v = null;
      this.left = 0;
    }

    // One part swings; what its stop takes away is handed back, so the neck can snap on when the
    // chest is caught.
    swing(name, part, push, soft, dt) {
      const p = this[name];
      const [lo, hi] = FAR[name];
      const w = part.pull * soft;
      p.v += (push - w * w * p.x - 2 * part.damp * w * p.v) * dt;
      p.x += p.v * dt;
      let lost = 0;
      if (p.x < lo || p.x > hi) {
        lost = p.v;
        p.x = clamp(p.x, lo, hi);
        p.v *= -0.18;
        lost -= p.v;
      }

      return lost;
    }

    // "v" is the car's velocity in the world, "spin" how fast it turns (to the right), "local"
    // turns a world vector into the car's space.
    step(dt, v, spin, local) {
      if (!(dt > 0)) {
        return;
      }

      if (!this.v) {
        this.v = v.slice();
        this.spin = spin;
        return;
      }

      const d = local([v[0] - this.v[0], v[1] - this.v[1], v[2] - this.v[2]]);
      const turned = spin - this.spin;
      const g = local([0, -G, 0]);
      this.v = v.slice();
      this.spin = spin;
      if (Math.hypot(...d) > 25) {
        return;
      } // put somewhere else, not thrown

      const blow = Math.hypot(d[0], d[2]);
      if (blow > 1.2 && blow / dt > 14) {
        this.limp = Math.max(this.limp, Math.min(1, blow / 7));
      } // a real knock: for a moment the muscles give

      const n = Math.min(60, Math.max(1, Math.round(dt / STEP)));
      const h = dt / n;
      const ahead = d[2] / dt - g[2] * 0.5;
      const side = -d[0] / dt + g[0] * 0.5;
      const down = -d[1] / dt;
      for (let i = 0; i < n; i++) {
        this.limp = Math.max(0, this.limp - h * 0.55);
        const soft = 1 - 0.5 * Math.min(1, this.limp * 1.4);
        const a = this.swing('ahead', CHEST, ahead / CHEST.up, soft, h);
        const b = this.swing('side', CHEST, side / CHEST.up, soft, h);
        this.nod.v += clamp(a, -9, 9) * 0.8;
        this.tilt.v += clamp(b, -7, 7) * 0.7;
        this.look.v += (turned / n) * -0.8;
        this.swing('nod', HEAD, (ahead / HEAD.up) * 0.55 + clamp(down, -40, 40) * 0.35, soft, h);
        this.swing('tilt', HEAD, (side / HEAD.up) * 0.5, soft, h);
        this.swing('look', HEAD, 0, soft, h);
        const s = this.slide;
        s.v += (ahead * 0.5 - 160 * s.x - 18 * s.v) * h;
        s.x = clamp(s.x + s.v * h, -0.02, 0.09);
      }
    }
  }
  root.Jolt = Jolt;
  if (typeof module === 'object') {
    module.exports = { Jolt };
  }
})(typeof window === 'object' ? window : globalThis);
