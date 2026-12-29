// A part of a car that has come loose at one end: it turns round the end that still holds, and
// rocks when the car brakes or goes over a bump.

const T = THREE;
const STIFFNESS = 90; // of the metal that still holds, per second squared
const DAMPING = 3.2; // per second
const LONGEST_STEP = 1 / 60; // seconds
const FARTHEST_SWING = 0.12; // radians from where it hangs

class HangingPart {
  /**
   * "meshes" are in the car's own space, and so are "pivot", the end that holds, and "axis", what it
   * turns round. Something on a cable swings farther than metal that is bent.
   */
  constructor(meshes, pivot, axis, { farthest = FARTHEST_SWING, stiffness = STIFFNESS } = {}) {
    this.farthest = farthest;
    this.stiffness = stiffness;
    this.group = new T.Group();
    this.group.position.set(...pivot);
    this.part = new T.Group();
    this.part.position.set(-pivot[0], -pivot[1], -pivot[2]);
    this.part.add(...meshes);
    this.group.add(this.part);
    this.axis = new T.Vector3(...axis).normalize();
    this.angle = 0;
    this.goal = 0; // radians
    this.speed = 0;
  }

  /** Once per picture. "push" is how hard the car shakes it, in metres per second squared. */
  swing(dt, push) {
    for (let left = Math.min(dt, 0.1); left > 0; left -= LONGEST_STEP) {
      const step = Math.min(left, LONGEST_STEP);
      const pull = this.stiffness * (this.goal - this.angle) - DAMPING * this.speed + push;
      this.speed += pull * step;
      this.angle += this.speed * step;
    }

    const swung = this.angle - this.goal;
    if (Math.abs(swung) > this.farthest && this.isSettled) {
      this.angle = this.goal + Math.sign(swung) * this.farthest;
      this.speed *= -0.3;
    }

    this.isSettled ||= Math.abs(swung) < this.farthest;
    this.group.quaternion.setFromAxisAngle(this.axis, this.angle);
  }
}

export { HangingPart };
