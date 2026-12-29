// The other player's car in an online match. It drives here with the pedals and the wheel that came
// from the other phone, and is drawn to where that phone says it is. No graphics in here.
//
// What the phones tell each other about their own car, ten times a second, is a list of numbers:
// see "report" for its order. Both count the same seconds, so the time in it says how old it is.

import { clamp, wrapAngle } from '../numbers.js';
import { Vehicle } from './vehicle.js';

const LONGEST_GUESS = 0.5; // seconds: after that without news the car is thought to stop
const PULL = 9; // how fast a car that strayed is pulled back, a second
const LOST = 4; // metres: this far off it is put in place at once
const FARTHEST = 1000; // metres from the middle of the map; anything beyond makes no sense
const FASTEST = 60; // metres per second

const round = (value, units) => Math.round(value * units) / units;

/** "gestures" counts how often the driver has waved. */
function report(car, { time, isHonking, gestures }) {
  const { position, velocity, angularVelocity } = car;
  return [
    round(time, 1000),
    round(position[0], 1000),
    round(position[2], 1000),
    round(car.heading, 10000),
    round(velocity[0], 1000),
    round(velocity[2], 1000),
    round(-angularVelocity[1], 1000), // clockwise, like the heading
    round(car.steer, 1000),
    round(car.throttle, 100),
    round(car.brake, 100),
    car.direction < 0 ? 1 : 0,
    car.hold ? 1 : 0,
    isHonking ? 1 : 0,
    gestures,
  ];
}

/** Turns the list into names, or gives null if it can't be true: it comes from the internet. */
function readReport(list) {
  if (!Array.isArray(list) || list.length !== 14 || !list.every(Number.isFinite)) {
    return null;
  }

  const [time, x, z, heading, velocityX, velocityZ, turning, steer, throttle, brake] = list;
  const [isReversing, isHeld, isHonking, gestures] = list.slice(10);
  if (Math.max(Math.abs(x), Math.abs(z)) > FARTHEST || Math.hypot(velocityX, velocityZ) > FASTEST) {
    return null;
  }

  return {
    time,
    x,
    z,
    heading,
    velocityX,
    velocityZ,
    turning: clamp(turning, -10, 10),
    steer: clamp(steer, -1, 1),
    throttle: clamp(throttle, 0, 1),
    brake: clamp(brake, 0, 1),
    direction: isReversing ? -1 : 1,
    isHeld: Boolean(isHeld),
    isHonking: Boolean(isHonking),
    gestures,
  };
}

class RivalCar extends Vehicle {
  constructor(spec, world, x, z, heading) {
    super(spec, world, x, z, heading);
    this.news = null; // the latest report
  }

  /** Reports can overtake each other; an older one is no use. */
  receive(news) {
    if (!this.news || news.time > this.news.time) {
      this.news = news;
    }
  }

  /** One physics step; "time" is the seconds of the match. */
  follow(dt, time) {
    const { news } = this;
    if (news) {
      const isSilent = time - news.time > LONGEST_GUESS;
      this.steer = news.steer;
      this.throttle = isSilent ? 0 : news.throttle;
      this.brake = isSilent ? 1 : news.brake;
      this.direction = news.direction;
      this.hold = news.isHeld;
    }

    this.step(dt);
    if (news) {
      this.pullTowards(whereNow(news, time), dt);
    }
  }

  pullTowards(goal, dt) {
    const offX = goal.x - this.position[0];
    const offZ = goal.z - this.position[2];
    const isLost = Math.hypot(offX, offZ) > LOST;
    const part = isLost ? 1 : 1 - Math.exp(-PULL * dt);
    if (isLost) {
      const { world } = this;
      this.position[1] +=
        world.smooth(goal.x, goal.z) - world.smooth(this.position[0], this.position[2]);
    }

    this.position[0] += offX * part;
    this.position[2] += offZ * part;
    this.turnBy(wrapAngle(goal.heading - this.heading) * part);
    this.velocity[0] += (goal.velocityX - this.velocity[0]) * part;
    this.velocity[2] += (goal.velocityZ - this.velocity[2]) * part;
  }

  /** Around the vertical, clockwise seen from above. */
  turnBy(angle) {
    const s = Math.sin(-angle / 2);
    const c = Math.cos(-angle / 2);
    const [x, y, z, w] = this.rotation;
    this.rotation = [c * x + s * z, c * y + s * w, c * z - s * x, c * w - s * y];
  }

  /**
   * It knocks things over and shoves cars like the player's car does, but nothing stops it here:
   * the other phone has already worked out what that did to it. Walls are left to that phone too.
   */
  collide() {
    const { angularVelocity, position, velocity } = this;
    const before = [position, velocity, angularVelocity].map((vector) => vector.slice());
    this.touchObstacles(({ body, mass }) => body || mass);
    [this.position, this.velocity, this.angularVelocity] = before;
    this.hits.length = 0;
  }
}

/** Where the other car is by now, if it goes on as it did in its last report. */
function whereNow({ heading, time, turning, velocityX, velocityZ, x, z }, now) {
  const age = clamp(now - time, -LONGEST_GUESS, LONGEST_GUESS);
  const isSilent = now - time > LONGEST_GUESS;
  const sin = Math.sin((turning * age) / 2);
  const cos = Math.cos((turning * age) / 2);
  return {
    x: x + (velocityX * cos - velocityZ * sin) * age,
    z: z + (velocityZ * cos + velocityX * sin) * age,
    heading: heading + turning * age,
    velocityX: isSilent ? 0 : velocityX,
    velocityZ: isSilent ? 0 : velocityZ,
  };
}

export { RivalCar, readReport, report };
