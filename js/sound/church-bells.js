// The church bell tells the hour: it strikes once in a drive, when you come close to the church,
// as often as the time of day asks for.

import { LANDMARK_REACH } from './hearing.js';

const STROKES = { sunrise: 6, noon: 12, sunset: 6, night: 10 };
const INTERVAL = 1.5; // seconds from stroke to stroke
const FIRST = 0.4; // seconds until the first one
const TAIL = 6; // seconds until the last one has rung out and the bell hangs still

class HourBell {
  constructor(def, time) {
    const church = (def.landmarks || []).find((landmark) => landmark.kind === 'church');
    this.place = church && { x: church.x, z: church.z };
    this.strokes = STROKES[time];
    this.lastStroke = FIRST + (this.strokes - 1) * INTERVAL;
    this.time = -1; // seconds since it began; below 0 it has not begun
  }

  distance(x, z) {
    return this.place ? Math.hypot(x - this.place.x, z - this.place.z) : Infinity;
  }

  /** x and z are where the car is. Gives the place of the bell when it strikes now, or null. */
  step(dt, x, z) {
    if (!this.place) {
      return null;
    }

    if (this.time < 0) {
      if (this.distance(x, z) < LANDMARK_REACH) {
        this.time = 0;
      }

      return null;
    }

    const struck = this.strokesUntil(this.time);
    this.time += dt;
    return this.strokesUntil(this.time) > struck ? this.place : null;
  }

  strokesUntil(time) {
    return Math.max(0, Math.min(this.strokes, Math.floor((time - FIRST) / INTERVAL) + 1));
  }

  /** How far the bell has swung out. It is at the end of its swing whenever it strikes. */
  get angle() {
    const end = this.lastStroke + TAIL;
    if (this.time < 0 || this.time > end) {
      return 0;
    }

    const growing = Math.min(1, this.time / 3);
    const fading = Math.min(1, (end - this.time) / TAIL);
    return 0.8 * growing * fading * Math.cos(((this.time - FIRST) / INTERVAL) * Math.PI);
  }
}

export { HourBell, INTERVAL, STROKES };
