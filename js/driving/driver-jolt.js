// How someone in a seat is thrown about: back and neck are springs that muscles hold upright.
// Braking tips the driver a little forward, bends lean them out, and a crash throws them at the
// wheel, the head after the chest, then back into the seat. No graphics here. Everything is in the
// car's own space: x right, y up, -z ahead.

import { clamp } from '../numbers.js';

const STEP = 1 / 240; // seconds
const GRAVITY = 9.81;

// Height over its joint in metres, how fast its muscles pull it back (rad/s), and damping.
const CHEST = { height: 0.42, pull: 9.5, damping: 0.42 };
const HEAD = { height: 0.3, pull: 12, damping: 0.3 };
// How far each can go, in radians: the chest ahead and to the side; the head nods, tilts to the
// side and looks round.
const RANGE = {
  ahead: [-0.07, 0.48],
  side: [-0.2, 0.34],
  nod: [-0.42, 0.62],
  tilt: [-0.42, 0.42],
  look: [-0.6, 0.6],
};
const MOVED_AWAY = 25; // metres per second: a bigger change means the car was put somewhere else

class Jolt {
  constructor() {
    // For each: x is how far out it is, v how fast it moves.
    for (const name of Object.keys(RANGE)) {
      this[name] = { x: 0, v: 0 };
    }

    this.slide = { x: 0, v: 0 }; // forward on the seat, metres
    this.limp = 0; // after a knock the muscles give for a moment, 0 to 1
    this.forget();
  }

  /** The next step starts from a new speed, without a jolt. */
  forget() {
    this.lastVelocity = null;
    this.lastSpin = 0;
  }

  /**
   * One part swings under a push (rad/s²). Returns the speed that its stop takes away, so that the
   * neck can snap on when the chest is caught.
   */
  swing(name, { pull, damping }, push, strength, dt) {
    const part = this[name];
    const [least, most] = RANGE[name];
    const stiffness = pull * strength;
    part.v += (push - stiffness * stiffness * part.x - 2 * damping * stiffness * part.v) * dt;
    part.x += part.v * dt;
    if (part.x >= least && part.x <= most) {
      return 0;
    }

    const before = part.v;
    part.x = clamp(part.x, least, most);
    part.v *= -0.18;
    return before - part.v;
  }

  /**
   * "velocity" is the car's in the world, "spin" how fast it turns (to the right), "toLocal" turns
   * a world vector into the car's space.
   */
  step(dt, velocity, spin, toLocal) {
    if (!(dt > 0)) {
      return;
    }

    const { lastSpin, lastVelocity } = this;
    this.lastVelocity = velocity.slice();
    this.lastSpin = spin;
    if (!lastVelocity) {
      return;
    }

    const change = toLocal(velocity.map((part, i) => part - lastVelocity[i]));
    const gravity = toLocal([0, -GRAVITY, 0]);
    if (Math.hypot(...change) > MOVED_AWAY) {
      return;
    }

    const blow = Math.hypot(change[0], change[2]);
    if (blow > 1.2 && blow / dt > 14) {
      this.limp = Math.max(this.limp, Math.min(1, blow / 7));
    }

    const push = {
      ahead: change[2] / dt - gravity[2] * 0.5,
      side: -change[0] / dt + gravity[0] * 0.5,
      down: -change[1] / dt,
    };
    const steps = clamp(Math.round(dt / STEP), 1, 60);
    for (let i = 0; i < steps; i++) {
      this.look.v += ((spin - lastSpin) / steps) * -0.8;
      this.swingAll(push, dt / steps);
    }
  }

  swingAll({ ahead, down, side }, dt) {
    const { slide } = this;
    this.limp = Math.max(0, this.limp - dt * 0.55);
    const strength = 1 - 0.5 * Math.min(1, this.limp * 1.4);
    const caughtAhead = this.swing('ahead', CHEST, ahead / CHEST.height, strength, dt);
    const caughtSide = this.swing('side', CHEST, side / CHEST.height, strength, dt);
    this.nod.v += clamp(caughtAhead, -9, 9) * 0.8;
    this.tilt.v += clamp(caughtSide, -7, 7) * 0.7;
    const nodPush = (ahead / HEAD.height) * 0.55 + clamp(down, -40, 40) * 0.35;
    this.swing('nod', HEAD, nodPush, strength, dt);
    this.swing('tilt', HEAD, (side / HEAD.height) * 0.5, strength, dt);
    this.swing('look', HEAD, 0, strength, dt);
    slide.v += (ahead * 0.5 - 160 * slide.x - 18 * slide.v) * dt;
    slide.x = clamp(slide.x + slide.v * dt, -0.02, 0.09);
  }
}

export { Jolt };
