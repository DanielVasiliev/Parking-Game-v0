// A room built across the street between two houses, with a vault to drive under. It leans on the
// house walls at both ends.
(function () {
  'use strict';
  const T = THREE;

  // k: { city, rnd, dark, lit, materials }. Returns { root, near(x, z) }.
  function build(k, def) {
    const { city, rnd, dark, lit } = k;
    const what = (n, c) => {
      c = new T.Color(c);
      c.what = Surface.WHAT[n];
      return c;
    };

    const tone = (c, m) => {
      const d = c.clone().multiplyScalar(m);
      d.what = c.what;
      return d;
    };

    const [ax, az] = def.a;
    const [bx, bz] = def.b;
    const L = Math.hypot(bx - ax, bz - az);
    const u = [(bx - ax) / L, (bz - az) / L];
    const n = [-u[1], u[0]];
    const D = def.deep / 2;
    const y0 = city.ground((ax + bx) / 2, (az + bz) / 2);
    const SPRING = 2.45;
    const CROWN = 4.15;
    const SILL = 4.75;
    const H = 7.75;
    const PIER = 0.13;
    const N = 22;
    const sk = {};
    for (const m of ['wall', 'roof', 'trim', 'pane', 'glow']) {
      sk[m] = new Facade.Skin();
    }

    // (s, v, o): along the span, up from the street, out from the middle of the vault. "e" picks
    // the front: 1 the lower side, -1 the upper.
    const at = (s, v, o) => [ax + u[0] * s + n[0] * o, y0 + v, az + u[1] * s + n[1] * o];
    const dir = (s, v, o) => {
      const l = Math.hypot(s, v, o) || 1;
      return [(u[0] * s + n[0] * o) / l, v / l, (u[1] * s + n[1] * o) / l];
    };

    const cross = (a, b, c) => {
      const p = b.map((v, i) => v - a[i]);
      const q = c.map((v, i) => v - a[i]);
      return [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
    };

    const quad = (m, a, b, c, d, N3, col, uv = [0, 0, 1, 1]) => {
      const f = Array.isArray(N3[0]) ? N3[0].map((v, i) => v + N3[2][i]) : N3;
      const x = cross(a, b, c);
      const y = cross(a, c, d);
      (x[0] + y[0]) * f[0] + (x[1] + y[1]) * f[1] + (x[2] + y[2]) * f[2] > 0
        ? sk[m].quad(a, b, c, d, N3, col, uv)
        : sk[m].quad(b, a, d, c, Array.isArray(N3[0]) ? [N3[1], N3[0], N3[3], N3[2]] : N3, col, [
            uv[2],
            uv[1],
            uv[0],
            uv[3],
          ]);
    };

    const box = (m, s0, s1, v0, v1, o0, o1, c) => {
      const P = (s, v, o) => at(s, v, o);
      const F = [
        [
          [s0, v0, o1],
          [s1, v0, o1],
          [s1, v1, o1],
          [s0, v1, o1],
          [0, 0, 1],
        ],
        [
          [s0, v0, o0],
          [s1, v0, o0],
          [s1, v1, o0],
          [s0, v1, o0],
          [0, 0, -1],
        ],
        [
          [s0, v1, o0],
          [s1, v1, o0],
          [s1, v1, o1],
          [s0, v1, o1],
          [0, 1, 0],
        ],
        [
          [s0, v0, o0],
          [s1, v0, o0],
          [s1, v0, o1],
          [s0, v0, o1],
          [0, -1, 0],
        ],
        [
          [s0, v0, o0],
          [s0, v0, o1],
          [s0, v1, o1],
          [s0, v1, o0],
          [-1, 0, 0],
        ],
        [
          [s1, v0, o0],
          [s1, v0, o1],
          [s1, v1, o1],
          [s1, v1, o0],
          [1, 0, 0],
        ],
      ];
      for (const [a, b, c2, d, q] of F) {
        quad(
          m,
          P(...a),
          P(...b),
          P(...c2),
          P(...d),
          dir(...q),
          c,
          m === 'wall' ? [s0 / 6, v0 / 6, s1 / 6, v1 / 6] : undefined,
        );
      }
    };

    const plaster = what('stone', '#c08e63');
    delete plaster.what;
    const stone = what('stone', '#a89a80');
    const wood = what('wood', '#5d4030');
    const iron = what('metal', '#201f1c');
    const under = tone(plaster, 0.82);
    const half = L / 2 - PIER;
    const arc = (i) => {
      const a = Math.PI * (1 - i / N);
      return [
        L / 2 + Math.cos(a) * half,
        SPRING + Math.sin(a) * (CROWN - SPRING),
        Math.cos(a),
        Math.sin(a),
      ];
    };

    for (const m of ['wall', 'trim', 'pane']) {
      sk[m].foot = y0;
      sk[m].top = H + y0 - y0;
    }

    const dimmed = (list, foot, f) => {
      const was = list.map((m) => sk[m].foot);
      list.forEach((m) => (sk[m].foot = foot));
      f();
      list.forEach((m, i) => (sk[m].foot = was[i]));
    };

    // ---------- the vault: plaster above, bare stone jambs below
    dimmed(['wall', 'trim'], y0 + SPRING - 0.3, () => {
      for (let i = 0; i < N; i++) {
        const [s0, v0, x0, h0] = arc(i);
        const [s1, v1, x1, h1] = arc(i + 1);
        const n0 = dir(-x0 * (CROWN - SPRING), -h0 * half, 0);
        const n1 = dir(-x1 * (CROWN - SPRING), -h1 * half, 0);
        for (let j = 0; j < 4; j++) {
          const p = -D + (j * D) / 2;
          const q = p + D / 2;
          quad(
            'wall',
            at(s0, v0, p),
            at(s1, v1, p),
            at(s1, v1, q),
            at(s0, v0, q),
            [n0, n1, n1, n0],
            under,
            [(i / N) * 1.15, p / 6, ((i + 1) / N) * 1.15, q / 6],
          );
        }
      }
    });
    for (const [s0, s1] of [
      [-0.25, PIER],
      [L - PIER, L + 0.25],
    ]) {
      box('trim', s0, s1, -1, SPRING, -D, D, tone(stone, 0.8));
      box(
        'trim',
        s0 - 0.02,
        s1 + (s0 < 1 ? 0.06 : 0.02),
        SPRING - 0.1,
        SPRING + 0.04,
        -D - 0.05,
        D + 0.05,
        stone,
      );
      for (let v = -0.6, i = 0; v < SPRING - 0.5; v += 0.42, i++) {
        for (const e of [-1, 1]) {
          box(
            'trim',
            s0 - 0.01,
            s1 + 0.015 + (s0 < 1 ? (i % 2) * 0.02 : 0),
            v + 0.012,
            v + 0.4,
            e * D - (e > 0 ? 0.3 : 0.03),
            e * D + (e > 0 ? 0.03 : 0.3),
            tone(stone, 0.86 + rnd() * 0.24),
          );
        }
      }
    }

    // ---------- both fronts
    for (const e of [-1, 1]) {
      const o = e * D;
      const F = dir(0, 0, e);
      const side = (s, v, d) => at(s, v, o + e * d);
      const W = (a, b, v0, v1, d = 0, c = plaster, m = 'wall') =>
        quad(
          m,
          side(a, v0, d),
          side(b, v0, d),
          side(b, v1, d),
          side(a, v1, d),
          F,
          c,
          m === 'wall' ? [a / 6 + e * 0.3, v0 / 6, b / 6 + e * 0.3, v1 / 6] : [0, 0, 1, 1],
        );
      for (let i = 0; i < N; i++) {
        const [s0, v0, x0, h0] = arc(i);
        const [s1, v1, x1, h1] = arc(i + 1);
        sk.wall.quad(
          ...(e > 0
            ? [side(s0, v0, 0), side(s1, v1, 0), side(s1, SILL, 0), side(s0, SILL, 0)]
            : [side(s1, v1, 0), side(s0, v0, 0), side(s0, SILL, 0), side(s1, SILL, 0)]),
          F,
          plaster,
          [s0 / 6, v0 / 6, s1 / 6, SILL / 6],
        );
      }

      W(-0.2, PIER, SPRING, SILL);
      W(L - PIER, L + 0.2, SPRING, SILL);
      // wedge stones round the opening, a longer one at the crown
      const M = 17;
      const P = (a, r, d) =>
        side(L / 2 + Math.cos(a) * (half + r), SPRING + Math.sin(a) * (CROWN - SPRING + r), d);
      for (let i = 0; i < M; i++) {
        const g = 0.012;
        const a0 = (Math.PI * i) / M + g;
        const a1 = (Math.PI * (i + 1)) / M - g;
        const key = i === (M - 1) / 2;
        const r = key ? 0.46 : 0.27 + (i % 2) * 0.05;
        const d = key ? 0.075 : 0.045;
        const c = tone(stone, 0.84 + rnd() * 0.3);
        const m = (a0 + a1) / 2;
        quad('trim', P(a0, 0, d), P(a1, 0, d), P(a1, r, d), P(a0, r, d), F, c);
        quad(
          'trim',
          P(a0, r, 0),
          P(a1, r, 0),
          P(a1, r, d),
          P(a0, r, d),
          dir(Math.cos(m), Math.sin(m), 0),
          c,
        );
        quad(
          'trim',
          P(a0, 0, -0.12),
          P(a1, 0, -0.12),
          P(a1, 0, d),
          P(a0, 0, d),
          dir(-Math.cos(m), -Math.sin(m), 0),
          tone(c, 0.85),
        );
        for (const [a, q] of [
          [a0, 1],
          [a1, -1],
        ]) {
          quad(
            'trim',
            P(a, 0, 0),
            P(a, r, 0),
            P(a, r, d),
            P(a, 0, d),
            dir(Math.sin(a) * q, -Math.cos(a) * q, 0),
            tone(c, 0.8),
          );
        }
      }

      const B = (s0, s1, v0, v1, d0, d1, c, m = 'trim') =>
        box(
          m,
          s0,
          s1,
          v0,
          v1,
          Math.min(o + e * d0, o + e * d1),
          Math.max(o + e * d0, o + e * d1),
          c,
        );
      B(0, L, SILL - 0.02, SILL + 0.1, -0.02, 0.09, stone);
      B(0, L, SILL - 0.1, SILL - 0.02, -0.02, 0.05, stone);
      // the room: two windows set back into the wall, one with its shutters closed
      const wins = [L * 0.29, L * 0.71];
      const w = 0.42;
      const v0 = SILL + 0.85;
      const v1 = v0 + 1.25;
      let from = -0.2;
      for (const c of [...wins, null]) {
        W(from, c === null ? L + 0.2 : c - w, SILL, H);
        if (c !== null) {
          W(c - w, c + w, SILL, v0);
          W(c - w, c + w, v1, H);
          from = c + w;
        }
      }

      wins.forEach((c, i) => {
        const on = dark && (i + (e > 0)) % 2 === 1;
        const shut = !on && i === (e > 0 ? 1 : 0);
        const R = -0.2;
        for (const [a, q] of [
          [c - w, 1],
          [c + w, -1],
        ]) {
          quad(
            'wall',
            side(a, v0, R),
            side(a, v0, 0),
            side(a, v1, 0),
            side(a, v1, R),
            dir(q, 0, 0),
            under,
          );
        }

        quad(
          'wall',
          side(c - w, v1, R),
          side(c + w, v1, R),
          side(c + w, v1, 0),
          side(c - w, v1, 0),
          [0, -1, 0],
          under,
        );
        quad(
          'wall',
          side(c - w, v0, R),
          side(c + w, v0, R),
          side(c + w, v0, 0),
          side(c - w, v0, 0),
          [0, 1, 0],
          under,
        );
        sk.pane.quad(
          ...(e > 0
            ? [side(c - w, v0, R), side(c + w, v0, R), side(c + w, v1, R), side(c - w, v1, R)]
            : [side(c + w, v0, R), side(c - w, v0, R), side(c - w, v1, R), side(c + w, v1, R)]),
          F,
          Object.assign(new T.Color(on ? 1 : 0, 0.3, rnd()), { what: 3 }),
          [0, 0, 1, 1],
        );
        for (const [a, b, p, q] of [
          [c - w, c - w + 0.05, v0, v1],
          [c + w - 0.05, c + w, v0, v1],
          [c - 0.025, c + 0.025, v0, v1],
          [c - w, c + w, v0, v0 + 0.05],
          [c - w, c + w, v1 - 0.05, v1],
          [c - w, c + w, v0 + 0.78, v0 + 0.81],
        ]) {
          B(a, b, p, q, R, R + 0.045, wood);
        }

        B(c - w - 0.1, c + w + 0.1, v0 - 0.09, v0, -0.02, 0.1, stone);
        B(c - w - 0.09, c - w, v0, v1 + 0.09, -0.02, 0.035, stone);
        B(c + w, c + w + 0.09, v0, v1 + 0.09, -0.02, 0.035, stone);
        B(c - w, c + w, v1, v1 + 0.09, -0.02, 0.035, stone);
        for (const q of [-1, 1]) {
          const a = shut ? c + (q * w) / 2 : c + q * (w + 0.1 + w / 2);
          const d = shut ? -0.06 : 0.045;
          const G = what('wood', '#46594a');
          B(a - w / 2 + 0.01, a + w / 2 - 0.01, v0 + 0.01, v1 - 0.01, d, d + 0.022, tone(G, 0.7));
          for (const x of [a - w / 2 + 0.03, a + w / 2 - 0.03]) {
            B(x - 0.03, x + 0.03, v0 + 0.01, v1 - 0.01, d, d + 0.045, G);
          }

          for (let v = v0 + 0.04; v < v1 - 0.04; v += 0.062) {
            B(a - w / 2 + 0.05, a + w / 2 - 0.05, v, v + 0.038, d + 0.012, d + 0.04, G);
          }
        }
      });
      // eaves on rafters, then the roof with its round tiles
      B(-0.1, L + 0.1, H - 0.16, H - 0.06, -0.02, 0.07, stone);
      for (let s = 0.15; s < L; s += 0.42) {
        B(s - 0.035, s + 0.035, H - 0.08, H + 0.02, 0, 0.36, wood);
      }

      const top = H + 0.95;
      const slope = (d) => H + 0.03 + (top - H - 0.03) * (1 - (D + d) / (D + 0.42));
      const clay = new T.Color(0.82, 0.8, 0.78);
      const rn = dir(0, D + 0.42, e * (top - H));
      quad(
        'roof',
        side(-0.2, slope(0.42), 0.42),
        side(L + 0.2, slope(0.42), 0.42),
        side(L + 0.2, top, -D),
        side(-0.2, top, -D),
        rn,
        clay,
        [0, 0, L / 3.6, 0.6],
      );
      quad(
        'trim',
        side(-0.2, slope(0.42) - 0.03, 0.42),
        side(L + 0.2, slope(0.42) - 0.03, 0.42),
        side(L + 0.2, H, 0),
        side(-0.2, H, 0),
        [0, -1, 0],
        tone(wood, 1.2),
      );
      const wide = 0.215;
      const C = Math.round((L + 0.4) / wide);
      const r = ((L + 0.4) / C) * 0.43;
      for (let i = 0; i < C; i++) {
        const c = -0.2 + ((L + 0.4) / C) * (i + 0.5);
        const q = clay.clone().multiplyScalar(0.78 + rnd() * 0.4);
        const tip = 0.44 + rnd() * 0.03;
        const X = (a, d, f) =>
          side(c + Math.cos(a) * r * f, slope(d) + Math.sin(a) * r * 0.9 * f, d);
        for (let j = 0; j < 4; j++) {
          const a0 = (Math.PI * j) / 4;
          const a1 = a0 + Math.PI / 4;
          const n0 = dir(Math.cos(a0), Math.sin(a0), e * 0.25);
          const n1 = dir(Math.cos(a1), Math.sin(a1), e * 0.25);
          quad(
            'roof',
            X(a0, tip, 1.05),
            X(a1, tip, 1.05),
            X(a1, -D, 0.9),
            X(a0, -D, 0.9),
            [n0, n1, n1, n0],
            q,
            [c / 3.6 + j * 0.03, 0, c / 3.6 + j * 0.03 + 0.03, 0.5],
          );
          quad(
            'roof',
            X(a0, tip, 0.72),
            X(a1, tip, 0.72),
            X(a1, tip, 1.05),
            X(a0, tip, 1.05),
            F,
            tone(q, 0.7),
            [c / 3.6, 0.1, c / 3.6 + 0.02, 0.12],
          );
        }
      }
    }

    // ridge
    box('roof', -0.2, L + 0.2, H + 0.9, H + 1.03, -0.12, 0.12, new T.Color(0.7, 0.66, 0.62));
    for (const s of [-0.2, L + 0.2]) {
      quad(
        'wall',
        at(s, 3, -D),
        at(s, 3, D),
        at(s, H, D),
        at(s, H, -D),
        dir(s < 0 ? -1 : 1, 0, 0),
        plaster,
      );
    }

    for (const s of [L * 0.3, L * 0.75]) {
      box('trim', s - 0.05, s + 0.05, SILL - 0.42, SILL - 0.32, -D - 0.05, D + 0.05, iron);
    } // tie rods through the walls

    // ---------- a lantern hanging from the crown
    {
      const s = L / 2;
      const v = CROWN - 0.95;
      box('trim', s - 0.008, s + 0.008, v + 0.4, CROWN, -0.008, 0.008, iron);
      box('trim', s - 0.13, s + 0.13, v + 0.36, v + 0.4, -0.13, 0.13, iron);
      box('trim', s - 0.08, s + 0.08, v + 0.4, v + 0.46, -0.08, 0.08, iron);
      box('trim', s - 0.09, s + 0.09, v - 0.03, v, -0.09, 0.09, iron);
      for (const [i, j] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ]) {
        box(
          'trim',
          s + i * 0.1 - 0.009,
          s + i * 0.1 + 0.009,
          v,
          v + 0.36,
          j * 0.1 - 0.009,
          j * 0.1 + 0.009,
          iron,
        );
      }

      box(
        'glow',
        s - 0.085,
        s + 0.085,
        v + 0.01,
        v + 0.35,
        -0.085,
        0.085,
        new T.Color(dark ? '#ffcf85' : '#d8cfb4'),
      );
      lit.push({ p: at(s, v + 0.15, 0), wall: at(s, CROWN, 0), n: [0, 0, 0] });
    }

    const root = new T.Group();
    for (const m in sk) {
      if (sk[m].i.length) {
        root.add(sk[m].mesh(k.materials[m], m !== 'pane' && m !== 'glow'));
      }
    }

    const mx = (ax + bx) / 2;
    const mz = (az + bz) / 2;
    return { root, near: (x, z) => Math.hypot(x - mx, z - mz) };
  }

  window.Arch = { build };
})();
