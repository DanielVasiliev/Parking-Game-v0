// Where the driver looks. The view from the seat rests: small turns of the wheel, bends and the lean
// of the body do not move it. Only when the car itself has swung round a lot within a moment, as at a
// street corner, it turns some way into the bend, and back. A hard knock still shakes it. No graphics
// here.

import { clamp, easeBetween, wrapAngle } from '../numbers.js';

const DEGREE = Math.PI / 180;
const MEMORY = 2.5; // seconds in which a turn of the car is forgotten again
const SHARP = 38 * DEGREE; // up to here the view rests
const SHARPEST = 62 * DEGREE; // from here on it is turned all the way
const FARTHEST = 20 * DEGREE; // how far the view turns
const CALM = 3.5; // how quickly it follows (rad/s); less is slower and softer
const PUT_AWAY = 0.5; // radians in one picture: the car did not drive there, it was put there
const STEP = 1 / 120; // seconds

class SeatLook {
  constructor() {
    this.restart();
  }

  restart() {
    this.lastHeading = null;
    this.turned = 0; // how far the car has swung round lately, radians to the right
    this.angle = 0; // how far the view is turned, radians to the right
    this.speed = 0; // of the view, radians per second
    this.shake = 0; // how much of the head's movement is seen, 0 to 1
  }

  /** "limp" says how hard the last knock was, 0 to 1, see driving/driver-jolt.js. */
  update(dt, heading, isReversing, limp) {
    const swing = this.lastHeading === null ? 0 : wrapAngle(heading - this.lastHeading);
    this.lastHeading = heading;
    if (Math.abs(swing) < PUT_AWAY) {
      this.turned += swing;
    }

    const steps = clamp(Math.ceil(dt / STEP), 1, 30);
    for (let i = 0; i < steps; i++) {
      this.step(dt / steps, isReversing, limp);
    }
  }

  step(dt, isReversing, limp) {
    this.turned *= Math.exp(-dt / MEMORY);
    const part = isReversing ? 0 : easeBetween(Math.abs(this.turned), SHARP, SHARPEST);
    const wanted = Math.sign(this.turned) * part * FARTHEST;
    // A spring that never swings past its goal: no jerk at the start and none at the end.
    this.speed += (CALM * CALM * (wanted - this.angle) - 2 * CALM * this.speed) * dt;
    this.angle += this.speed * dt;
    this.shake += (Math.min(1, limp * 2) - this.shake) * Math.min(1, dt * 14);
  }
}

export { SeatLook };
