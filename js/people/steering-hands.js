// Where the driver's two hands are on the steering wheel. In dry weather the right hand steers
// alone while the left arm rests in the open window. Only when the right one has been carried past
// 9 o'clock to the left, or past 5 o'clock to the right, does the left hand come in and help: then
// they turn the wheel hand over hand. No graphics here.
//
// Angles are in radians, clockwise from the top of the wheel as the driver sees it.

import { clamp, ease } from '../numbers.js';

const HOUR = Math.PI / 6;
const HOME = [-2 * HOUR, 2 * HOUR]; // left and right hand while the wheel is straight
// How far each hand goes with the wheel, and where it takes hold again for more of the same turn.
const REACH = [
  { least: -5 * HOUR, most: 0.5 * HOUR },
  { least: -3 * HOUR, most: 5 * HOUR },
];
const NEXT_HOLD = [
  { toLeft: -0.7 * HOUR, toRight: -3.4 * HOUR },
  { toLeft: 2 * HOUR, toRight: HOUR },
];
const SLIPS = 0.8 * HOUR; // beyond its reach the wheel slides through a hand
const GAP = 1.5 * HOUR; // between the hands when one takes hold next to the other
const NEARLY_STRAIGHT = 3 * HOUR; // here the right hand goes back to its usual place
const NEAR_HOME = 0.3; // radians
const TO_WINDOW = 0.5; // seconds
const FROM_WINDOW = 0.3;

class SteeringHand {
  constructor(i) {
    this.side = i ? 1 : -1;
    this.reach = REACH[i];
    this.home = HOME[i]; // while the wheel is straight
    this.angle = this.home;
    this.isGoingHome = false;
    this.from = 0; // these three while it takes a new hold
    this.to = 0;
    this.duration = 1; // seconds
    this.part = 1; // of the way there, 1 when it is there
    this.away = 0; // of the way to the window, 0 to 1
  }

  get isHolding() {
    return this.part >= 1 && this.away <= 0;
  }

  get isOutOfReach() {
    return this.angle < this.reach.least || this.angle > this.reach.most;
  }

  /** How far it is off the rim, 0 to 1. */
  get lift() {
    return this.part >= 1 ? 0 : Math.sin(this.part * Math.PI);
  }

  isNearHome(wheel) {
    return Math.abs(this.angle - this.home - wheel) < NEAR_HOME;
  }

  /** Back to the usual place, which moves with the wheel meanwhile. */
  goHome(wheel) {
    this.takeHoldAt(this.home + wheel);
    this.isGoingHome = true;
  }

  takeHoldAt(angle) {
    this.isGoingHome = false;
    this.from = this.angle;
    this.to = angle;
    this.duration = 0.18 + 0.06 * Math.abs(angle - this.angle);
    this.part = 0;
  }

  follow(dt, turned) {
    if (this.part < 1) {
      this.to += this.isGoingHome ? turned : 0;
      this.part = Math.min(1, this.part + dt / this.duration);
      this.angle = this.from + (this.to - this.from) * ease(this.part);
    } else if (this.away <= 0) {
      const { least, most } = this.reach;
      this.angle = clamp(this.angle + turned, least - SLIPS, most + SLIPS);
    }
  }
}

class SteeringHands {
  constructor() {
    this.left = new SteeringHand(0);
    this.right = new SteeringHand(1);
    this.both = [this.left, this.right];
    this.isHelping = false; // the left hand, or it is on its way
    this.direction = -1; // the wheel was last turned to the left (-1) or right (1)
    this.lastWheel = null;
  }

  /**
   * "wheel" is how far the wheel is turned to the right. "canRest": the left arm may lie in the
   * window. "isRightBusy": that hand is at the gear stick. "isLeftNeeded": it has to hold the wheel
   * for another reason than the turn.
   */
  step(dt, wheel, { canRest = false, isRightBusy = false, isLeftNeeded = false } = {}) {
    const { left, right } = this;
    const isNew = this.lastWheel === null;
    const turned = isNew ? 0 : wheel - this.lastWheel;
    this.lastWheel = wheel;
    if (Math.abs(turned) > 1e-3) {
      this.direction = Math.sign(turned);
    }

    left.follow(dt, turned);
    if (isRightBusy) {
      right.part = 1;
      right.angle = clamp(HOME[1] + wheel, right.reach.least, right.reach.most);
    } else {
      right.follow(dt, turned);
    }

    this.isHelping ||= right.isOutOfReach || isLeftNeeded;
    this.comeOrGo(dt, canRest && !this.isHelping, isNew);
    if (left.isHolding && right.isHolding && !isRightBusy) {
      this.changeHold(wheel, Math.abs(turned) < 1e-3, isLeftNeeded);
    }

    if (!this.isHelping && right.isHolding && Math.abs(turned) < 1e-3) {
      right.angle += (HOME[1] + wheel - right.angle) * Math.min(1, dt * 2);
    }
  }

  /** The left hand on its way to the window or back to the wheel. */
  comeOrGo(dt, isResting, isNew) {
    const { direction, left } = this;
    if (isNew) {
      left.away = isResting ? 1 : 0;
    } else if (isResting) {
      left.away = Math.min(1, left.away + dt / TO_WINDOW);
    } else if (left.away > 0) {
      if (left.away >= 1) {
        left.angle = direction < 0 ? NEXT_HOLD[0].toLeft : NEXT_HOLD[0].toRight;
        left.part = 1;
      }

      left.away = Math.max(0, left.away - dt / FROM_WINDOW);
    }
  }

  /** Both hold the wheel: one of them may let go to take hold somewhere else. */
  changeHold(wheel, isStill, isLeftNeeded) {
    const { direction, left, right } = this;
    if (this.isStraightening(wheel)) {
      if (!right.isNearHome(wheel)) {
        right.goHome(wheel);
      } else if (!isLeftNeeded) {
        this.isHelping = false;
      }

      if (isStill && right.isHolding && !left.isNearHome(wheel)) {
        left.goHome(wheel);
      }
    } else if (right.isOutOfReach) {
      const { toLeft, toRight } = NEXT_HOLD[1];
      right.takeHoldAt(direction < 0 ? toLeft : Math.max(toRight, left.angle + GAP));
    } else if (left.isOutOfReach) {
      const { toLeft, toRight } = NEXT_HOLD[0];
      left.takeHoldAt(Math.min(direction < 0 ? toLeft : toRight, right.angle - GAP));
    }
  }

  /** The right hand can take hold where it will be at its usual place when the wheel is straight. */
  isStraightening(wheel) {
    const home = HOME[1] + wheel;
    const { least, most } = this.right.reach;
    const isTurningBack = this.direction !== Math.sign(wheel);
    const isWithinReach = home > least + NEAR_HOME && home < most - NEAR_HOME;
    return isWithinReach && (isTurningBack || Math.abs(wheel) < NEARLY_STRAIGHT);
  }
}

export { HOUR, SteeringHands };
