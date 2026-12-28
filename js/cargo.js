// Boxes that lie loose in the back of a truck. They have a small physics world of their own
// (Rapier), fixed to the bed: when the truck brakes, turns, leans or jumps over a hole, the pull of
// gravity in there changes, and they slide, tip and knock into each other. Only the one on top can
// fall over the edge; then it goes on in the street like any other loose thing (crash.js).
(function (root) {
  'use strict';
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
        solid(
          q * (half + 0.05),
          (floor + rim) / 2,
          mid,
          0.05,
          (rim - floor) / 2,
          long + 0.1,
          BOARD,
        );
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
      const { rot } = root.Physics;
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

      const { rot } = root.Physics;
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
    const R = root.Crash?.lib;
    return spec.look.model === 'truck' && R ? (last = new Cargo(R, spec)) : null;
  };

  // ---------- how they look: crates of thin boards with things in them
  const T = root.THREE;

  function crate(k, w, h, l, what, n) {
    const wood = ['#a98a5e', '#97774e', '#b59a6d', '#8d6d47'];
    const tone = (i) => wood[(i * 7 + n * 3) % 4];
    const t = 0.012;
    const rows = h > 0.23 ? 3 : 2;
    const high = h / rows - 0.014;
    k.of('wood');
    let i = 0;
    for (const q of [-1, 1]) {
      for (let j = 0; j < rows; j++) {
        const y = -h / 2 + high / 2 + 0.004 + j * (h / rows);
        k.box(q * (w / 2 - t / 2), y, 0, t, high, l, tone(i++));
        k.box(0, y, q * (l / 2 - t / 2), w - t * 2, high, t, tone(i++));
      }
    }

    for (const x of [-1, 1]) {
      for (const z of [-1, 1]) {
        k.box(x * (w / 2 - t - 0.012), 0, z * (l / 2 - t - 0.012), 0.024, h, 0.024, '#7f623f');
      }
    }

    for (let j = 0; j < 4; j++) {
      k.box(((j - 1.5) * w) / 4.2, -h / 2 + 0.008, 0, w / 4.6, 0.01, l - t * 2, tone(i++));
    }

    if (what === 'plain') {
      for (let j = 0; j < 4; j++) {
        k.box(
          ((j - 1.5) * (w - 0.01)) / 4,
          h / 2 - 0.005,
          0,
          (w - 0.01) / 4 - 0.008,
          0.011,
          l,
          tone(i++),
        );
      }

      return;
    }

    const r = (m) => (((Math.sin(m * 127.1 + n * 31.7) * 43758.5) % 1) + 1) % 1;
    k.of('plain');
    if (what === 'bottles') {
      for (let a = 0; a < 6; a++) {
        for (let b = 0; b < 4; b++) {
          const x = ((a - 2.5) * (w - 0.05)) / 6;
          const z = ((b - 1.5) * (l - 0.05)) / 4;
          const c = ['#2f4a34', '#35523a', '#4a3a22'][(a + b * 2) % 3];
          k.add(
            new T.CylinderGeometry(0.029, 0.029, 0.17, 9),
            c,
            new T.Matrix4().setPosition(x, -h / 2 + 0.1, z),
          )
            .add(
              new T.CylinderGeometry(0.01, 0.026, 0.07, 9),
              c,
              new T.Matrix4().setPosition(x, -h / 2 + 0.218, z),
            )
            .add(
              new T.CylinderGeometry(0.011, 0.011, 0.014, 7),
              '#b9a36a',
              new T.Matrix4().setPosition(x, -h / 2 + 0.258, z),
            );
        }
      }

      return;
    }

    k.box(
      0,
      h / 2 - 0.07,
      0,
      w - t * 2,
      0.02,
      l - t * 2,
      what === 'oranges' ? '#8a4a18' : '#3d5230',
    );
    const s = what === 'oranges' ? 0.036 : 0.055;
    for (let j = 0; j < (what === 'oranges' ? 60 : 26); j++) {
      const x = (r(j) - 0.5) * (w - 0.1);
      const z = (r(j + 99) - 0.5) * (l - 0.1);
      if (what === 'oranges') {
        k.add(
          new T.SphereGeometry(s, 9, 7),
          ['#d8782a', '#e08a34', '#cf6c22'][j % 3],
          new T.Matrix4().setPosition(x, h / 2 - 0.045 + r(j + 7) * 0.028, z),
        );
      } else {
        k.add(
          new T.IcosahedronGeometry(s, 1).scale(1, 0.7, 1),
          ['#6f8f4c', '#5f7a4a', '#8a9a5c'][j % 3],
          new T.Matrix4().makeRotationY(j).setPosition(x, h / 2 - 0.045 + r(j + 7) * 0.02, z),
        );
      }
    }
  }

  function show(spec) {
    if (spec.look.model !== 'truck') {
      return null;
    }

    const g = new T.Group();
    const zf = -spec.wheelbase * (1 - spec.frontWeight);
    const mat = Surface.shade(
      new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }),
      'plain',
    );
    const inv = new T.Matrix4();
    const one = new T.Vector3(1, 1, 1);
    const at = new T.Vector3();
    const q = new T.Quaternion();
    const list = BOXES.map(([x, z, w, h, l, m, what], i) => {
      const k = new CarModel.Parts();
      crate(k, w, h, l, what, i);
      const mesh = new T.Mesh(k.geo(), mat);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.position.set(x, BED.floor + h / 2 + (i === BOXES.length - 1 ? BOXES[3][3] : 0), zf + z);
      g.add(mesh);
      return mesh;
    });
    return {
      g,
      follow(cargo, truck) {
        if (!cargo) {
          return;
        }

        cargo.boxes.forEach((k, i) => {
          const m = list[i];
          if (k.b) {
            const p = k.b.translation();
            const r = k.b.rotation();
            m.position.set(p.x, p.y, p.z);
            m.quaternion.set(r.x, r.y, r.z, r.w);
          } else if (k.o?.pose) {
            truck.updateMatrixWorld();
            g.updateMatrixWorld();
            inv
              .copy(g.matrixWorld)
              .invert()
              .multiply(new T.Matrix4().compose(at.set(...k.o.pose.p), q.set(...k.o.pose.q), one))
              .decompose(m.position, m.quaternion, m.scale);
          } else {
            m.visible = false;
          }
        });
      },
    };
  }

  root.Cargo = { make, show, BED, BOXES, Cargo };
})(
  typeof module === 'undefined'
    ? window
    : Object.assign(module.exports, {
        Physics: require('./physics.js').Physics,
        Crash: require('./crash.js').Crash,
      }),
);
