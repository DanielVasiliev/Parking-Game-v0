// What stands at the two ends of the main street, where it bends away out of town: a small old
// monastery with its brick bell tower in the west, and in the east a fountain that is a whole wall,
// with columns, niches and a tablet. Both close the view down the street. "k" holds the tools of
// landmark.js; places are (s, v, o): along the front, up, and out towards the street.
(function () {
  'use strict';
  const T = THREE;
  const TAU = Math.PI * 2;

  function kit(k) {
    const { quad, at, dir, tone, city, dark } = k;
    const snow = !!k.snow;
    const green = new Leaves(city.random(1911), snow);
    // A round thing standing upright at (s, o): pairs of radius and height, from the foot up.
    const lathe = (s, o, P, c, M = 14, m = 'trim') => {
      const f = ([r, v], a) => at(s + Math.cos(a) * r, v, o + Math.sin(a) * r);
      const n = (i, a) => {
        const p = P[Math.max(0, i - 1)];
        const q = P[Math.min(P.length - 1, i + 1)];
        const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
        return dir(
          (Math.cos(a) * (q[1] - p[1])) / l,
          -(q[0] - p[0]) / l,
          (Math.sin(a) * (q[1] - p[1])) / l,
        );
      };

      for (let j = 0; j + 1 < P.length; j++) {
        const flat = Math.abs(P[j][1] - P[j + 1][1]) < 0.001;
        for (let i = 0; i < M; i++) {
          const a = (TAU * i) / M;
          const b = (TAU * (i + 1)) / M;
          const up = dir(0, P[j + 1][0] < P[j][0] ? 1 : -1, 0);
          quad(
            m,
            f(P[j], a),
            f(P[j], b),
            f(P[j + 1], b),
            f(P[j + 1], a),
            flat ? up : [n(j, a), n(j, b), n(j + 1, b), n(j + 1, a)],
            c,
          );
        }
      }
    };

    // A column with a round base and a plain capital.
    const column = (s, o, r, v0, v1, c, cap) => {
      lathe(
        s,
        o,
        [
          [r * 1.42, v0],
          [r * 1.42, v0 + r * 0.45],
          [r * 1.2, v0 + r * 0.6],
          [r * 1.28, v0 + r * 0.8],
          [r * 1.02, v0 + r],
          [r, v0 + r * 1.3],
        ],
        cap,
      );
      lathe(
        s,
        o,
        [
          [r, v0 + r * 1.3],
          [r * 0.99, v0 + (v1 - v0) * 0.45],
          [r * 0.86, v1 - r * 1.5],
        ],
        c,
      );
      lathe(
        s,
        o,
        [
          [r * 0.86, v1 - r * 1.5],
          [r * 0.95, v1 - r * 1.4],
          [r * 0.86, v1 - r * 1.3],
          [r * 1.1, v1 - r * 0.8],
          [r * 1.36, v1 - r * 0.4],
        ],
        cap,
      );
      k.box('trim', s - r * 1.42, s + r * 1.42, v1 - r * 0.4, v1, o - r * 1.42, o + r * 1.42, cap);
    };

    const bough = (pts, r0, r1, c, M = 8) => {
      const line = new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...at(...p))));
      const n = Math.max(3, Math.round(line.getLength() * 1.2));
      const g = new T.TubeGeometry(line, n, 1, M);
      const P = g.attributes.position;
      const N = g.attributes.normal;
      const put = (i) => {
        const u = Math.floor(i / (M + 1)) / n;
        const q = line.getPointAt(u);
        const a = ((i % (M + 1)) / M) * TAU;
        const e = (r0 + (r1 - r0) * u) * (1 + 0.1 * Math.sin(a * 3 + u * 11));
        return [
          [q.x + (P.getX(i) - q.x) * e, q.y + (P.getY(i) - q.y) * e, q.z + (P.getZ(i) - q.z) * e],
          [N.getX(i), N.getY(i), N.getZ(i)],
        ];
      };

      for (let j = 0; j < n; j++) {
        for (let i = 0; i < M; i++) {
          const a = j * (M + 1) + i;
          const l = [a, a + 1, a + M + 2, a + M + 1].map(put);
          quad(
            'trim',
            ...l.map((q) => q[0]),
            l.map((q) => q[1]),
            c,
          );
        }
      }
    };

    // An umbrella pine: a bare trunk that leans a little, forks high up, and carries one wide flat
    // crown.
    const pine = (s, o, H, R, lean = 0.4) => {
      const bark = k.what('bark', '#75523f');
      const r = city.random(Math.round(1000 + s * 37 + o * 11));
      const top = [s + lean, H - R * 0.62, o];
      bough(
        [
          [s, -1, o],
          [s + lean * 0.25, H * 0.3, o + 0.1],
          [s + lean * 0.8, H * 0.55, o - 0.05],
          top,
        ],
        0.34,
        0.2,
        bark,
        10,
      );
      const core = new T.Vector3(...at(top[0], H - R * 0.35, o));
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4;
        const d = R * (0.45 + (0.35 * (i % 3)) / 2);
        bough(
          [
            [top[0] - lean * 0.15, H - R * 0.95 + (i % 3) * 0.3, o],
            [top[0] + Math.cos(a) * d * 0.45, H - R * 0.62, o + Math.sin(a) * d * 0.45],
            [top[0] + Math.cos(a) * d, H - R * 0.3, o + Math.sin(a) * d],
          ],
          0.11,
          0.04,
          bark,
          5,
        );
      }

      for (let i = 0; i < 95; i++) {
        const a = i * 2.39996;
        const q = Math.sqrt((i + 0.5) / 95);
        const d = R * q * (0.93 + 0.14 * r());
        const high =
          H - R * 0.3 + R * 0.34 * (1 - q * q) * (i % 3 === 0 ? 0.1 : 1) + (r() - 0.5) * 0.35;
        green.add(
          ...at(top[0] + Math.cos(a) * d, high, o + Math.sin(a) * d),
          0.62 + r() * 0.3,
          ['#7f9a58', '#8ca661', '#728c4e', '#98b06c'][i % 4],
          'tree',
          4,
          null,
          core,
        );
      }
    };

    const cypress = (s, o, H, R) => {
      const r = city.random(Math.round(2000 + s * 31 + o * 17));
      bough(
        [
          [s, -0.5, o],
          [s, H * 0.6, o],
        ],
        0.16,
        0.06,
        k.what('bark', '#5d4a3a'),
        6,
      );
      for (let v = 0.9, i = 0; v < H; v += 0.27, i++) {
        const q = v / H;
        const w = R * Math.min(1, 0.55 + q * 2.2) * Math.pow(1 - q, 0.55);
        const core = new T.Vector3(...at(s, v - 0.5, o));
        for (let j = 0; j < 4; j++) {
          const a = i * 1.1 + (j * TAU) / 4 + r() * 0.5;
          green.add(
            ...at(s + Math.cos(a) * w * 0.72, v + (r() - 0.5) * 0.2, o + Math.sin(a) * w * 0.72),
            0.3 + w * 0.3,
            ['#465c3b', '#4f6742', '#3f5436'][(i + j) % 3],
            'small',
            3,
            null,
            core,
          );
        }
      }
    };

    const ivy = (s, v, o, w, h, n) => {
      const r = city.random(Math.round(3000 + s * 13 + v * 7));
      const out = new T.Vector3(...dir(0, 0, 1));
      for (let i = 0; i < n; i++) {
        const y = r();
        const x = (r() - 0.5) * (1 - y * 0.6);
        green.add(
          ...at(s + x * w, v + y * h, o + 0.05),
          0.2 + r() * 0.14,
          ['#4d6237', '#5b6f3f', '#42562f'][i % 3],
          'ivy',
          3,
          out,
        );
      }
    };

    return { lathe, column, bough, pine, cypress, ivy, green };
  }

  function convent(k) {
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
    const { lathe, column, cypress, ivy, green } = kit(k);
    const plaster = what(null, '#c4ab80');
    const side = what(null, '#b39a70');
    const brick = what('stone', '#a26a4b');
    const dull = tone(brick, 0.82);
    const marble = what('stone', '#d8ceb8');
    const wood = what('wood', '#4b3423');
    const tiles = what(null, '#ffffff');
    const night = new T.Color('#14100d');
    const iron = what('metal', '#2a2722');
    const F = 0.3;
    const A = -5.1;
    const B = 3.1;
    const M = (A + B) / 2;
    const OUT = 2.3;
    const D = 17;
    const EAVES = 8.4;
    const RIDGE = 10.7;
    k.soft(24);
    box('trim', -W - 1.6, W + 0.3, -0.6, 0.1, -0.6, k.def.step + 0.1, tone(grey, 0.9), 'ftlr');
    box('trim', A + 0.05, B - 0.05, 0.1, F, -0.4, k.def.step - 0.32, grey, 'ftlr');
    // the front of the church: a plain gable with a round window
    arched('wall', A, B, F, EAVES, 0, plaster, [M - 0.95, M + 0.95, F, F + 2.5], 0.5, null);
    door(M - 0.95, M + 0.95, F, F + 2.5, -0.44, wood, 5);
    {
      const mid = F + 2.5;
      for (let i = 0; i < N; i++) {
        tri(
          'trim',
          [M, mid, -0.4],
          [...ring(M, mid, 0.95, (Math.PI * i) / N), -0.4],
          [...ring(M, mid, 0.95, (Math.PI * (i + 1)) / N), -0.4],
          [0, 0, 1],
          tone(marble, 0.62),
        );
      }
    }

    surround(M - 0.95, M + 0.95, F, F + 2.5, 0, 0.26, 0.1, marble);
    tri('wall', [A, EAVES, 0], [B, EAVES, 0], [M, RIDGE, 0], [0, 0, 1], plaster, [
      A / 6,
      EAVES / 6,
      B / 6,
      RIDGE / 6,
    ]);
    for (const q of [-1, 1]) {
      const e = q < 0 ? A : B;
      const x = e + q * 0.35;
      box(
        'trim',
        Math.min(e, e - q * 0.45),
        Math.max(e, e - q * 0.45),
        F,
        EAVES,
        0,
        0.07,
        brick,
        'flr',
      );
      quad(
        'roof',
        at(x, EAVES - 0.12, 0.35),
        at(x, EAVES - 0.12, -D),
        at(M, RIDGE + 0.12, -D),
        at(M, RIDGE + 0.12, 0.35),
        dir(q * 0.5, 0.86, 0),
        tiles,
        [0, 0, D / 3.6, 1.6],
      );
      quad(
        'trim',
        at(x, EAVES - 0.12, 0.35),
        at(M, RIDGE + 0.12, 0.35),
        at(M, RIDGE - 0.14, 0.35),
        at(x, EAVES - 0.38, 0.35),
        dir(0, 0, 1),
        marble,
      );
      quad(
        'trim',
        at(x, EAVES - 0.38, 0.35),
        at(M, RIDGE - 0.14, 0.35),
        at(M, RIDGE - 0.14, 0),
        at(x, EAVES - 0.38, 0),
        dir(0, -1, 0),
        dull,
      );
      quad(
        'wall',
        at(e, -0.6, 0),
        at(e, -0.6, -D),
        at(e, EAVES, -D),
        at(e, EAVES, 0),
        dir(q, 0, 0),
        side,
        [0, 0, D / 6, 1.5],
      );
      for (let i = 0; i < 12; i++) {
        const t = (i + 0.5) / 12;
        const s = x + (M - x) * t;
        const v = EAVES - 0.38 + (RIDGE - EAVES + 0.24) * t;
        box('trim', s - 0.09, s + 0.09, v - 0.22, v - 0.02, 0, 0.24, marble, 'flrd');
      }
    }

    {
      const c = 7.35;
      const R = 0.78;
      const G = glassy(dark, 0.8);
      const n = 24;
      for (let i = 0; i < n; i++) {
        const a = (TAU * i) / n;
        const b = (TAU * (i + 1)) / n;
        const p = (r, a, o) => at(...ring(M, c, r, a), o);
        tri(
          'pane',
          [M, c, 0.015],
          [...ring(M, c, R, a), 0.015],
          [...ring(M, c, R, b), 0.015],
          [0, 0, 1],
          G,
        );
        quad(
          'trim',
          p(R, a, 0.14),
          p(R, b, 0.14),
          p(R + 0.24, b, 0.14),
          p(R + 0.24, a, 0.14),
          dir(0, 0, 1),
          marble,
        );
        quad(
          'trim',
          p(R, a, 0.01),
          p(R, b, 0.01),
          p(R, b, 0.14),
          p(R, a, 0.14),
          dir(-Math.cos(a), -Math.sin(a), 0),
          tone(marble, 0.7),
        );
        quad(
          'trim',
          p(R + 0.24, a, 0),
          p(R + 0.24, b, 0),
          p(R + 0.24, b, 0.14),
          p(R + 0.24, a, 0.14),
          dir(Math.cos(a), Math.sin(a), 0),
          marble,
        );
      }

      box('trim', M - 0.045, M + 0.045, c - R, c + R, 0.015, 0.09, marble, 'flr');
      box('trim', M - R, M + R, c - 0.045, c + 0.045, 0.015, 0.09, marble, 'ftd');
      if (dark) {
        lit.push({ p: at(M, c, 0.6), wall: at(M, c, 0.02), n: dir(0, 0, 1) });
      }
    }

    {
      box('trim', M - 0.06, M + 0.06, RIDGE + 0.1, RIDGE + 1.4, -0.2, -0.08, iron);
      box('trim', M - 0.4, M + 0.4, RIDGE + 0.92, RIDGE + 1.02, -0.2, -0.08, iron);
    }

    // the porch: four old columns, none quite like the next, a beam and a low tiled roof
    {
      const L = A + 0.35;
      const R = B - 0.35;
      const v = F + 3;
      const stones = ['#a99f8e', '#b9a58c', '#9b9a92', '#b3a390'];
      for (let i = 0; i < 4; i++) {
        const s = L + 0.25 + ((R - L - 0.5) * i) / 3;
        column(s, OUT - 0.32, i === 2 ? 0.17 : 0.185, F, v, what('stone', stones[i]), marble);
      }

      box('trim', L, R, v, v + 0.42, OUT - 0.52, OUT - 0.12, marble, 'fbdlr');
      box(
        'trim',
        L - 0.06,
        R + 0.06,
        v + 0.42,
        v + 0.54,
        OUT - 0.58,
        OUT - 0.02,
        tone(marble, 0.94),
      );
      for (let s = L + 0.2; s < R; s += 0.42) {
        box('trim', s - 0.06, s + 0.06, v + 0.54, v + 0.68, OUT - 0.5, OUT + 0.12, wood, 'flrd');
      }

      quad(
        'roof',
        at(L - 0.25, v + 0.66, OUT + 0.22),
        at(R + 0.25, v + 0.66, OUT + 0.22),
        at(R + 0.25, v + 1.62, 0),
        at(L - 0.25, v + 1.62, 0),
        dir(0, 0.92, 0.38),
        tiles,
        [0, 0, 2.3, 0.8],
      );
      quad(
        'trim',
        at(L - 0.25, v + 0.6, OUT + 0.2),
        at(R + 0.25, v + 0.6, OUT + 0.2),
        at(R + 0.25, v + 1.5, 0),
        at(L - 0.25, v + 1.5, 0),
        dir(0, -1, 0),
        tone(wood, 0.6),
      );
      box('roof', L - 0.25, R + 0.25, v + 0.6, v + 0.67, OUT + 0.1, OUT + 0.22, tiles, 'f');
      for (const [s, q] of [
        [L, -1],
        [R, 1],
      ]) {
        tri(
          'wall',
          [s, v + 0.54, OUT - 0.15],
          [s, v + 0.54, 0],
          [s, v + 1.5, 0],
          [q, 0, 0],
          side,
          [0, 0, 0.4, 0.2],
        );
        box(
          'trim',
          q < 0 ? s : s - 0.4,
          q < 0 ? s + 0.4 : s,
          v,
          v + 0.54,
          0,
          OUT - 0.5,
          marble,
          'lrd',
        );
      }

      if (dark) {
        box('glow', M - 0.1, M + 0.1, v - 0.5, v - 0.22, 0.95, 1.15, new T.Color('#ffcf85'));
        lit.push({ p: at(M, v - 0.35, 1.05), wall: at(M, v - 0.35, 0), n: dir(0, 0, 1) });
      }

      box('trim', M - 0.012, M + 0.012, v - 0.2, v + 0.9, 1.04, 1.06, iron);
      name('PAX', 0.9, 0.3, M, F + 3.72, 0.13, { back: '#d8ceb8' });
    }

    // the house of the monks: a wide gate below, a row of small cells above, a street shrine at the
    // corner
    {
      const a = B;
      const b = W;
      const H = 6.3;
      const g = 6.7;
      const w = 1.15;
      const sp = F + 2.05;
      arched('wall', a, b, -0.3, H, 0, side, [g - w, g + w, -0.3, sp], 0.45, null);
      door(g - w, g + w, 0, sp, -0.4, tone(wood, 1.15), 4);
      for (let i = 0; i < N; i++) {
        tri(
          'trim',
          [g, sp, -0.38],
          [...ring(g, sp, w, (Math.PI * i) / N), -0.38],
          [...ring(g, sp, w, (Math.PI * (i + 1)) / N), -0.38],
          [0, 0, 1],
          tone(wood, 0.8),
        );
      }

      surround(g - w, g + w, 0, sp, 0, 0.28, 0.08, brick);
      for (let i = 0; i < 4; i++) {
        const c = a + 0.95 + i * 1.38;
        const x = 0.27;
        const v = 4.35;
        const h = 0.78;
        const on = dark && i === 2;
        box('trim', c - x - 0.12, c + x + 0.12, v - 0.12, v, 0, 0.12, marble);
        box('trim', c - x - 0.1, c - x, v, v + h + 0.1, 0, 0.06, marble, 'flrt');
        box('trim', c + x, c + x + 0.1, v, v + h + 0.1, 0, 0.06, marble, 'flrt');
        box('trim', c - x, c + x, v + h, v + h + 0.1, 0, 0.06, marble, 'fdt');
        face('pane', c - x, c + x, v, v + h, 0.012, glassy(on, 0.7));
        for (const s of [c - 0.09, c + 0.09]) {
          box('trim', s - 0.012, s + 0.012, v, v + h, 0.03, 0.055, iron, 'flr');
        }

        for (const y of [v + 0.25, v + 0.52]) {
          box('trim', c - x, c + x, y, y + 0.024, 0.03, 0.055, iron, 'ftd');
        }
      }

      box('trim', a, b, H - 0.2, H, 0, 0.18, marble);
      quad(
        'roof',
        at(a, H - 0.05, 0.5),
        at(b, H - 0.05, 0.5),
        at(b, H + 1.9, -4.5),
        at(a, H + 1.9, -4.5),
        dir(0, 0.93, 0.36),
        tiles,
        [0, 0, 1.7, 1.5],
      );
      quad(
        'trim',
        at(a, H - 0.08, 0.5),
        at(b, H - 0.08, 0.5),
        at(b, H, 0),
        at(a, H, 0),
        dir(0, -1, 0),
        tone(wood, 0.7),
      );
      quad(
        'roof',
        at(a, H - 0.05, -9.5),
        at(b, H - 0.05, -9.5),
        at(b, H + 1.9, -4.5),
        at(a, H + 1.9, -4.5),
        dir(0, 0.93, -0.36),
        tiles,
        [0, 0, 1.7, 1.5],
      );
      quad(
        'wall',
        at(b, -0.6, 0),
        at(b, -0.6, -9.5),
        at(b, H, -9.5),
        at(b, H, 0),
        dir(1, 0, 0),
        side,
        [0, 0, 1.6, 1],
      );
      tri('wall', [b, H, 0], [b, H, -9.5], [b, H + 1.9, -4.5], [1, 0, 0], side, [0, 0, 1.6, 0.3]);
      quad(
        'wall',
        at(a, -0.6, -9.5),
        at(b, -0.6, -9.5),
        at(b, H, -9.5),
        at(a, H, -9.5),
        dir(0, 0, -1),
        side,
        [0, 0, 1, 1],
      );
      {
        const s = 4.25;
        const v = 2.1;
        box('trim', s - 0.4, s + 0.4, v - 0.14, v, 0, 0.24, marble);
        box('trim', s - 0.34, s - 0.25, v, v + 0.85, 0, 0.14, marble, 'flr');
        box('trim', s + 0.25, s + 0.34, v, v + 0.85, 0, 0.14, marble, 'flr');
        face('trim', s - 0.25, s + 0.25, v, v + 0.85, 0.02, what('paper', '#4f6a86'));
        lathe(
          s,
          0.06,
          [
            [0.13, v + 0.02],
            [0.11, v + 0.3],
            [0.12, v + 0.46],
            [0.05, v + 0.55],
            [0.07, v + 0.62],
            [0.06, v + 0.7],
            [0.005, v + 0.74],
          ],
          marble,
          10,
        );
        for (const q of [-1, 1]) {
          quad(
            'trim',
            at(s + q * 0.44, v + 0.85, 0.22),
            at(s, v + 1.15, 0.22),
            at(s, v + 1.02, 0.22),
            at(s + q * 0.44, v + 0.78, 0.22),
            dir(0, 0, 1),
            marble,
          );
        }

        box('trim', s - 0.44, s + 0.44, v + 0.85, v + 0.9, 0, 0.22, marble);
      }

      lantern(5.05, 3.1);
      ivy(8.6, 0, 0, 1.6, 5.6, 80);
    }

    // the bell tower: brick, with bands of white marble, wider openings towards the top and a few
    // coloured plates let into the wall
    {
      const X = -7.05;
      const R = 1.75;
      const O = -R - 0.05;
      const base = 7.4;
      const floors = 4;
      const tall = 3.15;
      const TOP = base + floors * tall;
      const turned = (i) => {
        const a = (i * Math.PI) / 2;
        const c = Math.round(Math.cos(a));
        const n = Math.round(Math.sin(a));
        return [
          (s, v, o) => at(X + s * c + o * n, v, O - s * n + o * c),
          (s, v, o) => dir(s * c + o * n, v, -s * n + o * c),
        ];
      };

      for (let i = 0; i < 4; i++) {
        const [P, V] = turned(i);
        const Z = V(0, 0, 1);
        const flat = (a, b, v0, v1, o, c, n = Z) =>
          quad('trim', P(a, v0, o), P(b, v0, o), P(b, v1, o), P(a, v1, o), n, c);
        const bar = (a, b, v0, v1, o0, o1, c) => {
          flat(a, b, v0, v1, o1, c);
          quad('trim', P(a, v1, o0), P(b, v1, o0), P(b, v1, o1), P(a, v1, o1), V(0, 1, 0), c);
          quad(
            'trim',
            P(a, v0, o0),
            P(b, v0, o0),
            P(b, v0, o1),
            P(a, v0, o1),
            V(0, -1, 0),
            tone(c, 0.8),
          );
          for (const [s, q] of [
            [a, -1],
            [b, 1],
          ]) {
            quad(
              'trim',
              P(s, v0, o0),
              P(s, v0, o1),
              P(s, v1, o1),
              P(s, v1, o0),
              V(q, 0, 0),
              tone(c, 0.92),
            );
          }
        };

        flat(-R, R, -0.6, base, R, brick);
        for (let v = 0.35; v < base; v += 0.34) {
          flat(-R, R, v, v + 0.03, R + 0.004, dull);
        }

        for (let f = 0; f < floors; f++) {
          const v0 = base + f * tall;
          const v1 = v0 + tall;
          const open = f > 1;
          const foot = v0 + 0.75;
          const holes =
            f === 0
              ? [[-0.42, 0.42]]
              : f < 3
                ? [
                    [-0.98, -0.12],
                    [0.12, 0.98],
                  ]
                : [
                    [-1.2, -0.5],
                    [-0.35, 0.35],
                    [0.5, 1.2],
                  ];
          const r = (holes[0][1] - holes[0][0]) / 2;
          const spring = v1 - 0.75 - r;
          let from = -R;
          bar(-R - 0.12, R + 0.12, v0 - 0.06, v0 + 0.1, R - 0.3, R + 0.16, marble);
          for (let s = -R + 0.1; s < R; s += 0.3) {
            bar(s - 0.05, s + 0.05, v0 - 0.2, v0 - 0.06, R - 0.05, R + 0.12, marble);
          } // small brackets under each band

          holes.forEach(([p, q], j) => {
            const to = j + 1 < holes.length ? (q + holes[j + 1][0]) / 2 : R;
            const mid = (p + q) / 2;
            for (const [o, n] of open
              ? [
                  [R, Z],
                  [R - 0.42, V(0, 0, -1)],
                ]
              : [[R, Z]]) {
              flat(from, p, v0, v1, o, brick, n);
              flat(q, to, v0, v1, o, brick, n);
              flat(p, q, v0, foot, o, brick, n);
              for (let e = 0; e < 8; e++) {
                const [x0, y0] = ring(mid, spring, r, (Math.PI * e) / 8);
                const [x1, y1] = ring(mid, spring, r, (Math.PI * (e + 1)) / 8);
                quad('trim', P(x1, y1, o), P(x0, y0, o), P(x0, v1, o), P(x1, v1, o), n, brick);
              }
            }

            for (let e = 0; e < 8; e++) {
              const a = (Math.PI * e) / 8;
              const b = (Math.PI * (e + 1)) / 8;
              const [x0, y0] = ring(mid, spring, r, a);
              const [x1, y1] = ring(mid, spring, r, b);
              const [X0, Y0] = ring(mid, spring, r + 0.13, a);
              const [X1, Y1] = ring(mid, spring, r + 0.13, b);
              quad(
                'trim',
                P(x0, y0, R),
                P(x1, y1, R),
                P(x1, y1, R - 0.42),
                P(x0, y0, R - 0.42),
                V(-Math.cos(a), -Math.sin(a), 0),
                dull,
              );
              quad(
                'trim',
                P(x0, y0, R + 0.03),
                P(x1, y1, R + 0.03),
                P(X1, Y1, R + 0.03),
                P(X0, Y0, R + 0.03),
                Z,
                tone(brick, 1.16),
              );
            }

            quad(
              'trim',
              P(p, foot, R),
              P(q, foot, R),
              P(q, foot, R - 0.42),
              P(p, foot, R - 0.42),
              V(0, 1, 0),
              marble,
            );
            for (const [s, q2] of [
              [p, 1],
              [q, -1],
            ]) {
              quad(
                'trim',
                P(s, foot, R),
                P(s, spring, R),
                P(s, spring, R - 0.42),
                P(s, foot, R - 0.42),
                V(q2, 0, 0),
                dull,
              );
            }

            if (!open) {
              flat(p, q, foot, spring + r, R - 0.42, night);
            }

            from = to;
            if (j) {
              const s = (holes[j - 1][1] + p) / 2;
              bar(s - 0.07, s + 0.07, foot, spring - 0.12, R - 0.08, R + 0.07, marble);
              bar(s - 0.13, s + 0.13, spring - 0.14, spring + 0.02, R - 0.08, R + 0.11, marble);
            }
          }); // little white pillars between the arches
          if (f < 3) {
            for (const [s, c] of f === 0
              ? [
                  [-1.12, '#3f6a55'],
                  [1.12, '#6e3438'],
                ]
              : [[0, i % 2 ? '#6e3438' : '#3f6a55']]) {
              const v = f === 0 ? v0 + 1.6 : v1 - 0.55;
              const q = f === 0 ? 0.27 : 0.17;
              for (let e = 0; e < 12; e++) {
                const g = (a, z, o) => P(s + Math.cos(a) * z, v + Math.sin(a) * z, o);
                const a = (TAU * e) / 12;
                const b = (TAU * (e + 1)) / 12;
                quad(
                  'trim',
                  g(a, 0, R + 0.012),
                  g(a, q, R + 0.012),
                  g(b, q, R + 0.012),
                  g(b, 0, R + 0.012),
                  Z,
                  what('metal', c),
                );
                quad(
                  'trim',
                  g(a, q, R + 0.02),
                  g(b, q, R + 0.02),
                  g(b, q + 0.05, R + 0.02),
                  g(a, q + 0.05, R + 0.02),
                  Z,
                  marble,
                );
              }
            }
          }
        }

        bar(-R - 0.2, R + 0.2, TOP - 0.08, TOP + 0.14, R - 0.3, R + 0.24, marble);
        quad(
          'roof',
          P(-R - 0.35, TOP + 0.12, R + 0.35),
          P(R + 0.35, TOP + 0.12, R + 0.35),
          P(0, TOP + 1.35, 0),
          P(0, TOP + 1.35, 0),
          V(0, 0.85, 0.5),
          tiles,
          [0, 0, 1.1, 0.6],
        );
      }

      for (const [v, n] of [
        [base + 2 * tall + 0.1, 't'],
        [TOP - 0.1, 'd'],
      ]) {
        box(
          'trim',
          X - R + 0.1,
          X + R - 0.1,
          v - 0.05,
          v + 0.05,
          O - R + 0.1,
          O + R - 0.1,
          tone(brick, 0.4),
          n,
        );
      }

      {
        const v = TOP - 1.0;
        box('trim', X - R + 0.2, X + R - 0.2, v, v + 0.16, O - 0.08, O + 0.08, wood);
        lathe(
          X,
          O,
          [
            [0.44, v - 0.95],
            [0.36, v - 0.8],
            [0.28, v - 0.45],
            [0.24, v - 0.15],
            [0.08, v - 0.05],
          ],
          what('metal', '#6d5a34'),
          12,
        );
      }

      box('trim', X - 0.03, X + 0.03, TOP + 1.2, TOP + 2.7, O - 0.03, O + 0.03, iron);
      box('trim', X - 0.3, X + 0.3, TOP + 2.15, TOP + 2.22, O - 0.03, O + 0.03, iron);
      box('wall', -W - 1.6, A, -0.6, 3.4, -0.5, -0.02, side, 'ft');
      box('wall', W, W + 1.6, -0.6, 2.9, -0.5, -0.02, side, 'ft');
    }

    cypress(4.6, -11.5, 13.5, 1.05);
    cypress(7, -12.6, 15, 1.15);
    cypress(9.3, -11.2, 12.4, 1);
    const m = green.mesh();
    if (m) {
      k.add(m);
    }
  }

  function mostra(k) {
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
      ring,
      N,
      lantern,
      name,
      what,
      tone,
      W,
      dark,
      lit,
      stone,
      pale,
      grey,
      snow,
    } = k;
    const { lathe, column, pine, ivy, green } = kit(k);
    const wall = what(null, '#c08d63');
    const trav = what('stone', '#cfc2a2');
    const worn = what('stone', '#a89b7c');
    const wet = what('stone', '#6d6a53');
    const marble = what('stone', '#d9d0bb');
    const granite = what('stone', '#8f7f74');
    const F = 0.3;
    const LOW = 3.1;
    const SP = 5.9;
    const H = 7.9;
    k.soft(13);
    // two steps, and the great basin
    box('trim', -W, W, -0.6, 0.15, -0.4, k.def.step, tone(grey, 0.94), 'ftlr');
    box('trim', -W + 0.35, W - 0.35, 0.1, F, -0.4, k.def.step - 0.35, grey, 'ftlr');
    const E = 5.1;
    const O1 = 3.35;
    const rim = 1.12;
    const level = 0.98;
    {
      const cut = [
        [-E, E, O1 - 0.34, O1],
        [-E, -E + 0.34, 0.3, O1 - 0.34],
        [E - 0.34, E, 0.3, O1 - 0.34],
      ];
      for (const [a, b, o0, o1] of cut) {
        box('trim', a, b, F, rim - 0.16, o0, o1, trav);
        box(
          'trim',
          a - 0.09,
          b + 0.09,
          rim - 0.2,
          rim,
          o0 - (o0 > 1 ? 0.07 : 0),
          o1 + 0.09,
          marble,
        );
      }

      box('trim', -E - 0.12, E + 0.12, F, F + 0.2, O1, O1 + 0.13, worn, 'ftlr');
      for (let s = -4.2; s <= 4.3; s += 1.4) {
        box(
          'trim',
          s - 0.5,
          s + 0.5,
          F + 0.32,
          rim - 0.32,
          O1,
          O1 + 0.045,
          tone(trav, 0.9),
          'ftdlr',
        );
      }
    }

    // the wall: rough stone below, three niches between columns above, and a tablet on top
    box('trim', -W, W, F - 0.4, LOW, -0.6, 0.22, worn, 'ftlr');
    for (let v = F + 0.5, r = 0; v < LOW - 0.2; v += 0.46, r++) {
      box('trim', -W, W, v, v + 0.03, 0.22, 0.224, tone(worn, 0.55), 'f');
      for (let s = -W + (r % 2 ? 0.5 : 1); s < W; s += 1) {
        box('trim', s - 0.014, s + 0.014, v + 0.03, v + 0.46, 0.22, 0.224, tone(worn, 0.6), 'f');
      }
    }

    box('trim', -W - 0.05, W + 0.05, LOW - 0.05, LOW + 0.22, -0.6, 0.34, trav);
    box('trim', -4.6, 4.6, F, level + 0.35, 0.22, 0.23, wet, 'f');
    const V = LOW + 0.22;
    const back = tone(trav, 0.5);
    const DEEP = 1.15;
    for (const [a, b, c, h, s] of [
      [-W, -2.3, -3.85, 0.92, SP - 0.55],
      [-2.3, 2.3, 0, 1.5, SP],
      [2.3, W, 3.85, 0.92, SP - 0.55],
    ]) {
      arched('wall', a, b, V, H, 0, wall, [c - h, c + h, V, s], DEEP, ['trim', back]);
      surround(c - h, c + h, V, s, 0, 0.24, 0.1, trav);
      box('trim', c - 0.17, c + 0.17, s + h - 0.02, s + h + 0.42, 0, 0.2, marble);
      quad(
        'trim',
        at(c - h, V + 0.005, 0),
        at(c + h, V + 0.005, 0),
        at(c + h, V + 0.005, -DEEP),
        at(c - h, V + 0.005, -DEEP),
        dir(0, 1, 0),
        worn,
      );
      for (let i = 0; i < 9; i++) {
        const A = (Math.PI * (i + 0.12)) / 9;
        const B = (Math.PI * (i + 0.88)) / 9;
        const g = (r, a) => at(...ring(c, s, r, a), -DEEP + 0.03);
        quad(
          'trim',
          g(h * 0.22, A),
          g(h * 0.22, B),
          g(h * 0.95, B),
          g(h * 0.95, A),
          dir(0, 0, 1),
          tone(trav, 0.72),
        );
      }
    } // a shell in the head of each niche

    for (const s of [-5.45, -2.32, 2.32, 5.45]) {
      box('trim', s - 0.46, s + 0.46, F, V, 0.2, 0.84, trav, 'flrt');
      column(s, 0.46, 0.29, V, H, granite, marble);
    }

    box('trim', -W, W, H, H + 0.34, -0.4, 0.12, trav, 'fdlr');
    box('trim', -W, W, H + 0.34, H + 0.66, -0.4, 0.06, tone(trav, 0.9), 'flr');
    for (const s of [-5.45, -2.32, 2.32, 5.45]) {
      box('trim', s - 0.42, s + 0.42, H, H + 0.66, 0, 0.84, trav);
    }

    cornice(-W, W, H + 0.64, 0.16, 0.3, marble);
    cornice(-5.9, -1.9, H + 0.64, 0.62, 0.22, marble);
    cornice(1.9, 5.9, H + 0.64, 0.62, 0.22, marble);
    const TOP = H + 1.3;
    const UP = TOP + 2.05;
    box('trim', -W, W, H + 1.2, TOP, -0.7, 0.2, trav);
    box('trim', -3.05, 3.05, TOP, UP, -0.7, 0.1, trav, 'fbtlr');
    for (const s of [-2.8, 2.8]) {
      box('trim', s - 0.25, s + 0.25, TOP, UP, 0.1, 0.24, marble);
    }

    cornice(-3.05, 3.05, UP, 0.1, 0.2, marble);
    face('trim', -2.45, 2.45, TOP + 0.2, UP - 0.15, 0.115, what('stone', '#e2dac6'));
    for (const [i, t, w] of [
      [0, 'AQVAM · SALVBREM', 4.3],
      [1, 'CIVIVM · COMMODITATI', 4.5],
      [2, 'RESTITVIT · MDCCXLIV', 4.3],
    ]) {
      name(t, w, 0.42, 0, UP - 0.5 - i * 0.52, 0.125, { back: '#e2dac6' });
    }

    {
      const v = UP + 0.42;
      for (const q of [-1, 1]) {
        quad(
          'trim',
          at(q * 3.2, v, 0.32),
          at(0, v + 1, 0.32),
          at(0, v + 0.76, 0.32),
          at(q * 2.5, v, 0.32),
          dir(0, 0, 1),
          marble,
        );
        quad(
          'trim',
          at(q * 3.25, v, -0.5),
          at(q * 3.25, v, 0.34),
          at(0, v + 1.02, 0.34),
          at(0, v + 1.02, -0.5),
          dir(q * 0.3, 1, 0),
          trav,
        );
      }

      tri(
        'trim',
        [-2.8, v, 0.12],
        [2.8, v, 0.12],
        [0, v + 0.85, 0.12],
        [0, 0, 1],
        tone(trav, 0.88),
      );
      lathe(
        0,
        -0.1,
        [
          [0.3, v + 0.95],
          [0.3, v + 1.1],
          [0.12, v + 1.2],
          [0.16, v + 1.3],
          [0.34, v + 1.5],
          [0.36, v + 1.68],
          [0.26, v + 1.86],
          [0.02, v + 1.95],
        ],
        marble,
      );
    }

    for (const q of [-1, 1]) {
      for (const s of [5.45, 3.75]) {
        box('trim', q * s - 0.28, q * s + 0.28, TOP, TOP + 0.5, -0.45, 0.11, trav);
        lathe(
          q * s,
          -0.17,
          [
            [0.13, TOP + 0.5],
            [0.1, TOP + 0.6],
            [0.27, TOP + 0.76],
            [0.33, TOP + 0.95],
            [0.27, TOP + 1.14],
            [0.1, TOP + 1.26],
            [0.02, TOP + 1.3],
          ],
          marble,
        );
      }

      quad(
        'wall',
        at(q * W, -0.6, 0.2),
        at(q * W, -0.6, -2.6),
        at(q * W, H + 1.2, -2.6),
        at(q * W, H + 1.2, 0.2),
        dir(q, 0, 0),
        wall,
        [0, 0, 0.5, 1.5],
      );
    }

    quad(
      'trim',
      at(-W, TOP, -0.6),
      at(W, TOP, -0.6),
      at(W, TOP - 0.2, -2.6),
      at(-W, TOP - 0.2, -2.6),
      dir(0, 1, 0),
      worn,
    );
    quad(
      'wall',
      at(-W, -0.6, -2.6),
      at(W, -0.6, -2.6),
      at(W, TOP - 0.2, -2.6),
      at(-W, TOP - 0.2, -2.6),
      dir(0, 0, -1),
      wall,
      [0, 0, 2, 1.6],
    );
    box('trim', -3.05, 3.05, TOP - 0.1, UP, -0.75, -0.7, trav, 'b');
    // the water: from a mask high in the middle niche into a bowl, over its edge into the basin;
    // two lions' heads below the side niches
    const mask = (s, v, o, z) => {
      lathe(
        s,
        o,
        [
          [0.02, v - z * 0.9],
          [z * 0.62, v - z * 0.72],
          [z, v - z * 0.1],
          [z * 0.94, v + z * 0.45],
          [z * 0.5, v + z * 0.9],
          [0.02, v + z],
        ],
        marble,
        12,
      );
      box(
        'trim',
        s - z * 0.3,
        s + z * 0.3,
        v - z * 0.55,
        v - z * 0.28,
        o + z * 0.6,
        o + z * 1.05,
        k.black,
      );
      for (const q of [-1, 1]) {
        box(
          'trim',
          s + q * z * 0.38 - z * 0.13,
          s + q * z * 0.38 + z * 0.13,
          v + z * 0.12,
          v + z * 0.3,
          o + z * 0.75,
          o + z * 0.93,
          k.black,
        );
      }

      box(
        'trim',
        s - z * 0.12,
        s + z * 0.12,
        v - z * 0.2,
        v + z * 0.3,
        o + z * 0.8,
        o + z * 1.14,
        marble,
      );
    };

    mask(0, 6.55, -DEEP + 0.12, 0.42);
    const bowl = V + 0.95;
    const BO = 0.15;
    lathe(
      0,
      BO,
      [
        [0.5, V],
        [0.5, V + 0.12],
        [0.22, V + 0.26],
        [0.2, V + 0.45],
        [0.5, V + 0.6],
        [0.98, V + 0.78],
        [1.22, bowl],
        [1.24, bowl + 0.05],
        [1.13, bowl + 0.05],
        [0.9, bowl - 0.1],
      ],
      marble,
      24,
    );
    for (const s of [-3.85, 3.85]) {
      mask(s, 2.35, 0.24, 0.36);
      lathe(
        s,
        -0.62,
        [
          [0.36, V],
          [0.3, V + 0.2],
          [0.17, V + 0.55],
          [0.2, V + 1],
          [0.24, V + 1.35],
          [0.1, V + 1.5],
          [0.13, V + 1.68],
          [0.02, V + 1.82],
        ],
        tone(marble, 0.85),
        12,
      );
    } // an old figure stands in each side niche

    const g = new T.Group();
    g.position.set(...at(0, 0, 0));
    g.rotation.y = Math.atan2(k.def.n[0], k.def.n[1]);
    k.add(g);
    const flat = (w, d, o, y) => new T.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(0, y, o);
    if (snow) {
      const ice = new T.MeshStandardMaterial({ color: '#c9d3d8', roughness: 0.35 });
      g.add(
        new T.Mesh(flat(E * 2 - 0.5, O1 - 0.4, (O1 + 0.02) / 2, level), ice),
        new T.Mesh(
          new T.CircleGeometry(1.12, 30).rotateX(-Math.PI / 2).translate(0, bowl, BO),
          ice,
        ),
      );
    } else {
      const fall = (s, o, v0, v1, push, r0, r1) =>
        Array.from({ length: 13 }, (_, i) => {
          const t = (Math.sqrt((v0 - v1) / 4.9) * i) / 12;
          return [s + push[0] * t, v0 - 4.9 * t * t, o + push[1] * t, r0 + ((r1 - r0) * i) / 12];
        });
      const jets = [fall(0, -0.62, 6.33, bowl + 0.02, [0, 1.05], 0.05, 0.09)];
      for (const s of [-3.85, 3.85]) {
        jets.push(fall(s, 0.62, 2.16, level, [0, 1.5], 0.035, 0.06));
      }

      for (let i = 0; i < 15; i++) {
        const a = 0.18 + ((Math.PI - 0.36) * i) / 14;
        jets.push(
          fall(
            Math.cos(a) * 1.22,
            BO + Math.sin(a) * 1.22,
            bowl + 0.05,
            level,
            [Math.cos(a) * 0.35, Math.sin(a) * 0.35],
            0.075,
            0.1,
          ),
        );
      }

      g.add(
        Water.pool(
          E,
          level,
          [1.45, 0, 30],
          dark,
          flat(E * 2 - 0.5, O1 - 0.4, (O1 + 0.02) / 2, level),
        ),
        Water.pool(
          1.12,
          0,
          [0.3, 0, 44],
          dark,
          new T.CircleGeometry(1.12, 30).rotateX(-Math.PI / 2).translate(0, bowl, BO),
        ),
        Water.streams(jets, dark),
      );
    }

    for (const s of [-1.95, 1.95]) {
      lantern(s, LOW + 1.5);
    }

    ivy(-5.6, F, 0.22, 1.2, 4.6, 60);
    ivy(5.7, F, 0.22, 0.8, 3, 34);
    pine(-3.9, -7.5, 17.5, 4.4, 0.7);
    pine(5.6, -9, 16, 3.8, -0.6);
    const m = green.mesh();
    if (m) {
      k.add(m);
    }
  }

  window.Sights = { convent, mostra };
})();
