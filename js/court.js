// Courtyards: a carriage passage through a house, a gate in it that stands half open, and the yard
// behind, open to the sky. Built with the tools of the house it belongs to (see facade.js).
// Positions are (s, v, o): along the wall, up, and out towards the street.
(function (root) {
  'use strict';
  const HALF = 1.3;
  const SPRING = 2.25;
  const RISE = 0.8;
  const DEEP = 5;
  const WIDE = 4;
  // the opening, how long the passage is, and the yard: half its width and where it ends
  const BACK = 13;

  // Is this place in one of the yards? (For the light, which has to know where the sky is open.)
  function open(city, x, z) {
    return (city.courts || []).some((c) => {
      const a = x - c.x;
      const b = z - c.z;
      const s = Math.abs(a * c.u[0] + b * c.u[1]);
      const o = -(a * c.n[0] + b * c.n[1]);
      return s < WIDE - 0.2 && o > DEEP + 0.2 && o < BACK - 0.2;
    });
  }

  // The wall each yard lies behind: courts are written down roughly, and moved to the nearest
  // front.
  function find(def, walls) {
    return (def.courts || []).map((q) => {
      let best = null;
      for (const e of walls) {
        const x = q.x - e.a[0];
        const z = q.z - e.a[1];
        const s = Math.min(e.len - 2, Math.max(2, x * e.u[0] + z * e.u[1]));
        const d = Math.hypot(x - e.u[0] * s, z - e.u[1] * s);
        if (e.len > 4.4 && (!best || d < best.d)) {
          best = { d, e, s };
        }
      }

      const { e, s } = best;
      return {
        ...q,
        x: e.a[0] + e.u[0] * s,
        z: e.a[1] + e.u[1] * s,
        u: e.u,
        n: e.n,
        w: HALF * 2 + 0.7,
        kind: 'court',
      };
    });
  }

  function build(t, q) {
    const {
      c,
      g,
      at,
      face,
      front,
      box,
      tube,
      N,
      U,
      neg,
      dirn,
      rnd,
      pick,
      col,
      tone,
      mixed,
      shade,
      stone,
      grey,
      iron,
      frame,
      wood,
      glass,
      wall,
      trim,
      pane,
      leaves,
      map,
      lamp,
    } = t;
    const up = [0, 1, 0];
    const down = [0, -1, 0];
    const a = c - HALF;
    const b = c + HALF;
    const top = g + SPRING + RISE;
    const n = 12;
    const arc = (k, r = 0) => {
      const w = (Math.PI * k) / n;
      return [c + Math.cos(w) * (HALF + r), g + SPRING + Math.sin(w) * (RISE + r)];
    };

    const inner = col(pick(['#c9a266', '#c58d5c', '#cdb58a', '#bf7f62']), 0.05);
    const dirt = tone(inner, 0.8);
    // The arch in the front: wall above it, a ring of stones, and the vault of the passage.
    for (let k = 0; k < n; k++) {
      const [x0, y0] = arc(k);
      const [x1, y1] = arc(k + 1);
      const [X0, Y0] = arc(k, 0.22);
      const [X1, Y1] = arc(k + 1, 0.22);
      const m0 = dirn(-Math.cos((Math.PI * k) / n), -Math.sin((Math.PI * k) / n), 0);
      const m1 = dirn(-Math.cos((Math.PI * (k + 1)) / n), -Math.sin((Math.PI * (k + 1)) / n), 0);
      const blk = tone(stone, 0.9 + ((k * 37) % 5) * 0.045);
      face(wall, at(x1, y1, 0), at(x0, y0, 0), at(x0, top, 0), at(x1, top, 0), N, shade, [
        x1 / 6,
        y1 / 6,
        x0 / 6,
        top / 6,
      ]);
      face(trim, at(x1, y1, 0.06), at(x0, y0, 0.06), at(X0, Y0, 0.06), at(X1, Y1, 0.06), N, blk);
      face(
        trim,
        at(X1, Y1, 0.06),
        at(X0, Y0, 0.06),
        at(X0, Y0, 0),
        at(X1, Y1, 0),
        [neg(m1), neg(m0), neg(m0), neg(m1)],
        blk,
      );
      face(
        wall,
        at(x1, y1, -DEEP),
        at(x0, y0, -DEEP),
        at(x0, y0, 0.06),
        at(x1, y1, 0.06),
        [m1, m0, m0, m1],
        dirt,
        [x1 / 6, 0, x0 / 6, DEEP / 6],
      );
    }

    for (const m of [-1, 1]) {
      const x = m < 0 ? a : b;
      for (let k = 0, h = (SPRING + 0.3) / 7; k < 7; k++) {
        const v = g - 0.3 + k * h;
        const o = k % 2 ? 0.32 : 0.22;
        box(
          m < 0 ? x - o : x,
          m < 0 ? x : x + o,
          v + 0.005,
          v + h,
          0,
          0.06,
          tone(stone, 0.9 + ((k * 53) % 5) * 0.04),
        );
      }

      face(
        wall,
        at(x, g - 0.3, m < 0 ? 0.06 : -DEEP),
        at(x, g - 0.3, m < 0 ? -DEEP : 0.06),
        at(x, g + SPRING, m < 0 ? -DEEP : 0.06),
        at(x, g + SPRING, m < 0 ? 0.06 : -DEEP),
        m < 0 ? U : neg(U),
        dirt,
        map(0, DEEP, g, g + SPRING),
      );
      for (let k = 0; k < 9; k++) {
        const w0 = (k / 9) * 6.2832;
        const w1 = ((k + 1) / 9) * 6.2832;
        const P = (w, r, y) => at(x - m * 0.07 + Math.cos(w) * r, y, 0.06 + Math.sin(w) * r);
        const n0 = dirn(Math.cos(w0), 0.15, Math.sin(w0));
        const n1 = dirn(Math.cos(w1), 0.15, Math.sin(w1));
        for (const [y0, r0, y1, r1] of [
          [-0.3, 0.17, 0.42, 0.12],
          [0.42, 0.12, 0.52, 0.07],
          [0.52, 0.07, 0.54, 0],
        ]) {
          face(
            trim,
            P(w1, r0, g + y0),
            P(w0, r0, g + y0),
            P(w0, r1, g + y1),
            P(w1, r1, g + y1),
            y0 < 0.5 ? [n1, n0, n0, n1] : up,
            grey,
          );
        }
      }
    } // round stones that keep cart wheels off the corners

    // The floor: two lanes of smooth slabs for the wheels, worn stone between them, large slabs in
    // the yard.
    box(a, b, g - 0.5, g + 0.004, -DEEP, 0.1, tone(grey, 0.3), trim, 'tf');
    box(c - WIDE, c + WIDE, g - 0.2, g + 0.004, -BACK, -DEEP, tone(grey, 0.3), trim, 't');
    const slab = (x0, x1, o0, o1, v, m) =>
      box(x0, x1, v - 0.2, v, o0, o1, tone(grey, m), trim, 't');
    for (let k = 0; k < 7; k++) {
      const o1 = 0.1 - k * 0.73;
      const o0 = o1 - 0.71;
      [
        [a, a + 0.42, 0.62],
        [a + 0.44, a + 0.98, 0.86],
        [a + 1, b - 1, 0.6],
        [b - 0.98, b - 0.44, 0.86],
        [b - 0.42, b, 0.62],
      ].forEach(([x0, x1, m], j) => slab(x0, x1, o0, o1, g + 0.02, m + rnd() * 0.07));
    }

    for (let i = 0; i < 8; i++) {
      for (let j = 0; j < 8; j++) {
        slab(
          c - WIDE + i + 0.008,
          c - WIDE + i + 0.992,
          -DEEP - j - 0.992,
          -DEEP - j - 0.008,
          g + 0.02,
          0.78 + rnd() * 0.2,
        );
      }
    }

    // The yard's own walls. The far one is what you see from the street.
    const H = 7.4;
    const F = -BACK;
    const side = (m) => {
      const x = c + m * WIDE;
      face(
        wall,
        at(x, g, m < 0 ? -DEEP : F),
        at(x, g, m < 0 ? F : -DEEP),
        at(x, H, m < 0 ? F : -DEEP),
        at(x, H, m < 0 ? -DEEP : F),
        m < 0 ? U : neg(U),
        inner,
        map(0, 8, g, H),
      );
    };

    side(-1);
    side(1);
    front(wall, c - WIDE, c + WIDE, g, H, F, inner);
    face(
      wall,
      at(c + WIDE, top, -DEEP),
      at(c - WIDE, top, -DEEP),
      at(c - WIDE, H, -DEEP),
      at(c + WIDE, H, -DEEP),
      neg(N),
      inner,
      map(0, 8, top, H),
    );
    for (const [x0, x1] of [
      [c - WIDE, a],
      [b, c + WIDE],
    ]) {
      face(
        wall,
        at(x1, g, -DEEP),
        at(x0, g, -DEEP),
        at(x0, top, -DEEP),
        at(x1, top, -DEEP),
        neg(N),
        inner,
        map(x0, x1, g, top),
      );
    }

    box(c - WIDE, c + WIDE, g, g + 0.7, F, F + 0.03, tone(inner, 0.7), wall, 'tf');
    box(c - WIDE, c + WIDE, g + 3.3, g + 3.42, F, F + 0.07, stone, trim, 'tbf');
    const window = (x, v, w, h, bars) => {
      front(trim, x - w - 0.1, x + w + 0.1, v - 0.1, v + h + 0.1, F + 0.02, stone);
      glass(x - w, x + w, v, v + h, F + 0.03, t.dark && rnd() < 0.5, rnd());
      for (const y of [v, v + h * 0.5, v + h - 0.05]) {
        box(x - w, x + w, y, y + 0.045, F + 0.03, F + 0.06, frame, trim, 'tf');
      }

      for (const y of [x - w, x - 0.025, x + w - 0.05]) {
        box(y, y + 0.05, v, v + h, F + 0.03, F + 0.065, frame, trim, 'lrf');
      }

      box(x - w - 0.16, x + w + 0.16, v - 0.16, v - 0.08, F, F + 0.15, stone, trim, 'tf');
      if (bars) {
        for (let k = 0; k < 6; k++) {
          box(
            x - w + k * w * 0.4 - 0.008,
            x - w + k * w * 0.4 + 0.008,
            v - 0.02,
            v + h + 0.02,
            F + 0.09,
            F + 0.106,
            iron,
            trim,
            'lrf',
          );
        }
      } else {
        for (const m of [-1, 1]) {
          box(
            m < 0 ? x - w - 0.12 - w : x + w + 0.12,
            m < 0 ? x - w - 0.12 : x + w + 0.12 + w,
            v,
            v + h,
            F + 0.02,
            F + 0.06,
            wood,
            trim,
            'lrtf',
          );
        }
      }
    };

    // An outside staircase up the far wall to a small landing, a door under an arch, windows.
    const turn = rnd() < 0.5 ? 1 : -1;
    const S = 13;
    for (let k = 0; k < S; k++) {
      const x = c + turn * (-WIDE + 0.25 + k * 0.29);
      const y = g + 0.19 * (k + 1);
      box(
        Math.min(x, x + turn * 0.3),
        Math.max(x, x + turn * 0.3),
        g,
        y,
        F,
        F + 1.15,
        tone(inner, 0.92),
        wall,
        turn > 0 ? 'lf' : 'rf',
      );
      box(
        Math.min(x - turn * 0.03, x + turn * 0.3),
        Math.max(x - turn * 0.03, x + turn * 0.3),
        y - 0.05,
        y,
        F,
        F + 1.19,
        stone,
        trim,
        'tflr',
      );
    }

    {
      const x0 = c + turn * (-WIDE + 0.25 + S * 0.29);
      const x1 = c + turn * (WIDE - 0.05);
      const l = Math.min(x0, x1);
      const r = Math.max(x0, x1);
      const y = g + 0.19 * S;
      box(l, r, y - 0.16, y, F, F + 1.19, stone, trim, 'tbflr');
      for (let x = l + 0.05; x < r; x += 0.13) {
        box(x, x + 0.014, y, y + 0.9, F + 1.12, F + 1.134, iron, trim, 'lrf');
      }

      box(l, r, y + 0.9, y + 0.935, F + 1.1, F + 1.15, iron, trim, 'tbf');
      const p = [c + turn * (-WIDE + 0.25), g + 1.05, F + 1.13];
      const q = [x0, y + 0.92, F + 1.13];
      tube(p, q, 0.02, iron, 5);
      for (let k = 0; k < S; k += 1) {
        const u = (k + 0.5) / S;
        tube(
          [p[0] + (q[0] - p[0]) * u, g + 0.19 * (k + 1), F + 1.13],
          [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, F + 1.13],
          0.009,
          iron,
          4,
        );
      }

      const d = c + turn * 2.9;
      front(trim, d - 0.6, d + 0.6, y, y + 2.3, F + 0.02, stone);
      front(trim, d - 0.46, d + 0.46, y, y + 2.15, F + 0.035, mixed('wood', col('#3f4d3c', 0.05)));
      const e = c + turn * 1.75;
      front(trim, e - 0.62, e + 0.62, g, g + 2.1, F + 0.02, stone);
      front(trim, e - 0.48, e + 0.48, g, g + 1.95, F + 0.035, mixed('wood', col('#4d3425', 0.05)));
      window(c + turn * 0.1, y + 0.75, 0.42, 1.3);
      window(c + turn * -2.4, y + 1.1, 0.42, 1.2);
    }

    // What people keep in it: terracotta pots, a tree in a tub, washing, a well.
    const clay = () => mixed('stone', col('#a8603f', 0.08));
    const round = (x, o, y0, y1, r0, r1, q, m = 10) => {
      for (let k = 0; k < m; k++) {
        const a0 = (k / m) * 6.2832;
        const a1 = ((k + 1) / m) * 6.2832;
        const P = (w, r, y) => at(x + Math.cos(w) * r, y, o + Math.sin(w) * r);
        const n0 = dirn(Math.cos(a0), 0, Math.sin(a0));
        const n1 = dirn(Math.cos(a1), 0, Math.sin(a1));
        face(trim, P(a1, r0, y0), P(a0, r0, y0), P(a0, r1, y1), P(a1, r1, y1), [n1, n0, n0, n1], q);
        face(trim, P(a1, r1, y1), P(a0, r1, y1), P(a0, r1 * 0.8, y1), P(a1, r1 * 0.8, y1), up, q);
        face(
          trim,
          P(a1, r1 * 0.8, y1 - 0.04),
          P(a0, r1 * 0.8, y1 - 0.04),
          at(x, y1 - 0.04, o),
          at(x, y1 - 0.04, o),
          up,
          tone(grey, 0.35),
        );
      }
    };

    const bush = (x, y, o, r, many, tints) => {
      for (let k = 0; k < many; k++) {
        const w = rnd() * 6.283;
        const h = rnd() * 2 - 1;
        const l = Math.sqrt(1 - h * h) * r * (0.5 + rnd() * 0.5);
        const p = at(x + Math.cos(w) * l, y + h * r * 0.8, o + Math.sin(w) * l);
        leaves.add(p[0], p[1], p[2], 0.13 + rnd() * 0.08, pick(tints), 'small', 3);
      }
    };

    const greens = ['#5f8449', '#4f7340', '#729456'];
    for (const [x, o] of [
      [-0.75, F + 1.75],
      [0.05, F + 1.6],
      [1.15, F + 0.55],
      [-turn * 2.9, F + 2.3],
    ]) {
      const r = 0.17 + rnd() * 0.08;
      round(c + x, o, g, g + r * 2, r * 0.72, r, clay());
      bush(c + x, g + r * 2 + 0.2, o, r * 1.35, 14, greens);
    }

    {
      const x = c - turn * 0.95;
      const o = F + 3.4;
      round(x, o, g, g + 0.5, 0.3, 0.4, clay(), 12);
      tube(
        [x, g + 0.45, o],
        [x + 0.05, g + 1.5, o + 0.03],
        0.035,
        mixed('bark', col('#6a5644')),
        6,
      );
      bush(x + 0.05, g + 1.9, o, 0.62, 60, greens);
      const fruit = pick(['#e0b23c', '#d9823a', null]);
      if (fruit) {
        for (let k = 0; k < 9; k++) {
          const w = rnd() * 6.28;
          const p = at(x + Math.cos(w) * 0.52, g + 1.6 + rnd() * 0.6, o + Math.sin(w) * 0.52);
          leaves.add(p[0], p[1], p[2], 0.055, fruit, 'small', 2);
        }
      }
    }

    {
      const x = c + turn * 1.25;
      const o = F + 3.7;
      round(x, o, g, g + 0.78, 0.55, 0.52, tone(stone, 0.9), 14);
      for (const m of [-1, 1]) {
        tube([x + m * 0.47, g + 0.75, o], [x + m * 0.42, g + 1.75, o], 0.02, iron, 5);
      }

      tube([x - 0.42, g + 1.75, o], [x + 0.42, g + 1.75, o], 0.02, iron, 5);
    }

    q.washing?.push({ s0: c - WIDE + 0.1, s1: c + WIDE - 0.1, v: g + 2.75, o: -DEEP - 2.6 });
    // The gate, set back a little. One half is shut, the other stands open just enough to look in.
    if (q.gate !== 'none') {
      const O = -0.5;
      const w = HALF - 0.03;
      const still = rnd() < 0.5 ? -1 : 1;
      const metal = mixed('metal', col(pick(['#2a2b28', '#33413a', '#3a332b']), 0.03));
      const plank = mixed('wood', col(pick(['#5a3f2b', '#4a3a2c', '#46543f', '#6a4c34']), 0.05));
      for (const m of [-1, 1]) {
        const turnBy = m === still ? 0.04 : 1.05 + rnd() * 0.25;
        const cs = Math.cos(turnBy);
        const sn = Math.sin(turnBy);
        const P = (x, o = 0) => [
          c + m * (HALF - 0.02) - m * (x * cs - o * sn),
          O - x * sn - o * cs,
        ]; // x along the leaf from its hinge
        const high = (x) =>
          g + SPRING - 0.12 + RISE * Math.sqrt(Math.max(0, 1 - ((HALF - x) / HALF) ** 2)) * 0.93;
        const bar = (x0, y0, x1, y1, r) => {
          const [i, j] = P(x0);
          const [k, l] = P(x1);
          tube([i, y0, j], [k, y1, l], r, metal, 5);
        };

        if (q.gate === 'iron') {
          for (let k = 0; k <= 9; k++) {
            const x = 0.03 + ((w - 0.06) * k) / 9;
            bar(x, g + 0.08, x, high(x), k % 9 ? 0.011 : 0.022);
            if (k % 9) {
              bar(x, high(x), x, high(x) + 0.09, 0.005);
            }
          }

          for (const y of [0.12, 0.95, 1.1, 2.05]) {
            bar(0.03, g + y, w - 0.03, g + y, 0.016);
          }

          for (let k = 0; k < 9; k++) {
            const x = 0.03 + ((w - 0.06) * (k + 0.5)) / 9;
            for (let j = 0; j < 8; j++) {
              const p = (j / 8) * 6.283;
              const r = ((j + 1) / 8) * 6.283;
              bar(
                x + Math.cos(p) * 0.055,
                g + 1.025 + Math.sin(p) * 0.06,
                x + Math.cos(r) * 0.055,
                g + 1.025 + Math.sin(r) * 0.06,
                0.006,
              );
            }
          }
        } else {
          const N1 = [0, 1, 2].map(
            (i) =>
              at(...(([s, o]) => [s, 0, o])(P(0, -1)))[i] - at(...(([s, o]) => [s, 0, o])(P(0)))[i],
          );
          const n0 = 7;
          for (let k = 0; k < n0; k++) {
            const x0 = (w * k) / n0 + 0.004;
            const x1 = (w * (k + 1)) / n0 - 0.004;
            const tint = tone(plank, 0.86 + rnd() * 0.2);
            const leaf = (o, nn) => {
              const [i, j] = P(x0, o);
              const [k2, l] = P(x1, o);
              const A = at(i, g + 0.05, j);
              const B = at(k2, g + 0.05, l);
              const C = at(k2, high(x1), l);
              const D = at(i, high(x0), j);
              trim.quad(A, B, C, D, nn, tint);
              trim.quad(B, A, D, C, nn, tint, [1, 0, 0, 1]);
            };

            leaf(0, N1);
            leaf(0.05, neg(N1));
          }

          for (const y of [0.3, 1.2, 2]) {
            const [i, j] = P(0.02, -0.02);
            const [k, l] = P(w - 0.03, -0.02);
            tube([i, g + y, j], [k, g + y, l], 0.022, iron, 5);
          }

          const [i, j] = P(w - 0.12, -0.06);
          const [k, l] = P(w - 0.12, 0);
          tube(
            [i, g + 1.05, j],
            [k, g + 1.05, l],
            0.03,
            mixed('metal', new THREE.Color('#9a7c42')),
            6,
          );
        }
      }
    }

    if (t.dark) {
      const v = g + 2.6;
      const x = c - turn * 1.1;
      box(
        x - 0.09,
        x + 0.09,
        v,
        v + 0.24,
        F + 0.1,
        F + 0.28,
        new THREE.Color('#ffcf85'),
        t.glow,
        'lrbf',
      );
      box(x - 0.12, x + 0.12, v + 0.24, v + 0.29, F + 0.02, F + 0.31, iron);
      lamp({ p: at(x, v + 0.1, F + 0.5), wall: at(x, v + 0.4, F + 0.02), n: N });
    }
  }

  root.Court = { find, open, build, HALF, HIGH: SPRING + RISE, DEEP, BACK, WIDE };
})(typeof module === 'undefined' ? window : module.exports);
