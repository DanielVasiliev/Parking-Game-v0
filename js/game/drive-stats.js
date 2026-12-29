// The numbers under the score: how far, how fast, how smoothly the pictures came, and what the
// drive did to the car, the people and the city. They cost and give no points. No graphics in here,
// so it also runs in Node for tests.

import { CityBill } from './city-bill.js';

const STANDING = 0.05; // metres per second: the springs always move a little
const PAUSE = 1; // seconds between two pictures: the page was hidden, that is no slow device

// How much each part counts towards the damage of the whole car.
const WEIGHTS = {
  front: 4,
  back: 4,
  left: 3,
  right: 3,
  leftDoor: 2,
  rightDoor: 2,
  windscreen: 2,
  rearWindow: 2,
  exhaust: 2,
};
const WORST = 3; // the highest level of a part, see driving/damage.js

class DriveStats {
  constructor() {
    this.distance = 0; // metres, backwards too
    this.topSpeed = 0; // metres per second
    this.frames = 0;
    this.frameTime = 0; // seconds
    this.bill = new CityBill();
  }

  /** After each step of the car. */
  step(dt, { velocity }) {
    const speed = Math.hypot(velocity[0], velocity[2]);
    if (speed > STANDING) {
      this.distance += speed * dt;
      this.topSpeed = Math.max(this.topSpeed, speed);
    }
  }

  /** After each picture, with the seconds since the last one. */
  countFrame(seconds) {
    if (seconds > 0 && seconds < PAUSE) {
      this.frames++;
      this.frameTime += seconds;
    }
  }

  /** Everything at the end of the drive. */
  read({ damage, obstacles, traffic }) {
    this.bill.addKnockedAlong(obstacles);
    return {
      distance: this.distance,
      topSpeed: this.topSpeed * 3.6, // km/h
      fps: this.frameTime ? Math.round(this.frames / this.frameTime) : null,
      carDamage: percentDamaged(damage.levels),
      scared: traffic.scared.size,
      struck: traffic.struck,
      city: this.bill.read(),
    };
  }
}

/** 0 for a car without a scratch, 100 with every part at its worst. */
function percentDamaged(levels) {
  let sum = 0;
  let most = 0;
  for (const [part, level] of Object.entries(levels)) {
    const weight = WEIGHTS[part] ?? 1;
    sum += level * weight;
    most += WORST * weight;
  }

  return Math.ceil((100 * sum) / most);
}

export { DriveStats, percentDamaged };
