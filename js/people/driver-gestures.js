// What the player's driver thinks of everybody else, said with the hands: an open palm that chops
// down ("wave"), or all fingertips together and shaken ("purse"). Temper knows which one and at
// whom. driver-arms.js moves the arm, driver-hands.js makes the hands. No graphics here.

import { clamp } from '../numbers.js';

const LASTS = 2.4; // seconds
const FARTHEST = 16; // metres to whoever it is meant for

class Temper {
  /**
   * In rain and snow (not "isDry") the driver's window is shut. It is wound down for a gesture and
   * up again after it.
   */
  constructor(isDry) {
    this.isDry = isDry;
    this.windowOpen = isDry ? 1 : 0;
    this.kind = 'wave';
    this.strength = 0; // how far the arm is on its way from the wheel to the gesture, 0 to 1
    this.beat = 0; // seconds of the gesture so far
    this.gaze = 0; // where the driver looks, radians to the left
    this.secondsLeft = 0;
    this.target = null; // whom it is meant for: anything with x and z
    this.horn = 0; // how far the hand is on its way to the horn, 0 to 1
    this.isHonking = false;
  }

  /** The button was pressed: the other gesture than last time, at whoever is nearest in front. */
  show(car, { people, riders }) {
    let nearest = FARTHEST;
    this.target = null;
    for (const other of [...people, ...riders.map((rider) => rider.obstacle)]) {
      const [ahead, right] = seenFrom(car, other);
      const distance = Math.hypot(ahead, right) * (other.doll ? 0.5 : 1); // rather who was hit
      if (distance < nearest && ahead > -0.4 * distance) {
        nearest = distance;
        this.target = other;
      }
    }

    this.kind = this.kind === 'purse' ? 'wave' : 'purse';
    this.secondsLeft = LASTS;
    this.beat = 0;
  }

  step(dt, car) {
    this.horn += ((this.isHonking ? 1 : 0) - this.horn) * Math.min(1, dt * 16);
    const needsWindow = this.isDry || this.secondsLeft > 0 || this.strength > 0.03;
    this.windowOpen = clamp(this.windowOpen + (needsWindow ? dt / 0.32 : -dt / 0.7), 0, 1);
    const isOpen = this.windowOpen > 0.7;
    const isShown = isOpen && this.secondsLeft > 0.3;
    if (isOpen && this.secondsLeft > 0) {
      this.secondsLeft -= dt;
      this.beat += dt;
      this.gaze = 0;
      if (this.target) {
        const [ahead, right] = seenFrom(car, this.target);
        this.gaze = clamp(-Math.atan2(right, ahead), -1.15, 1.15);
      }
    }

    this.strength += ((isShown ? 1 : 0) - this.strength) * Math.min(1, dt * (isShown ? 11 : 7));
  }
}

/** How far ahead of the car something is and how far to the right, in metres. */
function seenFrom(car, { x, z }) {
  const sin = Math.sin(car.heading);
  const cos = Math.cos(car.heading);
  const apartX = x - car.position[0];
  const apartZ = z - car.position[2];
  return [apartX * sin - apartZ * cos, apartX * cos + apartZ * sin];
}

export { Temper };
