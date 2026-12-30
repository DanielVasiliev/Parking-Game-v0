// Where the driver looks. The head follows the steering wheel into a bend and back, but only once the
// wheel is turned so far that looking there helps: taps and small corrections leave the view at rest,
// and so does the lean of the body. It moves softly, however fast the wheel is turned. A hard knock
// still shakes it. No graphics here.

import { clamp, easeBetween } from '../numbers.js';

// How far the wheel is turned, 0 to 1 (as far as it goes):
const SMALL_TURN = 0.25; // up to here the view rests
const BIG_TURN = 0.6; // from here on it is turned all the way
const FARTHEST = (24 * Math.PI) / 180; // how far the view turns, in radians
const CALM = 4; // how quickly it follows (rad/s); less is slower and softer
const STEP = 1 / 120; // seconds

class SeatLook {
  constructor() {
    this.restart();
  }

  restart() {
    this.angle = 0; // how far the view is turned, radians to the right
    this.speed = 0; // of the view, radians per second
    this.shake = 0; // how much of the head's movement is seen, 0 to 1
  }

  /**
   * "steer" is where the wheel is, -1 (left) to 1. "limp" says how hard the last knock was, 0 to 1,
   * see driving/driver-jolt.js.
   */
  update(dt, steer, isReversing, limp) {
    const part = isReversing ? 0 : easeBetween(Math.abs(steer), SMALL_TURN, BIG_TURN);
    const wanted = Math.sign(steer) * part * FARTHEST;
    const steps = clamp(Math.ceil(dt / STEP), 1, 30);
    for (let i = 0; i < steps; i++) {
      this.step(dt / steps, wanted, limp);
    }
  }

  step(dt, wanted, limp) {
    // A spring that never swings past its goal: no jerk at the start and none at the end.
    this.speed += (CALM * CALM * (wanted - this.angle) - 2 * CALM * this.speed) * dt;
    this.angle += this.speed * dt;
    this.shake += (Math.min(1, limp * 2) - this.shake) * Math.min(1, dt * 14);
  }
}

export { SeatLook };
