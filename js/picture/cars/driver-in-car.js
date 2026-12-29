// The driver of a car, thrown about in the seat as the car brakes, turns and crashes.

import { Jolt } from '../../driving/driver-jolt.js';
import { makeDriver } from '../../people/driver.js';

const T = THREE;

class DriverInCar {
  /**
   * "look" says who it is, null for an empty car. "stick" is the gear stick and "level" the detail,
   * as for makeDriver.
   */
  constructor(look, seat, stick, level) {
    this.driver = look === null ? null : makeDriver(look, seat, stick, level);
    this.group = this.driver?.group || null;
    this.jolt = new Jolt();
    this.toCar = new T.Quaternion();
    this.intoCar = (vector) => new T.Vector3(...vector).applyQuaternion(this.toCar).toArray();
  }

  /** How far a jolt has thrown the head, for the camera. */
  get headShift() {
    return this.driver?.headShift;
  }

  /**
   * "turn" is how the car lies in the town, "velocity" and "spin" are its movement, and "controls"
   * is what the driver does: { wheel, gear, steer, isInside, temper }.
   */
  update(dt, turn, velocity, spin, controls) {
    this.toCar.copy(turn).invert();
    this.jolt.step(dt, velocity, spin, this.intoCar);
    this.driver?.update(dt, { ...controls, jolt: this.jolt });
  }
}

export { DriverInCar };
