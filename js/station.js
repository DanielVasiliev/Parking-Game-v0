// A small station of the state railways: a plain house with a clock, a platform behind an iron
// fence, one track along a wall that goes into the hill on both sides, and a railcar of the forties
// in brown and cream. What the train does is in railway.js.
(function () {
  'use strict';
  const T = THREE;
  const P = Railway.PLAN;
  const { Parts } = CarModel;

  // ---------- everything that stands still. "k" holds the tools of landmark.js; places are (s, v,
  // o): along the front, up, out towards the square.
  function raise(k) {
    const {
      at,
      dir,
      quad,
      tri,
      face,
      box,
      cornice,
      arched,
      surround,
      door,
      ring,
      N,
      lantern,
      name,
      what,
      tone,
      glassy,
      W,
      dark,
      lit,
      stone,
      pale,
      grey,
    } = k;
    const wall = what(null, '#cda478');
    const rough = what('stone', '#8f8570');
    const iron = what('metal', '#2c332e');
    const wood = what('wood', '#4a3423');
    const green = what('metal', '#4c5a4b');
    const rust = what('metal', '#5b4232');
    const steel = what('metal', '#8d8a84');
    const earth = what('stone', '#6b6152');
    const white = what(null, '#ffffff');
    const END = P.end;
    const night = new T.Color('#070605');
    // the track in its bed of broken stone
    box('trim', -END - 1, END + 1, -1.4, P.rail - 0.17, P.wall, P.edge + 0.05, earth, 't');
    box(
      'trim',
      -END - 1,
      END + 1,
      -1.4,
      P.up - 0.17,
      P.edge - 0.02,
      P.edge + 0.02,
      tone(rough, 0.8),
      'bf',
    );
    for (let s = -END; s < END; s += 0.62) {
      box(
        'trim',
        s - 0.12,
        s + 0.12,
        P.rail - 0.2,
        P.rail - 0.13,
        P.track - 1.25,
        P.track + 1.25,
        what('wood', ['#3f342a', '#4a3d30', '#372e26'][Math.round(Math.abs(s * 7)) % 3]),
        'tlrf',
      );
    }

    for (const g of [-0.75, 0.75]) {
      box(
        'trim',
        -END - 1,
        END + 1,
        P.rail - 0.14,
        P.rail - 0.02,
        P.track + g - 0.05,
        P.track + g + 0.05,
        rust,
        'fbt',
      );
      box(
        'trim',
        -END - 1,
        END + 1,
        P.rail - 0.03,
        P.rail,
        P.track + g - 0.033,
        P.track + g + 0.033,
        steel,
        'fbt',
      );
    }

    // the wall behind it, with piers and a worn coping
    {
      const o = P.wall;
      const H = 3.4;
      face('trim', -END, END, -1.2, H, o, rough);
      for (let s = -END + 1.8; s < END; s += 5.1) {
        box('trim', s - 0.32, s + 0.32, -1.2, H - 0.1, o, o + 0.16, tone(rough, 1.06), 'flr');
      }

      box('trim', -END, END, H, H + 0.2, o - 0.35, o + 0.2, stone);
      for (let v = -0.1, r = 0; v < H - 0.3; v += 0.47, r++) {
        box('trim', -END, END, v, v + 0.025, o, o + 0.004, tone(rough, 0.6), 'f');
      }

      quad(
        'trim',
        at(-END - 8, H + 0.12, o - 0.3),
        at(END + 8, H + 0.12, o - 0.3),
        at(END + 8, H + 1.6, o - 9),
        at(-END - 8, H + 1.6, o - 9),
        dir(0, 1, 0.2),
        what(null, '#767550'),
      );
    }

    // both ends: a stone front with a round arch, and darkness behind it
    for (const q of [-1, 1]) {
      const s = q * END;
      const R = 2.35;
      const c = P.track;
      const spring = 2.5;
      const H = 6.2;
      const p = (a, r) => [c + Math.cos(a) * r, spring + Math.sin(a) * r];
      const n = dir(-q, 0, 0);
      const put = (o0, o1, v0, v1) =>
        quad('trim', at(s, v0, o0), at(s, v0, o1), at(s, v1, o1), at(s, v1, o0), n, rough);
      put(c + R, 0.4, -1.2, H);
      put(P.wall - 0.4, c - R, -1.2, H);
      for (let i = 0; i < N; i++) {
        const [o0, v0] = p((Math.PI * i) / N, R);
        const [o1, v1] = p((Math.PI * (i + 1)) / N, R);
        quad('trim', at(s, v0, o0), at(s, v1, o1), at(s, H, o1), at(s, H, o0), n, rough);
        const [a0, b0] = p((Math.PI * i) / N, R + 0.5);
        const [a1, b1] = p((Math.PI * (i + 1)) / N, R + 0.5);
        quad(
          'trim',
          at(s - q * 0.07, v0, o0),
          at(s - q * 0.07, v1, o1),
          at(s - q * 0.07, b1, a1),
          at(s - q * 0.07, b0, a0),
          n,
          tone(stone, 0.9 + 0.16 * (i % 2)),
        );
        quad(
          'glow',
          at(s, v0, o0),
          at(s, v1, o1),
          at(s + q * 34, v1, o1),
          at(s + q * 34, v0, o0),
          dir(0, -Math.sin((Math.PI * (i + 0.5)) / N), -Math.cos((Math.PI * (i + 0.5)) / N)),
          night,
        );
      }

      for (const g of [-R, R]) {
        quad(
          'glow',
          at(s, -1.2, c + g),
          at(s, spring, c + g),
          at(s + q * 34, spring, c + g),
          at(s + q * 34, -1.2, c + g),
          dir(0, 0, -Math.sign(g)),
          night,
        );
      }

      quad(
        'glow',
        at(s + q * 30, -1.2, c - R - 1),
        at(s + q * 30, -1.2, c + R + 1),
        at(s + q * 30, 6, c + R + 1),
        at(s + q * 30, 6, c - R - 1),
        n,
        night,
      );
      box(
        'trim',
        Math.min(s, s - q * 0.18),
        Math.max(s, s - q * 0.18),
        H,
        H + 0.24,
        P.wall - 0.6,
        0.4,
        stone,
      );
      quad(
        'trim',
        at(s, H + 0.2, P.wall - 0.6),
        at(s, H + 0.2, 0.4),
        at(s + q * 9, H + 1.4, 0.4),
        at(s + q * 9, H + 1.4, P.wall - 0.6),
        dir(0, 1, 0),
        what(null, '#767550'),
      );
    }

    // ---------- the fence along the square: a low wall, iron bars between stone posts, a gate
    // beside the house
    const A = -7.8;
    const B = W;
    box('trim', A, B, -0.6, 0.5, -0.2, 0.06, rough, 'fbt');
    box('trim', A, B, 0.5, 0.58, -0.24, 0.1, stone);
    for (const v of [0.72, 1.52]) {
      box('trim', A, B, v, v + 0.035, -0.09, -0.05, iron);
    }

    for (let s = A + 0.06; s < B; s += 0.125) {
      box('trim', s - 0.009, s + 0.009, 0.58, 1.62, -0.079, -0.061, iron, 'flrb');
    }

    for (let s = A; s <= B + 0.01; s += (B - A) / 6) {
      box('trim', s - 0.21, s + 0.21, -0.6, 1.72, -0.28, 0.14, tone(stone, 0.94), 'flrb');
      box('trim', s - 0.27, s + 0.27, 1.72, 1.82, -0.34, 0.2, stone);
    }

    // ---------- the house
    {
      const a = -21;
      const b = -8.2;
      const F = 0.3;
      const O = 0;
      const D = 4.7;
      const LOW = F + 4;
      const H = F + 7.7;
      const mid = (a + b) / 2;
      const X = [-3.9, 0, 3.9].map((x) => mid + x);
      const h = 0.72;
      const spring = F + 2.35;
      for (const [o, back] of [
        [O, 0],
        [-D, 1],
      ]) {
        const f = back ? -1 : 1;
        const side = (m, a0, b0, v0, v1, d, c) =>
          quad(
            m,
            at(a0, v0, o + f * d),
            at(b0, v0, o + f * d),
            at(b0, v1, o + f * d),
            at(a0, v1, o + f * d),
            dir(0, 0, f),
            c,
            m === 'wall' ? [a0 / 6, v0 / 6, b0 / 6, v1 / 6] : undefined,
          );
        const slab = (m, s0, s1, v0, v1, d, c) =>
          box(m, s0, s1, v0, v1, Math.min(o, o + f * d), Math.max(o, o + f * d), c);
        side('wall', a, b, -0.6, H, 0, wall);
        slab('trim', a - 0.04, b + 0.04, -0.6, F + 0.75, 0.06, grey);
        slab('trim', a - 0.03, b + 0.03, LOW, LOW + 0.2, 0.1, pale);
        slab('trim', a - 0.03, b + 0.03, H - 0.42, H - 0.12, 0.1, pale);
        for (const q of [a, b]) {
          for (let v = F + 0.75, i = 0; v < H - 0.5; v += 0.42, i++) {
            if (Math.abs(v + 0.2 - LOW - 0.1) > 0.28) {
              const w = i % 2 ? 0.34 : 0.56;
              slab(
                'trim',
                q === a ? a - 0.03 : b - w,
                q === a ? a + w : b + 0.03,
                v,
                v + 0.39,
                0.05,
                pale,
              );
            }
          }
        }

        for (const [i, c] of X.entries()) {
          // round-headed doors below, shuttered windows above
          for (let j = 0; j < N; j++) {
            const g = (r, t) => {
              const [x, y] = ring(c, spring, r, (Math.PI * t) / N);
              return at(x, y, o + f * 0.075);
            };

            const e = (r, t) => {
              const [x, y] = ring(c, spring, r, (Math.PI * t) / N);
              return at(x, y, o + f * 0.03);
            };

            quad(
              'trim',
              g(h, j),
              g(h + 0.24, j),
              g(h + 0.24, j + 1),
              g(h, j + 1),
              dir(0, 0, f),
              pale,
            );
            quad(
              dark ? 'glow' : 'trim',
              e(0, j),
              e(h, j),
              e(h, j + 1),
              e(0, j + 1),
              dir(0, 0, f),
              dark ? new T.Color('#c99a55') : what(null, '#2b2a26'),
            );
          }

          for (const q of [-1, 1]) {
            slab(
              'trim',
              q < 0 ? c - h - 0.24 : c + h,
              q < 0 ? c - h : c + h + 0.24,
              F,
              spring,
              0.075,
              pale,
            );
          }

          slab('trim', c - h, c + h, -0.6, F, 0.5, stone);
          slab('trim', c - h, c + h, F, F + 0.75, 0.05, wood);
          side('pane', c - h, c + h, F + 0.75, spring, 0.03, glassy(dark, 0.35));
          for (const x of [c - h + 0.05, c - 0.045, c + 0.045, c + h - 0.05]) {
            slab('trim', x - 0.045, x + 0.045, F, spring, 0.062, wood);
          }

          for (const v of [F + 1.5, spring - 0.05]) {
            slab('trim', c - h, c + h, v, v + 0.08, 0.058, wood);
          }

          const V = LOW + 0.85;
          const w = 0.5;
          const t = 1.65;
          slab('trim', c - w - 0.16, c + w + 0.16, V - 0.16, V, 0.16, pale);
          slab('trim', c - w - 0.14, c + w + 0.14, V + t, V + t + 0.16, 0.1, pale);
          for (const q of [-1, 1]) {
            slab(
              'trim',
              q < 0 ? c - w - 0.14 : c + w,
              q < 0 ? c - w : c + w + 0.14,
              V,
              V + t,
              0.06,
              pale,
            );
          }

          if (i === 1 && !back) {
            continue;
          }

          if ((i + back) % 2) {
            side('trim', c - w, c + w, V, V + t, 0.015, tone(green, 0.7));
            for (let v = V + 0.05; v < V + t - 0.05; v += 0.085) {
              slab('trim', c - w + 0.05, c + w - 0.05, v, v + 0.055, 0.045, green);
            }

            for (const x of [c - w + 0.03, c, c + w - 0.03]) {
              slab('trim', x - 0.035, x + 0.035, V, V + t, 0.055, green);
            }
          } else {
            side('pane', c - w, c + w, V, V + t, 0.014, glassy(dark && !back, 0.55));
            for (const x of [c - w + 0.035, c, c + w - 0.035]) {
              slab('trim', x - 0.03, x + 0.03, V, V + t, 0.05, pale);
            }

            for (const v of [V, V + t * 0.62, V + t - 0.05]) {
              slab('trim', c - w, c + w, v, v + 0.05, 0.048, pale);
            }

            for (const q of [-1, 1]) {
              const x0 = c + q * (w + 0.05);
              const x1 = c + q * (w + 0.55);
              slab('trim', Math.min(x0, x1), Math.max(x0, x1), V, V + t, 0.1, green);
              for (let v = V + 0.08; v < V + t - 0.05; v += 0.11) {
                slab(
                  'trim',
                  Math.min(x0, x1) + 0.05,
                  Math.max(x0, x1) - 0.05,
                  v,
                  v + 0.02,
                  0.106,
                  tone(green, 0.7),
                );
              }
            }
          }
        }
      }

      for (const [s, q] of [
        [a, -1],
        [b, 1],
      ]) {
        quad(
          'wall',
          at(s, -0.6, 0),
          at(s, -0.6, -D),
          at(s, H, -D),
          at(s, H, 0),
          dir(q, 0, 0),
          wall,
          [0, 0, D / 6, H / 6],
        );
      }

      // the clock in the middle, over the name of the place
      clock(mid, LOW + 1.95, O + 0.13, 0.62, 1);
      clock(mid, LOW + 1.95, -D - 0.13, 0.5, -1);
      name('PORTA VECCHIA', 5.6, 0.46, mid, LOW + 0.62, 0.024, { back: '#cbb793', cut: true });
      // a hipped roof on brackets
      {
        const e = 0.55;
        const r0 = [a - e, H, O + e];
        const r1 = [b + e, H, O + e];
        const r2 = [b + e, H, -D - e];
        const r3 = [a - e, H, -D - e];
        const t = H + 1.75;
        const m0 = [a + 2.6, t, -D / 2];
        const m1 = [b - 2.6, t, -D / 2];
        const roof = (p, q, r, s, n, u) =>
          quad('roof', at(...p), at(...q), at(...r), at(...s), dir(...n), white, u);
        roof(r0, r1, m1, m0, [0, 0.85, 0.5], [0, 0, 4, 1]);
        roof(r3, r2, m1, m0, [0, 0.85, -0.5], [0, 0, 4, 1]);
        roof(r0, r3, m0, m0, [-0.5, 0.85, 0], [0, 0, 1.6, 1]);
        roof(r1, r2, m1, m1, [0.5, 0.85, 0], [0, 0, 1.6, 1]);
        box('trim', a - e, b + e, H - 0.09, H, -D - e, O + e, wood);
        for (let s = a; s <= b + 0.01; s += 0.8) {
          for (const [o0, o1] of [
            [O, O + e - 0.05],
            [-D - e + 0.05, -D],
          ]) {
            box('trim', s - 0.05, s + 0.05, H - 0.24, H - 0.09, o0, o1, wood);
          }
        }

        for (const s of [a + 1.5, b - 2]) {
          box(
            'wall',
            s,
            s + 0.55,
            H + 0.4,
            H + 2.3,
            -D / 2 - 1,
            -D / 2 - 0.5,
            tone(wall, 0.85),
            'fbtlr',
          );
          box('trim', s - 0.06, s + 0.61, H + 2.3, H + 2.38, -D / 2 - 1.06, -D / 2 - 0.44, grey);
        }
      }

      for (const s of [mid - 1.95, mid + 1.95]) {
        lantern(s, F + 2.6);
      }

      for (const [s, t] of [
        [X[0], 'BIGLIETTI'],
        [X[2], "SALA D'ATTESA"],
      ]) {
        plate(t, s, F + 3.42, 0.1, t.length * 0.115 + 0.16, 0.25);
      }

      box('trim', X[1] + 1.5, X[1] + 2.36, F + 1.1, F + 2.25, 0, 0.05, wood);
      for (const [x, v, w, t, c] of [[1.93, 1.68, 0.62, 0.86, '#e6dcc0']]) {
        face(
          'trim',
          X[1] + x - w / 2,
          X[1] + x + w / 2,
          F + v - t / 2,
          F + v + t / 2,
          0.055,
          what('paper', c),
        );
      }

      for (let i = 0; i < 9; i++) {
        box(
          'trim',
          X[1] + 1.68,
          X[1] + (i ? 2.18 : 2),
          F + 1.35 + i * 0.085,
          F + 1.363 + i * 0.085,
          0.055,
          0.058,
          what(null, '#5b5247'),
          'f',
        );
      } // the timetable

      for (const [x, c] of [[-2.7, '#7d2f26']]) {
        const s = mid + x;
        box('trim', s - 0.22, s + 0.22, F + 1, F + 1.75, 0, 0.22, what('metal', c));
        box('trim', s - 0.15, s + 0.15, F + 1.55, F + 1.59, 0.22, 0.226, what(null, '#140d0b'));
      }
    }

    // ---------- on the platform: a glass and iron roof on two rows of brackets, a bench, lamps,
    // the name in white on blue
    {
      const a = -8.1;
      const b = 1.6;
      const o = -4.7;
      const H = 3.7;
      const u = what('metal', '#39453d');
      const glass = what(null, dark ? '#3b3f3a' : '#8d9a90');
      for (let s = a + 1.4; s < b; s += 3.45) {
        for (let i = 0; i < 8; i++) {
          const r = 0.085;
          const x = (t) => [s + Math.cos(t) * r, o + Math.sin(t) * r];
          const [s0, o0] = x((i * Math.PI) / 4);
          const [s1, o1] = x(((i + 1) * Math.PI) / 4);
          quad(
            'trim',
            at(s0, P.up, o0),
            at(s1, P.up, o1),
            at(s1, H + 0.1, o1),
            at(s0, H + 0.1, o0),
            [
              dir(Math.cos((i * Math.PI) / 4), 0, Math.sin((i * Math.PI) / 4)),
              dir(Math.cos(((i + 1) * Math.PI) / 4), 0, Math.sin(((i + 1) * Math.PI) / 4)),
              dir(Math.cos(((i + 1) * Math.PI) / 4), 0, Math.sin(((i + 1) * Math.PI) / 4)),
              dir(Math.cos((i * Math.PI) / 4), 0, Math.sin((i * Math.PI) / 4)),
            ],
            u,
          );
        }

        box('trim', s - 0.17, s + 0.17, P.up, P.up + 0.32, o - 0.17, o + 0.17, u);
        box('trim', s - 0.13, s + 0.13, H - 0.95, H - 0.85, o - 0.13, o + 0.13, u);
        for (const q of [-1, 1]) {
          for (let i = 0; i < 8; i++) {
            const w = (t) => {
              const g = ((t / 8) * Math.PI) / 2;
              return [o + q * (2.1 - 2.1 * Math.cos(g)), H - 0.9 + Math.sin(g) * 0.92];
            };

            const [o0, v0] = w(i);
            const [o1, v1] = w(i + 1);
            box(
              'trim',
              s - 0.025,
              s + 0.025,
              Math.min(v0, v1) - 0.03,
              Math.max(v0, v1) + 0.03,
              Math.min(o0, o1) - 0.02,
              Math.max(o0, o1) + 0.02,
              u,
              'lrd',
            );
          }

          quad(
            'trim',
            at(s - 0.03, H, o),
            at(s + 0.03, H, o),
            at(s + 0.03, H + 0.34, o + q * 2.6),
            at(s - 0.03, H + 0.34, o + q * 2.6),
            dir(0, -1, 0),
            u,
          );
        }
      }

      for (const q of [-1, 1]) {
        const e = o + q * 2.7;
        const sheet = (lift, n, c) =>
          quad(
            'trim',
            at(a, H + 0.06 + lift, o),
            at(b, H + 0.06 + lift, o),
            at(b, H + 0.4 + lift, e),
            at(a, H + 0.4 + lift, e),
            dir(0, n, 0),
            c,
          );
        sheet(0.05, 1, glass);
        sheet(0, -1, tone(glass, 0.8));
        for (let s = a; s <= b + 0.01; s += (b - a) / 14) {
          quad(
            'trim',
            at(s - 0.02, H + 0.05, o),
            at(s + 0.02, H + 0.05, o),
            at(s + 0.02, H + 0.39, e),
            at(s - 0.02, H + 0.39, e),
            dir(0, -1, 0),
            u,
          );
        }

        box(
          'trim',
          a,
          b,
          H + 0.36,
          H + 0.5,
          Math.min(e, e + q * 0.05),
          Math.max(e, e + q * 0.05),
          u,
        );
        for (let s = a; s < b - 0.05; s += 0.2) {
          tri(
            'trim',
            [s, H + 0.37, e + q * 0.02],
            [s + 0.2, H + 0.37, e + q * 0.02],
            [s + 0.1, H + 0.2, e + q * 0.02],
            [0, 0, 1],
            u,
          );
        }

        for (let s = a; s < b - 0.05; s += 0.2) {
          tri(
            'trim',
            [s, H + 0.37, e + q * 0.02],
            [s + 0.2, H + 0.37, e + q * 0.02],
            [s + 0.1, H + 0.2, e + q * 0.02],
            [0, 0, -1],
            u,
          );
        }
      }
    }

    for (const s of [4.6, 20.4]) {
      const o = -2.1;
      const v = P.up;
      for (const x of [-0.75, 0.75]) {
        box('trim', s + x - 0.03, s + x + 0.03, v, v + 0.45, o - 0.2, o + 0.2, iron);
        box('trim', s + x - 0.03, s + x + 0.03, v + 0.45, v + 0.95, o + 0.16, o + 0.21, iron);
      }

      for (const d of [-0.15, 0, 0.15]) {
        box('trim', s - 0.95, s + 0.95, v + 0.45, v + 0.485, o + d - 0.06, o + d + 0.06, wood);
      }

      for (const y of [0.62, 0.8]) {
        box('trim', s - 0.95, s + 0.95, v + y, v + y + 0.12, o + 0.14, o + 0.165, wood);
      }
    }

    for (const s of [9.2, 17.6]) {
      const o = -1.1;
      box('trim', s - 0.045, s + 0.045, P.up, 3.9, o - 0.045, o + 0.045, iron);
      box('trim', s - 0.13, s + 0.13, P.up, P.up + 0.5, o - 0.13, o + 0.13, iron);
      box('trim', s - 0.02, s + 0.02, 3.75, 3.8, o - 0.9, o, iron);
      box('trim', s - 0.16, s + 0.16, 3.66, 3.75, o - 1.06, o - 0.74, green);
      box(
        'glow',
        s - 0.08,
        s + 0.08,
        3.5,
        3.66,
        o - 0.98,
        o - 0.82,
        new T.Color(dark ? '#ffcf85' : '#d8cfb4'),
      );
      if (dark) {
        lit.push({ p: at(s, 3.5, o - 0.9), wall: at(s, 3.5, P.wall + 0.05), n: dir(0, 0, 1) });
      }
    }

    if (dark) {
      lit.push({ p: at(-3.3, 3.2, -4.7), wall: at(-3.3, 3.2, -4.7), n: dir(0, 0, 1) });
    }

    box('glow', -3.42, -3.18, 3.28, 3.5, -4.42, -4.18, new T.Color(dark ? '#ffcf85' : '#d8cfb4'));
    for (const s of [13.4]) {
      const o = -1.7;
      for (const x of [-1.15, 1.15]) {
        box('trim', s + x - 0.04, s + x + 0.04, P.up, 2.75, o - 0.04, o + 0.04, iron);
      }

      for (const f of [1, -1]) {
        plate('PORTA VECCHIA', s, 2.42, o + f * 0.03, 2.6, 0.5, f, '#24406b', '#eee6d2');
      }

      box('trim', s - 1.32, s + 1.32, 2.15, 2.69, o - 0.025, o + 0.025, iron, 'tdlr');
    }

    // houses beyond the wall, seen from behind: their backs, side by side, with a gap or two for
    // trees
    for (const [s0, s1, h, o, c] of [
      [-41, -33, 10.4, -20.6, '#c7a77c'],
      [-33, -25, 8.4, -21, '#b77f55'],
      [-25, -16.5, 11.2, -20.4, '#c49a6b'],
      [-16.5, -8, 8.8, -21.2, '#c08d74'],
      [-3.5, 4.5, 10.2, -20.8, '#cbb084'],
      [4.5, 13, 12.3, -20.3, '#b98a62'],
      [13, 21.5, 9, -21, '#c9a176'],
      [26, 34, 11, -20.6, '#bd8f6c'],
      [34, 42, 9.2, -21, '#cbb084'],
    ]) {
      const c1 = what(null, c);
      const D = 8;
      const m = o - D / 2;
      const t = h + 1.5;
      face('wall', s0, s1, 2, h, o, c1);
      for (const [s, q] of [
        [s0, -1],
        [s1, 1],
      ]) {
        quad(
          'wall',
          at(s, 2, o),
          at(s, 2, o - D),
          at(s, h, o - D),
          at(s, h, o),
          dir(q, 0, 0),
          c1,
          [0, 0, 1.4, 1.6],
        );
        tri('wall', [s, h, o], [s, h, o - D], [s, t, m], [q, 0, 0], c1, [0, 0, 1.4, 0.3]);
      }

      for (const [e, n] of [
        [o + 0.55, 0.4],
        [o - D - 0.55, -0.4],
      ]) {
        const v = h - 0.2;
        quad(
          'roof',
          at(s0 - 0.12, v, e),
          at(s1 + 0.12, v, e),
          at(s1 + 0.12, t + 0.06, m),
          at(s0 - 0.12, t + 0.06, m),
          dir(0, 0.9, n),
          white,
          [0, 0, 3, 1.4],
        );
      }

      box('trim', s0 - 0.12, s1 + 0.12, h - 0.32, h - 0.16, o, o + 0.56, wood);
      const x = s0 + 1.6 + ((h * 7) % 3);
      box('wall', x, x + 0.7, t - 1.1, t + 0.9, m + 0.7, m + 1.4, tone(c1, 0.85), 'fbtlr');
      box('trim', x - 0.07, x + 0.77, t + 0.9, t + 0.98, m + 0.63, m + 1.47, grey);
      const n = Math.floor((s1 - s0) / 2.5);
      for (let v = h - 2.3; v > 3.6; v -= 2.9) {
        for (let i = 0; i < n; i++) {
          const s = s0 + ((s1 - s0) * (i + 0.5)) / n;
          const r = (Math.abs(Math.sin(s * 12.9 + v * 7)) * 9) % 1;
          box('trim', s - 0.55, s + 0.55, v - 0.1, v, o, o + 0.12, pale);
          if (r < 0.45) {
            face('trim', s - 0.45, s + 0.45, v, v + 1.4, o + 0.03, tone(green, 0.85));
            for (let y = v + 0.08; y < v + 1.35; y += 0.12) {
              box('trim', s - 0.42, s + 0.42, y, y + 0.05, o + 0.03, o + 0.05, green, 'ft');
            }
          } else {
            face('pane', s - 0.45, s + 0.45, v, v + 1.4, o + 0.02, glassy(dark && r > 0.8, 0.6));
            for (const x of [-0.42, 0, 0.42]) {
              box('trim', s + x - 0.03, s + x + 0.03, v, v + 1.4, o + 0.02, o + 0.05, pale, 'flr');
            }
          }
        }
      }
    }

    // A clock face with its hands; nobody has checked it against the time of day.
    function clock(s, v, o, r, f) {
      const M = 28;
      const p = (a, q, d) => at(s + Math.sin(a) * q * f, v + Math.cos(a) * q, o + f * d);
      const n = dir(0, 0, f);
      const ink = what(null, '#26211c');
      for (let i = 0; i < M; i++) {
        const a = (i / M) * Math.PI * 2;
        const b = ((i + 1) / M) * Math.PI * 2;
        quad('trim', p(a, r, 0), p(b, r, 0), p(b, r + 0.13, 0), p(a, r + 0.13, 0), n, pale);
        quad(
          'trim',
          p(a, r + 0.13, 0),
          p(b, r + 0.13, 0),
          p(b, r + 0.13, -0.12),
          p(a, r + 0.13, -0.12),
          dir(Math.sin(a) * f, Math.cos(a), 0),
          stone,
        );
        quad(
          dark ? 'glow' : 'trim',
          p(0, 0, -0.02),
          p(a, r, -0.02),
          p(b, r, -0.02),
          p(b, r, -0.02),
          n,
          dark ? new T.Color('#e8cf98') : what('paper', '#ece4cf'),
        );
      }

      const bar = (a, r0, r1, w, d) => {
        const c = [Math.sin(a) * f, Math.cos(a)];
        const e = [c[1], -c[0]];
        const q = (x, y) => at(s + c[0] * x + e[0] * y, v + c[1] * x + e[1] * y, o + f * d);
        quad('trim', q(r0, -w), q(r0, w), q(r1, w), q(r1, -w), n, ink);
      };

      for (let i = 0; i < 12; i++) {
        bar((i * Math.PI) / 6, r * (i % 3 ? 0.86 : 0.78), r * 0.95, r * (i % 3 ? 0.018 : 0.032), 0);
      }

      bar(4.05, -r * 0.15, r * 0.52, r * 0.045, 0.012);
      bar(1.05, -r * 0.18, r * 0.8, r * 0.03, 0.02);
    }

    // Painted letters on an enamel plate.
    function plate(t, s, v, o, w, h, f = 1, back = '#ddd3b8', ink = '#3a3128') {
      const c = document.createElement('canvas');
      c.width = 512;
      c.height = Math.round((512 * h) / w);
      const g = c.getContext('2d');
      g.fillStyle = back;
      g.fillRect(0, 0, c.width, c.height);
      g.strokeStyle = ink;
      g.lineWidth = 5;
      g.strokeRect(6, 6, c.width - 12, c.height - 12);
      g.fillStyle = ink;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      let z = c.height * 0.6;
      const font = () =>
        (g.font = `600 ${z}px "Gill Sans", "Trebuchet MS", "Liberation Sans", Arial, sans-serif`);
      font();
      while (g.measureText(t).width > c.width * 0.88) {
        z *= 0.95;
        font();
      }

      g.fillText(t, c.width / 2, c.height * 0.53);
      k.panel(c, w, h, s, v, o, f);
    }
  }

  // ---------- the railcar. Its own space: x along the platform, y up from the rails, z towards the
  // platform.
  const BROWN = '#6b4030';
  const CREAM = '#c8b489';
  const LINE = '#7a2e22';
  const ROOF = '#6b6259';
  const SIDE = 1.46;
  const FLAT = 10.35;
  const HALF = P.long;
  const SILL = 1.98;
  const TOP = 2.8;
  const EAVES = 3.02;
  const LOW = 0.62;
  const FLOOR = P.floor - P.rail;

  function train(k, def) {
    const root = new T.Group();
    const car = new T.Group();
    const F = Railway.frame(def);
    const y0 = k.city.smooth(def.x, def.z);
    const M = (x, y, z) => new T.Matrix4().setPosition(x, y, z);
    const [cx, cz] = F.at(P.stop, P.track);
    root.position.set(cx, y0 + P.rail, cz);
    root.rotation.y = F.way;
    root.add(car);
    const paint = new Parts();
    const dull = new Parts();
    const inner = new Parts();
    const glass = new Parts();
    const leaf = new Parts();
    paint.of('metal');
    dull.of('metal');
    const strip = (kit, x0, x1, v0, v1, z, c) =>
      kit.box((x0 + x1) / 2, (v0 + v1) / 2, z, x1 - x0, v1 - v0, 0.05, c);
    const doors = P.doors;
    const gap = 0.42;
    const win = [];
    for (let i = -6; i < 6; i++) {
      win.push([i * 1.36 + 0.13, (i + 1) * 1.36 - 0.13]);
    }

    for (const q of [-1, 1]) {
      const z = q * (SIDE - 0.025);
      const solid = (v0, v1, c) => {
        let a = -FLAT;
        for (const d of doors) {
          strip(paint, a, d - gap, v0, v1, z, c);
          a = d + gap;
        }

        strip(paint, a, FLAT, v0, v1, z, c);
      };

      solid(LOW, SILL - 0.16, BROWN);
      solid(SILL - 0.16, SILL - 0.11, LINE);
      solid(SILL - 0.11, SILL, CREAM);
      strip(paint, -FLAT, FLAT, TOP + 0.08, EAVES, z, CREAM);
      for (const d of doors) {
        strip(paint, d - gap, d + gap, LOW, LOW + 0.1, z, BROWN);
        dull.box(d, 0.5, q * (SIDE - 0.02), 0.7, 0.035, 0.3, '#3a3530');
        for (const x of [-0.33, 0.33]) {
          dull.box(d + x, 0.62, q * (SIDE - 0.02), 0.03, 0.25, 0.03, '#3a3530');
        }

        for (const x of [-gap - 0.07, gap + 0.07]) {
          dull.box(d + x, 1.75, q * (SIDE + 0.05), 0.025, 0.9, 0.025, '#b9a878');
        }
      }

      let a = -FLAT;
      const holes = [...doors.map((d) => [d - gap, d + gap]), ...win].sort((a, b) => a[0] - b[0]);
      for (const [x0, x1] of holes) {
        strip(paint, a, x0, SILL, TOP + 0.08, z, CREAM);
        a = x1;
      }

      strip(paint, a, FLAT, SILL, TOP + 0.08, z, CREAM);
      for (const [x0, x1] of win) {
        const c = (x0 + x1) / 2;
        const w = x1 - x0;
        glass.box(
          c,
          (SILL + TOP) / 2 + 0.04,
          q * (SIDE - 0.035),
          w,
          TOP - SILL + 0.08,
          0.008,
          '#ffffff',
        );
        for (const x of [x0 + 0.02, x1 - 0.02]) {
          dull.box(x, (SILL + TOP) / 2 + 0.04, z, 0.035, TOP - SILL + 0.08, 0.06, '#4b4238');
        }

        for (const v of [SILL + 0.02, TOP - 0.2, TOP + 0.06]) {
          dull.box(c, v, z, w, 0.035, 0.06, '#4b4238');
        }
      }
    }

    // The ends are rounded: rings of points from the side wall to the nose, closed over the top.
    // "ring" gives the half width at each height.
    const roofline = 26;
    const hull = (kit, x, sq, f, pick) => {
      // one ring: from the skirt on one side over the roof to the other
      const p = [];
      for (const q of [-1, 1]) {
        const col = [
          [LOW, 1],
          [SILL - 0.16, 1],
          [SILL, 1],
          [TOP + 0.08, 0.985],
          [EAVES, 0.965],
        ].map(([y, w]) => [y, q * SIDE * w]);
        if (q > 0) {
          col.reverse();
        }

        if (q > 0) {
          for (let i = 1; i < roofline; i++) {
            const a = Math.PI * (1 - i / roofline);
            p.push([EAVES + Math.sin(a) * 0.5, Math.cos(a) * SIDE * 0.965]);
          }
        }

        p.push(...col);
      }

      return p;
    };

    const rounded = (x, y, z, e) => {
      const w = Math.min(1, Math.max(0, (Math.abs(x) - FLAT) / (HALF - FLAT)));
      const s = Math.sqrt(Math.max(0, 1 - w ** 2.6));
      const lean = Math.max(0, y - SILL) * 0.24 * w;
      return [
        Math.sign(x) * (Math.abs(x) - lean),
        y > EAVES ? EAVES + (y - EAVES) * (0.35 + 0.65 * Math.sqrt(1 - w * w * 0.9)) : y,
        z * (0.52 + 0.48 * s),
      ];
    };

    {
      const R = hull();
      const G = { paint, dull, glass };
      const tone = (y0, y1) => (y1 <= SILL - 0.15 ? BROWN : y0 >= EAVES - 0.001 ? ROOF : CREAM);
      const add = (kit, pts, idx, c) => {
        const g = new T.BufferGeometry();
        const v = [];
        for (const i of idx) {
          v.push(...pts[i]);
        }

        g.setAttribute('position', new T.Float32BufferAttribute(v, 3));
        g.computeVertexNormals();
        kit.add(g, c);
      };

      const xs = [FLAT, 10.8, 11.2, 11.55, 11.85, 12.08, 12.22, HALF];
      for (const q of [-1, 1]) {
        for (let i = 0; i + 1 < xs.length; i++) {
          for (let j = 0; j + 1 < R.length; j++) {
            const [ya, za] = R[j];
            const [yb, zb] = R[j + 1];
            const P4 = [
              rounded(q * xs[i], ya, za),
              rounded(q * xs[i], yb, zb),
              rounded(q * xs[i + 1], yb, zb),
              rounded(q * xs[i + 1], ya, za),
            ];
            const idx = q > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
            const y = (ya + yb) / 2;
            const look = y > SILL && y < TOP && i > 0 && i < 6;
            add(
              look ? glass : paint,
              P4,
              idx,
              look ? '#ffffff' : tone(Math.min(ya, yb), Math.max(ya, yb)),
            );
          }
        }
      }

      // the roof between them
      for (let j = 0; j + 1 < R.length; j++) {
        const [ya, za] = R[j];
        const [yb, zb] = R[j + 1];
        if (Math.max(ya, yb) <= EAVES) {
          continue;
        }

        for (let s = 0; s < 6; s++) {
          const x0 = -FLAT + (s * FLAT) / 3;
          const x1 = x0 + FLAT / 3;
          add(
            paint,
            [
              [x0, ya, za],
              [x0, yb, zb],
              [x1, yb, zb],
              [x1, ya, za],
            ],
            [0, 1, 2, 0, 2, 3],
            ROOF,
          );
        }
      }

      // the flat nose: windscreen, grille, lamps, buffers
      for (const q of [-1, 1]) {
        const w = 0.52 * SIDE;
        const x = q * (HALF - 0.02);
        const n = (kit, v0, v1, z0, z1, d, c) => {
          const a = rounded(q * HALF, v0, 0)[0];
          const b = rounded(q * HALF, v1, 0)[0];
          const e = q * d;
          const pts = [
            [a + e, v0, z0],
            [a + e, v0, z1],
            [b + e, v1, z1],
            [b + e, v1, z0],
          ];
          add(kit, pts, q > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3], c);
        };

        n(paint, LOW, SILL - 0.16, -w, w, 0, BROWN);
        n(paint, SILL - 0.16, SILL, -w, w, 0, CREAM);
        n(glass, SILL, TOP + 0.08, -w + 0.03, -0.03, 0, '#ffffff');
        n(glass, SILL, TOP + 0.08, 0.03, w - 0.03, 0, '#ffffff');
        for (const z of [-w, 0, w]) {
          n(paint, SILL, TOP + 0.08, z - 0.035, z + 0.035, 0.004, CREAM);
        }

        n(paint, TOP + 0.08, EAVES, -w, w, 0, CREAM);
        n(paint, EAVES, EAVES + 0.2, -w * 0.97, w * 0.97, 0, ROOF);
        for (let i = 0; i < 9; i++) {
          dull.box(x + q * 0.03, 0.84 + i * 0.095, 0, 0.04, 0.045, 1.02, '#8b8372');
        }

        dull.box(x + q * 0.012, 1.22, 0, 0.03, 0.9, 1.1, '#211d1a');
        for (const z of [-0.72, 0.72]) {
          dull.disc(x - q * 0.02, 1.5, z * 0.9, 0.13, 0.12, '#b9b2a0', 'x', 18);
          inner.disc(
            x + q * 0.045,
            1.5,
            z * 0.9,
            0.1,
            0.02,
            q > 0 ? '#fff0c8' : '#7a1f18',
            'x',
            16,
          );
        }

        for (const z of [-0.78, 0.78]) {
          dull.disc(x + q * 0.12, 0.98 - 0.12, z, 0.07, 0.5, '#3a3632', 'x', 10);
          dull.disc(x + q * 0.38, 0.98 - 0.12, z, 0.19, 0.04, '#4a4540', 'x', 18);
        }

        dull.box(x + q * 0.12, 0.72, 0, 0.24, 0.12, 0.14, '#2b2825');
      }
    }

    // under the floor: frames, wheels, tanks
    dull.box(0, 0.92, 0, 19.6, 0.3, 2.2, '#2a2622');
    for (const x of [-7.9, 7.9]) {
      for (const z of [-1.02, 1.02]) {
        dull.box(x, 0.52, z, 3, 0.2, 0.1, '#302b26');
        for (const w of [-1.15, 1.15]) {
          dull.disc(x + w, 0.455, z * 0.77, 0.455, 0.12, '#4a4038', 'z', 24);
          dull.disc(x + w, 0.455, z * 0.98, 0.14, 0.16, '#26221e', 'z', 12);
          dull.box(x + w, 0.53, z, 0.26, 0.3, 0.16, '#302b26');
        }

        for (const w of [-0.35, 0.35]) {
          dull.disc(x + w, 0.6, z, 0.08, 0.34, '#3a342d', 'y', 10);
        }
      }

      dull.box(x, 0.6, 0, 0.4, 0.22, 2, '#302b26');
    }

    for (const [x, w, z] of [
      [-3.6, 1.8, 0.8],
      [-1.2, 1.4, 0.8],
      [1.4, 2, 0.8],
      [4, 1.5, 0.8],
      [-2.5, 2.2, -0.8],
      [2.6, 2.6, -0.8],
    ]) {
      dull.box(x, 0.62, z, w, 0.42, 0.7, '#38322c');
    }

    for (const x of [-9.4, -4.4, 1.2, 5.6, 9.2]) {
      dull.box(x, 3.55, 0, 0.7, 0.1, 0.5, '#5c544b');
    }

    // inside: floor, ceiling, benches in facing pairs, lamps
    inner
      .of('wood')
      .box(0, FLOOR - 0.03, 0, 23, 0.06, 2.7, '#5a4632')
      .of()
      .box(0, EAVES + 0.05, 0, 20.6, 0.04, 2.75, '#cfc3a4');
    for (const q of [-1, 1]) {
      inner.box(0, (FLOOR + SILL) / 2, q * (SIDE - 0.075), 17, SILL - FLOOR, 0.03, '#8a6844');
    }

    for (const q of [-1, 1]) {
      for (const d of [-8.75, 8.75]) {
        inner.box(d, 2.1, q * 0.92, 0.05, 1.8, 0.85, '#8a6844');
      }
    }

    for (const x of [-11, 11]) {
      inner.box(x, 1.95, 0, 0.05, 1.5, 1.9, '#3a2d22');
    }

    for (let i = 0; i < 12; i++) {
      for (const q of [-1, 1]) {
        const x = -7.48 + i * 1.36;
        const b = i % 2 ? 0.28 : -0.28;
        inner
          .of('cloth')
          .box(x, FLOOR + 0.4, q * 0.92, 0.5, 0.12, 0.92, '#6f4a2c')
          .box(x + b, FLOOR + 0.82, q * 0.92, 0.08, 0.85, 0.92, '#6f4a2c')
          .box(x + b, FLOOR + 1.2, q * 0.92, 0.1, 0.1, 0.92, '#b9a98a')
          .of();
      }
    }

    // the doors slide along the inside of the wall
    leaf
      .of('metal')
      .box(0, 1.42, 0, 0.84, 1.5, 0.035, BROWN)
      .box(0, SILL - 0.13, 0.003, 0.84, 0.05, 0.036, LINE)
      .box(0, 2.84, 0, 0.84, 0.1, 0.035, CREAM);
    for (const x of [-0.36, 0.36]) {
      leaf.box(x, 2.38, 0, 0.12, 0.84, 0.035, CREAM);
    }

    leaf.box(0, 2.02, 0, 0.6, 0.1, 0.035, CREAM).box(0.3, 1.7, 0.03, 0.03, 0.16, 0.03, '#b9a878');
    glass.of();
    const { dark, snow, wet } = k;
    const coat = Surface.shade(
      new T.MeshStandardMaterial({
        vertexColors: true,
        roughness: wet ? 0.3 : 0.42,
        metalness: 0.08,
        side: T.DoubleSide,
      }),
      'car',
      { settle: true },
    );
    const grime = new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.8,
      metalness: 0.1,
    });
    const cabin = new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.85,
      emissive: '#ffc98a',
      emissiveIntensity: dark ? 0.16 : 0,
    });
    const panes = new T.MeshStandardMaterial({
      color: dark ? '#ffdfa8' : '#53605f',
      roughness: 0.06,
      metalness: 0,
      transparent: true,
      opacity: dark ? 0.3 : 0.42,
      depthWrite: false,
      side: T.DoubleSide,
      emissive: dark ? '#ffbe6e' : '#000',
      emissiveIntensity: 0.35,
    });
    for (const [kit, m] of [
      [paint, coat],
      [dull, grime],
      [inner, cabin],
      [glass, panes],
    ]) {
      const x = new T.Mesh(kit.geo(), m);
      x.castShadow = kit !== glass;
      x.receiveShadow = true;
      car.add(x);
    }

    const wings = [];
    const lg = leaf.geo();
    const lp = new Parts();
    lp.box(0, 2.4, 0, 0.6, 0.66, 0.008, '#ffffff');
    const lgp = lp.geo();
    for (const q of [-1, 1]) {
      for (const d of doors) {
        const g = new T.Group();
        g.add(new T.Mesh(lg, coat), new T.Mesh(lgp, panes));
        g.position.set(d, 0, q * (SIDE - 0.075));
        if (q < 0) {
          g.rotation.y = Math.PI;
        }

        car.add(g);
        wings.push({ g, d, q });
      }
    }

    if (Crowd.sat) {
      for (const [i, look, q] of [
        [1, 5, 1],
        [4, 8, 1],
        [6, 3, -1],
        [9, 6, 1],
        [10, 0, -1],
      ]) {
        const m = Crowd.sat(look);
        if (!m) {
          continue;
        }

        m.position.set(-7.48 + i * 1.36 + (i % 2 ? 0.02 : -0.02), FLOOR - 0.02, q * 0.92);
        m.rotation.y = i % 2 ? Math.PI / 2 : -Math.PI / 2;
        car.add(m);
      }
    }

    const smoke = [];
    return {
      root,
      update(rail, dt, eye) {
        if (!rail) {
          return;
        }

        const d = Math.hypot(eye.x - def.x, eye.z - def.z);
        root.visible = d < 150 && Math.abs(rail.off + P.stop) < P.end + P.long + 4;
        if (!root.visible) {
          return;
        }

        car.position.x = rail.off;
        const v = rail.v;
        const t = (rail.clock = (rail.clock || 0) + dt);
        car.position.y = Math.sin(t * 3.1) * 0.004 * Math.min(1, v);
        car.rotation.x = Math.sin(t * 2.3) * 0.0035 * Math.min(1, v / 3);
        for (const w of wings) {
          w.g.position.x = w.d + (w.q > 0 ? rail.open : 0) * -Math.sign(w.d) * 0.86;
        }
      },
    };
  }

  window.Station = { raise, train };
})();
