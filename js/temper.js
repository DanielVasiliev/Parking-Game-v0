// What the player's driver thinks of everybody else, said with the hands: an open palm that chops
// down, or all fingertips together and shaken. Temper knows which one and at whom; Hands makes the
// two shapes a gripping hand cannot take. crowd.js moves the arm.
(function () {
  'use strict';
  const T = THREE;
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
      const x = q.x - car.p[0];
      const z = q.z - car.p[2];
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

  // A soft tube through the points, thinner to the end. "flat" squeezes it from front to back; at
  // each of "bends" sits a joint, a little thicker and redder.
  function limb(
    out,
    points,
    radii,
    flat = 1,
    sides = 12,
    steps = 16,
    bends = [],
    tone = [1, 1, 1],
  ) {
    const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
    const from = out.p.length / 3;
    const side = new T.Vector3();
    const up = new T.Vector3();
    const rings = [];
    for (let i = 0; i <= steps; i++) {
      rings.push([i / steps, 1]);
    }

    for (const [a, k] of [
      [0.45, 0.88],
      [0.8, 0.55],
      [1, 0.02],
    ]) {
      rings.push([1, k, a]);
    }

    for (const [t, k, cap = 0] of rings) {
      const c = curve.getPoint(t);
      const d = curve.getTangent(t);
      const q = t * (radii.length - 1);
      const i = Math.min(radii.length - 2, Math.floor(q));
      const knob = bends.reduce((m, b) => Math.max(m, 1 - Math.abs(t - b) / 0.09), 0);
      const r = (radii[i] + (radii[i + 1] - radii[i]) * (q - i)) * (1 + 0.07 * knob);
      const warm = 1 - 0.13 * knob * (cap ? 0 : 1);
      const end = Math.max(0, t - 0.75) * 0.3;
      side.set(1, 0, 0).addScaledVector(d, -d.x).normalize();
      up.crossVectors(side, d);
      c.addScaledVector(d, cap * r * flat);
      for (let j = 0; j < sides; j++) {
        const a = (j / sides) * 2 * Math.PI;
        const x = Math.cos(a) * r * k;
        const y = Math.sin(a) * r * k * flat;
        out.p.push(
          c.x + side.x * x + up.x * y,
          c.y + side.y * x + up.y * y,
          c.z + side.z * x + up.z * y,
        );
        out.c.push(
          tone[0] * (1 - end * 0.1) * (1 - (1 - warm) * 0.5),
          tone[1] * warm * (1 - end),
          tone[2] * warm * (1 - end),
        );
      }
    }

    for (let i = 0; i + 1 < rings.length; i++) {
      for (let j = 0; j < sides; j++) {
        const a = from + i * sides + j;
        const b = from + i * sides + ((j + 1) % sides);
        out.i.push(a, b, a + sides, b, b + sides, a + sides);
      }
    }
  }

  // A right hand from the wrist: fingers up (+y), palm away from you (-z), thumb to the left.
  const X = [-0.0288, -0.0096, 0.0092, 0.0268];
  const LONG = [0.072, 0.08, 0.074, 0.058];
  const made = {};

  function shape(kind) {
    if (made[kind]) {
      return made[kind];
    }

    const o = { p: [], i: [], c: [] };
    const nail = [1.12, 1.08, 1.06];
    limb(
      o,
      [
        [0, -0.022, 0],
        [0, 0.012, 0],
        [-0.001, 0.05, 0.001],
        [0, 0.078, 0],
        [0, 0.092, -0.002],
      ],
      [0.0255, 0.029, 0.0385, 0.0405, 0.034],
      0.42,
      18,
    );
    limb(
      o,
      [
        [-0.016, 0.004, -0.007],
        [-0.022, 0.024, -0.012],
        [-0.024, 0.044, -0.011],
      ],
      [0.012, 0.0165, 0.009],
      0.8,
    ); // the ball of the thumb
    if (kind === 'purse') {
      const tip = [-0.002, 0.15, -0.036];
      X.forEach((x, i) => {
        const low = i === 3 ? 0.011 : i === 0 ? 0.003 : 0;
        limb(
          o,
          [
            [x, 0.072, 0],
            [x * 0.98, 0.096, 0.003],
            [x * 0.74, 0.122 - low * 0.6, -0.008],
            [tip[0] + x * 0.36, tip[1] - low, tip[2] + 0.004 + (i % 3 ? 0.003 : 0)],
          ],
          [0.0112, 0.0108, 0.0101, 0.0086],
          1,
          12,
          16,
          [0.33, 0.68],
        );
        limb(
          o,
          [
            [tip[0] + x * 0.47, tip[1] - low - 0.011, tip[2] + 0.0185],
            [tip[0] + x * 0.4, tip[1] - low + 0.001, tip[2] + 0.0105],
          ],
          [0.0052, 0.0046],
          0.35,
          8,
          4,
          [],
          nail,
        );
      });
      limb(
        o,
        [
          [-0.021, 0.026, -0.01],
          [-0.031, 0.058, -0.03],
          [-0.025, 0.096, -0.048],
          [tip[0] - 0.003, tip[1] - 0.012, tip[2] - 0.0125],
        ],
        [0.0142, 0.0132, 0.0122, 0.0095],
        1,
        12,
        16,
        [0.42, 0.72],
      );
    } else {
      X.forEach((x, i) => {
        const a = (i - 1.35) * 0.115 + [0.02, -0.015, 0.02, 0.03][i];
        const l = LONG[i];
        const k = [0.014, 0.009, 0.012, 0.019][i];
        const P = (t) => [x + Math.sin(a) * l * t, 0.08 + l * t * 1.02, 0.001 - k * t * t];
        limb(
          o,
          [[x, 0.068, 0], P(0.12), P(0.45), P(0.74), P(1)],
          [0.0112, 0.011, 0.0101, 0.0092, 0.0076],
          1,
          12,
          16,
          [0.42, 0.74],
        );
        const n = P(0.84);
        const m = P(1.02);
        limb(
          o,
          [
            [n[0], n[1], n[2] + 0.0068],
            [m[0], m[1], m[2] + 0.0052],
          ],
          [0.0052, 0.0046],
          0.35,
          8,
          4,
          [],
          nail,
        );
      });
      limb(
        o,
        [
          [-0.021, 0.026, -0.007],
          [-0.038, 0.046, -0.012],
          [-0.053, 0.068, -0.013],
          [-0.063, 0.09, -0.011],
        ],
        [0.0142, 0.0128, 0.0116, 0.0088],
        1,
        12,
        16,
        [0.45, 0.75],
      );
    }

    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(o.p, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(o.c, 3));
    g.setIndex(o.i);
    g.computeVertexNormals();
    return (made[kind] = g);
  }

  // Both shapes for one side in the colour of the skin; set() places the wrist, the way the fingers
  // point and where the palm looks.
  function make(side, colour) {
    const g = new T.Group();
    const m = Surface.shade(
      new T.MeshStandardMaterial({
        color: colour,
        vertexColors: true,
        roughness: 0.68,
        side: T.DoubleSide,
      }),
      'car',
    );
    const all = {};
    const x = new T.Vector3();
    const y = new T.Vector3();
    const z = new T.Vector3();
    g.matrixAutoUpdate = false;
    g.visible = false;
    for (const k of ['purse', 'wave']) {
      const h = (all[k] = new T.Mesh(shape(k), m));
      h.userData.shared = true;
      h.castShadow = true;
      g.add(h);
    }

    return {
      g,
      set(kind, at, fingers, palm) {
        for (const k in all) {
          all[k].visible = k === kind;
        }

        y.copy(fingers).normalize();
        z.copy(palm).addScaledVector(y, -palm.dot(y)).normalize().negate();
        x.crossVectors(y, z);
        g.matrix.makeBasis(x.multiplyScalar(side), y, z).setPosition(at);
        g.matrixWorldNeedsUpdate = true;
      },
    };
  }

  window.Temper = Temper;
  window.Hands = { make };
})();
