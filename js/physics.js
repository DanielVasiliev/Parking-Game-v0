// Vehicle physics. No graphics in here, so it also runs in Node for tests.
// Units: metres, kilograms, seconds, newtons. Car axes: x right, y up, -z forward.
(function (root) {
  'use strict';
  const G = 9.81;
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const cross = (a, b) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const unit = (a) => {
    const l = Math.hypot(a[0], a[1], a[2]) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  };

  // Rotate v by quaternion q = [x,y,z,w]; inv rotates back into car axes.
  function rot(q, v, inv) {
    const s = inv ? -1 : 1;
    const x = q[0] * s;
    const y = q[1] * s;
    const z = q[2] * s;
    const w = q[3];
    const tx = 2 * (y * v[2] - z * v[1]);
    const ty = 2 * (z * v[0] - x * v[2]);
    const tz = 2 * (x * v[1] - y * v[0]);
    return [
      v[0] + w * tx + y * tz - z * ty,
      v[1] + w * ty + z * tx - x * tz,
      v[2] + w * tz + x * ty - y * tx,
    ];
  }

  function curve(points, x) {
    if (x <= points[0][0]) {
      return points[0][1];
    }

    for (let i = 1; i < points.length; i++) {
      if (x < points[i][0]) {
        const [a, p] = points[i - 1];
        const [b, q] = points[i];
        return p + ((q - p) * (x - a)) / (b - a);
      }
    }

    return points[points.length - 1][1];
  }

  // metres between a wheel at rest and the top of its arch, and how far it hangs down when the car
  // is in the air
  const ARCH = { up: 0.045, down: 0.05 };

  class Vehicle {
    // world needs height(x,z) and surface(x,z) => {mu, type}; obstacles are [{x,z,hx,hz,a}] boxes
    // seen from above.
    constructor(spec, world, x, z, heading) {
      Object.assign(this, { spec, world });
      const s = spec;
      const L = s.wheelbase;
      const front = s.frontWeight;
      this.v = [0, 0, 0];
      this.w = [0, 0, 0];
      this.q = [0, Math.sin(-heading / 2), 0, Math.cos(-heading / 2)];
      this.I = [
        (s.mass * (s.length ** 2 + s.height ** 2)) / 12,
        (s.mass * (s.length ** 2 + s.width ** 2)) / 12,
        (s.mass * (s.width ** 2 + s.height ** 2)) / 11,
      ];
      const zf = -L * (1 - front);
      const zr = L * front;
      this.wheels = [
        [-1, zf],
        [1, zf],
        [-1, zr],
        [1, zr],
      ].map(([side, wz], i) => {
        const load = (s.mass * G * (i < 2 ? front : 1 - front)) / 2;
        const k = (load / G) * (2 * Math.PI * s.rideHz) ** 2;
        return {
          x: s.single && i < 2 ? 0 : (side * s.track) / 2,
          z: wz,
          // a single front wheel is two halves in one place
          load0: load,
          k,
          c: 2 * s.damping * Math.sqrt((k * load) / G),
          sag: load / k,
          disp: 0,
          spin: 0,
          turn: 0,
          steer: 0,
          dx: 0,
          dy: 0,
          N: load,
          used: 0,
          slip: 0,
          surface: 'asphalt',
          ground: true,
        };
      });
      this.p = [x, world.height(x, z) + s.cgHeight, z];
      this.throttle = this.brake = this.steer = 0;
      this.hold = true;
      this.gear = 0;
      this.dir = 1;
      this.shift = 0;
      this.rpm = s.engine.idle;
      this.time = 0;
      this.accel = [0, 0, 0];
      this.hits = [];
      this.settle();
    }

    // Drop the car onto the slope before play starts.
    settle() {
      for (let i = 0; i < 700; i++) {
        this.step(1 / 300);
      }

      this.v = [0, 0, 0];
      this.w = [0, 0, 0];
      this.hits = [];
      this.time = 0;
    }

    get speed() {
      return -rot(this.q, this.v, true)[2];
    }

    get heading() {
      const f = rot(this.q, [0, 0, -1]);
      return Math.atan2(f[0], -f[2]);
    }

    // Drive (1) or reverse (-1). It goes in while the car still rolls, up to 10 km/h: the engine
    // then turns the driven wheels against the way the car moves, and the tyres' grip decides how
    // fast it stops and whether they spin.
    select(dir) {
      if (dir === this.dir) {
        return true;
      }

      if (Math.abs(this.speed) > 10.5 / 3.6) {
        return false;
      }

      this.dir = dir;
      this.gear = 0;
      this.shift = this.spec.engine.electric ? 0 : 0.25;
      return true;
    }

    // Engine, converter or clutch, and automatic gearbox. Returns torque at the driven axle.
    drive(dt) {
      const e = this.spec.engine;
      const driven = this.driven();
      const axle = ((driven[0].spin + driven[1].spin) / 2) * this.dir;
      if (e.electric) {
        const G1 = e.final;
        this.rpm = Math.abs(axle) * G1 * 9.549;
        this.ratio = G1;
        const top = Math.min(e.torque, e.power / Math.max(1, Math.abs(axle) * G1));
        let t = this.throttle * top * G1;
        if (this.throttle < 0.02) {
          t =
            axle > 0.6
              ? -e.regen * Math.min(1, axle / 8)
              : this.brake < 0.05 && axle < 2
                ? e.creep
                : 0;
        }

        return t * this.dir;
      }

      const ratio = (this.dir < 0 ? e.reverse : e.gears[this.gear]) * e.final;
      this.ratio = ratio;
      const locked = axle * ratio * 9.549;
      // The converter lets the engine rev above the wheels at low speed and multiplies its torque.
      const free = e.idle + this.throttle * (e.stall - e.idle);
      const target = clamp(Math.max(locked, free), e.idle * 0.9, e.redline * 1.03);
      this.rpm += (target - this.rpm) * Math.min(1, dt * 9);
      this.shift -= dt;
      if (this.dir > 0) {
        const up = e.shiftUp[0] + (e.shiftUp[1] - e.shiftUp[0]) * this.throttle;
        const down = e.shiftDown[0] + (e.shiftDown[1] - e.shiftDown[0]) * this.throttle;
        if (this.shift < -0.5) {
          if (locked > up && this.gear < e.gears.length - 1) {
            this.gear++;
            this.shift = e.shiftTime;
          } else if (locked < down && this.gear > 0) {
            this.gear--;
            this.shift = e.shiftTime;
          }
        }
      } else {
        this.gear = 0;
      }

      if (this.shift > 0) {
        return 0;
      }

      if (locked > e.redline) {
        return -e.drag * ratio * this.dir;
      }

      const ratioSpeed = clamp(locked / Math.max(this.rpm, 1), 0, 1);
      const mult = 1 + (e.multiply - 1) * (1 - ratioSpeed);
      let t = curve(e.curve, this.rpm) * this.throttle * mult;
      if (this.throttle < 0.03) {
        t =
          locked < e.idle
            ? e.creep * (1 - ratioSpeed)
            : -e.drag * clamp((locked / e.redline) * 2.2, 0, 1);
      }

      return t * ratio * 0.88 * this.dir;
    }

    // A wheel goes up as far as its arch has room (ARCH). From there on, at a kerb for example, the
    // whole body has to rise with it.
    lift() {
      const M = this.spec.mass;
      const [Ix, , Iz] = this.I;
      for (const w of this.wheels) {
        const e = w.disp - ARCH.up;
        if (e <= 0) {
          continue;
        }

        const x = w.x;
        const z = w.z;
        const k = 1 / (1 / M + (z * z) / Ix + (x * x) / Iz);
        const turn = (v, j) => {
          const l = rot(this.q, v, true);
          l[0] -= (z * j) / Ix;
          l[2] += (x * j) / Iz;
          return rot(this.q, l);
        };

        this.p[1] += (e * k) / M;
        const [a, b, c] = turn([0, 0, 0], e * k);
        const [X, Y, Z, W] = this.q;
        const h = 0.5;
        const q = [
          X + h * (a * W + b * Z - c * Y),
          Y + h * (b * W + c * X - a * Z),
          Z + h * (c * W + a * Y - b * X),
          W - h * (a * X + b * Y + c * Z),
        ];
        const l = Math.hypot(...q);
        this.q = q.map((v) => v / l);
        const own = rot(this.q, this.w, true);
        const up = this.v[1] - own[0] * z + own[2] * x;
        if (up < 0) {
          this.v[1] -= (up * k) / M;
          this.w = turn(this.w, -up * k);
        }

        w.disp = ARCH.up;
      }
    }

    driven() {
      return this.spec.drive === 'front'
        ? [this.wheels[0], this.wheels[1]]
        : [this.wheels[2], this.wheels[3]];
    }

    step(dt) {
      const s = this.spec;
      const W = this.wheels;
      const up = rot(this.q, [0, 1, 0]);
      const F = [0, -s.mass * G, 0];
      const T = [0, 0, 0];
      const push = (f, r) => {
        F[0] += f[0];
        F[1] += f[1];
        F[2] += f[2];
        const t = cross(r, f);
        T[0] += t[0];
        T[1] += t[1];
        T[2] += t[2];
      };

      this.time += dt;
      this.dt = dt;
      const axleTorque = this.drive(dt);
      const driven = this.driven();
      // Ackermann steering: the inner wheel turns more than the outer one.
      const d = this.steer * s.maxSteer;
      if (Math.abs(d) < 1e-4 || s.single) {
        W[0].steer = W[1].steer = d;
      } else {
        const R = s.wheelbase / Math.tan(d);
        W[0].steer = Math.atan(s.wheelbase / (R + s.track / 2));
        W[1].steer = Math.atan(s.wheelbase / (R - s.track / 2));
      }

      for (const w of W) {
        // suspension travel at each wheel
        const r = (w.r = rot(this.q, [w.x, s.radius - s.cgHeight, w.z]));
        const px = this.p[0] + r[0];
        const py = this.p[1] + r[1];
        const pz = this.p[2] + r[2];
        const f = rot(this.q, [0, 0, -0.13]);
        const g =
          (this.world.height(px + f[0], pz + f[2]) +
            this.world.height(px, pz) +
            this.world.height(px - f[0], pz - f[2])) /
          3;
        const nd = clamp((g + s.radius - py) / Math.max(0.4, up[1]), -w.sag, 0.28);
        w.rate = clamp((nd - w.disp) / dt, -2.5, 2.5);
        w.disp = nd;
        w.ground = nd > -w.sag + 1e-4;
        const e = 0.3;
        const hx = clamp(
          (this.world.height(px + e, pz) - this.world.height(px - e, pz)) / (2 * e),
          -0.4,
          0.4,
        );
        const hz = clamp(
          (this.world.height(px, pz + e) - this.world.height(px, pz - e)) / (2 * e),
          -0.4,
          0.4,
        );
        w.n = unit([-hx, 1, -hz]);
        w.px = px;
        w.pz = pz;
      }

      this.lift();
      for (let i = 0; i < 4; i++) {
        const w = W[i];
        const other = W[i ^ 1];
        let N = 0;
        if (w.ground) {
          N =
            w.k * (w.sag + w.disp) +
            w.c * w.rate * (w.rate > 0 ? 0.75 : 1.25) +
            s.antiRoll * w.k * (w.disp - other.disp);
          if (w.disp > ARCH.up * 0.7) {
            N += (w.disp - ARCH.up * 0.7) * w.k * 9;
          } // bump stop

          N = clamp(N, 0, w.load0 * 5);
        }

        w.N = N;
        const c = [
          w.r[0] - w.n[0] * s.radius,
          w.r[1] - w.n[1] * s.radius,
          w.r[2] - w.n[2] * s.radius,
        ];
        if (N) {
          push([w.n[0] * N, w.n[1] * N, w.n[2] * N], c);
        }

        // Tyre: a small rubber deflection carries the force, so the car also stands still on a
        // hill.
        const face = rot(this.q, [Math.sin(w.steer), 0, -Math.cos(w.steer)]);
        const fn = dot(face, w.n);
        const fwd = unit([face[0] - w.n[0] * fn, face[1] - w.n[1] * fn, face[2] - w.n[2] * fn]);
        const side = cross(fwd, w.n);
        const pv = cross(this.w, c);
        pv[0] += this.v[0];
        pv[1] += this.v[1];
        pv[2] += this.v[2];
        const vx = dot(pv, fwd);
        const vy = dot(pv, side);
        const sx = vx - w.spin * s.radius;
        const surf = this.world.surface(w.px, w.pz);
        w.surface = surf.type;
        const slide = Math.hypot(sx, vy);
        const mu =
          s.tyreGrip *
          (s.single && i < 2 ? 0.86 : 1) *
          surf.mu *
          clamp(1.06 - (0.1 * N) / w.load0, 0.7, 1.05) *
          (1 - 0.16 * clamp((slide - 1) / 3, 0, 1));
        const kx = 34 * w.load0 * (N / w.load0);
        const ky = s.cornering * w.load0 * (N / w.load0);
        const relax = 0.42;
        const calm = clamp(1 - Math.abs(vx) / 3, 0.08, 1);
        w.dx += (sx - (Math.abs(vx) / relax) * w.dx) * dt;
        w.dy += (vy - (Math.abs(vx) / relax) * w.dy) * dt;
        let fx = -(kx * w.dx + 700 * calm * sx);
        let fy = -(ky * w.dy + 3200 * calm * vy);
        const want = Math.hypot(fx, fy);
        const max = mu * N;
        w.used = max > 1 ? want / max : 0;
        w.slip = slide;
        if (want > max) {
          const k = max / (want || 1);
          fx *= k;
          fy *= k;
          const kd = Math.hypot(kx * w.dx, ky * w.dy);
          if (kd > max) {
            w.dx *= max / kd;
            w.dy *= max / kd;
          }
        }

        if (!N) {
          w.dx = w.dy = fx = fy = 0;
        }

        push(
          [fwd[0] * fx + side[0] * fy, fwd[1] * fx + side[1] * fy, fwd[2] * fx + side[2] * fy],
          c,
        );
        // Wheel spin, including the engine's own inertia on the driven wheels.
        const isDriven = driven.includes(w);
        const inertia =
          1.3 + (isDriven ? (s.engine.inertia * Math.min(this.ratio, 12) ** 2) / 2 : 0);
        let t = isDriven ? axleTorque / 2 : 0;
        if (s.traction && isDriven && Math.abs(sx) > 1.2 && t * sx < 0) {
          t *= 0.15;
        }

        w.spin += ((t - fx * s.radius) / inertia) * dt;
        let b =
          (this.brake * s.brakeForce * s.radius * (i < 2 ? s.brakeBias : 1 - s.brakeBias)) / 2 +
          N * s.radius * (0.012 + surf.drag);
        if (s.abs && Math.abs(vx) > 1.5 && sx * Math.sign(vx) > 0.18 * Math.abs(vx)) {
          b *= 0.1;
        }

        if (this.hold && i > 1) {
          b += 4000;
        }

        if (this.hold) {
          b += 2500;
        }

        const cut = (b / inertia) * dt;
        w.spin = Math.abs(w.spin) <= cut ? 0 : w.spin - Math.sign(w.spin) * cut;
        w.turn += w.spin * dt;
      }

      if (s.single) {
        // a little help for three wheels: past ten degrees something pushes back, so it lifts a
        // wheel but does not lie down
        const side = rot(this.q, [1, 0, 0]);
        const over = side[1];
        const lean = Math.abs(over) - 0.17;
        if (lean > 0 && up[1] > -0.2) {
          const f = rot(this.q, [0, 0, -1]);
          const t =
            Math.sign(over) * Math.min(1, lean * 7) * s.mass * 4.4 +
            dot(this.w, f) * -s.mass * 0.35;
          for (let i = 0; i < 3; i++) {
            T[i] += f[i] * t;
          }
        }
      }

      const sp = Math.hypot(...this.v);
      const air = -0.6 * s.dragArea * sp;
      for (let i = 0; i < 3; i++) {
        F[i] += this.v[i] * air;
      }

      const old = this.v.slice();
      for (let i = 0; i < 3; i++) {
        this.v[i] += (F[i] / s.mass) * dt;
        this.p[i] += this.v[i] * dt;
      }

      for (let i = 0; i < 3; i++) {
        this.accel[i] += ((this.v[i] - old[i]) / dt - this.accel[i]) * Math.min(1, dt * 8);
      }

      const tl = rot(this.q, T, true);
      const wl = rot(this.q, this.w, true);
      for (let i = 0; i < 3; i++) {
        wl[i] = (wl[i] + (tl[i] / this.I[i]) * dt) * (1 - 0.05 * dt);
      }

      this.w = rot(this.q, wl);
      const [x, y, z, w] = this.q;
      const [a, b, c] = this.w;
      const h = dt / 2;
      const q = [
        x + h * (a * w + b * z - c * y),
        y + h * (b * w + c * x - a * z),
        z + h * (c * w + a * y - b * x),
        w - h * (a * x + b * y + c * z),
      ];
      const l = Math.hypot(...q);
      this.q = q.map((k) => k / l);
      this.collide();
      this.cargo?.step(dt, this);
    }

    corners(grow = 0) {
      const h = this.heading;
      const s = Math.sin(h);
      const c = Math.cos(h);
      const l = this.spec.length / 2 + grow;
      const w = this.spec.width / 2 + grow;
      const o = this.spec.centre || 0;
      const cx = this.p[0] - s * o;
      const cz = this.p[2] + c * o;
      return [
        [w, l],
        [-w, l],
        [-w, -l],
        [w, -l],
      ].map(([u, f]) => [cx + u * c + f * s, cz + u * s - f * c]);
    }

    // Seen from above: trade momentum with whatever the body touches.
    collide() {
      const M = this.spec.mass;
      const Iy = this.I[1];
      for (const o of this.world.obstacles) {
        if (o.gone) {
          continue;
        }

        const R = Math.hypot(o.hx, o.hz) + 3;
        if (Math.abs(o.x - this.p[0]) > R || Math.abs(o.z - this.p[2]) > R) {
          continue;
        }

        const c = touch(this.corners(), this.heading, boxCorners(o), o.a || 0);
        if (!c) {
          continue;
        }

        const [nx, nz] = c.n;
        const rx = c.x - this.p[0];
        const rz = c.z - this.p[2];
        const b = o.body;
        const qx = c.x - o.x;
        const qz = c.z - o.z;
        const vx = this.v[0] + this.w[1] * rz - (b ? b.vx - b.w * qz : 0);
        const vz = this.v[2] - this.w[1] * rx - (b ? b.vz + b.w * qx : 0);
        const vn = vx * nx + vz * nz;
        if (o.mass && !(o.firm > -vn)) {
          // light things are knocked over; the car only loses the matching momentum
          if (vn >= 0) {
            continue;
          }

          const k = (-vn * o.mass) / (o.mass + M);
          this.v[0] += nx * k;
          this.v[2] += nz * k;
          o.gone = { vx, vz, t: 0, x: c.x, z: c.z, push: [nx * k * M, nz * k * M] };
          // what the car loses, the thing gets, at the place where they met
          this.hits.push({
            speed: o.firm ? -vn : Math.min(-vn, 2) * 0.6,
            x: c.x,
            z: c.z,
            kind: o.kind,
          });
          continue;
        }

        const share = b ? b.m / (b.m + M) : 1;
        this.p[0] += nx * c.depth * share;
        this.p[2] += nz * c.depth * share;
        if (b) {
          o.x -= nx * c.depth * (1 - share);
          o.z -= nz * c.depth * (1 - share);
          b.awake = true;
        }

        if (vn >= 0) {
          continue;
        }

        const impulse = (ax, az, dv) => {
          const rn = rz * ax - rx * az;
          const on = b ? qx * az - qz * ax : 0;
          const J = dv / (1 / M + (rn * rn) / Iy + (b ? 1 / b.m + (on * on) / b.I : 0));
          this.v[0] += (ax * J) / M;
          this.v[2] += (az * J) / M;
          this.w[1] += (rn * J) / Iy;
          if (b) {
            b.vx -= (ax * J) / b.m;
            b.vz -= (az * J) / b.m;
            b.w -= (on * J) / b.I;
          }
        };

        impulse(nx, nz, -vn * 1.15);
        const tx = -nz;
        const tz = nx;
        const vt = vx * tx + vz * tz;
        impulse(tx, tz, -Math.sign(vt) * Math.min(Math.abs(vt), -vn * 0.35));
        if (vn < -0.15) {
          this.hits.push({ speed: -vn, x: c.x, z: c.z, kind: o.kind });
        }
      }

      if (this.world.loose) {
        this.world.loose.step(this.dt, this);
      } else {
        slideLoose(this.world, this.dt);
        slideLight(this.world, this.dt, this);
      }
    }
  }

  const boxCorners = (o) => {
    const c = Math.cos(o.a || 0);
    const s = Math.sin(o.a || 0);
    return [
      [1, 1],
      [-1, 1],
      [-1, -1],
      [1, -1],
    ].map(([i, j]) => [o.x + i * o.hx * c - j * o.hz * s, o.z + i * o.hx * s + j * o.hz * c]);
  };

  const holds = (m, k) => {
    let side = 0;
    for (let i = 0; i < 4; i++) {
      const p = k[i];
      const q = k[(i + 1) % 4];
      const d = (q[0] - p[0]) * (m[1] - p[1]) - (q[1] - p[1]) * (m[0] - p[0]);
      if (Math.abs(d) < 1e-9) {
        continue;
      }

      if (side && Math.sign(d) !== side) {
        return false;
      }

      side = Math.sign(d);
    }

    return true;
  };

  // Overlap of two boxes: direction that pushes the first one out, depth and contact point; null
  // when apart.
  function touch(A, a, B, b) {
    let depth = 1e9;
    let n = null;
    for (const t of [a, a + Math.PI / 2, b, b + Math.PI / 2]) {
      const ax = Math.cos(t);
      const az = Math.sin(t);
      let a0 = 1e9;
      let a1 = -1e9;
      let b0 = 1e9;
      let b1 = -1e9;
      for (const m of A) {
        const d = m[0] * ax + m[1] * az;
        if (d < a0) {
          a0 = d;
        }

        if (d > a1) {
          a1 = d;
        }
      }

      for (const m of B) {
        const d = m[0] * ax + m[1] * az;
        if (d < b0) {
          b0 = d;
        }

        if (d > b1) {
          b1 = d;
        }
      }

      const over = Math.min(a1 - b0, b1 - a0);
      if (over <= 0) {
        return null;
      }

      if (over < depth) {
        depth = over;
        const s = a0 + a1 > b0 + b1 ? 1 : -1;
        n = [ax * s, az * s];
      }
    }

    let pts = [...A.filter((m) => holds(m, B)), ...B.filter((m) => holds(m, A))];
    if (!pts.length) {
      pts = [...A, ...B];
    }

    return {
      n,
      depth,
      x: pts.reduce((k, m) => k + m[0], 0) / pts.length,
      z: pts.reduce((k, m) => k + m[1], 0) / pts.length,
    };
  }

  // Parked cars stand on their handbrake. Once hit they slide and turn until the tyres stop them,
  // and can hit walls or each other.
  function slideLoose(world, dt) {
    for (const o of world.obstacles) {
      const b = o.body;
      if (!b || !b.awake) {
        continue;
      }

      o.x += b.vx * dt;
      o.z += b.vz * dt;
      o.a += b.w * dt;
      const mu = world.surface(o.x, o.z).mu;
      const s = Math.sin(o.a);
      const c = Math.cos(o.a);
      let f = b.vx * s - b.vz * c;
      let u = b.vx * c + b.vz * s; // along and across the car
      const slow = (v, k) => Math.sign(v) * Math.max(0, Math.abs(v) - k * mu * G * dt);
      f = slow(f, 0.45);
      u = slow(u, 0.85);
      b.vx = f * s + u * c;
      b.vz = -f * c + u * s;
      b.w =
        Math.sign(b.w) *
        Math.max(0, Math.abs(b.w) - ((mu * G * 0.8 * b.m * o.hz * 0.6) / b.I) * dt);
      let pushed = false;
      for (const k of world.obstacles) {
        if (k === o || k.gone || k.mass) {
          continue;
        }

        const R = Math.hypot(k.hx, k.hz) + o.hz + 0.8;
        if (Math.abs(k.x - o.x) > R || Math.abs(k.z - o.z) > R) {
          continue;
        }

        const t = touch(boxCorners(o), o.a, boxCorners(k), k.a || 0);
        if (!t) {
          continue;
        }

        const d = k.body;
        const share = d ? 0.5 : 1;
        const [nx, nz] = t.n;
        pushed = true;
        o.x += nx * t.depth * share;
        o.z += nz * t.depth * share;
        if (d) {
          k.x -= nx * t.depth * 0.5;
          k.z -= nz * t.depth * 0.5;
          d.awake = true;
        }

        const rx = t.x - o.x;
        const rz = t.z - o.z;
        const qx = t.x - k.x;
        const qz = t.z - k.z;
        const vn =
          (b.vx - b.w * rz - (d ? d.vx - d.w * qz : 0)) * nx +
          (b.vz + b.w * rx - (d ? d.vz + d.w * qx : 0)) * nz;
        if (vn >= 0) {
          continue;
        }

        const rn = rx * nz - rz * nx;
        const on = d ? qx * nz - qz * nx : 0;
        const J = (-vn * 1.1) / (1 / b.m + (rn * rn) / b.I + (d ? 1 / d.m + (on * on) / d.I : 0));
        b.vx += (nx * J) / b.m;
        b.vz += (nz * J) / b.m;
        b.w += (rn * J) / b.I;
        if (d) {
          d.vx -= (nx * J) / d.m;
          d.vz -= (nz * J) / d.m;
          d.w -= (on * J) / d.I;
        }
      }

      o.moved = true;
      if (!pushed && Math.hypot(b.vx, b.vz) < 0.01 && Math.abs(b.w) < 0.01) {
        b.awake = false;
        b.vx = b.vz = b.w = 0;
      }
    }
  }

  // Light things without the library: they tip over, slide or are pushed along, and stop at walls.
  // What is caught between a wall and the car stops the car.
  function slideLight(world, dt, car) {
    for (const o of world.obstacles) {
      const g = o.gone;
      if (!g || !o.mass) {
        continue;
      }

      const near = Math.abs(o.x - car.p[0]) < 5 && Math.abs(o.z - car.p[2]) < 5;
      if (g.still && !near) {
        continue;
      }

      const M = car.spec.mass;
      const flat = o.firm ? 0.5 : 1.45;
      g.a ??= o.a || 0;
      if (!g.dir) {
        const l = Math.hypot(g.vx, g.vz);
        g.dir = l > 0.01 ? [g.vx / l, g.vz / l] : [1, 0];
        const C = Math.cos(g.a);
        const S = Math.sin(g.a);
        const u = g.dir[0] * C + g.dir[1] * S;
        const v = g.dir[1] * C - g.dir[0] * S;
        if (o.hx > o.hz * 1.6) {
          g.dir = v < 0 ? [S, -C] : [-S, C];
        } else if (o.hz > o.hx * 1.6) {
          g.dir = u < 0 ? [-C, -S] : [C, S];
        }

        // long things go over sideways
        const m = M / (M + o.mass);
        g.vx *= m;
        g.vz *= m;
        g.tip = 0;
        g.w = ((o.x - (g.x ?? o.x)) * g.vz - (o.z - (g.z ?? o.z)) * g.vx) * 0.8;
      }

      const box = () => boxCorners(o);
      const before = [o.x, o.z];
      o.a = g.a;
      const c = near && touch(car.corners(), car.heading, box(), o.a);
      let pushed = false;
      if (c) {
        // out of the car's way, at least as fast as the car comes
        const [nx, nz] = c.n;
        pushed = true;
        o.x -= nx * c.depth;
        o.z -= nz * c.depth;
        const rx = c.x - car.p[0];
        const rz = c.z - car.p[2];
        const vn =
          (car.v[0] + car.w[1] * rz - g.vx) * -nx + (car.v[2] - car.w[1] * rx - g.vz) * -nz;
        if (vn > 0) {
          const k = (vn * M) / (M + o.mass);
          g.vx -= nx * k;
          g.vz -= nz * k;
          car.v[0] += (nx * vn * o.mass) / (M + o.mass);
          car.v[2] += (nz * vn * o.mass) / (M + o.mass);
        }
      }

      const v = Math.hypot(g.vx, g.vz);
      if (!pushed && v < 0.03 && g.tip >= flat) {
        g.still = true;
        g.vx = g.vz = 0;
        continue;
      }

      g.still = false;
      const slow = Math.max(
        0,
        1 - ((o.kind === 'bin' || o.kind === 'drum' ? 1.6 : 4.6) * dt) / (v || 1),
      );
      g.vx *= slow;
      g.vz *= slow;
      g.w *= Math.exp(-dt * 3);
      o.x += g.vx * dt;
      o.z += g.vz * dt;
      g.a = o.a = o.a + g.w * dt;
      g.tip = Math.min(flat, g.tip + dt * (1 + g.tip * 5) * Math.min(2, 0.6 + v * 0.5));
      for (const k of world.obstacles) {
        if (k === o || k.mass || k.gone) {
          continue;
        }

        const R = Math.hypot(k.hx, k.hz) + o.hx + o.hz;
        if (Math.abs(k.x - o.x) > R || Math.abs(k.z - o.z) > R) {
          continue;
        }

        const t = touch(box(), o.a, boxCorners(k), k.a || 0);
        if (!t) {
          continue;
        }

        const [nx, nz] = t.n;
        const vn = g.vx * nx + g.vz * nz;
        o.x += nx * t.depth;
        o.z += nz * t.depth;
        if (vn < 0) {
          g.vx -= nx * vn * 1.2;
          g.vz -= nz * vn * 1.2;
        }

        const e = pushed && touch(car.corners(), car.heading, box(), o.a);
        if (e) {
          const [ex, ez] = e.n;
          const en = car.v[0] * ex + car.v[2] * ez;
          car.p[0] += ex * e.depth;
          car.p[2] += ez * e.depth;
          if (en < 0) {
            car.v[0] -= ex * en;
            car.v[2] -= ez * en;
          }
        }
      }

      const A = o.a || 0;
      const y = world.ground(o.x, o.z) + Math.sin(g.tip) * Math.min(o.hx, o.hz) * 0.9;
      const t = g.tip / 2;
      const ax = -g.dir[1] * -Math.sin(t);
      const az = g.dir[0] * -Math.sin(t);
      const cy = Math.cos(A / 2);
      const sy = Math.sin(-A / 2);
      const cw = Math.cos(t); // the tilt in the world, after the thing's own turn
      o.pose = { p: [o.x, y, o.z], q: [ax * cy - az * sy, cw * sy, az * cy + ax * sy, cw * cy] };
    }
  }

  const touches = (a, b) => !!touch(boxCorners(a), a.a || 0, boxCorners(b), b.a || 0);
  root.Physics = { ARCH, touch, boxCorners, Vehicle, rot, clamp, curve, G, touches };
})(typeof module === 'undefined' ? window : module.exports);
