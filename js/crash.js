// What happens to things after they are hit: cars slide, tilt and bump into each other, pots roll,
// tables tip over. People who are hit fall as jointed figures (doll.js). The Rapier library moves
// them all in 3D. The player's own car stays with physics.js, which deals the first blow. Without
// the library, physics.js falls back to its own flat sliding.
(function (root) {
  'use strict';
  let R = null;
  const STEP = 1 / 100;
  const FIXED = 1;
  const PROP = 2;
  const CAR = 4;
  const PLAYER = 8;
  const BODY = 16;
  const group = (me, others) => (me << 16) | others;
  const use = (lib) => {
    R = lib;
  };

  const yaw = (a) => ({ x: 0, y: Math.sin(-a / 2), z: 0, w: Math.cos(a / 2) });
  // heading of a body, like car.heading
  const turned = (q) => Math.atan2(-2 * (q.x * q.z + q.w * q.y), 1 - 2 * (q.x * q.x + q.y * q.y));
  const mul = (a, b) => ({
    x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
    y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
    z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
    w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
  });
  // Shapes of the light things: boxes [x, y, z, half sizes, kilograms if they are not all alike],
  // or a cylinder [y, half height, radius].
  const SHAPES = {
    stall: {
      boxes: [
        [0, 0.38, 0, 1.25, 0.38, 0.52, 70],
        [0, 2.18, -0.1, 1.3, 0.12, 0.8, 13],
        [-1.23, 1.4, -0.05, 0.03, 0.65, 0.6, 6],
        [1.23, 1.4, -0.05, 0.03, 0.65, 0.6, 6],
      ],
    },
    parcel: { boxes: [[0, 0, 0, 0.2, 0.12, 0.15]] },
    barrier: {
      boxes: [
        [0, 0.84, 0, 0.62, 0.09, 0.03],
        [-0.47, 0.42, 0, 0.03, 0.42, 0.16],
        [0.47, 0.42, 0, 0.03, 0.42, 0.16],
      ],
    },
    warning: {
      boxes: [
        [0, 0.9, 0, 0.28, 0.24, 0.02],
        [0, 0.4, -0.05, 0.2, 0.4, 0.15],
      ],
    },
    barrow: {
      boxes: [
        [0, 0.5, -0.05, 0.28, 0.14, 0.42],
        [0, 0.2, 0, 0.2, 0.2, 0.55],
      ],
    },
    chair: {
      boxes: [
        [0, 0.24, 0, 0.19, 0.23, 0.19],
        [0, 0.68, 0.18, 0.18, 0.24, 0.03],
      ],
    },
    crate: { boxes: [[0, 0.17, 0, 0.3, 0.17, 0.22]] },
    board: { boxes: [[0, 0.45, 0, 0.27, 0.45, 0.18]] },
    bicycle: { boxes: [[0, 0.5, 0, 0.08, 0.42, 0.8]] },
    bench: {
      boxes: [
        [0, 0.22, 0, 0.74, 0.22, 0.2],
        [0, 0.66, 0.2, 0.74, 0.2, 0.03],
      ],
    },
    bin: { drum: [0.36, 0.36, 0.19], boxes: [] },
    scooter: { boxes: [[0, 0.45, 0.05, 0.2, 0.32, 0.72]], parts: 'scooter' },
    bike: { boxes: [[0, 0.5, 0, 0.08, 0.42, 0.8]] },
    pot: { drum: [0.21, 0.21, 0.23], boxes: [[0, 0.78, 0, 0.16, 0.25, 0.16]] },
    table: {
      boxes: [
        [0, 0.37, 0, 0.4, 0.37, 0.4],
        [0, 2.35, 0, 0.5, 0.22, 0.5],
      ],
    },
  };

  // A scooter, part by part: [middle, half sizes, kilograms]; the two wheels are round. The engine
  // sits low at the back, and a small stand keeps it upright until something bumps it.
  const SCOOTER = [
    [[0, 0.3, 0], [0.15, 0.04, 0.35], 10],
    [[0, 0.6, -0.42], [0.2, 0.3, 0.04], 9],
    [[0.02, 0.5, 0.5], [0.19, 0.2, 0.32], 54],
    [[0, 0.76, 0.42], [0.12, 0.05, 0.3], 3],
    [[0, 0.97, -0.42], [0.29, 0.02, 0.03], 3],
    [[0, 0.03, 0.2], [0.14, 0.03, 0.04], 1],
  ];
  const ROUND = [
    [[0, 0.2, -0.6], 6],
    [[0, 0.2, 0.55], 9],
  ];
  // How hard a scooter has to be squeezed before its sheet metal gives, in newtons, and the most it
  // can give, in metres.
  const YIELD = 3500;
  const MOST = 0.3;

  // What lies on a market stall: eight trays in two rows, the back row on a step. "loose" is what
  // rolls out of each: how many, half sizes, kilograms.
  const LOOSE = {
    frutta: [4, [0.068, 0.068, 0.068], 0.2],
    verdura: [2, [0.092, 0.068, 0.085], 0.3],
    formaggi: [1, [0.14, 0.046, 0.14], 2],
    pane: [2, [0.12, 0.07, 0.08], 0.4],
    pesce: [2, [0.15, 0.036, 0.045], 0.5],
    crate: [5, [0.065, 0.065, 0.065], 0.2],
  };
  const trays = (goods) =>
    [0, 1].flatMap((j) =>
      [0, 1, 2, 3].map((i) => {
        const cloth = goods === 'panni';
        const pail = goods === 'fiori';
        return {
          n: i * 2 + j * 3,
          back: j,
          at: [(i - 1.5) * 0.6, j ? 0.81 : 0.765, -0.27 + j * 0.48],
          half: cloth
            ? [0.21, 0.1, 0.16]
            : pail
              ? [0.12, 0.2, 0.12]
              : [0.275, j ? 0.1 : 0.055, 0.21],
          kg: cloth || pail ? 3 : 5,
        };
      }),
    );
  const MANY = 170; // pieces on the ground at once; stalls after that keep the small things

  class Loose {
    constructor(city) {
      const w = (this.w = new R.World({ x: 0, y: -9.81, z: 0 }));
      const def = city.def;
      const [x0, z0, x1, z1] = def.bounds;
      w.timestep = STEP;
      this.city = city;
      this.items = [];
      this.bits = [];
      this.dolls = [];
      this.left = 0;
      this.quiet = 0;
      const C = 0.5;
      const nx = Math.round((x1 - x0) / C);
      const nz = Math.round((z1 - z0) / C);
      const h = (city.def.heightField ??= (() => {
        const h = new Float32Array((nx + 1) * (nz + 1));
        for (let i = 0; i <= nx; i++) {
          for (let j = 0; j <= nz; j++) {
            h[j + i * (nz + 1)] = city.ground(x0 + i * C, z0 + j * C);
          }
        }

        return h;
      })());
      const solid = (d, mu) =>
        w.createCollider(d.setFriction(mu).setCollisionGroups(group(FIXED, PROP | CAR | BODY)));
      solid(
        R.ColliderDesc.heightfield(nz, nx, h, { x: x1 - x0, y: 1, z: z1 - z0 }).setTranslation(
          (x0 + x1) / 2,
          0,
          (z0 + z1) / 2,
        ),
        0.9,
      );
      for (const o of city.obstacles) {
        if (!o.body && !o.mass) {
          solid(
            R.ColliderDesc.cuboid(o.hx, 6, o.hz)
              .setTranslation(o.x, city.smooth(o.x, o.z) + 4, o.z)
              .setRotation(yaw(o.a || 0)),
            0.35,
          );
        }
      }
    }

    // Things join when they are first needed, so new traffic and refilled streets need no
    // bookkeeping.
    add(o) {
      const heavy = !!o.body;
      const y = this.city.ground(o.x, o.z);
      const e = o.hz * 0.7;
      const s = Math.sin(o.a || 0);
      const c = Math.cos(o.a || 0);
      const pitch = heavy
        ? Math.atan2(
            this.city.smooth(o.x + s * e, o.z - c * e) - this.city.smooth(o.x - s * e, o.z + c * e),
            2 * e,
          )
        : 0;
      const q = mul(yaw(o.a || 0), { x: Math.sin(pitch / 2), y: 0, z: 0, w: Math.cos(pitch / 2) });
      const b = this.w.createRigidBody(
        R.RigidBodyDesc.dynamic()
          .setTranslation(o.x, y + 0.02, o.z)
          .setRotation(q)
          .setAngularDamping(heavy ? 0.4 : 0.6)
          .setCcdEnabled(!heavy),
      );
      const hit = heavy
        ? group(CAR, FIXED | PROP | CAR | BODY)
        : group(PROP, FIXED | PROP | CAR | PLAYER | BODY);
      const put = (d, m, mu) =>
        this.w.createCollider(
          d.setMass(m).setFriction(mu).setRestitution(0.12).setCollisionGroups(hit),
          b,
        );
      if (heavy) {
        // low body and cabin on four tyres that drag along the road
        const m = o.body.m;
        const r = 0.2;
        const mu = this.city.surface(o.x, o.z).mu * 0.85;
        put(R.ColliderDesc.cuboid(o.hx, 0.2, o.hz).setTranslation(0, 0.48, 0), m * 0.8, 0.3);
        put(
          R.ColliderDesc.cuboid(o.hx * 0.76, 0.24, o.hz * 0.5).setTranslation(0, 0.95, 0.1),
          m * 0.08,
          0.3,
        );
        for (const x of [-1, 1]) {
          for (const z of [-1, 1]) {
            put(
              R.ColliderDesc.ball(r).setTranslation(x * (o.hx - r), r, z * o.hz * 0.62),
              m * 0.03,
              mu,
            ).setFrictionCombineRule(R.CoefficientCombineRule.Min);
          }
        }
      } else if (SHAPES[o.kind]?.parts) {
        for (const [p, h, m] of SCOOTER) {
          put(R.ColliderDesc.cuboid(...h).setTranslation(...p), m, 0.55);
        }

        for (const [p, m] of ROUND) {
          put(
            R.ColliderDesc.cylinder(0.03, 0.2)
              .setRotation({ x: 0, y: 0, z: Math.SQRT1_2, w: Math.SQRT1_2 })
              .setTranslation(...p),
            m,
            0.95,
          );
        }
      } else {
        const k = SHAPES[o.kind] || { boxes: [[0, 0.4, 0, o.hx, 0.4, o.hz]] };
        const each = Math.min(o.mass, 95) / (k.boxes.length + !!k.drum);
        if (k.drum) {
          put(
            R.ColliderDesc.cylinder(k.drum[1], k.drum[2]).setTranslation(0, k.drum[0], 0),
            each,
            0.6,
          );
        }

        for (const [x, y, z, a, h, l, kg] of k.boxes) {
          put(R.ColliderDesc.cuboid(a, h, l).setTranslation(x, y, z), kg ?? each, 0.5);
        }
      }

      const t = { o, b, heavy, vx: 0, vz: 0, w: 0, x: o.x, z: o.z, a: o.a || 0 };
      b.sleep();
      this.items.push(t);
      o.loose = t;
      return t;
    }

    // A stall or a crate goes over: the trays slide off, and part of what is in them rolls away.
    spill(t) {
      const { o, b } = t;
      const goods =
        o.kind === 'stall'
          ? o.prop.goods
          : o.prop?.fill && !o.prop.bottles && !o.prop.plant
            ? 'crate'
            : null;
      if (o.spilt || !goods) {
        return;
      }

      const P = b.translation();
      const Q = b.rotation();
      if (goods === 'crate' && 1 - 2 * (Q.x * Q.x + Q.z * Q.z) > 0.8) {
        return;
      }

      // still upright
      o.spilt = true;
      const v = b.linvel();
      const w = b.angvel();
      const back = { x: -Q.x, y: -Q.y, z: -Q.z, w: Q.w };
      const turn = ([x, y, z]) => {
        const r = mul(mul(Q, { x, y, z, w: 0 }), back);
        return [r.x, r.y, r.z];
      };

      const put = (kind, at, half, kg, more) => {
        const r = turn(at);
        const k = this.bits.length;
        const d = R.RigidBodyDesc.dynamic()
          .setTranslation(P.x + r[0], P.y + r[1], P.z + r[2])
          .setRotation(Q)
          .setLinvel(
            (v.x + w.y * r[2] - w.z * r[1]) * 0.9 + Math.sin(k * 2.4) * 0.25,
            v.y + 0.4,
            (v.z + w.x * r[1] - w.y * r[0]) * 0.9 + Math.cos(k * 2.4) * 0.25,
          )
          .setAngvel({ x: w.x, y: w.y, z: w.z })
          .setAngularDamping(kind === 'loose' ? 2.6 : 0.5)
          .setLinearDamping(kind === 'loose' ? 0.4 : 0.05)
          .setSoftCcdPrediction(0.12);
        const q = this.w.createRigidBody(d);
        const round = half[0] === half[1];
        this.w.createCollider(
          (round
            ? R.ColliderDesc.ball(half[0])
            : kind === 'loose'
              ? R.ColliderDesc.cuboid(half[0] * 0.85, half[1], half[2] * 0.85)
              : R.ColliderDesc.cuboid(...half).setTranslation(0, half[1], 0)
          )
            .setMass(kg)
            .setFriction(0.6)
            .setRestitution(round ? 0.3 : 0.1)
            .setCollisionGroups(group(PROP, FIXED | PROP | CAR | PLAYER | BODY)),
          q,
        );
        this.bits.push({
          kind,
          goods,
          half,
          from: o,
          b: q,
          p: [P.x + r[0], P.y + r[1], P.z + r[2]],
          q: [Q.x, Q.y, Q.z, Q.w],
          moved: true,
          ...more,
        });
      };

      const small = (x, y, z, n) => {
        const L = LOOSE[goods];
        if (L) {
          for (let i = 0; i < L[0] && this.bits.length < MANY; i++) {
            put(
              'loose',
              [
                x + ((i % 2) - 0.5) * 0.2,
                y + L[1][1] + 0.01,
                z + (i > 1 ? 0.1 : -0.1) * (i === 4 ? 0 : 1),
              ],
              L[1],
              L[2],
              { n },
            );
          }
        }
      };

      if (goods === 'crate') {
        return small(0, 0.36, 0, 0);
      }

      for (const q of trays(goods)) {
        put('tray', q.at, q.half, q.kg, { n: q.n, back: q.back });
        small(q.at[0], q.at[1] + q.half[1] * 2 + 0.02, q.at[2], q.n);
      }
    }

    // Something that fell off a truck: it comes with its own place, turn and speed.
    toss(o, p, q, v, w) {
      this.city.obstacles.push(o);
      o.gone = { vx: v.x, vz: v.z, t: 0 };
      const t = this.add(o);
      t.hit = true;
      t.b.setTranslation(p, true);
      t.b.setRotation(q, true);
      t.b.setLinvel(v, true);
      t.b.setAngvel(w, true);
      o.pose = { p: [p.x, p.y, p.z], q: [q.x, q.y, q.z, q.w] };
    }

    // A driver takes over again: the car is no longer a loose thing.
    drop(o) {
      if (o.loose) {
        this.w.removeRigidBody(o.loose.b);
        this.items = this.items.filter((t) => t !== o.loose);
      }

      o.loose = o.pose = null;
    }

    // Someone is hit: from here until they stand again they are a set of limbs. See doll.js.
    knock(p, pose, push, rand) {
      const d = new root.Doll.Doll(R, this.w, this.city, p, pose, push, rand);
      this.dolls.push(d);
      return d;
    }

    step(dt, player) {
      this.left += dt;
      if (this.left < STEP) {
        return;
      }

      this.left -= STEP;
      this.city.lumps.length = 0;
      this.dolls = this.dolls.filter((d) => d.phase !== 'done');
      for (const d of this.dolls) {
        d.press(player, STEP);
      }

      const all = this.city.obstacles;
      const close = (o) => Math.abs(o.x - player.p[0]) < 4.5 && Math.abs(o.z - player.p[2]) < 4.5;
      const live = all.filter(
        (o) => o.body?.awake || (o.gone && (!o.done || close(o))),
      ); /* what lies about can be hit again */
      const falling = this.dolls.filter((d) => d.b);
      for (const d of falling) {
        live.push({ x: d.pose.root[0], z: d.pose.root[2] });
      }

      {
        let last = null;
        for (const q of this.bits) {
          if (q.from !== last && (!q.b.isSleeping() || close({ x: q.p[0], z: q.p[2] }))) {
            last = q.from;
            live.push({ x: q.p[0], z: q.p[2] });
          }
        }
      }

      if (!live.length) {
        if (this.me) {
          this.me.setEnabled(false);
        }

        return;
      }

      // Everything loose, and whatever stands close enough to be bumped by it. Cars that still
      // drive stay out of it.
      for (const o of all) {
        if (
          !o.loose &&
          (o.body || o.mass) &&
          live.some((l) => Math.abs(l.x - o.x) < 7 && Math.abs(l.z - o.z) < 7)
        ) {
          if (o.driven && !o.body?.awake && !o.gone) {
            const l = live.find(
              (l) =>
                l !== o &&
                l.body &&
                Math.hypot(l.x - o.x, l.z - o.z) < 5 &&
                root.Physics.touches(l, o),
            );
            if (!l) {
              continue;
            }

            if (o.body) {
              o.body.awake = true;
            } else {
              o.gone = { vx: l.body.vx, vz: l.body.vz, t: 0 };
            }
          }

          this.add(o);
        }
      }

      for (const t of this.items) {
        const { o, b } = t;
        const k = o.body;
        if (t.heavy) {
          // take over what the player's bumper did since the last step
          if (Math.abs(k.vx - t.vx) + Math.abs(k.vz - t.vz) + Math.abs(k.w - t.w) > 1e-6) {
            const v = b.linvel();
            const w = b.angvel();
            b.setLinvel({ x: k.vx, y: v.y, z: k.vz }, true);
            b.setAngvel({ x: w.x, y: -k.w, z: w.z }, true);
          }

          if (o.x !== t.x || o.z !== t.z) {
            const p = b.translation();
            b.setTranslation({ x: p.x + o.x - t.x, y: p.y, z: p.z + o.z - t.z }, true);
          }
        } else if (o.gone && !t.hit) {
          t.hit = true;
          const s = o.gone;
          b.wakeUp();
          if (o.firm && s.push) {
            b.applyImpulseAtPoint(
              { x: s.push[0], y: 0, z: s.push[1] },
              { x: s.x, y: this.city.ground(s.x, s.z) + 0.62, z: s.z },
              true,
            );
            this.spill(t);
            continue;
          }

          if (t.o.kind === 'scooter' && s.push) {
            const y = this.city.ground(s.x, s.z) + 0.56;
            const alone = !o.driven;
            const nose =
              -(s.push[0] * Math.sin(o.a || 0) - s.push[1] * Math.cos(o.a || 0)) /
              (Math.hypot(...s.push) || 1);
            const k = alone ? 0.7 - 0.14 * Math.max(0, nose) : 1;
            if (alone) {
              b.setLinearDamping(0.4);
              b.setAngularDamping(1.5);
            }

            // a rider weighs a scooter down as they fall; a parked one gets the same effect this
            // way, so that both behave alike
            b.applyImpulseAtPoint(
              { x: s.push[0] * k, y: 0, z: s.push[1] * k },
              { x: s.x, y: alone ? y - 0.06 : y, z: s.z },
              true,
            );
            const v = Math.hypot(...s.push) / 95;
            if (v > 2) {
              b.collider(5).setEnabled(false);
              // the stand folds
              t.falls = alone && v > 3 ? 2 : 0;
              if (alone) {
                const w = b.angvel();
                const h = o.a || 0;
                const tip = 1.6 * (w.x * Math.sin(h) - w.z * Math.cos(h) < 0 ? -1 : 1);
                b.setAngvel(
                  { x: w.x + Math.sin(h) * tip, y: w.y, z: w.z - Math.cos(h) * tip },
                  true,
                );
              }

              // and it goes over to the side it leans to
              this.dent(
                t,
                [s.x, y, s.z],
                [s.push[0] / 95 / v, 0, s.push[1] / 95 / v],
                Math.min(0.16, (v - 2) * 0.03),
              );
            }

            continue;
          }

          b.setLinvel({ x: s.vx * 1.1, y: 1, z: s.vz * 1.1 }, true);
          const tip =
            o.kind === 'scooter' || o.kind === 'bike' ? 2.4 * ((o.z * 5) % 2 < 1 ? -1 : 1) : 0;
          b.setAngvel(
            {
              x: s.vz * 1.1 - Math.sin(o.a || 0) * -tip,
              y: ((Math.abs(o.x * 7) % 2) - 1) * 1.5,
              z: -s.vx * 1.1 - Math.cos(o.a || 0) * tip,
            },
            true,
          );
        }
      }

      for (const t of this.items) {
        if (t.falls > 0) {
          // on two wheels and without its stand nothing holds it up
          t.falls -= STEP;
          if (t.falls > 1.4) {
            const v = t.b.linvel();
            if (v.y > 2.6) {
              t.b.setLinvel({ x: v.x, y: 2.6, z: v.z }, true);
            }
          }

          const q = t.b.rotation();
          const up = 1 - 2 * (q.x * q.x + q.z * q.z);
          if (up < 0.5) {
            continue;
          }

          const f = mul(mul(q, { x: 0, y: 0, z: -1, w: 0 }), { x: -q.x, y: -q.y, z: -q.z, w: q.w });
          const side = 2 * (q.x * q.y + q.w * q.z) > 0 ? -1 : 1;
          const k = side * 95 * STEP * 1.9;
          t.b.applyTorqueImpulse({ x: f.x * k, y: 0, z: f.z * k }, true);
        }
      }

      for (const d of falling) {
        d.hold(STEP);
      }

      for (const t of this.items) {
        if (t.o.kind === 'scooter' && t.o.gone) {
          this.under(t, player);
        }
      }

      this.push(player);
      this.w.step();
      for (const t of this.items) {
        if (!t.heavy && t.o.gone && !t.b.isSleeping()) {
          if (close(t.o)) {
            this.squeeze(t, player);
          }

          this.calm(t, player);
        }
      }

      for (const d of falling) {
        d.read();
      }

      for (const k of this.bits) {
        if (!k.b.isSleeping()) {
          const p = k.b.translation();
          const q = k.b.rotation();
          if (p.y < this.city.smooth(p.x, p.z) - 0.5) {
            k.b.setTranslation({ x: p.x, y: this.city.ground(p.x, p.z) + 0.2, z: p.z }, true);
          }

          k.p = [p.x, p.y, p.z];
          k.q = [q.x, q.y, q.z, q.w];
          k.moved = true;
        }
      }

      for (const t of this.items) {
        const { o, b } = t;
        if (b.isSleeping() && !o.body?.awake && (!o.gone || o.done)) {
          continue;
        }

        const p = b.translation();
        const q = b.rotation();
        const v = b.linvel();
        const rest = b.isSleeping();
        if (t.heavy) {
          const w = b.angvel();
          const k = o.body;
          const slow = Math.hypot(v.x, v.z) < 0.05 && Math.abs(w.y) < 0.05;
          t.still = slow ? (t.still || 0) + STEP : 0;
          k.awake = !(rest || t.still > 0.5);
          if (!k.awake && !rest) {
            b.sleep();
          }

          o.x = t.x = p.x;
          o.z = t.z = p.z;
          o.a = t.a = turned(q);
          k.vx = t.vx = k.awake ? v.x : 0;
          k.vz = t.vz = k.awake ? v.z : 0;
          k.w = t.w = k.awake ? -w.y : 0;
          o.moved = true;
        } else {
          if (!o.gone && Math.hypot(p.x - t.x, p.z - t.z) > 0.04) {
            o.gone = { vx: 0, vz: 0, t: 0 };
            t.hit = true;
          }

          if (o.gone) {
            this.spill(t);
            o.done = rest;
            o.x = p.x;
            o.z = p.z;
          }
        }

        o.pose = { p: [p.x, p.y, p.z], q: [q.x, q.y, q.z, q.w] };
      }
    }

    // The sheet metal of a scooter gives way: "at" and the direction are in the world, the list is
    // in the scooter's own space, for whoever draws it.
    dent(t, at, d, deep) {
      const { o, b } = t;
      const had = o.crushed || 0;
      deep = Math.min(deep, MOST - had);
      if (deep < 0.004) {
        return;
      }

      o.crushed = had + deep;
      const p = b.translation();
      const q = b.rotation();
      const i = { x: -q.x, y: -q.y, z: -q.z, w: q.w };
      const own = (v) => {
        const r = mul(mul(i, { x: v[0], y: v[1], z: v[2], w: 0 }), q);
        return [r.x, r.y, r.z];
      };

      (o.dents ??= []).push({ p: own([at[0] - p.x, at[1] - p.y, at[2] - p.z]), d: own(d), deep });
      this.noise = { x: o.x, z: o.z, power: Math.max(this.noise?.power || 0, deep * 22) };
    }

    // A scooter that is pushed pushes back: the car feels its weight, and all of it when it is
    // wedged against a wall. Squeezed hard enough it bends, and once it lies down the car climbs
    // over it. Everything else pushes back too, so that a bench between the bumper and a house
    // stops the car and does not end up inside it.
    squeeze(t, car) {
      if (t.below) {
        return;
      }

      const { b } = t;
      let jx = 0;
      let jz = 0;
      let n = 0;
      let x = 0;
      let y = 0;
      let z = 0;
      for (let i = 0; i < b.numColliders(); i++) {
        this.w.contactPair(this.bumper, b.collider(i), (m, flip) => {
          const v = m.normal();
          const s = flip ? -1 : 1;
          for (let k = 0; k < m.numSolverContacts(); k++) {
            const j = m.contactImpulse(k) || 0;
            const p = m.solverContactPoint(k);
            if (!(j > 0) || !p) {
              continue;
            }

            jx += v.x * s * j;
            jz += v.z * s * j;
            x += p.x * j;
            y += p.y * j;
            z += p.z * j;
            n += j;
          }
        });
      }

      const J = Math.hypot(jx, jz);
      if (!(n > 0) || J < 1e-4) {
        t.held = Math.max(0, (t.held || 0) - STEP);
        return;
      }

      const f = J / STEP;
      const k = Math.min(1, (t.o.kind === 'scooter' || t.o.firm ? 9000 : 60 * car.spec.mass) / f);
      const M = car.spec.mass;
      x /= n;
      y /= n;
      z /= n;
      car.v[0] -= (jx * k) / M;
      car.v[2] -= (jz * k) / M;
      car.w[1] -= (((z - car.p[2]) * jx - (x - car.p[0]) * jz) * k) / car.I[1];
      if (t.o.kind !== 'scooter') {
        return;
      }

      if (f > YIELD) {
        t.bend = (t.bend || 0) + Math.min(0.012, (f - YIELD) * 1.2e-6);
        if (t.bend > 0.03) {
          this.dent(t, [x, y, z], [jx / J, 0, jz / J], t.bend);
          t.bend = 0;
        }
      }

      t.held = f > 1500 ? (t.held || 0) + STEP : Math.max(0, (t.held || 0) - STEP * 0.5);
      const q = b.rotation();
      if (
        1 - 2 * (q.x * q.x + q.z * q.z) < 0.55 &&
        (t.held > 0.06 || Math.hypot(car.v[0] - b.linvel().x, car.v[2] - b.linvel().z) > 3.5)
      ) {
        this.sink(t, true);
      }
    }

    // What is wedged between the car and a wall may not shoot off like a cork: nothing leaves
    // faster than the blow can explain.
    calm(t, car) {
      const v = t.b.linvel();
      const far = Math.hypot(v.x, v.z);
      const most = Math.max(3, Math.hypot(car.v[0], car.v[2]) * 1.5, t.fast || 0);
      t.fast = Math.min(most, far);
      if (far <= most && v.y < 4) {
        return;
      }

      const k = Math.min(1, most / (far || 1));
      t.b.setLinvel({ x: v.x * k, y: Math.min(v.y, 4), z: v.z * k }, true);
    }

    sink(t, below) {
      t.below = below;
      t.held = t.since = 0;
      for (let i = 0; i < t.b.numColliders(); i++) {
        t.b
          .collider(i)
          .setCollisionGroups(group(PROP, FIXED | PROP | CAR | BODY | (below ? 0 : PLAYER)));
      }
    }

    // A scooter that lies on the road is a bump for the wheels, and it scrapes along the car's
    // belly.
    under(t, car) {
      const { o, b } = t;
      const q = b.rotation();
      const p = b.translation();
      if (Math.abs(p.x - car.p[0]) > 5 || Math.abs(p.z - car.p[2]) > 5) {
        if (t.below) {
          this.sink(t, false);
        }

        return;
      }

      const up = 1 - 2 * (q.x * q.x + q.z * q.z);
      if (up > 0.55) {
        if (t.below) {
          this.sink(t, false);
        }

        return;
      }

      const at = (z, y = 0.42) => {
        const r = mul(mul(q, { x: 0, y, z, w: 0 }), { x: -q.x, y: -q.y, z: -q.z, w: q.w });
        return [p.x + r.x, p.z + r.z];
      };

      const A = at(-0.55);
      const B = at(0.6);
      const C = at(0.35);
      const flat = 1 - (0.5 * (o.crushed || 0)) / MOST;
      const s = car.spec;
      const h = car.heading;
      const S = Math.sin(h);
      const K = Math.cos(h);
      const mid = s.centre || 0;
      const gap = [A, C, B].reduce((m, [x, z]) => {
        const X = x - car.p[0] + S * mid;
        const Z = z - car.p[2] - K * mid;
        return Math.min(
          m,
          Math.max(Math.abs(X * K + Z * S) - s.width / 2, Math.abs(X * S - Z * K) - s.length / 2),
        );
      }, 9);
      if (!t.below) {
        return;
      }

      this.city.lumps.push(
        [...A, ...B, 0.15 * flat, 0.3],
        [...C, ...B, 0.24 * flat, 0.36],
        [...at(-0.6, 0.2), ...at(0.55, 0.2), 0.1, 0.24],
      );
      t.since += STEP;
      if (gap > 0.95 || (gap > 0.32 && t.since > 1)) {
        this.sink(t, false);
        return;
      }

      if (gap > 0.2) {
        return;
      }

      const v = b.linvel();
      const w = b.angvel();
      const pull = Math.exp(-STEP * 9);
      const drag = Math.exp(-STEP * (gap < 0 ? 1.1 : 0));
      b.setLinvel(
        {
          x: v.x * pull + car.v[0] * 0.35 * (1 - pull),
          y: Math.min(v.y, 0.2),
          z: v.z * pull + car.v[2] * 0.35 * (1 - pull),
        },
        true,
      );
      b.setAngvel({ x: w.x * pull, y: w.y, z: w.z * pull }, true);
      car.v[0] *= drag;
      car.v[2] *= drag;
      for (const k of car.wheels) {
        if (k.N > 1) {
          const l = (B[0] - A[0]) ** 2 + (B[1] - A[1]) ** 2 || 1;
          const u = Math.max(
            0,
            Math.min(1, ((k.px - A[0]) * (B[0] - A[0]) + (k.pz - A[1]) * (B[1] - A[1])) / l),
          );
          const x = A[0] + u * (B[0] - A[0]);
          const z = A[1] + u * (B[1] - A[1]);
          if (Math.hypot(k.px - x, k.pz - z) > 0.3) {
            continue;
          }

          t.press = (t.press || 0) + STEP * Math.min(1, k.N / 2500) * 0.9;
          if (t.press > 0.035) {
            this.dent(t, [x, this.city.ground(x, z) + 0.35, z], [0, -1, 0], t.press);
            t.press = 0;
          }
        }
      }
    }

    // The player's car as a moving block that shoves light things along.
    push(car) {
      const s = car.spec;
      if (!this.me) {
        this.me = this.w.createRigidBody(
          R.RigidBodyDesc.kinematicPositionBased().setTranslation(...car.p),
        );
        this.bumper = this.w.createCollider(
          R.ColliderDesc.cuboid(s.width / 2, 0.2, s.length / 2)
            .setTranslation(0, 0.42 - s.cgHeight, s.centre || 0)
            .setFriction(0.3)
            .setCollisionGroups(group(PLAYER, PROP)),
          this.me,
        );
        const W = s.width / 2;
        const L = s.length / 2;
        const H = s.height || 1.35;
        const at = [];
        for (const [y, w, front, back] of [
          [0.32, W, L, L],
          [H * 0.58, W * 0.95, L * 0.94, L * 0.96],
          [H * 0.97, W * 0.72, L * 0.12, L * 0.62],
        ]) {
          for (const x of [-w, w]) {
            at.push(
              x,
              y - s.cgHeight,
              -front + (s.centre || 0),
              x,
              y - s.cgHeight,
              back + (s.centre || 0),
            );
          }
        } // the car's outline, so people roll up over the hood

        this.w.createCollider(
          R.ColliderDesc.convexHull(new Float32Array(at))
            .setFriction(0.35)
            .setRestitution(0.1)
            .setCollisionGroups(group(PLAYER, BODY)),
          this.me,
        );
      }

      const p = { x: car.p[0], y: car.p[1], z: car.p[2] };
      const q = { x: car.q[0], y: car.q[1], z: car.q[2], w: car.q[3] };
      if (!this.me.isEnabled()) {
        this.me.setEnabled(true);
        this.me.setTranslation(p, false);
        this.me.setRotation(q, false);
      }

      this.me.setNextKinematicTranslation(p);
      this.me.setNextKinematicRotation(q);
    }

    free() {
      this.w.free();
      for (const t of this.items) {
        t.o.loose = null;
      }
    }
  }
  const start = (city) => {
    if (!R) {
      return null;
    }

    return (city.loose = new Loose(city));
  };

  root.Crash = {
    trays,
    LOOSE,
    use,
    start,
    get lib() {
      return R;
    },
    get ready() {
      return !!R;
    },
  };
})(
  typeof module === 'undefined'
    ? window
    : Object.assign(module.exports, {
        Physics: require('./physics.js').Physics,
        Doll: require('./doll.js').Doll,
      }),
);
