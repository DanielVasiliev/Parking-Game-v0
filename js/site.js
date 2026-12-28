// A house that is being repaired: steel tubes and planks in front of it, a ladder, canvas against
// the dust, a pulley, and what the masons need.
(function (root) {
  'use strict';
  const DEEP = 1.3;
  const LIFT = 2;
  // how far it stands out from the wall, metres from deck to deck, and how many decks
  const LIFTS = 4;

  // The front each scaffold belongs to: they are written down roughly, and moved to the nearest
  // wall.
  function find(def, walls) {
    return (def.sites || []).map((q) => {
      let best = null;
      for (const e of walls) {
        const s = Math.min(
          e.len - q.w / 2 - 0.4,
          Math.max(q.w / 2 + 0.4, (q.x - e.a[0]) * e.u[0] + (q.z - e.a[1]) * e.u[1]),
        );
        const d = Math.hypot(q.x - e.a[0] - e.u[0] * s, q.z - e.a[1] - e.u[1] * s);
        if (e.len > q.w + 0.8 && (!best || d < best.d)) {
          best = { d, e, s };
        }
      }

      const { e, s } = best;
      return { ...q, x: e.a[0] + e.u[0] * s, z: e.a[1] + e.u[1] * s, u: e.u, n: e.n, kind: 'site' };
    });
  }

  function build({ city, dark, snow, wet, stuff, noise }, q) {
    const T = THREE;
    const { Parts } = CarModel;
    const M = Shops.M;
    const g = new T.Group();
    const k = new Parts();
    const rnd = city.random(4127);
    const W = q.w;
    const bays = Math.round(W / 2);
    const y0 = city.ground(q.x + q.n[0] * 0.8, q.z + q.n[1] * 0.8);
    const turn = Math.atan2(q.n[0], q.n[1]);
    g.position.set(q.x, y0, q.z);
    g.rotation.y = turn;
    const steel = () => ['#7d7a72', '#86817a', '#726c62', '#8a7a68'][Math.floor(rnd() * 4)];
    const plank = () => ['#a08258', '#93764f', '#ab8f66', '#86694a'][Math.floor(rnd() * 4)];
    const rust = '#6d4a36';
    const V = (x, y, z) => new T.Vector3(x, y, z);
    const up = V(0, 1, 0);
    const pipe = (a, b, r = 0.024, c = steel()) => {
      const d = b.clone().sub(a);
      const l = d.length();
      k.add(
        new T.CylinderGeometry(r, r, l, 7),
        c,
        new T.Matrix4()
          .makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(up, d.normalize()))
          .setPosition(a.clone().add(b).multiplyScalar(0.5)),
      );
    };

    const clamp = (x, y, z) => k.box(x, y, z, 0.075, 0.085, 0.075, rust);
    const low = (x, z) => {
      const s = Math.sin(turn);
      const c = Math.cos(turn);
      return city.ground(q.x + x * c + z * s, q.z - x * s + z * c) - y0;
    };

    const xs = Array.from({ length: bays + 1 }, (_, i) => -W / 2 + (W * i) / bays);
    const Z = [0.28, DEEP];
    const TOP = LIFT * LIFTS + 0.35;
    k.of('metal');
    for (const x of xs) {
      for (const z of Z) {
        const f = low(x, z);
        pipe(V(x, f, z), V(x, z > 1 ? TOP + rnd() * 0.5 : TOP - 0.5, z));
        k.box(x, f + 0.012, z, 0.16, 0.024, 0.16, rust);
      }
    }

    for (let l = 0; l <= LIFTS; l++) {
      const y = l ? l * LIFT - 0.07 : 0.22;
      for (const z of Z) {
        pipe(V(-W / 2 - 0.25 - rnd() * 0.2, y, z), V(W / 2 + 0.25 + rnd() * 0.2, y, z));
        for (const x of xs) {
          clamp(x, y, z);
        }
      }

      for (const x of xs) {
        pipe(V(x, y + 0.05, 0.08), V(x, y + 0.05, DEEP + 0.18 + rnd() * 0.12));
      }
    }

    for (let l = 1; l <= LIFTS; l++) {
      for (const h of [0.5, 1]) {
        if (l * LIFT + h < TOP + 0.2) {
          pipe(V(-W / 2 - 0.15, l * LIFT + h, DEEP), V(W / 2 + 0.15, l * LIFT + h, DEEP), 0.02);
          for (const x of xs) {
            clamp(x, l * LIFT + h, DEEP);
          }
        }
      }
    } // hand rails

    for (let l = 0; l < LIFTS; l++) {
      for (let b = l % 2; b < bays; b += 2) {
        pipe(
          V(xs[b], l * LIFT + 0.1, DEEP + 0.05),
          V(xs[b + 1], (l + 1) * LIFT - 0.15, DEEP + 0.05),
          0.02,
        );
      }
    }

    // Decks: loose planks, no two alike, with a gap for the ladder, and a board along the edge.
    k.of('wood');
    const gap = (l) => (l % 2 ? W / 2 - 1.05 : -W / 2 + 1.05);
    for (let l = 1; l <= LIFTS; l++) {
      for (let j = 0; j < 4; j++) {
        const z = 0.36 + j * 0.235;
        for (let x = -W / 2 - 0.1; x < W / 2 - 0.2;) {
          const n = Math.min(W / 2 + 0.2 - x, 2 + rnd() * 2);
          const a = x;
          const b = x + n;
          const cut = j < 2 && l > 0 ? [gap(l) - 0.4, gap(l) + 0.4] : null;
          const put = (p, r) => {
            if (r - p > 0.15) {
              k.box(
                (p + r) / 2,
                l * LIFT + rnd() * 0.012,
                z,
                r - p - 0.015,
                0.042,
                0.222,
                plank(),
                (rnd() - 0.5) * 0.012,
              );
            }
          };

          if (cut && a < cut[1] && b > cut[0]) {
            put(a, cut[0]);
            put(cut[1], b);
          } else {
            put(a, b);
          }

          x = b;
        }
      }
    }

    for (let l = 1; l <= LIFTS; l++) {
      k.box(0, l * LIFT + 0.11, DEEP - 0.045, W + 0.2, 0.18, 0.025, plank());
    }

    for (let l = 0; l < LIFTS; l++) {
      const x = gap(l + 1);
      const y = l ? l * LIFT + 0.02 : low(x, 0.7);
      const a = V(x, y, 0.92);
      const b = V(x, (l + 1) * LIFT + 0.85, 0.36);
      const d = b.clone().sub(a);
      const n = 9;
      for (const s of [-0.19, 0.19]) {
        pipe(a.clone().add(V(s, 0, 0)), b.clone().add(V(s, 0, 0)), 0.026, '#8d6c45');
      }

      for (let i = 0; i < n; i++) {
        const p = a.clone().addScaledVector(d, (i + 0.6) / n);
        pipe(p.clone().add(V(-0.2, 0, 0)), p.clone().add(V(0.2, 0, 0)), 0.015, '#94744d');
      }
    }

    // A beam with a pulley, the rope and a bucket on its way up.
    {
      const x = W / 2 - 0.35;
      const y = TOP + 0.1;
      k.of('metal');
      pipe(V(x, y, 0.1), V(x, y, DEEP + 0.85), 0.028);
      k.disc(x, y - 0.13, DEEP + 0.7, 0.1, 0.035, '#4d4a45', 'x', 14);
      for (const [s, foot] of [
        [-0.1, 3.1],
        [0.1, 0.9],
      ]) {
        pipe(V(x, y - 0.13, DEEP + 0.7 + s), V(x, foot, DEEP + 0.7 + s), 0.009, '#b7a47c');
      }

      k.add(
        new T.CylinderGeometry(0.15, 0.115, 0.26, 12, 1),
        '#5c5f5b',
        M(x, 2.86, DEEP + 0.6),
      ).add(new T.TorusGeometry(0.14, 0.006, 4, 12, Math.PI), '#3a3a37', M(x, 2.98, DEEP + 0.6));
    }

    // On the decks: bricks, buckets, a sack; on the ground: a tub for the mortar, sacks of lime,
    // bricks, spare planks.
    const brick = (x, y, z, n, m) => {
      k.of('stone');
      for (let l = 0; l < m; l++) {
        for (let i = 0; i < n; i++) {
          k.box(
            x + i * 0.13 + rnd() * 0.01,
            y + 0.035 + l * 0.066,
            z + (rnd() - 0.5) * 0.02,
            0.118,
            0.058,
            0.25,
            ['#a5583e', '#b06a4c', '#96503a', '#b87a58'][Math.floor(rnd() * 4)],
            (rnd() - 0.5) * 0.05,
          );
        }
      }
    };

    const bucket = (x, y, z) => {
      k.of('metal')
        .add(new T.CylinderGeometry(0.14, 0.11, 0.24, 12), '#62645f', M(x, y + 0.12, z))
        .disc(x, y + 0.238, z, 0.125, 0.01, '#b9b2a2', 'y', 12);
    };

    const sack = (x, y, z, r) => {
      k.of('cloth').add(
        new T.SphereGeometry(0.26, 9, 6).scale(1.25, 0.42, 0.85),
        '#c9bda2',
        M(x, y + 0.1, z, 0, r),
      );
    };

    brick(-1.6, LIFT + 0.03, 1.0, 4, 3);
    bucket(0.9, LIFT + 0.03, 0.95);
    bucket(-2.4, LIFT * 2 + 0.03, 0.9);
    sack(1.5, LIFT * 2 + 0.03, 0.98, 0.2);
    brick(2.2, LIFT * 3 + 0.03, 1.0, 3, 2);
    {
      const f = low(-W / 2 + 1.2, 2);
      const x = -W / 2 + 1.1;
      const z = 2.15;
      k.of('wood');
      for (const [a, b, w, d] of [
        [x, z - 0.36, 1.25, 0.035],
        [x, z + 0.36, 1.25, 0.035],
        [x - 0.62, z, 0.035, 0.72],
        [x + 0.62, z, 0.035, 0.72],
      ]) {
        k.box(a, f + 0.13, b, w, 0.26, d, '#8a7150');
      }

      k.of('stone').box(x, f + 0.15, z, 1.2, 0.02, 0.68, '#b0a897');
      k.add(
        new T.SphereGeometry(0.3, 10, 6, 0, 7, 0, 1.4).scale(1.4, 0.5, 0.9),
        '#b8b09e',
        M(x + 0.12, f + 0.13, z),
      );
      bucket(x + 0.95, f, z + 0.15);
      for (const [i, h, r] of [
        [0, 0, 0.1],
        [0.52, 0, -0.12],
        [0.24, 0.19, 0.06],
      ]) {
        sack(1.6 + i, low(1.8, 1.75) + h, 1.8, r);
      }

      brick(-0.4, low(0, 1.8), 1.75, 6, 5);
      k.of('wood');
      for (let i = 0; i < 4; i++) {
        k.box(
          0.2 + rnd() * 0.15,
          low(0.2, 0.75) + 0.03 + i * 0.045,
          0.72 + (i % 2) * 0.1,
          3.1 + rnd() * 0.4,
          0.04,
          0.2,
          plank(),
          (rnd() - 0.5) * 0.04,
        );
      }
    }

    k.of();
    const m = new T.Mesh(k.geo(), stuff);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
    // Canvas tied to the rails on the upper floors, against the dust.
    for (const [x, l, w] of [
      [-W / 2 + 0.12, 3, 1.75],
      [-W / 2 + 2.05, 4, 1.85],
      [0.15, 3, 1.75],
      [W / 2 - 1.95, 4, 1.7],
    ]) {
      const c = Water.cloth(
        'sheet',
        w,
        rnd,
        ['#b3a37f', '#a89a78', '#bdb08e'][Math.floor(rnd() * 3)],
      );
      c.scale.y = 1.35;
      c.position.set(x, l * LIFT + (l === 4 ? 0.95 : 1), DEEP + 0.05);
      g.add(c);
    }

    return g;
  }

  root.Site = { find, build, DEEP, LIFT };
})(typeof module === 'undefined' ? window : module.exports);
