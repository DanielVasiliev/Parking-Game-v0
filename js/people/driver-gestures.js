// What the player's driver thinks of everybody else, said with the hands: an open palm that chops
// down, or all fingertips together and shaken. Temper knows which one and at whom;
// driver-hands.js makes the hands, crowd.js moves the arm.

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

class Temper {
  // In rain and snow (not "dry") the driver's window is shut. It is wound down for a gesture and
  // up again after it. "pane": 0 is shut, 1 is down.
  constructor(dry) {
    Object.assign(this, {
      dry,
      pane: dry ? 1 : 0,
      kind: 'wave',
      w: 0,
      beat: 0,
      gaze: 0,
      left: 0,
      who: null,
      horn: 0,
      honks: false,
    });
  }

  // The button was pressed: the other gesture than last time, at whoever is nearest in front.
  show(car, traffic) {
    let best = 16;
    this.who = null;
    for (const list of [traffic.people, traffic.riders.map((a) => a.o)]) {
      for (const q of list) {
        const [f, r] = this.seen(car, q);
        const d = Math.hypot(f, r) * (q.doll ? 0.5 : 1);
        if (d < best && f > -0.4 * d) {
          best = d;
          this.who = q;
        }
      }
    }

    this.kind = this.kind === 'purse' ? 'wave' : 'purse';
    this.left = 2.4;
    this.beat = 0;
  }

  seen(car, q) {
    const s = Math.sin(car.heading);
    const c = Math.cos(car.heading);
    const x = q.x - car.position[0];
    const z = q.z - car.position[2];
    return [x * s - z * c, x * c + z * s];
  } // how far ahead and to the right

  step(dt, car) {
    this.horn += ((this.honks ? 1 : 0) - this.horn) * Math.min(1, dt * 16);
    const wanted = this.left > 0 || this.w > 0.03;
    this.pane = clamp(this.pane + (this.dry || wanted ? dt / 0.32 : -dt / 0.7), 0, 1);
    const on = this.left > 0.3 && this.pane > 0.7;
    if (this.left > 0 && this.pane > 0.7) {
      this.left -= dt;
      this.beat += dt;
      if (this.who) {
        const [f, r] = this.seen(car, this.who);
        this.gaze = clamp(-Math.atan2(r, f), -1.15, 1.15);
      } else {
        this.gaze = 0;
      }
    }

    this.w += ((on ? 1 : 0) - this.w) * Math.min(1, dt * (on ? 11 : 7));
  }
}

export { Temper };
