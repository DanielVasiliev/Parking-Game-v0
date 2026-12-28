// The church bells: they ring once in a drive, the first time you come up to the church.
(function (root) {
  'use strict';
  const NEAR = 50;
  const LONG = 34;
  // metres from the church door, seconds the recording runs (sounds/bells.mp3), seconds for one
  // swing there and back
  const SWING = 2.35;

  class Peal {
    constructor(def) {
      const c = (def.landmarks || []).find((l) => l.kind === 'church');
      this.at = c && { x: c.x, z: c.z };
      this.t = -1;
    }

    // Gives where the bells are while they ring, otherwise nothing.
    step(dt, x, z) {
      if (!this.at) {
        return null;
      }

      if (this.t >= 0) {
        this.t += dt;
      } else if (Math.hypot(x - this.at.x, z - this.at.z) < NEAR) {
        this.t = 0;
      }

      return this.t >= 0 && this.t < LONG ? this.at : null;
    }

    // How far the bell in the tower has swung out: it takes a few pulls to get going, and swings
    // out by itself at the end.
    get angle() {
      const t = this.t;
      return t < 0 || t > LONG
        ? 0
        : 0.8 *
            Math.min(1, t / 4) *
            Math.min(1, Math.max(0, (LONG - t) / 9)) *
            Math.sin((t / SWING) * 2 * Math.PI);
    }
  }
  root.Bells = { Peal, NEAR, LONG };
})(typeof module === 'undefined' ? window : module.exports);
