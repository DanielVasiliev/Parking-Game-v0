// Boxes that lie loose in the back of a truck. They have a small physics world of their own
// (Rapier), fixed to the bed: when the truck brakes, turns, leans or jumps over a hole, the pull of
// gravity in there changes, and they slide, tip and knock into each other. Only the one on top can
// fall over the edge; then it goes on in the street like any other loose thing (crash.js).

import * as Crash from './crash.js';
import * as Physics from './vehicle.js';

// The bed, from tools/truck.py, measured from the front axle; heights are from the ground.
const BED = { floor: 0.557, rim: 0.86, half: 0.604, from: 0.997, to: 2.405 };
const STEP = 1 / 100;
const KEPT = (1 << 16) | 15;
const FREE = (2 << 16) | 7;
const BOARD = (4 << 16) | 3;
const CAGE = (8 << 16) | 1;
// [x, z, width, height, length, kilograms, what it is]; the last one stands on top of another.
const BOXES = [
  [-0.3, 1.21, 0.48, 0.25, 0.36, 11, 'greens'],
  [0.27, 1.2, 0.42, 0.21, 0.34, 9, 'plain'],
  [0.28, 1.67, 0.5, 0.25, 0.38, 12, 'oranges'],
  [-0.28, 1.7, 0.4, 0.325, 0.4, 10, 'plain'],
  [0.04, 2.17, 0.46, 0.21, 0.32, 8, 'bottles'],
  [-0.28, 1.7, 0.4, 0.24, 0.3, 6, 'plain'],
];

class Cargo {
  constructor(R, spec) {
    const zf = (this.zf = -spec.wheelbase * (1 - spec.frontWeight));
    const w = (this.w = new R.World({ x: 0, y: -9.81, z: 0 }));
    const { floor, rim, half, from, to } = BED;
    const mid = zf + (from + to) / 2;
    const long = (to - from) / 2;
    const solid = (x, y, z, a, h, l, group, mu = 0.2) =>
      w.createCollider(
        R.ColliderDesc.cuboid(a, h, l)
          .setTranslation(x, y, z)
          .setFriction(mu)
          .setCollisionGroups(group),
      );
    w.timestep = STEP;
    this.cg = spec.cgHeight;
    this.left = 0;
    this.knock = 0;
    this.lost = false;
    this.pull = [0, -9.81, 0];
    solid(0, floor - 0.1, mid, half + 0.1, 0.1, long + 0.1, BOARD, 0.2);
    for (const q of [-1, 1]) {
      solid(q * (half + 0.05), (floor + rim) / 2, mid, 0.05, (rim - floor) / 2, long + 0.1, BOARD);
      solid(q * (half + 0.1), rim + 0.6, mid, 0.1, 0.6, long + 0.1, CAGE);
    }

    solid(0, (floor + rim) / 2, zf + to + 0.05, half, (rim - floor) / 2, 0.05, BOARD);
    solid(0, 1.05, zf + from - 0.09, half, 0.5, 0.09, BOARD);
    solid(0, rim + 0.6, zf + to + 0.1, half + 0.1, 0.6, 0.1, CAGE);
    solid(0, rim + 0.75, mid, half, 0.1, long, CAGE);
    this.boxes = BOXES.map(([x, z, a, h, l, m], i) => {
      const top = i === BOXES.length - 1;
      const y = floor + h / 2 + (top ? BOXES[3][3] + 0.004 : 0.002);
      const b = w.createRigidBody(
        R.RigidBodyDesc.dynamic()
          .setTranslation(x, y, zf + z)
          .setCanSleep(false)
          .setAngularDamping(0.4),
      );
      w.createCollider(
        R.ColliderDesc.roundCuboid(a / 2 - 0.008, h / 2 - 0.008, l / 2 - 0.008, 0.008)
          .setMass(m)
          .setFriction(top ? 0.7 : 0.34)
          .setRestitution(0.08)
          .setCollisionGroups(top ? FREE : KEPT),
        b,
      );
      return { b, v: [0, 0, 0] };
    });
    for (let i = 0; i < 60; i++) {
      w.step();
    } // they settle before the drive
  }

  step(dt, car) {
    this.left += dt;
    if (this.left < STEP) {
      return;
    }

    const T = this.left;
    this.left = 0;
    const { rot } = Physics;
    const r = rot(car.q, [0, 0.8 - this.cg, this.zf + 1.7]);
    const v = [
      car.v[0] + car.w[1] * r[2] - car.w[2] * r[1],
      car.v[1] + car.w[2] * r[0] - car.w[0] * r[2],
      car.v[2] + car.w[0] * r[1] - car.w[1] * r[0],
    ];
    const was = this.was || v;
    this.was = v;
    const g = rot(
      car.q,
      [-(v[0] - was[0]) / T, -9.81 - (v[1] - was[1]) / T, -(v[2] - was[2]) / T],
      true,
    );
    for (let i = 0; i < 3; i++) {
      this.pull[i] += (Math.max(-28, Math.min(28, g[i])) - this.pull[i]) * 0.6;
    }

    const G = this.w.gravity;
    G.x = this.pull[0];
    G.y = this.pull[1];
    G.z = this.pull[2];
    this.w.step();
    for (const [i, k] of this.boxes.entries()) {
      if (!k.b) {
        continue;
      }

      const n = k.b.linvel();
      const jump = Math.hypot(
        n.x - k.v[0] - this.pull[0] * STEP,
        n.y - k.v[1] - this.pull[1] * STEP,
        n.z - k.v[2] - this.pull[2] * STEP,
      );
      k.v = [n.x, n.y, n.z];
      if (jump > 0.35) {
        this.knock = Math.max(this.knock, jump);
      }

      if (i === this.boxes.length - 1) {
        this.watch(k, car);
      }
    }
  }

  // Has the one on top gone over the edge?
  watch(k, car) {
    const p = k.b.translation();
    const out = Math.abs(p.x) > BED.half + 0.06 || p.z > this.zf + BED.to + 0.07;
    if (!out) {
      return;
    }

    const { rot } = Physics;
    const q = k.b.rotation();
    const n = k.b.linvel();
    const r = rot(car.q, [p.x, p.y - this.cg, p.z]);
    const a = car.q;
    const own = rot(car.q, [n.x, n.y, n.z]);
    const Q = {
      x: a[3] * q.x + a[0] * q.w + a[1] * q.z - a[2] * q.y,
      y: a[3] * q.y - a[0] * q.z + a[1] * q.w + a[2] * q.x,
      z: a[3] * q.z + a[0] * q.y - a[1] * q.x + a[2] * q.w,
      w: a[3] * q.w - a[0] * q.x - a[1] * q.y - a[2] * q.z,
    };
    const v = {
      x: car.v[0] + car.w[1] * r[2] - car.w[2] * r[1] + own[0],
      y: car.v[1] + car.w[2] * r[0] - car.w[0] * r[2] + own[1],
      z: car.v[2] + car.w[0] * r[1] - car.w[1] * r[0] + own[2],
    };
    const w = k.b.angvel();
    const spin = rot(car.q, [w.x, w.y, w.z]);
    this.lost = true;
    this.w.removeRigidBody(k.b);
    k.b = null;
    const at = { x: car.p[0] + r[0], y: car.p[1] + r[1], z: car.p[2] + r[2] };
    k.o = { x: at.x, z: at.z, hx: 0.2, hz: 0.15, a: 0, kind: 'parcel', mass: 6 };
    car.world.loose?.toss(k.o, at, Q, v, { x: spin[0], y: spin[1], z: spin[2] });
  }

  free() {
    this.w.free();
  }
}
let last = null;
const make = (spec) => {
  last?.free();
  last = null;
  const R = Crash.lib;
  return spec.look.model === 'truck' && R ? (last = new Cargo(R, spec)) : null;
};

export { make, BED, BOXES, Cargo };
