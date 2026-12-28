// Buildings that give a place its face: a plain parish church with a bell tower, a small theatre, a
// state office, a bank and a palazzo. They stand in a gap left between ordinary houses ("landmarks"
// in the city data) and use the same materials as those. Positions are (s, v, o): metres along the
// front from its middle, up from the square, and out towards it.
(function () {
  'use strict';
  const T = THREE;
  const what = (n, c) => {
    c = new T.Color(c);
    if (n) {
      c.what = Surface.WHAT[n];
    }

    return c;
  };

  const tone = (c, m) => {
    const d = c.clone().multiplyScalar(m);
    d.what = c.what;
    return d;
  };

  // k: { city, dark, lit, materials }. Returns a group.
  function build(k, def) {
    const { city, dark, lit } = k;
    const [nx, nz] = def.n;
    const u = [nz, -nx];
    const W = def.w / 2;
    const sk = {};
    for (const m of ['wall', 'roof', 'trim', 'pane', 'glow']) {
      sk[m] = new Facade.Skin();
    }

    const level = def.level || [def.x, def.z];
    const y0 = city.ground(level[0] + nx * (def.step + 0.4), level[1] + nz * (def.step + 0.4));
    const at = (s, v, o) => [def.x + u[0] * s + nx * o, y0 + v, def.z + u[1] * s + nz * o];
    const dir = (s, v, o) => {
      const l = Math.hypot(s, v, o) || 1;
      return [(u[0] * s + nx * o) / l, v / l, (u[1] * s + nz * o) / l];
    };

    // Four corners in any order round the face; "n" says which way it looks.
    const quad = (m, a, b, c, d, n, col, uv = [0, 0, 1, 1]) => {
      const p = b.map((v, i) => v - a[i]);
      const q = c.map((v, i) => v - a[i]);
      const r = d.map((v, i) => v - a[i]);
      const x = (p, q) => [
        p[1] * q[2] - p[2] * q[1],
        p[2] * q[0] - p[0] * q[2],
        p[0] * q[1] - p[1] * q[0],
      ];
      const e = x(p, q);
      const f = x(q, r);
      const many = Array.isArray(n[0]);
      const g = many ? n[0].map((v, i) => v + n[2][i]) : n;
      (e[0] + f[0]) * g[0] + (e[1] + f[1]) * g[1] + (e[2] + f[2]) * g[2] >= 0
        ? sk[m].quad(a, b, c, d, n, col, uv)
        : sk[m].quad(b, a, d, c, many ? [n[1], n[0], n[3], n[2]] : n, col, [
            uv[2],
            uv[1],
            uv[0],
            uv[3],
          ]);
      if (m === 'wall') {
        const S = sk.wall;
        const up = Math.abs(g[1]) > 0.7;
        const along = Math.abs(g[0] * u[0] + g[2] * u[1]) > 0.6;
        for (let i = 0; i < 4; i++) {
          const P = S.p.length / 3 - 4 + i;
          const X = S.p[P * 3] - def.x;
          const Y = S.p[P * 3 + 1] - y0;
          const Z = S.p[P * 3 + 2] - def.z;
          const s = X * u[0] + Z * u[1];
          const o = X * nx + Z * nz;
          S.t[P * 2] = (along ? o : s) / 6;
          S.t[P * 2 + 1] = (up ? o : Y) / 6;
        }
      }
    }; // plaster runs on over every shape

    const face = (m, a, b, v0, v1, o, c) =>
      quad(
        m,
        at(a, v0, o),
        at(b, v0, o),
        at(b, v1, o),
        at(a, v1, o),
        dir(0, 0, 1),
        c,
        m === 'wall' ? [a / 6, v0 / 6, b / 6, v1 / 6] : undefined,
      );
    const box = (m, a, b, v0, v1, o0, o1, c, sides = 'fbtdlr') => {
      const uv = m === 'wall' ? [a / 6 + o0 / 6, v0 / 6, b / 6 + o1 / 6, v1 / 6] : undefined;
      const F = {
        f: [
          [a, v0, o1],
          [b, v0, o1],
          [b, v1, o1],
          [a, v1, o1],
          [0, 0, 1],
        ],
        b: [
          [a, v0, o0],
          [b, v0, o0],
          [b, v1, o0],
          [a, v1, o0],
          [0, 0, -1],
        ],
        t: [
          [a, v1, o0],
          [b, v1, o0],
          [b, v1, o1],
          [a, v1, o1],
          [0, 1, 0],
        ],
        d: [
          [a, v0, o0],
          [b, v0, o0],
          [b, v0, o1],
          [a, v0, o1],
          [0, -1, 0],
        ],
        l: [
          [a, v0, o0],
          [a, v0, o1],
          [a, v1, o1],
          [a, v1, o0],
          [-1, 0, 0],
        ],
        r: [
          [b, v0, o0],
          [b, v0, o1],
          [b, v1, o1],
          [b, v1, o0],
          [1, 0, 0],
        ],
      };
      for (const q of sides) {
        const [a1, b1, c1, d1, n] = F[q];
        quad(m, at(...a1), at(...b1), at(...c1), at(...d1), dir(...n), c, uv);
      }
    };

    const tri = (m, a, b, c, n, col, uv) =>
      quad(m, at(...a), at(...b), at(...c), at(...c), dir(...n), col, uv);
    // A moulding in three steps, growing outwards as it rises. "flush": cut off straight at the
    // left, against the next building.
    const cornice = (a, b, v, o, big, c, flush) =>
      [
        [0, 0.12, 0.35],
        [0.12, 0.3, 0.7],
        [0.3, 0.4, 1],
      ].forEach(([p, q, r]) =>
        box(
          'trim',
          flush ? a : a - big * r,
          b + big * r,
          v + p * big * 2.2,
          v + q * big * 2.2,
          o - 0.3,
          o + big * r,
          c,
        ),
      );
    const pilaster = (s, w, v0, v1, o, d, c) => {
      box('trim', s - w / 2 - 0.09, s + w / 2 + 0.09, v0, v0 + 0.42, o, o + d + 0.09, c, 'ftlr');
      box('trim', s - w / 2, s + w / 2, v0 + 0.42, v1 - 0.5, o, o + d, c, 'flr');
      box('trim', s - w / 2 - 0.06, s + w / 2 + 0.06, v1 - 0.5, v1 - 0.38, o, o + d + 0.05, c);
      box('trim', s - w / 2, s + w / 2, v1 - 0.38, v1 - 0.16, o, o + d, tone(c, 0.96), 'flr');
      box('trim', s - w / 2 - 0.13, s + w / 2 + 0.13, v1 - 0.16, v1, o, o + d + 0.12, c);
    };

    const N = 16;
    const ring = (c, v, r, a) => [c + Math.cos(a) * r, v + Math.sin(a) * r];
    // The wall around an opening with a round top: from a to b, from v0 up to v1. The arch is as
    // wide as the opening.
    const arched = (m, a, b, v0, v1, o, c, h, deep, back) => {
      const [p, q, foot, spring] = h;
      const mid = (p + q) / 2;
      const R = (q - p) / 2;
      face(m, a, p, v0, v1, o, c);
      face(m, q, b, v0, v1, o, c);
      if (foot > v0) {
        face(m, p, q, v0, foot, o, c);
      }

      for (let i = 0; i < N; i++) {
        const A = (Math.PI * i) / N;
        const B = (Math.PI * (i + 1)) / N;
        const [x0, y1] = ring(mid, spring, R, A);
        const [x1, y2] = ring(mid, spring, R, B);
        quad(
          m,
          at(x1, y2, o),
          at(x0, y1, o),
          at(x0, v1, o),
          at(x1, v1, o),
          dir(0, 0, 1),
          c,
          m === 'wall' ? [x1 / 6, y2 / 6, x0 / 6, v1 / 6] : undefined,
        );
        quad(
          m,
          at(x0, y1, o),
          at(x1, y2, o),
          at(x1, y2, o - deep),
          at(x0, y1, o - deep),
          dir(-Math.cos(A), -Math.sin(A), 0),
          tone(c, 0.8),
        );
        if (back) {
          quad(
            back[0],
            at(x0, y1, o - deep),
            at(x1, y2, o - deep),
            at(x1, spring, o - deep),
            at(x0, spring, o - deep),
            dir(0, 0, 1),
            back[1],
          );
        }
      }

      for (const [x, n] of [
        [p, 1],
        [q, -1],
      ]) {
        quad(
          m,
          at(x, foot, o),
          at(x, spring, o),
          at(x, spring, o - deep),
          at(x, foot, o - deep),
          dir(n, 0, 0),
          tone(c, 0.84),
        );
      }

      if (back) {
        face(back[0], p, q, foot, spring, o - deep, back[1]);
      }
    };

    const surround = (p, q, foot, spring, o, w, d, c) => {
      const mid = (p + q) / 2;
      const R = (q - p) / 2;
      box('trim', p - w, p, foot, spring, o, o + d, c, 'flr');
      box('trim', q, q + w, foot, spring, o, o + d, c, 'flr');
      for (let i = 0; i < N; i++) {
        const A = (Math.PI * i) / N;
        const B = (Math.PI * (i + 1)) / N;
        const g = (r, a, z) => at(...ring(mid, spring, r, a), z);
        quad(
          'trim',
          g(R, A, o + d),
          g(R + w, A, o + d),
          g(R + w, B, o + d),
          g(R, B, o + d),
          dir(0, 0, 1),
          c,
        );
        quad(
          'trim',
          g(R + w, A, o),
          g(R + w, B, o),
          g(R + w, B, o + d),
          g(R + w, A, o + d),
          dir(Math.cos(A), Math.sin(A), 0),
          c,
        );
      }
    };

    const door = (p, q, foot, top, o, c, n = 4) => {
      const mid = (p + q) / 2;
      face('trim', p, q, foot, top, o, tone(c, 0.6));
      for (const [a, b] of [
        [p + 0.03, mid - 0.02],
        [mid + 0.02, q - 0.03],
      ]) {
        box('trim', a, b, foot + 0.02, top - 0.03, o, o + 0.05, c, 'ftlr');
        for (let i = 0; i < n; i++) {
          const h = (top - foot - 0.1) / n;
          const v = foot + 0.05 + h * i;
          box(
            'trim',
            a + 0.12,
            b - 0.12,
            v + 0.07,
            v + h - 0.07,
            o + 0.05,
            o + 0.09,
            tone(c, 1.18),
            'ftdlr',
          );
        }

        box(
          'trim',
          a + 0.1,
          b - 0.1,
          foot + 0.05,
          foot + 0.25,
          o + 0.09,
          o + 0.1,
          what('metal', '#6f5a34'),
          'f',
        );
      }
    };

    const steps = (w, n, c) => {
      for (let i = 0; i < n; i++) {
        box(
          'trim',
          -w,
          w,
          i ? i * 0.15 - 0.02 : -0.6,
          (i + 1) * 0.15,
          -0.4,
          def.step * (1 - i / n),
          tone(c, 1 - i * 0.03),
          'ftlr',
        );
      }

      return n * 0.15;
    };

    const stone = what('stone', '#c3b594');
    const pale = what('stone', '#cfc3a6');
    const grey = what('stone', '#a89c84');
    const black = what(null, '#0d0b0a');
    const glassy = (on, c) => Object.assign(new T.Color(on ? 1 : 0, c, 0.4), { what: 3 });
    const soft = (top, foot = 0) => {
      for (const m of ['wall', 'trim', 'pane']) {
        sk[m].foot = y0 + foot;
        sk[m].top = y0 + top;
      }
    };

    const G = new T.Group();

    // Leaded glass, w by h metres with its middle at (s, v). From outside it is dark by day and
    // glows by night. "paint" draws on a canvas in metres.
    const leaded = (s, v, o, w, h, paint) => {
      const K = 240;
      const c = document.createElement('canvas');
      c.width = w * K;
      c.height = h * K;
      const g = c.getContext('2d');
      g.setTransform(K, 0, 0, K, (w * K) / 2, (h * K) / 2);
      g.lineJoin = 'round';
      paint(g);
      const map = new T.CanvasTexture(c);
      map.colorSpace = T.SRGBColorSpace;
      map.anisotropy = 8;
      const m = new T.Mesh(
        new T.PlaneGeometry(w, h),
        new T.MeshStandardMaterial({
          map,
          color: dark ? '#777' : '#a8a498',
          roughness: 0.22,
          metalness: 0.1,
          emissive: '#ffd9a0',
          emissiveMap: map,
          emissiveIntensity: dark ? 1.15 : 0.06,
        }),
      );
      m.position.set(...at(s, v, o));
      m.rotation.y = Math.atan2(nx, nz);
      G.add(m);
    };

    const LEAD = '#191613';
    const PALE = ['#93a07c', '#a8a878', '#b7a466', '#8d9a86', '#a39a72', '#9ea88c', '#b39a5c'];
    const DEEP = ['#8e2f24', '#2f4f78', '#a8752a', '#3f6a4c'];
    const pick = (l, i) => l[Math.abs(Math.floor(Math.sin(i * 12.9898) * 43758.5)) % l.length];
    // Small panes on the slant, each of a slightly different glass, side by side.
    const quarries = (g, w, h, seed) => {
      const a = 0.115;
      const b = 0.165;
      g.lineWidth = 0.013;
      g.strokeStyle = LEAD;
      for (let i = -Math.ceil(w / a) - 1; i <= w / a + 1; i++) {
        for (let j = -Math.ceil(h / b) - 1; j <= h / b + 1; j++) {
          if ((i + j) % 2) {
            continue;
          }

          const x = (i * a) / 2;
          const y = (j * b) / 2;
          g.beginPath();
          g.moveTo(x, y - b / 2);
          g.lineTo(x + a / 2, y);
          g.lineTo(x, y + b / 2);
          g.lineTo(x - a / 2, y);
          g.closePath();
          g.fillStyle = pick(PALE, i * 7.1 + j * 3.3 + seed);
          g.fill();
          g.stroke();
        }
      }
    };

    if (def.kind === 'church') {
      const plaster = what(null, '#c9ad7c');
      const side = what(null, '#b99a6c');
      const D = 24;
      const F = steps(W, 3, grey);
      const LOW = F + 7.3;
      const IN = 4.7;
      const HIGH = LOW + 4.6;
      const TOP = HIGH + 2.3;
      const EAVES = F + 9.4;
      const RIDGE = HIGH + 1.5;
      soft(TOP + 2);
      // A weathered saint: a robe in folds, a cloak over one shoulder, a hood and a book.
      const saint = (s, v, q) => {
        const fig = what('stone', '#cfc5ae');
        const o = -0.17;
        const M = 22;
        const P = [
          [0.25, 0],
          [0.235, 0.06],
          [0.2, 0.35],
          [0.18, 0.7],
          [0.185, 0.95],
          [0.215, 1.18],
          [0.2, 1.27],
          [0.155, 1.33],
          [0.128, 1.4],
          [0.124, 1.48],
          [0.122, 1.56],
          [0.104, 1.64],
          [0.06, 1.7],
          [0.012, 1.715],
        ];
        const f = (j, a) => {
          const [r, h] = P[j];
          const low = Math.max(0, 1 - h / 1.25);
          const big =
            r *
            (1 +
              low * 0.09 * Math.cos(a * 7 + h * 2.4) +
              (h < 1.3 ? 0.07 * Math.cos(a * 3 + h * 5 + q) : 0));
          return [
            s + Math.cos(a) * big + (h > 0.5 ? q * 0.018 : 0),
            v + h,
            o + Math.sin(a) * big * (h > 1.36 ? 1.05 : 0.78),
          ];
        };

        const n = (j, a) => {
          const A = f(j, a - 0.08);
          const B = f(j, a + 0.08);
          const C = f(Math.max(0, j - 1), a);
          const D = f(Math.min(P.length - 1, j + 1), a);
          const t = B.map((x, i) => x - A[i]);
          const w = D.map((x, i) => x - C[i]);
          return dir(
            -(t[1] * w[2] - t[2] * w[1]),
            -(t[2] * w[0] - t[0] * w[2]),
            -(t[0] * w[1] - t[1] * w[0]),
          );
        };

        for (let j = 0; j + 1 < P.length; j++) {
          for (let i = 0; i < M; i++) {
            const a = -0.6 + (i / M) * (Math.PI + 1.2);
            const b = -0.6 + ((i + 1) / M) * (Math.PI + 1.2);
            quad(
              'trim',
              at(...f(j, a)),
              at(...f(j, b)),
              at(...f(j + 1, b)),
              at(...f(j + 1, a)),
              [n(j, a), n(j, b), n(j + 1, b), n(j + 1, a)],
              fig,
            );
          }
        }

        box('trim', s - 0.3, s + 0.3, v, v + 0.05, -0.4, 0.06, stone);
        box(
          'trim',
          s - q * 0.02 - 0.09,
          s - q * 0.02 + 0.09,
          v + 0.86,
          v + 1.08,
          o + 0.15,
          o + 0.21,
          tone(fig, 0.9),
        );
        for (const [x0, y0, z0, x1, y1, z1] of [
          [-0.2, 1.16, 0.02, -0.21, 0.9, 0.1],
          [-0.21, 0.9, 0.1, -0.04, 0.9, 0.2],
          [0.2, 1.16, 0.02, 0.22, 0.92, 0.1],
          [0.22, 0.92, 0.1, 0.06, 1.0, 0.2],
        ]) {
          for (let i = 0; i < 7; i++) {
            const A = (i / 7) * 6.283;
            const B = ((i + 1) / 7) * 6.283;
            const l = Math.hypot(x1 - x0, y1 - y0, z1 - z0);
            const d = [(x1 - x0) / l, (y1 - y0) / l, (z1 - z0) / l];
            const e = Math.abs(d[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0];
            const k = e.reduce((t, x, i) => t + x * d[i], 0);
            const U = e.map((x, i) => x - k * d[i]);
            const L = Math.hypot(...U);
            const p = U.map((x) => x / L);
            const t = [
              d[1] * p[2] - d[2] * p[1],
              d[2] * p[0] - d[0] * p[2],
              d[0] * p[1] - d[1] * p[0],
            ];
            const g = (b, x, y, z, r) =>
              at(
                s + x + (p[0] * Math.cos(b) + t[0] * Math.sin(b)) * r,
                v + y + (p[1] * Math.cos(b) + t[1] * Math.sin(b)) * r,
                o + z + (p[2] * Math.cos(b) + t[2] * Math.sin(b)) * r,
              );
            const m = (b) => dir(...p.map((x, i) => x * Math.cos(b) + t[i] * Math.sin(b)));
            quad(
              'trim',
              g(A, x0, y0, z0, 0.058),
              g(B, x0, y0, z0, 0.058),
              g(B, x1, y1, z1, 0.046),
              g(A, x1, y1, z1, 0.046),
              [m(A), m(B), m(B), m(A)],
              fig,
            );
          }
        }
      };

      // the lower storey: a tall door between flat columns, and on either side a saint in a niche
      // under a window
      arched('wall', -4.5, 4.5, F, LOW, 0, plaster, [-1.05, 1.05, F, F + 3.35], 0.55, null);
      door(-1.05, 1.05, F, F + 3.3, -0.5, what('wood', '#4a3222'), 5);
      {
        const mid = 0;
        leaded(0, F + 3.875, -0.45, 2.1, 1.05, (g) => {
          quarries(g, 2.1, 1.05, 5);
        });
        box('trim', -1.05, 1.05, F + 3.28, F + 3.42, -0.55, -0.36, what('wood', '#4a3222'));
        for (const a of [0.6, 1.1, 1.57, 2.04, 2.54]) {
          const [x, y] = ring(0, F + 3.35, 1.02, a);
          quad(
            'trim',
            at(-0.03, F + 3.4, -0.4),
            at(0.03, F + 3.4, -0.4),
            at(x + 0.03, y, -0.4),
            at(x - 0.03, y, -0.4),
            dir(0, 0, 1),
            what('metal', '#26241f'),
          );
        }
      }

      surround(-1.05, 1.05, F, F + 3.35, 0, 0.3, 0.13, pale);
      for (const s of [-1.9, 1.9]) {
        pilaster(s, 0.42, F, F + 4.75, 0, 0.22, pale);
      }

      box('trim', -2.3, 2.3, F + 4.75, F + 5.05, 0, 0.3, stone);
      cornice(-2.3, 2.3, F + 5.05, 0.1, 0.26, pale);
      {
        const v = F + 5.6;
        const h = 1.05;
        for (const q of [-1, 1]) {
          quad(
            'trim',
            at(q * 2.6, v, 0.36),
            at(0, v + h, 0.36),
            at(0, v + h - 0.24, 0.36),
            at(q * 2.6, v - 0.0, 0.36),
            dir(0, 0, 1),
            pale,
          );
          quad(
            'trim',
            at(q * 2.6, v, 0),
            at(q * 2.6, v, 0.42),
            at(0, v + h, 0.42),
            at(0, v + h, 0),
            dir(q * 0.4, 1, 0),
            stone,
          );
        }

        tri(
          'wall',
          [-2.5, v, 0.12],
          [2.5, v, 0.12],
          [0, v + h - 0.1, 0.12],
          [0, 0, 1],
          tone(plaster, 0.92),
          [0, 0, 0.8, 0.2],
        );
      }

      for (const s of [-7.45, -4.15, 4.15, 7.45]) {
        pilaster(s, 0.72, F, LOW - 0.75, 0, 0.2, pale);
      }

      box('trim', -W, W, LOW - 0.75, LOW - 0.35, 0, 0.16, stone);
      cornice(-W, W, LOW - 0.35, 0.1, 0.3, pale);
      for (const q of [-1, 1]) {
        const s = q * 5.8;
        const a = q < 0 ? -W : 4.5;
        const b = q < 0 ? -4.5 : W;
        const v = F + 1.3;
        const up = v + 1.62;
        const foot = F + 4.3;
        const sp = F + 5.45;
        const R = 0.47;
        const half = F + 3.85;
        arched('wall', a, b, F, half, 0, plaster, [s - 0.44, s + 0.44, v, up], 0.42, [
          'wall',
          tone(plaster, 0.62),
        ]);
        surround(s - 0.44, s + 0.44, v, up, 0, 0.13, 0.06, pale);
        box('trim', s - 0.66, s + 0.66, v - 0.18, v, -0.42, 0.16, pale);
        saint(s, v, q);
        arched('wall', a, b, half, LOW, 0, plaster, [s - R, s + R, foot, sp], 0.34, null);
        surround(s - R, s + R, foot, sp, 0, 0.16, 0.08, pale);
        box('trim', s - R - 0.26, s + R + 0.26, foot - 0.14, foot, -0.34, 0.16, pale);
        box('trim', s - 0.09, s + 0.09, sp + R - 0.03, sp + R + 0.24, 0, 0.13, stone);
        const h = sp + R - foot;
        leaded(s, foot + h / 2, -0.27, R * 2, h, (g) => {
          quarries(g, R * 2, h, q * 3);
          // a border of deep colours all the way round, and a small roundel
          const y = h / 2 - (sp - foot);
          const run = [];
          const e = R - 0.045;
          for (let t = 0; t <= 6; t++) {
            run.push([-e, h / 2 - (t / 6) * (sp - foot)]);
          }

          for (let t = 1; t < 9; t++) {
            run.push([-Math.cos((Math.PI * t) / 9) * e, y - Math.sin((Math.PI * t) / 9) * e]);
          }

          for (let t = 6; t >= 0; t--) {
            run.push([e, h / 2 - (t / 6) * (sp - foot)]);
          }

          for (let i = 1; i < run.length; i++) {
            for (const [w, c] of [
              [0.115, LEAD],
              [0.085, pick(DEEP, i * 2.7 + q)],
            ]) {
              g.beginPath();
              g.moveTo(...run[i - 1]);
              g.lineTo(...run[i]);
              g.lineWidth = w;
              g.strokeStyle = c;
              g.stroke();
            }
          }

          g.strokeStyle = LEAD;
          for (const [x, z] of run) {
            g.beginPath();
            g.moveTo(x * 0.88, z);
            g.lineTo(x * 1.12, z);
            g.lineWidth = 0.016;
            g.stroke();
          }

          for (const [r, c] of [
            [0.215, LEAD],
            [0.198, DEEP[q < 0 ? 0 : 1]],
            [0.15, LEAD],
            [0.136, '#c9a24a'],
          ]) {
            g.beginPath();
            g.arc(0, y * 0.25, r, 0, 7);
            g.fillStyle = c;
            g.fill();
          }

          g.fillStyle = LEAD;
          g.fillRect(-0.014, y * 0.25 - 0.1, 0.028, 0.2);
          g.fillRect(-0.07, y * 0.25 - 0.05, 0.14, 0.028);
        });
        for (const y of [0.36, 0.74, 1.12]) {
          box(
            'trim',
            s - R,
            s + R,
            foot + y,
            foot + y + 0.022,
            -0.25,
            -0.225,
            what('metal', '#2a2722'),
            'ftd',
          );
        }
      }

      // the upper storey is narrower, with a round window, and a scroll on either side
      {
        const c = LOW + 2.2;
        const R = 1.05;
        const M = 28;
        for (let i = 0; i < M; i++) {
          const A = (Math.PI * 2 * i) / M;
          const B = (Math.PI * 2 * (i + 1)) / M;
          const e = (a) => {
            const x = Math.cos(a);
            const y = Math.sin(a);
            const t = Math.min(
              IN / Math.max(1e-6, Math.abs(x)),
              (y > 0 ? HIGH - c : c - LOW) / Math.max(1e-6, Math.abs(y)),
            );
            return [x * t, c + y * t];
          };

          const p = [Math.cos(A) * R, c + Math.sin(A) * R];
          const q = [Math.cos(B) * R, c + Math.sin(B) * R];
          const P = e(A);
          const Q = e(B);
          quad(
            'wall',
            at(...p, 0),
            at(...q, 0),
            at(...Q, 0),
            at(...P, 0),
            dir(0, 0, 1),
            plaster,
            [0.1, 0.1, 0.5, 0.5],
          );
          quad(
            'trim',
            at(...p, 0),
            at(...q, 0),
            at(...q, -0.45),
            at(...p, -0.45),
            dir(-Math.cos(A), -Math.sin(A), 0),
            tone(pale, 0.75),
          );
          const O = (r) => [
            [Math.cos(A) * r, c + Math.sin(A) * r],
            [Math.cos(B) * r, c + Math.sin(B) * r],
          ];
          const [i0, i1] = O(R);
          const [o0, o1] = O(R + 0.26);
          quad(
            'trim',
            at(...i0, 0.1),
            at(...i1, 0.1),
            at(...o1, 0.1),
            at(...o0, 0.1),
            dir(0, 0, 1),
            pale,
          );
          quad(
            'trim',
            at(...o0, 0),
            at(...o1, 0),
            at(...o1, 0.1),
            at(...o0, 0.1),
            dir(Math.cos(A), Math.sin(A), 0),
            pale,
          );
        }

        // a wheel of twelve slender stone spokes joined by small arches, and coloured glass behind
        // them
        const S = 12;
        const bar = (r0, a0, r1, a1, w) => {
          const P = [Math.cos(a0) * r0, c + Math.sin(a0) * r0];
          const Q = [Math.cos(a1) * r1, c + Math.sin(a1) * r1];
          const l = Math.hypot(Q[0] - P[0], Q[1] - P[1]);
          const n = [(-(Q[1] - P[1]) / l) * w, ((Q[0] - P[0]) / l) * w];
          const o0 = -0.36;
          const o1 = -0.2;
          const A = [P[0] + n[0], P[1] + n[1]];
          const B = [Q[0] + n[0], Q[1] + n[1]];
          const C = [Q[0] - n[0], Q[1] - n[1]];
          const D = [P[0] - n[0], P[1] - n[1]];
          quad('trim', at(...A, o1), at(...B, o1), at(...C, o1), at(...D, o1), dir(0, 0, 1), pale);
          quad(
            'trim',
            at(...A, o0),
            at(...B, o0),
            at(...B, o1),
            at(...A, o1),
            dir(n[0] / w, n[1] / w, 0),
            tone(pale, 0.86),
          );
          quad(
            'trim',
            at(...D, o0),
            at(...C, o0),
            at(...C, o1),
            at(...D, o1),
            dir(-n[0] / w, -n[1] / w, 0),
            tone(pale, 0.86),
          );
        };

        for (let i = 0; i < S; i++) {
          const a = (Math.PI * 2 * i) / S;
          const w = (Math.PI * 2) / S;
          bar(0.3, a, 0.8, a, 0.024);
          bar(0.76, a, 0.82, a, 0.042);
          for (let j = 0; j < 2; j++) {
            bar(0.265, a + (w * j) / 2, 0.265, a + (w * (j + 1)) / 2, 0.036);
          }

          const M = 8;
          const X = Math.cos(a + w / 2);
          const Y = Math.sin(a + w / 2);
          const top = (t) => {
            const z = 0.8 * Math.sin(w / 2) * Math.cos(t);
            const d = 0.8 * Math.cos(w / 2) + Math.sin(t) * 0.19;
            return [X * d - Y * z, Y * d + X * z];
          };

          for (let j = 0; j < M; j++) {
            const [x0, y0] = top((Math.PI * j) / M);
            const [x1, y1] = top((Math.PI * (j + 1)) / M);
            bar(
              Math.hypot(x0, y0),
              Math.atan2(y0, x0),
              Math.hypot(x1, y1),
              Math.atan2(y1, x1),
              0.021,
            );
          }
        }

        leaded(0, c, -0.4, R * 2, R * 2, (g) => {
          const wedge = (r0, r1, a0, a1, tone) => {
            g.beginPath();
            g.arc(0, 0, r1, a0, a1);
            g.arc(0, 0, r0, a1, a0, true);
            g.closePath();
            g.fillStyle = tone;
            g.fill();
            g.lineWidth = 0.016;
            g.strokeStyle = LEAD;
            g.stroke();
          };

          const w = (Math.PI * 2) / S;
          for (let i = 0; i < S; i++) {
            const a = i * w;
            wedge(0.92, 1.06, a, a + w / 2, DEEP[1]);
            wedge(0.92, 1.06, a + w / 2, a + w, DEEP[0]);
            wedge(0.74, 0.92, a, a + w, pick(PALE, i + 2));
            for (let j = 0; j < 2; j++) {
              wedge(
                0.52,
                0.74,
                a + (w * j) / 2,
                a + (w * (j + 1)) / 2,
                (i + j) % 2 ? '#b38a3a' : pick(PALE, i * 3 + j),
              );
              wedge(
                0.27,
                0.52,
                a + (w * j) / 2,
                a + (w * (j + 1)) / 2,
                i % 2 ? DEEP[1] : pick(DEEP.slice(2), i),
              );
            }
          }

          g.beginPath();
          g.arc(0, 0, 0.25, 0, 7);
          g.fillStyle = '#c9a24a';
          g.fill();
          g.lineWidth = 0.03;
          g.stroke();
          g.fillStyle = LEAD;
          g.fillRect(-0.018, -0.15, 0.036, 0.3);
          g.fillRect(-0.1, -0.07, 0.2, 0.036);
        });
      }

      for (const s of [-IN + 0.4, -2.2, 2.2, IN - 0.4]) {
        pilaster(s, 0.56, LOW + 0.3, HIGH - 0.5, 0, 0.16, pale);
      }

      box('trim', -IN, IN, HIGH - 0.5, HIGH - 0.1, 0, 0.14, stone);
      cornice(-IN, IN, HIGH - 0.1, 0.08, 0.28, pale);
      for (const q of [-1, 1]) {
        const at2 = (i) => {
          const t = i / 10;
          const a = (t * Math.PI) / 2;
          return [
            q * (IN + (W - IN - 0.2) * (1 - Math.cos(a)) ** 0.8 * 1),
            LOW + 0.3 + 3.6 * (1 - Math.sin(a)),
          ];
        };

        for (let i = 0; i < 10; i++) {
          const [x0, a] = at2(i);
          const [x1, b] = at2(i + 1);
          quad(
            'wall',
            at(x0, LOW, -0.02),
            at(x1, LOW, -0.02),
            at(x1, b, -0.02),
            at(x0, a, -0.02),
            dir(0, 0, 1),
            plaster,
            [0.1, 0, 0.2, 0.3],
          );
          quad(
            'trim',
            at(x0, a, -0.5),
            at(x1, b, -0.5),
            at(x1, b, 0.16),
            at(x0, a, 0.16),
            dir(q * 0.6, 0.8, 0),
            pale,
          );
          quad(
            'trim',
            at(x0, a, 0.16),
            at(x1, b, 0.16),
            at(x1, b - 0.2, 0.16),
            at(x0, a - 0.2, 0.16),
            dir(0, 0, 1),
            pale,
          );
        }
      }

      {
        const v = HIGH + 0.5;
        const X = IN + 0.3;
        face('wall', -X + 0.3, X - 0.3, HIGH, v, -0.02, plaster);
        tri(
          'wall',
          [-X + 0.3, v, -0.02],
          [X - 0.3, v, -0.02],
          [0, TOP + 0.15, -0.02],
          [0, 0, 1],
          plaster,
          [0, 0, 0.9, 0.4],
        );
        for (const q of [-1, 1]) {
          quad(
            'trim',
            at(q * X, v, 0.3),
            at(0, TOP + 0.3, 0.3),
            at(0, TOP - 0.08, 0.3),
            at(q * (X - 0.9), v, 0.3),
            dir(0, 0, 1),
            pale,
          );
          quad(
            'trim',
            at(q * (X + 0.05), v, -0.5),
            at(q * (X + 0.05), v, 0.36),
            at(0, TOP + 0.34, 0.36),
            at(0, TOP + 0.34, -0.5),
            dir(q * 0.45, 1, 0),
            stone,
          );
        }

        const iron = what('metal', '#2a2722');
        box('trim', -0.2, 0.2, TOP + 0.2, TOP + 0.65, -0.25, 0.15, stone);
        box('trim', -0.035, 0.035, TOP + 0.6, TOP + 2, -0.09, -0.02, iron);
        box('trim', -0.36, 0.36, TOP + 1.45, TOP + 1.52, -0.09, -0.02, iron);
      }

      // the body of the church behind, under a tiled roof
      for (const q of [-1, 1]) {
        quad(
          'wall',
          at(q * W, -0.6, 0),
          at(q * W, -0.6, -D),
          at(q * W, EAVES, -D),
          at(q * W, EAVES, 0),
          dir(q, 0, 0),
          side,
          [0, 0, D / 6, 1.7],
        );
        quad(
          'roof',
          at(q * (W + 0.4), EAVES - 0.1, -0.4),
          at(q * (W + 0.4), EAVES - 0.1, -D),
          at(0, RIDGE, -D),
          at(0, RIDGE, -0.4),
          dir(q * 0.5, 0.85, 0),
          what(null, '#ffffff'),
          [0, 0, D / 3.6, 2.4],
        );
      }

      face('wall', -W, W, LOW - 0.3, EAVES, -0.6, side);
      tri(
        'wall',
        [-W, EAVES, -0.6],
        [W, EAVES, -0.6],
        [0, RIDGE, -0.6],
        [0, 0, 1],
        side,
        [0, 0, 2, 0.6],
      );
      tri(
        'wall',
        [-W, EAVES, -D],
        [W, EAVES, -D],
        [0, RIDGE, -D],
        [0, 0, -1],
        side,
        [0, 0, 2, 0.6],
      );
      // the bell tower: plain below, an open belfry on top
      const X = W - 2.35;
      const O = -5.4;
      const R = 2.1;
      const H0 = F + 16.2;
      const H1 = H0 + 4.6;
      soft(H1 + 6, 6);
      const four = (f) => {
        for (let i = 0; i < 4; i++) {
          f(
            (s, v, o) => {
              const a = (i * Math.PI) / 2;
              const c = Math.round(Math.cos(a));
              const n = Math.round(Math.sin(a));
              return at(X + s * c + o * n, v, O - s * n + o * c);
            },
            (s, v, o) => {
              const a = (i * Math.PI) / 2;
              const c = Math.round(Math.cos(a));
              const n = Math.round(Math.sin(a));
              return dir(s * c + o * n, v, -s * n + o * c);
            },
          );
        }
      };

      four((P, V) => {
        const Z = V(0, 0, 1);
        const flat = (a, b, v0, v1, o, c, m = 'wall') =>
          quad(
            m,
            P(a, v0, o),
            P(b, v0, o),
            P(b, v1, o),
            P(a, v1, o),
            Z,
            c,
            m === 'wall' ? [a / 6, v0 / 6, b / 6, v1 / 6] : undefined,
          );
        flat(-R, R, 5, H0, R, plaster);
        for (const q of [-1, 1]) {
          flat(
            q * R - (q > 0 ? 0.5 : 0),
            q * R + (q < 0 ? 0.5 : 0),
            5,
            H0,
            R + 0.06,
            stone,
            'trim',
          );
        }

        for (const v of [H0 - 6, H0, H1]) {
          for (const [a, b, w] of [
            [0, 0.16, 0.12],
            [0.16, 0.36, 0.3],
          ]) {
            quad(
              'trim',
              P(-R - w, v + a, R + w),
              P(R + w, v + a, R + w),
              P(R + w, v + b, R + w),
              P(-R - w, v + b, R + w),
              Z,
              pale,
            );
            quad(
              'trim',
              P(-R - w, v + b, R + w),
              P(R + w, v + b, R + w),
              P(R, v + b, R - 0.2),
              P(-R, v + b, R - 0.2),
              V(0, 1, 0),
              pale,
            );
            quad(
              'trim',
              P(-R - w, v + a, R + w),
              P(R + w, v + a, R + w),
              P(R, v + a, R),
              P(-R, v + a, R),
              V(0, -1, 0),
              tone(pale, 0.8),
            );
          }
        }

        const a = 0.85;
        const foot = H0 + 0.9;
        const sp = H1 - 1.5;
        flat(-R, -a, H0, H1, R, plaster);
        flat(a, R, H0, H1, R, plaster);
        flat(-a, a, H0, foot, R, plaster);
        quad(
          'trim',
          P(-a, foot, R),
          P(a, foot, R),
          P(a, foot, R - 0.5),
          P(-a, foot, R - 0.5),
          V(0, 1, 0),
          pale,
        );
        for (const q of [-1, 1]) {
          quad(
            'wall',
            P(q * a, foot, R),
            P(q * a, sp, R),
            P(q * a, sp, R - 0.5),
            P(q * a, foot, R - 0.5),
            V(-q, 0, 0),
            side,
          );
        }

        for (let i = 0; i < N; i++) {
          const A = (Math.PI * i) / N;
          const B = (Math.PI * (i + 1)) / N;
          const [x0, h0] = ring(0, sp, a, A);
          const [x1, h1] = ring(0, sp, a, B);
          const G0 = [ring(0, sp, a + 0.2, A), ring(0, sp, a + 0.2, B)];
          quad('wall', P(x1, h1, R), P(x0, h0, R), P(x0, H1, R), P(x1, H1, R), Z, plaster, [
            x1 / 6,
            h1 / 6,
            x0 / 6,
            H1 / 6,
          ]);
          quad(
            'wall',
            P(x0, h0, R),
            P(x1, h1, R),
            P(x1, h1, R - 0.5),
            P(x0, h0, R - 0.5),
            V(-Math.cos(A), -Math.sin(A), 0),
            side,
          );
          quad(
            'trim',
            P(x0, h0, R + 0.06),
            P(x1, h1, R + 0.06),
            P(...G0[1], R + 0.06),
            P(...G0[0], R + 0.06),
            Z,
            pale,
          );
        }

        quad(
          'roof',
          P(-R - 0.4, H1 + 0.36, R + 0.4),
          P(R + 0.4, H1 + 0.36, R + 0.4),
          P(0, H1 + 3.4, 0),
          P(0, H1 + 3.4, 0),
          V(0, 0.6, 0.8),
          what(null, '#f4ece4'),
          [0, 0, 1.2, 1],
        );
      });
      box(
        'trim',
        X - R + 0.1,
        X + R - 0.1,
        H0 + 0.4,
        H0 + 0.5,
        O - R + 0.1,
        O + R - 0.1,
        tone(side, 0.5),
        't',
      );
      box(
        'trim',
        X - R + 0.1,
        X + R - 0.1,
        H1 + 0.1,
        H1 + 0.2,
        O - R + 0.1,
        O + R - 0.1,
        tone(side, 0.4),
        'd',
      );
      box('trim', X - 1.6, X + 1.6, H1 - 1, H1 - 0.8, O - 0.1, O + 0.1, what('wood', '#4a3626'));
      {
        const main = sk.trim;
        const own = (sk.trim = new Facade.Skin());
        own.foot = main.foot;
        own.top = main.top;
        const bronze = what('metal', '#6d5a34');
        const P = [
          [0.12, 1.15],
          [0.26, 1.05],
          [0.34, 0.7],
          [0.42, 0.3],
          [0.58, 0],
        ];
        for (let j = 0; j < 4; j++) {
          for (let i = 0; i < 14; i++) {
            const a = (i / 14) * 6.283;
            const b = ((i + 1) / 14) * 6.283;
            const f = ([r, v], q) => at(X + Math.cos(q) * r, H1 - 2.15 + v, O + Math.sin(q) * r);
            quad(
              'trim',
              f(P[j], a),
              f(P[j], b),
              f(P[j + 1], b),
              f(P[j + 1], a),
              dir(Math.cos(a), 0.2, Math.sin(a)),
              bronze,
            );
          }
        }

        // The bell hangs from its beam and swings, see bells.js. It is built in a mesh of its own,
        // around the beam.
        const sway = new T.Group();
        const m = new T.Mesh(own.mesh(k.materials.trim).geometry, k.materials.trim);
        const p = at(X, H1 - 0.9, O);
        m.position.set(-p[0], -p[1], -p[2]);
        m.castShadow = true;
        sway.add(m);
        sway.name = 'bell';
        sway.position.set(...p);
        sway.userData.axis = new T.Vector3(u[0], 0, u[1]);
        G.add(sway);
        sk.trim = main;
      }

      {
        const iron = what('metal', '#2a2722');
        box('trim', X - 0.03, X + 0.03, H1 + 3.2, H1 + 4.9, O - 0.03, O + 0.03, iron);
        box('trim', X - 0.3, X + 0.3, H1 + 4.2, H1 + 4.26, O - 0.03, O + 0.03, iron);
      }

      for (const s of [-3.1, 3.1]) {
        lantern(s, F + 3.3);
      }
    } else if (def.kind === 'office') {
      // A state office of the thirties: travertine, square pillars two floors high, windows in
      // strict rows, and hardly an ornament.
      const wall = what(null, '#b9835a');
      const trav = what('stone', '#cdbf9f');
      const dull = what('stone', '#b3a586');
      const wood = what('wood', '#3f2a1e');
      const iron = what('metal', '#2b2a27');
      const D = 13;
      const F = steps(W, 3, grey);
      const LOW = F + 6.9;
      const TOP = LOW + 7.4;
      const P = 5.1;
      const DEEP = 2.2;
      soft(TOP + 1.5);
      for (const q of [-1, 1]) {
        // the wings: stone below, brick-red plaster above
        const [a, b] = q < 0 ? [-W, -P] : [P, W];
        const mid = (a + b) / 2;
        face('trim', a, b, F - 0.2, F + 1.1, 0.06, dull);
        box('trim', a, b, F + 1.1, F + 1.18, 0, 0.06, trav, 'ft');
        const win = (c, v, h, floor) => {
          const x = 0.62;
          box('trim', c - x - 0.16, c + x + 0.16, v - 0.14, v, 0, 0.14, trav);
          box('trim', c - x - 0.14, c - x, v, v + h + 0.14, 0, 0.07, trav, 'flrt');
          box('trim', c + x, c + x + 0.14, v, v + h + 0.14, 0, 0.07, trav, 'flrt');
          box('trim', c - x, c + x, v + h, v + h + 0.14, 0, 0.07, trav, 'fdt');
          face('pane', c - x, c + x, v, v + h, 0.012, glassy(dark && floor === 1 && c < 0, 0.5));
          for (const s of [c - x + 0.04, c, c + x - 0.04]) {
            box('trim', s - 0.035, s + 0.035, v, v + h, 0.012, 0.06, wood, 'flr');
          }

          box('trim', c - x, c + x, v + h * 0.62, v + h * 0.62 + 0.06, 0.012, 0.06, wood, 'ftd');
          if (!floor) {
            for (let i = 1; i < 9; i++) {
              box(
                'trim',
                c - x + (i * x * 2) / 9 - 0.012,
                c - x + (i * x * 2) / 9 + 0.012,
                v,
                v + h,
                0.1,
                0.125,
                iron,
                'flr',
              );
            }

            for (const y of [v + 0.25, v + h * 0.5, v + h - 0.25]) {
              box('trim', c - x, c + x, y, y + 0.035, 0.095, 0.13, iron, 'ftd');
            }
          }
        };

        face('trim', a, b, F + 1.18, LOW, 0, trav);
        for (const c of [mid - 1.2, mid + 1.2]) {
          win(c, F + 1.75, 1.75, 0);
          win(c, F + 4.55, 1.5, 0.5);
        }
      }

      // the hall of pillars, a storey and a half deep in shadow, with the way in at the back
      {
        const inner = tone(trav, 0.5);
        const beam = LOW - 1.15;
        box('trim', -P, P, beam, LOW, -DEEP, 0, trav, 'f');
        quad(
          'trim',
          at(-P, beam, 0),
          at(P, beam, 0),
          at(P, beam, -DEEP),
          at(-P, beam, -DEEP),
          dir(0, -1, 0),
          tone(trav, 0.42),
        );
        face('trim', -P, P, F, beam, -DEEP, inner);
        quad(
          'trim',
          at(-P, F, 0),
          at(P, F, 0),
          at(P, F, -DEEP),
          at(-P, F, -DEEP),
          dir(0, 1, 0),
          tone(grey, 0.66),
        );
        for (const q of [-1, 1]) {
          quad(
            'trim',
            at(q * P, F, 0),
            at(q * P, F, -DEEP),
            at(q * P, beam, -DEEP),
            at(q * P, beam, 0),
            dir(-q, 0, 0),
            inner,
          );
        }

        for (const s of [-P + 0.3, -1.75, 1.75, P - 0.3]) {
          box('trim', s - 0.36, s + 0.36, F, beam, -0.72, 0.04, trav, 'flrb');
          box('trim', s - 0.41, s + 0.41, F, F + 0.22, -0.77, 0.09, dull, 'flrbt');
        }

        for (const c of [-3.35, 0, 3.35]) {
          box('trim', c - 0.98, c + 0.98, F, F + 3.3, -DEEP, -DEEP + 0.1, tone(dull, 0.62), 'flrt');
          door(c - 0.8, c + 0.8, F, F + 3.1, -DEEP + 0.08, wood, 4);
          box(
            'trim',
            c - 0.7,
            c + 0.7,
            F + 3.75,
            F + 4.85,
            -DEEP,
            -DEEP + 0.05,
            tone(dull, 0.62),
            'flrtd',
          );
          face('pane', c - 0.62, c + 0.62, F + 3.83, F + 4.77, -DEEP + 0.055, glassy(dark, 0.7));
        }

        if (dark) {
          for (const c of [-3.35, 0, 3.35]) {
            box(
              'glow',
              c - 0.12,
              c + 0.12,
              beam - 0.75,
              beam - 0.45,
              -1.35,
              -1.1,
              new T.Color('#ffcf85'),
            );
            lit.push({
              p: at(c, beam - 0.6, -1.2),
              wall: at(c, beam - 0.6, -DEEP),
              n: dir(0, 0, 1),
            });
          }
        }
      }

      // three rows of windows between flat stone strips
      face('wall', -W, W, LOW, TOP, 0, wall);
      box('trim', -W, W, LOW - 0.02, LOW + 0.28, 0, 0.16, trav);
      {
        const seven = [-8, -5.35, -2.7, 0, 2.7, 5.35, 8].map((x) => (x * W) / 9.6);
        const x = 0.6;
        for (const [v, h] of [
          [LOW + 0.95, 2.15],
          [LOW + 4.25, 1.95],
        ]) {
          for (const c of seven) {
            box('trim', c - x - 0.2, c + x + 0.2, v - 0.2, v, 0, 0.15, trav);
            for (const q of [-1, 1]) {
              box(
                'trim',
                Math.min(c + q * x, c + q * (x + 0.18)),
                Math.max(c + q * x, c + q * (x + 0.18)),
                v,
                v + h,
                0,
                0.08,
                trav,
                'flr',
              );
            }

            box('trim', c - x - 0.18, c + x + 0.18, v + h, v + h + 0.2, 0, 0.1, trav);
            face(
              'pane',
              c - x,
              c + x,
              v,
              v + h,
              0.012,
              glassy(dark && (Math.round(c * 3) + Math.round(v)) % 5 === 0, 0.55),
            );
            for (const s of [c - x + 0.04, c, c + x - 0.04]) {
              box('trim', s - 0.035, s + 0.035, v, v + h, 0.012, 0.06, wood, 'flr');
            }

            for (const y of [v, v + h * 0.33, v + h * 0.66, v + h - 0.06]) {
              box('trim', c - x, c + x, y, y + 0.05, 0.012, 0.055, wood, 'ftd');
            }

            const down = [0.0, 0.35, 0.7, 0.15, 0.5][Math.abs(Math.round(c * 7 + v * 3)) % 5];
            if (down) {
              face(
                'trim',
                c - x + 0.02,
                c + x - 0.02,
                v + h * (1 - down),
                v + h,
                0.075,
                what('louver', '#6d6a4e'),
              );
            }
          }
        }
      }

      box('trim', -W, W, TOP - 0.55, TOP - 0.3, 0, 0.07, trav);
      box('trim', -W - 0.05, W + 0.05, TOP, TOP + 0.22, -0.5, 0.5, trav);
      box('trim', -W, W, TOP + 0.22, TOP + 1, -0.35, 0.02, trav, 'fbt');
      quad(
        'wall',
        at(-W, 0, -D),
        at(W, 0, -D),
        at(W, TOP + 0.9, -D),
        at(-W, TOP + 0.9, -D),
        dir(0, 0, -1),
        wall,
        [0, 0, 2.8, 2],
      );
      for (const [a, b, o0, o1] of [
        [-W, W, -D, -D + 0.3],
        [-W, -W + 0.3, -D, -0.3],
        [W - 0.3, W, -D, -0.3],
      ]) {
        box('trim', a, b, TOP + 0.4, TOP + 1, o0, o1, trav);
      }

      quad(
        'trim',
        at(-W, TOP + 0.5, -0.3),
        at(W, TOP + 0.5, -0.3),
        at(W, TOP + 0.5, -D),
        at(-W, TOP + 0.5, -D),
        dir(0, 1, 0),
        tone(dull, 0.7),
      );
      for (const q of [-1, 1]) {
        quad(
          'wall',
          at(q * W, -0.6, 0),
          at(q * W, -0.6, -D),
          at(q * W, TOP + 0.9, -D),
          at(q * W, TOP + 0.9, 0),
          dir(q, 0, 0),
          wall,
          [0, 0, 2.2, 2.4],
        );
      }

      // closes the joint with the house round the corner
      box('trim', -W - 0.16, -W, -0.6, TOP, -0.4, -0.02, dull, 'f');
      // pipes for the rain at both ends, a post box and a board with notices beside the pillars
      for (const q of [-1, 1]) {
        box(
          'trim',
          q * (W - 0.1) - 0.05,
          q * (W - 0.1) + 0.05,
          F,
          TOP - 0.3,
          0.01,
          0.12,
          what('metal', '#6a5a46'),
          'flr',
        );
      }

      {
        const red = what('metal', '#8f2f26');
        const m = (P + W) / 2;
        box('trim', m - 0.25, m + 0.25, F + 0.95, F + 1.75, 0.06, 0.34, red);
        box('trim', m - 0.19, m + 0.19, F + 1.53, F + 1.57, 0.34, 0.345, black);
        box('trim', m - 0.28, m + 0.28, F + 1.75, F + 1.81, 0.06, 0.38, red);
        box('trim', -m - 0.4, -m + 0.4, F + 1.4, F + 2.5, 0.0, 0.06, wood);
        for (const [s, v, w, h, c] of [
          [-m - 0.17, F + 2.16, 0.3, 0.42, '#e3dcc6'],
          [-m + 0.18, F + 2.2, 0.24, 0.34, '#d9cfb0'],
          [-m - 0.02, F + 1.68, 0.36, 0.3, '#e6e0cf'],
        ]) {
          face('trim', s - w / 2, s + w / 2, v - h / 2, v + h / 2, 0.065, what('paper', c));
        }
      }

      name('INTENDENZA DI FINANZA', 9.2, 0.62, 0, LOW - 0.57, 0.012, {
        back: '#cdbf9f',
        cut: true,
      });
    } else if (def.kind === 'bank') {
      // A bank of the last century: heavy blocks below, bars on every window, bronze letters above.
      const wall = what(null, '#cdb387');
      const block = what('stone', '#b5a687');
      const bronze = what('metal', '#6a5432');
      const iron = what('metal', '#25241f');
      const wood = what('wood', '#3c2a1f');
      const D = 13;
      const F = steps(W, 3, grey);
      const LOW = F + 5;
      const H = LOW + 6.1;
      soft(H + 2);
      const holes = [-5.2, -2.75, 0, 2.75, 5.2].map((x) => (x * W) / 7.5);
      const half = (i) => (i === 2 ? 1.05 : 0.62);
      const spring = F + 3;
      {
        let from = -W;
        holes.forEach((c, i) => {
          const h = half(i);
          const to = i === 4 ? W : (c + holes[i + 1]) / 2;
          const foot = i === 2 ? F : F + 1.35;
          arched('trim', from, to, F, LOW, 0.1, block, [c - h, c + h, foot, spring], 0.5, null);
          from = to;
          const o = -0.36;
          for (let j = 0; j < N; j++) {
            tri(
              'pane',
              [c, spring, o],
              [...ring(c, spring, h, (Math.PI * j) / N), o],
              [...ring(c, spring, h, (Math.PI * (j + 1)) / N), o],
              [0, 0, 1],
              glassy(dark && i === 2, 0.8),
            );
          }

          if (i === 2) {
            door(c - h, c + h, F, spring, o, bronze, 5);
            box('trim', c - h, c + h, spring - 0.05, spring + 0.1, o, o + 0.14, bronze);
          } else {
            face('pane', c - h, c + h, foot, spring, o, glassy(false, 0.8));
            box('trim', c - h - 0.1, c + h + 0.1, foot - 0.16, foot, 0, 0.2, pale);
            for (let k = 1; k < 8; k++) {
              const x = c - h + (k * h) / 4;
              const top = spring + Math.sqrt(Math.max(0, h * h - (x - c) ** 2));
              box('trim', x - 0.014, x + 0.014, foot, top, -0.06, -0.03, iron, 'flr');
            }

            for (const y of [foot + 0.3, foot + 0.95, spring - 0.1]) {
              box('trim', c - h, c + h, y, y + 0.04, -0.07, -0.02, iron, 'ftd');
            }
          }

          for (let k = 0; k < 9; k++) {
            const A = (Math.PI * k) / 9 + 0.02;
            const B = (Math.PI * (k + 1)) / 9 - 0.02;
            const w = k === 4 ? 0.52 : 0.36;
            const g = (r, a, z) => at(...ring(c, spring, r, a), z);
            const d = k === 4 ? 0.22 : 0.15;
            quad(
              'trim',
              g(h, A, d),
              g(h + w, A, d),
              g(h + w, B, d),
              g(h, B, d),
              dir(0, 0, 1),
              tone(block, 0.94 + (0.1 * ((k * 7) % 3)) / 3),
            );
          }
        });
      } // wedges round each arch

      {
        const cut = (a, b, v) =>
          box('trim', a, b, v, v + 0.035, 0.1, 0.104, tone(block, 0.45), 'f');
        for (let r = 0, v = F + 0.5; v < LOW - 0.4; v += 0.5, r++) {
          const gaps = holes
            .map((c, i) => [c - half(i) - 0.4, c + half(i) + 0.4])
            .filter((g, i) => v < spring + half(i) + 0.3 && (i === 2 || v > F + 1.1));
          let a = -W;
          for (const g of gaps) {
            cut(a, g[0], v);
            a = g[1];
          }

          cut(a, W, v);
          for (let x = -W + (r % 2 ? 0.55 : 1.1); x < W; x += 1.1) {
            if (!gaps.some((g) => x > g[0] && x < g[1])) {
              box(
                'trim',
                x - 0.015,
                x + 0.015,
                v + 0.035,
                Math.min(LOW - 0.35, v + 0.5),
                0.1,
                0.104,
                tone(block, 0.5),
                'f',
              );
            }
          }
        }
      }

      for (const q of [-1, 1]) {
        quad(
          'trim',
          at(q * W, F - 0.5, -0.6),
          at(q * W, F - 0.5, 0.1),
          at(q * W, LOW, 0.1),
          at(q * W, LOW, -0.6),
          dir(q, 0, 0),
          block,
        );
      } // the blocks stand out from the wall, so their ends show

      cornice(-W, W, LOW - 0.32, 0.1, 0.24, pale, true);
      const V = LOW + 0.95;
      const HH = 2.5;
      face('wall', -W, W, LOW, H, 0, wall);
      for (const [i, c] of holes.entries()) {
        const a = c - 0.58;
        const b = c + 0.58;
        face('pane', a, b, V, V + HH, 0.014, glassy(dark && i === 3, 0.6));
        for (const x of [a + 0.04, c, b - 0.04]) {
          box('trim', x - 0.035, x + 0.035, V, V + HH, 0.014, 0.06, pale, 'flr');
        }

        for (const v of [V, V + 0.85, V + 1.7, V + HH - 0.06]) {
          box('trim', a, b, v, v + 0.05, 0.014, 0.055, pale, 'ftd');
        }

        for (const [p, q] of [
          [a - 0.18, a],
          [b, b + 0.18],
        ]) {
          box('trim', p, q, V - 0.02, V + HH + 0.16, 0, 0.1, pale);
        }

        box('trim', a - 0.18, b + 0.18, V + HH, V + HH + 0.2, 0, 0.12, pale);
        box('trim', a - 0.28, b + 0.28, V - 0.2, V - 0.02, 0, 0.2, pale);
        const v = V + HH + 0.24;
        if (i % 2) {
          box('trim', a - 0.3, b + 0.3, v, v + 0.1, 0, 0.24, pale);
        } else {
          tri(
            'trim',
            [a - 0.3, v, 0.16],
            [b + 0.3, v, 0.16],
            [c, v + 0.46, 0.16],
            [0, 0, 1],
            tone(pale, 0.9),
          );
          for (const q of [-1, 1]) {
            quad(
              'trim',
              at(c + q * 0.9, v, 0),
              at(c + q * 0.9, v, 0.26),
              at(c, v + 0.52, 0.26),
              at(c, v + 0.52, 0),
              dir(q * 0.5, 1, 0),
              pale,
            );
          }

          box('trim', a - 0.32, b + 0.32, v - 0.02, v + 0.07, 0, 0.26, pale);
        }
      }

      for (const s of [-W + 0.35, W - 0.35]) {
        pilaster(s, 0.5, LOW + 0.3, H - 1.15, 0, 0.16, pale);
      }

      box('trim', -W, W, H - 1.15, H - 0.35, 0, 0.12, pale);
      cornice(-W, W, H - 0.35, 0.12, 0.36, pale, true);
      box('trim', -W, W, H - 0.1, H + 0.43, -0.62, 0.02, tone(pale, 0.94), 'fbt');
      box('trim', -W, W, H + 0.42, H + 0.56, -0.32, 0.06, pale);
      quad(
        'wall',
        at(-W, 0, -D),
        at(W, 0, -D),
        at(W, H + 0.5, -D),
        at(-W, H + 0.5, -D),
        dir(0, 0, -1),
        wall,
        [0, 0, 2.8, 2],
      );
      box('trim', -W, W, H + 1.2, H + 1.34, -0.34, 0.08, pale);
      for (let x = -W + 0.4; x < W; x += 0.32) {
        const post = Math.abs(((x + W - 0.4) / 0.32) % 8) < 0.01;
        box(
          'trim',
          x - (post ? 0.15 : 0.06),
          x + (post ? 0.15 : 0.06),
          H + 0.56,
          H + 1.2,
          -0.24,
          -0.02,
          tone(pale, post ? 1 : 0.92),
          'flr',
        );
      }

      quad(
        'roof',
        at(-W, H + 0.5, -0.6),
        at(W, H + 0.5, -0.6),
        at(W, H + 2.4, -D / 2),
        at(-W, H + 2.4, -D / 2),
        dir(0, 0.9, 0.4),
        what(null, '#ffffff'),
        [0, 0, 4, 2],
      );
      quad(
        'roof',
        at(-W, H + 0.5, -D),
        at(W, H + 0.5, -D),
        at(W, H + 2.4, -D / 2),
        at(-W, H + 2.4, -D / 2),
        dir(0, 0.9, -0.4),
        what(null, '#ffffff'),
        [0, 0, 4, 2],
      );
      for (const q of [-1, 1]) {
        quad(
          'wall',
          at(q * W, -0.6, 0),
          at(q * W, -0.6, -D),
          at(q * W, H + 0.5, -D),
          at(q * W, H + 0.5, 0),
          dir(q, 0, 0),
          wall,
          [0, 0, 2.2, 2],
        );
        tri(
          'wall',
          [q * W, H + 0.4, -0.4],
          [q * W, H + 0.4, -D],
          [q * W, H + 2.4, -D / 2],
          [q, 0, 0],
          wall,
          [0, 0, 2, 0.4],
        );
      }

      for (const s of [-1.75, 1.75]) {
        lantern(s, F + 3.2);
      }

      // a marble plate with the opening hours
      box('trim', 1.55, 2.0, F + 1.35, F + 1.95, 0.1, 0.13, what('stone', '#e2dccd'));
      name('BANCO DEI COMMERCI', 8.6, 0.58, 0, H - 0.75, 0.125, { back: '#cfc3a6', metal: true });
    } else if (def.kind === 'station') {
      soft(9);
      Station.raise({
        at,
        dir,
        quad,
        tri,
        face,
        box,
        cornice,
        pilaster,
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
        black,
        sk,
        y0,
        panel,
      });
    } else if (def.kind === 'convent' || def.kind === 'mostra') {
      Sights[def.kind]({
        ...k,
        def,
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
        black,
        soft,
        add: (m) => G.add(m),
      });
    } else if (def.kind === 'palazzo') {
      // A big plain palazzo: blocks of stone below, a portal between two columns, two rows of tall
      // windows. The plaster has a past.
      const wall = what(null, '#c2a273');
      const block = what('stone', '#ab9c80');
      const iron = what('metal', '#25241f');
      const wood = what('wood', '#3a2a1e');
      const shade = what('wood', '#5d5a45');
      const D = 10;
      const F = steps(1.9, 2, grey);
      const LOW = F + 5.7;
      const H = LOW + 8.3;
      soft(H + 2);
      box('trim', -W, W, -0.6, F, -0.4, 0.16, tone(grey, 0.9), 'ftlr');
      box('trim', -W, W, -0.6, 0.07, -0.4, def.step + 0.02, tone(grey, 0.95), 'ftlr');
      const X = [-0.8, -0.42, 0, 0.42, 0.8].map((x) => x * W);
      const h = 1.2;
      const spring = F + 3;
      {
        let from = -W;
        for (const [i, c] of X.entries()) {
          const to = i === 4 ? W : (c + X[i + 1]) / 2;
          if (i === 2) {
            arched('trim', from, to, F, LOW, 0, block, [c - h, c + h, F, spring], 0.6, null);
          } else {
            face('trim', from, to, F, LOW, 0, block);
          }

          from = to;
        }
      }

      {
        const o = -0.55;
        door(-h, h, F, spring, o, wood, 5);
        for (let j = 0; j < N; j++) {
          tri(
            'pane',
            [0, spring, o],
            [...ring(0, spring, h, (Math.PI * j) / N), o],
            [...ring(0, spring, h, (Math.PI * (j + 1)) / N), o],
            [0, 0, 1],
            glassy(dark, 0.7),
          );
        }

        box('trim', -h, h, spring - 0.05, spring + 0.09, o, o + 0.13, wood);
        for (let j = 1; j < 8; j++) {
          const [x, y] = ring(0, spring, h, (Math.PI * j) / 8);
          const l = Math.hypot(x, y - spring);
          const a = (-(y - spring) / l) * 0.014;
          const b = (x / l) * 0.014;
          quad(
            'trim',
            at(-a, spring - b, o + 0.05),
            at(a, spring + b, o + 0.05),
            at(x + a, y + b, o + 0.05),
            at(x - a, y - b, o + 0.05),
            dir(0, 0, 1),
            iron,
          );
        }

        for (let j = 0; j < 9; j++) {
          const A = (Math.PI * j) / 9 + 0.02;
          const B = (Math.PI * (j + 1)) / 9 - 0.02;
          const g = (r, a, z) => at(...ring(0, spring, r, a), z);
          const d = j === 4 ? 0.2 : 0.1;
          quad(
            'trim',
            g(h, A, d),
            g(h + 0.42, A, d),
            g(h + 0.42, B, d),
            g(h, B, d),
            dir(0, 0, 1),
            tone(block, 0.96 + (0.08 * ((j * 5) % 3)) / 3),
          );
        }
      }

      // two round columns carry a balcony over the door
      for (const s of [-1.98, 1.98]) {
        const M = 14;
        const r = (v) => 0.25 - 0.035 * v;
        const z = 0.42;
        const top = LOW - 1.02;
        box('trim', s - 0.36, s + 0.36, F - 0.3, F + 0.42, 0.02, 0.8, pale);
        for (let j = 0; j < M; j++) {
          const A = (Math.PI * 2 * j) / M;
          const B = (Math.PI * 2 * (j + 1)) / M;
          const q = (a, v, y) => at(s + Math.cos(a) * r(v), y, z + Math.sin(a) * r(v));
          quad(
            'trim',
            q(A, 0, F + 0.42),
            q(B, 0, F + 0.42),
            q(B, 1, top),
            q(A, 1, top),
            [
              dir(Math.cos(A), 0, Math.sin(A)),
              dir(Math.cos(B), 0, Math.sin(B)),
              dir(Math.cos(B), 0, Math.sin(B)),
              dir(Math.cos(A), 0, Math.sin(A)),
            ],
            pale,
          );
        }

        box('trim', s - 0.31, s + 0.31, top, top + 0.14, 0.1, 0.74, pale);
        box('trim', s - 0.36, s + 0.36, top + 0.14, top + 0.26, 0.02, 0.8, pale);
      }

      box('trim', -2.45, 2.45, LOW - 0.76, LOW - 0.42, 0, 0.84, pale);
      box('trim', -2.6, 2.6, LOW - 0.42, LOW - 0.28, 0, 1, stone);
      for (const [a, b, o0, o1] of [
        [-2.5, 2.5, 0.86, 0.92],
        [-2.5, -2.44, 0, 0.92],
        [2.44, 2.5, 0, 0.92],
      ]) {
        box('trim', a, b, LOW + 0.62, LOW + 0.67, o0, o1, iron);
        box('trim', a, b, LOW - 0.2, LOW - 0.16, o0, o1, iron);
      }

      for (let x = -2.47; x < 2.5; x += 0.13) {
        box('trim', x - 0.011, x + 0.011, LOW - 0.28, LOW + 0.62, 0.88, 0.9, iron, 'flr');
      }

      for (const q of [-2.47, 2.47]) {
        for (let o = 0.1; o < 0.9; o += 0.13) {
          box(
            'trim',
            q - 0.011,
            q + 0.011,
            LOW - 0.28,
            LOW + 0.62,
            o - 0.011,
            o + 0.011,
            iron,
            'flrb',
          );
        }
      }

      // barred windows with small square ones above them, and the joints between the blocks
      for (const c of X.filter((x, i) => i !== 2)) {
        for (const [v0, v1, w, glow] of [
          [F + 1.2, F + 3, 0.56, 0.5],
          [F + 4, F + 4.85, 0.5, 0.62],
        ]) {
          face('pane', c - w, c + w, v0, v1, 0.008, glassy(dark && glow > 0.6 && c === X[3], glow));
          for (const x of [c - w + 0.04, c, c + w - 0.04]) {
            box('trim', x - 0.03, x + 0.03, v0, v1, 0.008, 0.04, wood, 'flr');
          }

          for (const [p, q] of [
            [c - w - 0.17, c - w],
            [c + w, c + w + 0.17],
          ]) {
            box('trim', p, q, v0 - 0.1, v1 + 0.17, 0, 0.11, pale);
          }

          box('trim', c - w - 0.17, c + w + 0.17, v1, v1 + 0.17, 0, 0.13, pale);
          box('trim', c - w - 0.25, c + w + 0.25, v0 - 0.17, v0, 0, 0.19, pale);
        }

        for (let x = c - 0.42; x < c + 0.5; x += 0.14) {
          box('trim', x - 0.013, x + 0.013, F + 1.2, F + 3, 0.12, 0.146, iron, 'flr');
        }

        for (const v of [F + 1.5, F + 2.1, F + 2.7]) {
          box('trim', c - 0.56, c + 0.56, v, v + 0.035, 0.11, 0.15, iron, 'ftd');
        }
      }

      for (let v = F + 0.52, r = 0; v < LOW - 0.45; v += 0.52, r++) {
        const gaps = X.map((c, i) =>
          i === 2
            ? [-h - 0.44, h + 0.44, F, spring + h + 0.45]
            : v < F + 3.4
              ? [c - 0.82, c + 0.82, F + 0.9, F + 3.2]
              : [c - 0.76, c + 0.76, F + 3.75, F + 5.05],
        ).filter((g) => v > g[2] && v < g[3]);
        const cut = (a, b) => box('trim', a, b, v, v + 0.03, 0, 0.004, tone(block, 0.48), 'f');
        let a = -W;
        for (const g of gaps) {
          cut(a, g[0]);
          a = g[1];
        }

        cut(a, W);
        for (let x = -W + (r % 2 ? 0.6 : 1.2); x < W; x += 1.2) {
          if (!gaps.some((g) => x > g[0] - 0.05 && x < g[1] + 0.05)) {
            box(
              'trim',
              x - 0.013,
              x + 0.013,
              v + 0.03,
              Math.min(LOW - 0.4, v + 0.52),
              0,
              0.004,
              tone(block, 0.55),
              'f',
            );
          }
        }
      }

      cornice(-W, W, LOW - 0.32, 0.02, 0.2, pale);
      face('wall', -W, W, LOW, H, 0, wall);
      // the two upper floors: gables over the lower windows, shutters here and there
      for (const [r, V, hh] of [
        [0, LOW + 0.75, 2.45],
        [1, LOW + 4.75, 2.05],
      ]) {
        for (const [i, c] of X.entries()) {
          const a = c - 0.56;
          const b = c + 0.56;
          const open = (i * 3 + r * 2) % 5;
          box('trim', a - 0.17, a, V - 0.02, V + hh + 0.15, 0, 0.1, pale);
          box('trim', b, b + 0.17, V - 0.02, V + hh + 0.15, 0, 0.1, pale);
          box('trim', a - 0.17, b + 0.17, V + hh, V + hh + 0.18, 0, 0.12, pale);
          box('trim', a - 0.27, b + 0.27, V - 0.19, V - 0.02, 0, 0.2, pale);
          if (open === 2 || open === 4) {
            face('trim', a, b, V, V + hh, 0.02, tone(shade, 0.7));
            for (const [p, q] of [
              [a + 0.02, c - 0.012],
              [c + 0.012, b - 0.02],
            ]) {
              box('trim', p, p + 0.07, V, V + hh, 0.02, 0.07, shade, 'flr');
              box('trim', q - 0.07, q, V, V + hh, 0.02, 0.07, shade, 'flr');
              for (let v = V + 0.06; v < V + hh - 0.05; v += 0.085) {
                box('trim', p + 0.07, q - 0.07, v, v + 0.055, 0.02, 0.05, shade, 'ftd');
              }
            }
          } else {
            face('pane', a, b, V, V + hh, 0.014, glassy(dark && i + r === 1, 0.6));
            for (const x of [a + 0.04, c, b - 0.04]) {
              box('trim', x - 0.035, x + 0.035, V, V + hh, 0.014, 0.06, pale, 'flr');
            }

            for (const v of [V, V + hh * 0.36, V + hh * 0.7, V + hh - 0.06]) {
              box('trim', a, b, v, v + 0.05, 0.014, 0.055, pale, 'ftd');
            }
          }

          if (!r) {
            const v = V + hh + 0.22;
            tri(
              'trim',
              [a - 0.3, v, 0.16],
              [b + 0.3, v, 0.16],
              [c, v + 0.42, 0.16],
              [0, 0, 1],
              tone(pale, 0.9),
            );
            for (const q of [-1, 1]) {
              quad(
                'trim',
                at(c + q * 0.88, v, 0),
                at(c + q * 0.88, v, 0.26),
                at(c, v + 0.48, 0.26),
                at(c, v + 0.48, 0),
                dir(q * 0.5, 1, 0),
                pale,
              );
            }

            box('trim', a - 0.32, b + 0.32, v - 0.02, v + 0.07, 0, 0.26, pale);
          } else {
            box('trim', a - 0.27, b + 0.27, V + hh + 0.18, V + hh + 0.27, 0, 0.22, pale);
          }
        }
      }

      // a thin string of stone between the floors
      box('trim', -W, W, LOW + 4.12, LOW + 4.24, 0, 0.08, pale);
      for (const q of [-1, 1]) {
        for (let v = LOW + 0.1, i = 0; v < H - 1; v += 0.5, i++) {
          const w = i % 2 ? 0.5 : 0.8;
          box(
            'trim',
            q > 0 ? W - w : -W,
            q > 0 ? W : -W + w,
            v,
            v + 0.46,
            0,
            0.07,
            tone(block, 1.03 - 0.05 * (i % 3)),
            'ftdlr',
          );
        }
      }

      // under the eaves: small brackets, a heavy cornice, a low wall and an obelisk on either
      // corner
      box('trim', -W, W, H - 0.95, H - 0.5, 0, 0.1, pale);
      for (let x = -W + 0.3; x < W; x += 0.62) {
        box('trim', x - 0.09, x + 0.09, H - 0.5, H - 0.24, 0.02, 0.42, stone, 'fdlr');
      }

      cornice(-W, W, H - 0.24, 0.16, 0.46, pale);
      box('trim', -W, W, H + 0.1, H + 1.15, -0.5, -0.06, stone, 'fbt');
      for (const q of [-1, 1]) {
        const c = q * (W - 0.55);
        const z = -0.4;
        const b = 0.4;
        const t = 0.17;
        const v = H + 1.75;
        const u2 = v + 1.35;
        box('trim', c - 0.5, c + 0.5, H + 0.1, v, z - 0.5, z + 0.5, stone);
        for (const [n, A, B] of [
          [
            [0, 0, 1],
            [-1, 1],
            [1, 1],
          ],
          [
            [0, 0, -1],
            [1, -1],
            [-1, -1],
          ],
          [
            [1, 0, 0],
            [1, 1],
            [1, -1],
          ],
          [
            [-1, 0, 0],
            [-1, -1],
            [-1, 1],
          ],
        ]) {
          quad(
            'trim',
            at(c + A[0] * b, v, z + A[1] * b),
            at(c + B[0] * b, v, z + B[1] * b),
            at(c + B[0] * t, u2, z + B[1] * t),
            at(c + A[0] * t, u2, z + A[1] * t),
            dir(...n),
            pale,
          );
          tri(
            'trim',
            [c + A[0] * t, u2, z + A[1] * t],
            [c + B[0] * t, u2, z + B[1] * t],
            [c, u2 + 0.22, z],
            n,
            pale,
          );
        }
      }

      quad(
        'roof',
        at(-W, H + 0.6, -0.6),
        at(W, H + 0.6, -0.6),
        at(W, H + 2.6, -D / 2),
        at(-W, H + 2.6, -D / 2),
        dir(0, 0.9, 0.4),
        what(null, '#ffffff'),
        [0, 0, 4, 2],
      );
      quad(
        'roof',
        at(-W, H + 0.6, -D),
        at(W, H + 0.6, -D),
        at(W, H + 2.6, -D / 2),
        at(-W, H + 2.6, -D / 2),
        dir(0, 0.9, -0.4),
        what(null, '#ffffff'),
        [0, 0, 4, 2],
      );
      quad(
        'wall',
        at(-W, 2, -D),
        at(W, 2, -D),
        at(W, H + 0.6, -D),
        at(-W, H + 0.6, -D),
        dir(0, 0, -1),
        wall,
        [0, 0, 2.8, 2],
      );
      for (const q of [-1, 1]) {
        quad(
          'wall',
          at(q * W, -0.6, 0),
          at(q * W, -0.6, -D),
          at(q * W, H + 0.6, -D),
          at(q * W, H + 0.6, 0),
          dir(q, 0, 0),
          wall,
          [0, 0, 2.2, 2],
        );
        tri(
          'wall',
          [q * W, H + 0.5, -0.4],
          [q * W, H + 0.5, -D],
          [q * W, H + 2.6, -D / 2],
          [q, 0, 0],
          wall,
          [0, 0, 2, 0.4],
        );
      }

      for (const s of [-2.75, 2.75]) {
        lantern(s, F + 3.3);
      }

      ghost(-W + 0.85, W - 0.85, LOW + 0.35, H - 1);
    } else {
      const plaster = what(null, '#b98a63');
      const base = what('stone', '#b7a88a');
      const wood = what('wood', '#4e2f22');
      const D = 14;
      const F = steps(W, 2, grey);
      const LOW = F + 4.7;
      const H = LOW + 6.3;
      soft(H + 2);
      // ground floor of cut stone with three glazed doors, a hall behind them with its lights on
      const X = [-4.4, 0, 4.4];
      const half = 1.15;
      const spring = F + 2.6;
      {
        let from = -W;
        for (const c of [...X, null]) {
          const to = c === null ? W : c + 2.2;
          const a = c === null ? from : from;
          if (c === null) {
            face('trim', a, to, F, LOW, 0, base);
            break;
          }

          arched('trim', a, to, F, LOW, 0, base, [c - half, c + half, F, spring], 0.5, null);
          from = to;
          surround(c - half, c + half, F, spring, 0, 0.22, 0.08, pale);
          const o = -0.44;
          for (let i = 0; i < N; i++) {
            tri(
              'pane',
              [c, spring, o],
              [...ring(c, spring, half, (Math.PI * i) / N), o],
              [...ring(c, spring, half, (Math.PI * (i + 1)) / N), o],
              [0, 0, 1],
              glassy(true, 0.3),
            );
          }

          face('pane', c - half, c + half, F + 0.85, spring, o, glassy(true, 0.3));
          for (const x of [c - half + 0.05, c - 0.06, c + 0.06, c + half - 0.05]) {
            box('trim', x - 0.05, x + 0.05, F, spring, o, o + 0.09, wood);
          }

          for (const v of [F, F + 0.8, spring - 0.08]) {
            box(
              'trim',
              c - half,
              c + half,
              v,
              v + (v === F ? 0.85 : 0.1),
              o,
              o + (v === F ? 0.05 : 0.08),
              wood,
            );
          }

          for (const x of [c - 0.17, c + 0.17]) {
            box(
              'trim',
              x - 0.02,
              x + 0.02,
              F + 1.05,
              F + 1.75,
              o + 0.09,
              o + 0.14,
              what('metal', '#b08d4a'),
            );
          }

          for (let i = 1; i < 6; i++) {
            const [x, y] = ring(c, spring, half - 0.03, (Math.PI * i) / 6);
            quad(
              'trim',
              at(c - 0.02, spring, o + 0.05),
              at(c + 0.02, spring, o + 0.05),
              at(x + 0.02, y, o + 0.05),
              at(x - 0.02, y, o + 0.05),
              dir(0, 0, 1),
              wood,
            );
          }
        }
      }

      for (let v = F + 0.62; v < LOW - 0.5; v += 0.62) {
        for (const [a, b] of [
          [-W, X[0] - half - 0.24],
          [X[0] + half + 0.24, X[1] - half - 0.24],
          [X[1] + half + 0.24, X[2] - half - 0.24],
          [X[2] + half + 0.24, W],
        ]) {
          if (v < spring) {
            box('trim', a, b, v, v + 0.03, 0, 0.004, tone(base, 0.55), 'f');
          }
        }
      }

      cornice(-W, W, LOW - 0.3, 0.05, 0.22, pale);
      // posters in frames, a glass roof over the doors on iron brackets
      const paper = ['#d9c79a', '#a8584a', '#7f9293', '#cdbb8c'];
      [-7.6, -6.5, 6.5, 7.6].forEach((s, i) => {
        box('trim', s - 0.46, s + 0.46, F + 0.95, F + 2.45, 0, 0.05, wood);
        face('trim', s - 0.4, s + 0.4, F + 1.01, F + 2.39, 0.055, what('paper', paper[i]));
      });
      const iron = what('metal', '#2b2f2c');
      {
        const O = 2.1;
        const v = LOW - 0.72;
        const up = 0.42;
        for (let s = -6; s <= 6.01; s += 1.5) {
          quad(
            'trim',
            at(s - 0.025, v + up, 0),
            at(s + 0.025, v + up, 0),
            at(s + 0.025, v, O),
            at(s - 0.025, v, O),
            dir(0, 1, 0),
            iron,
          );
          box('trim', s - 0.03, s + 0.03, v - 0.03, v + 0.03, O - 1.9, O, iron);
        }

        box('trim', -6.05, 6.05, v - 0.13, v + 0.09, O - 0.04, O + 0.03, iron);
        quad(
          'trim',
          at(-6, v + up, 0.02),
          at(6, v + up, 0.02),
          at(6, v + 0.02, O),
          at(-6, v + 0.02, O),
          dir(0, 1, 0.2),
          what(null, '#8fa09a'),
        );
        quad(
          'trim',
          at(-6, v + up - 0.02, 0.02),
          at(6, v + up - 0.02, 0.02),
          at(6, v, O),
          at(-6, v, O),
          dir(0, -1, 0),
          what(null, dark ? '#e8c890' : '#7c8a84'),
        );
        for (const s of [-6, 6]) {
          quad(
            'trim',
            at(s, v + up, 0),
            at(s, v, O),
            at(s, v - 0.1, O),
            at(s, v - 0.9, 0),
            dir(Math.sign(s), 0, 0),
            iron,
          );
        }
      }

      // the main floor: five tall windows between half columns, then the name and a low gable
      const five = [-6.9, -3.45, 0, 3.45, 6.9];
      const V = LOW + 0.95;
      const HH = 2.9;
      {
        let from = -W;
        for (const c of [...five, null]) {
          if (c === null) {
            face('wall', from, W, LOW, H, 0, plaster);
            break;
          }

          const a = c - 0.62;
          const b = c + 0.62;
          face('wall', from, a, LOW, H, 0, plaster);
          face('wall', a, b, LOW, V, 0, plaster);
          face('wall', a, b, V + HH, H, 0, plaster);
          box('trim', a, b, V, V + HH, -0.3, 0, tone(plaster, 0.8), '');
          for (const [x, n] of [
            [a, 1],
            [b, -1],
          ]) {
            quad(
              'wall',
              at(x, V, 0),
              at(x, V, -0.3),
              at(x, V + HH, -0.3),
              at(x, V + HH, 0),
              dir(n, 0, 0),
              tone(plaster, 0.85),
            );
          }

          face('pane', a, b, V, V + HH, -0.28, glassy(dark, 0.6));
          for (const x of [a + 0.04, c, b - 0.04]) {
            box('trim', x - 0.04, x + 0.04, V, V + HH, -0.28, -0.2, pale);
          }

          for (const v of [V, V + 0.95, V + 1.9, V + HH - 0.06]) {
            box('trim', a, b, v, v + 0.06, -0.28, -0.21, pale);
          }

          box('trim', a - 0.16, a, V - 0.05, V + HH + 0.12, 0, 0.07, pale);
          box('trim', b, b + 0.16, V - 0.05, V + HH + 0.12, 0, 0.07, pale);
          box('trim', a - 0.16, b + 0.16, V + HH, V + HH + 0.18, 0, 0.08, pale);
          cornice(a - 0.12, b + 0.12, V + HH + 0.18, 0.02, 0.13, pale);
          box('trim', a - 0.22, b + 0.22, V - 0.18, V - 0.05, 0, 0.16, pale);
          from = b;
        }
      }

      for (const s of [-8.65, -5.17, -1.72, 1.72, 5.17, 8.65]) {
        pilaster(s, 0.5, LOW + 0.35, H - 1.15, 0, 0.2, pale);
      }

      box('trim', -W, W, H - 1.15, H - 0.35, 0, 0.17, base);
      cornice(-W, W, H - 0.35, 0.12, 0.34, pale);
      box('trim', -W, W, H - 0.1, H + 0.95, -0.42, 0, base);
      quad(
        'wall',
        at(-W, 0, -D),
        at(W, 0, -D),
        at(W, H + 0.3, -D),
        at(-W, H + 0.3, -D),
        dir(0, 0, -1),
        plaster,
        [0, 0, 2.8, 2],
      );
      {
        const v = H + 0.95;
        const X2 = 5.2;
        const h = 1.25;
        tri(
          'wall',
          [-X2 + 0.2, v, -0.1],
          [X2 - 0.2, v, -0.1],
          [0, v + h - 0.1, -0.1],
          [0, 0, 1],
          plaster,
          [0, 0, 0.9, 0.2],
        );
        for (const q of [-1, 1]) {
          quad(
            'trim',
            at(q * X2, v, 0.06),
            at(0, v + h + 0.08, 0.06),
            at(0, v + h - 0.2, 0.06),
            at(q * (X2 - 1), v, 0.06),
            dir(0, 0, 1),
            pale,
          );
          quad(
            'trim',
            at(q * X2, v, -0.4),
            at(q * X2, v, 0.12),
            at(0, v + h + 0.12, 0.12),
            at(0, v + h + 0.12, -0.4),
            dir(q * 0.25, 1, 0),
            base,
          );
        }
      }

      quad(
        'roof',
        at(-W, H + 0.3, -0.4),
        at(W, H + 0.3, -0.4),
        at(W, H + 3, -D / 2),
        at(-W, H + 3, -D / 2),
        dir(0, 0.9, 0.4),
        what(null, '#ffffff'),
        [0, 0, 5, 2],
      );
      quad(
        'roof',
        at(-W, H + 0.3, -D),
        at(W, H + 0.3, -D),
        at(W, H + 3, -D / 2),
        at(-W, H + 3, -D / 2),
        dir(0, 0.9, -0.4),
        what(null, '#ffffff'),
        [0, 0, 5, 2],
      );
      for (const q of [-1, 1]) {
        quad(
          'wall',
          at(q * W, 3, 0),
          at(q * W, 3, -D),
          at(q * W, H + 0.4, -D),
          at(q * W, H + 0.4, 0),
          dir(q, 0, 0),
          plaster,
          [0, 0, 2.3, 1.7],
        );
        tri(
          'wall',
          [q * W, H + 0.3, -0.2],
          [q * W, H + 0.3, -D],
          [q * W, H + 3, -D / 2],
          [q, 0, 0],
          plaster,
          [0, 0, 2, 0.5],
        );
      }

      {
        const c = document.createElement('canvas');
        c.width = 512;
        c.height = 64;
        const g = c.getContext('2d');
        g.fillStyle = '#b7a88a';
        g.fillRect(0, 0, 512, 64);
        g.font = '600 50px Georgia, "Noto Serif", "Times New Roman", serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        [...'TEATRO'].forEach((l, i) => {
          g.fillStyle = '#e0d5ba';
          g.fillText(l, 82 + i * 70, 37);
          g.fillStyle = '#4a3a2a';
          g.fillText(l, 81 + i * 70, 35);
        });
        const map = new T.CanvasTexture(c);
        map.colorSpace = T.SRGBColorSpace;
        map.anisotropy = 8;
        const m = new T.Mesh(
          new T.PlaneGeometry(5.4, 0.675),
          new T.MeshStandardMaterial({
            map,
            roughness: 0.85,
            emissive: '#fff',
            emissiveMap: map,
            emissiveIntensity: dark ? 0.12 : 0,
          }),
        );
        m.position.set(...at(0, H - 0.75, 0.185));
        m.rotation.y = Math.atan2(nx, nz);
        m.receiveShadow = true;
        G.add(m);
      }

      for (const s of [-2.2, 2.2]) {
        lantern(s, F + 3);
      }

      if (dark) {
        for (const c of X) {
          lit.push({
            p: at(c, F + 2.6, 0.9),
            wall: at(c, F + 2.6, 0),
            n: dir(0, 0, 1),
            shop: true,
          });
        }
      }
    }

    // A name along the front: "cut" into the stone, or letters of bronze that stand a little off
    // it.
    function name(text, w, h, s, v, o, look) {
      const c = document.createElement('canvas');
      c.width = 1024;
      c.height = Math.round((1024 * h) / w);
      const g = c.getContext('2d');
      const size = c.height * 0.74;
      const y = c.height * 0.55;
      g.fillStyle = look.back;
      g.fillRect(0, 0, c.width, c.height);
      g.font = `600 ${size}px Georgia, "Noto Serif", "Times New Roman", serif`;
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      const wide = [...text].map((l) => g.measureText(l).width);
      const room = (c.width * 0.94 - wide.reduce((a, b) => a + b, 0)) / (text.length - 1);
      const gap = Math.min(size * 0.3, room);
      const squeeze = Math.min(
        1,
        (c.width * 0.94) / (wide.reduce((a, b) => a + b, 0) + gap * (text.length - 1)),
      );
      let x = (c.width - (wide.reduce((a, b) => a + b, 0) + gap * (text.length - 1)) * squeeze) / 2;
      [...text].forEach((l, i) => {
        const put = (dx, dy, col) => {
          g.save();
          g.translate(x + dx, y + dy);
          g.scale(squeeze, 1);
          g.fillStyle = col;
          g.fillText(l, 0, 0);
          g.restore();
        };

        if (look.metal) {
          put(3, 4, '#8f8468');
          put(0, 0, '#4a3a22');
          put(-1, -1, '#7a6238');
        } else {
          put(1.5, 1.5, '#e6dcc2');
          put(0, 0, '#5b4d38');
        }

        x += (wide[i] + gap) * squeeze;
      });
      const map = new T.CanvasTexture(c);
      map.colorSpace = T.SRGBColorSpace;
      map.anisotropy = 8;
      const m = new T.Mesh(
        new T.PlaneGeometry(w, h),
        new T.MeshStandardMaterial({
          map,
          roughness: 0.85,
          emissive: '#fff',
          emissiveMap: map,
          emissiveIntensity: dark ? 0.07 : 0,
        }),
      );
      m.position.set(...at(s, v, o));
      m.rotation.y = Math.atan2(nx, nz);
      m.receiveShadow = true;
      G.add(m);
    }

    // What the weather has left of a paint job of thirty years ago: rows of letters and a large
    // mask, worn away almost everywhere.
    function ghost(a, b, v0, v1) {
      const PX = 80;
      const w = Math.round((b - a) * PX);
      const h = Math.round((v1 - v0) * PX);
      const rnd = city.random(1934);
      const sheet = () => {
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        return c.getContext('2d');
      };

      const g = sheet();
      const cols = 12;
      const rows = 9;
      const cw = w / cols;
      const ch = h / rows;
      g.fillStyle = 'rgba(62,50,38,.38)';
      g.fillRect(0, 0, w, h);
      g.font = `700 ${ch * 0.74}px "Helvetica Neue", Arial, "Liberation Sans", sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = 'rgba(240,226,190,.8)';
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          g.fillText('SI', (c + 0.5) * cw, (r + 0.54) * ch);
        }
      }

      // the mask, in flat planes; "P" are points from its middle, in halves of its height
      const cx = w * 0.5;
      const cy = h * 0.5;
      const R = h * 0.47;
      const plane = (light, pts) => {
        g.beginPath();
        pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](cx + x * R, cy + y * R));
        g.closePath();
        g.fillStyle = light > 0 ? `rgba(236,220,184,${light})` : `rgba(48,38,30,${-light})`;
        g.fill();
      };

      const head = [
        [-0.42, -0.9],
        [0, -1],
        [0.42, -0.9],
        [0.7, -0.58],
        [0.76, -0.1],
        [0.7, 0.34],
        [0.5, 0.74],
        [0.2, 0.98],
        [-0.2, 0.98],
        [-0.5, 0.74],
        [-0.7, 0.34],
        [-0.76, -0.1],
        [-0.7, -0.58],
      ];
      g.save();
      g.globalCompositeOperation = 'destination-out';
      g.fillStyle = '#000';
      g.beginPath();
      head.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](cx + x * R, cy + y * R));
      g.fill();
      g.restore();
      plane(0.7, head);
      plane(-0.28, [
        [0.42, -0.9],
        [0.7, -0.58],
        [0.76, -0.1],
        [0.7, 0.34],
        [0.5, 0.74],
        [0.2, 0.98],
        [0.3, 0.6],
        [0.52, 0.2],
        [0.5, -0.3],
      ]);
      plane(-0.6, [
        [-0.62, -0.26],
        [-0.12, -0.14],
        [-0.1, -0.02],
        [-0.58, -0.1],
      ]);
      plane(-0.6, [
        [0.62, -0.26],
        [0.12, -0.14],
        [0.1, -0.02],
        [0.58, -0.1],
      ]);
      plane(-0.81, [
        [-0.52, -0.09],
        [-0.16, -0.03],
        [-0.2, 0.05],
        [-0.46, 0.03],
      ]);
      plane(-0.81, [
        [0.52, -0.09],
        [0.16, -0.03],
        [0.2, 0.05],
        [0.46, 0.03],
      ]);
      plane(0.2, [
        [-0.07, -0.12],
        [0.05, -0.12],
        [0.1, 0.3],
        [-0.14, 0.3],
      ]);
      plane(-0.53, [
        [0.05, -0.12],
        [0.1, 0.3],
        [0.19, 0.31],
        [0.12, -0.04],
      ]);
      plane(-0.63, [
        [-0.17, 0.3],
        [0.19, 0.3],
        [0.1, 0.37],
        [-0.08, 0.37],
      ]);
      plane(-0.73, [
        [-0.34, 0.55],
        [-0.05, 0.5],
        [0.05, 0.5],
        [0.34, 0.55],
        [0.04, 0.59],
        [-0.04, 0.59],
      ]);
      plane(-0.42, [
        [-0.2, 0.68],
        [0.2, 0.68],
        [0.12, 0.74],
        [-0.12, 0.74],
      ]);
      plane(-0.16, [
        [-0.68, 0.08],
        [-0.34, 0.3],
        [-0.4, 0.7],
        [-0.58, 0.6],
      ]);
      plane(-0.39, [
        [-0.36, -0.5],
        [0.36, -0.5],
        [0.34, -0.47],
        [-0.34, -0.47],
      ]);
      plane(0.14, [
        [-0.4, -0.84],
        [0.1, -0.92],
        [-0.05, -0.55],
        [-0.5, -0.5],
      ]);
      // wear: soft blotches over most of it, then flakes and streaks of rain. One upper corner and
      // one side of the mask came off best.
      const keep = sheet();
      const N1 = 26;
      const spot = (x, y, r, k) => {
        const f = keep.createRadialGradient(x, y, 0, x, y, r);
        f.addColorStop(0, `rgba(0,0,0,${k})`);
        f.addColorStop(0.55, `rgba(0,0,0,${k * 0.6})`);
        f.addColorStop(1, 'rgba(0,0,0,0)');
        keep.fillStyle = f;
        keep.fillRect(x - r, y - r, r * 2, r * 2);
      };

      keep.fillStyle = 'rgba(0,0,0,.1)';
      keep.fillRect(0, 0, w, h);
      for (const [x, y, q, k] of [
        [-0.45, -0.1, 0.8, 1],
        [-0.45, -0.1, 0.8, 0.8],
        [-0.3, 0.6, 0.62, 0.9],
        [-0.35, 0.55, 0.6, 0.7],
        [-0.4, -0.7, 0.55, 0.7],
        [0.35, -0.1, 0.6, 0.75],
        [0.4, 0.55, 0.5, 0.4],
      ]) {
        spot(cx + x * R, cy + y * R, q * R, k);
      }

      spot(w * 0.17, h * 0.2, h * 0.42, 0.75);
      spot(w * 0.86, h * 0.72, h * 0.32, 0.5);
      spot(w * 0.8, h * 0.12, h * 0.22, 0.35);
      for (let i = 0; i < N1; i++) {
        spot(rnd() * w, rnd() * h, h * (0.05 + 0.12 * rnd()), 0.1 + 0.22 * rnd());
      }

      keep.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < 1100; i++) {
        const x = rnd() * w;
        const y = rnd() * h;
        const r = 2 + rnd() ** 5 * 30;
        const n = 7;
        keep.beginPath();
        for (let j = 0; j < n; j++) {
          const t = (j / n) * Math.PI * 2;
          const q = r * (0.55 + 0.6 * rnd());
          keep[j ? 'lineTo' : 'moveTo'](x + Math.cos(t) * q * 1.2, y + Math.sin(t) * q);
        }

        keep.closePath();
        keep.fillStyle = `rgba(0,0,0,${0.3 + 0.7 * rnd()})`;
        keep.fill();
      }

      for (let i = 0; i < 70; i++) {
        const x = rnd() * w;
        const y = rnd() * h * 0.7;
        keep.fillStyle = `rgba(0,0,0,${0.12 + 0.3 * rnd()})`;
        keep.fillRect(x, y, 1 + rnd() * 5, h * (0.1 + 0.4 * rnd()));
      }

      g.globalCompositeOperation = 'destination-in';
      g.drawImage(keep.canvas, 0, 0);
      const map = new T.CanvasTexture(g.canvas);
      map.colorSpace = T.SRGBColorSpace;
      map.anisotropy = 8;
      const m = new T.Mesh(
        new T.PlaneGeometry(b - a, v1 - v0),
        new T.MeshStandardMaterial({
          map,
          roughness: 0.95,
          transparent: true,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -2,
        }),
      );
      m.position.set(...at((a + b) / 2, (v0 + v1) / 2, 0.006));
      m.rotation.y = Math.atan2(nx, nz);
      m.receiveShadow = true;
      G.add(m);
    }

    // A drawn picture as a flat sign; "f" is -1 when it looks away from the square.
    function panel(c, w, h, s, v, o, f = 1) {
      const map = new T.CanvasTexture(c);
      map.colorSpace = T.SRGBColorSpace;
      map.anisotropy = 8;
      const m = new T.Mesh(
        new T.PlaneGeometry(w, h),
        new T.MeshStandardMaterial({
          map,
          roughness: 0.6,
          emissive: '#fff',
          emissiveMap: map,
          emissiveIntensity: dark ? 0.07 : 0,
        }),
      );
      m.position.set(...at(s, v, o));
      m.rotation.y = Math.atan2(nx, nz) + (f < 0 ? Math.PI : 0);
      m.receiveShadow = true;
      G.add(m);
    }

    function lantern(s, v) {
      const iron = what('metal', '#201f1c');
      const o = 0.42;
      box('trim', s - 0.03, s + 0.03, v, v + 0.05, 0, o, iron);
      box('trim', s - 0.05, s + 0.05, v - 0.3, v + 0.15, 0, 0.03, iron);
      box(
        'glow',
        s - 0.09,
        s + 0.09,
        v - 0.42,
        v - 0.08,
        o - 0.09,
        o + 0.09,
        new T.Color(dark ? '#ffcf85' : '#d8cfb4'),
      );
      box('trim', s - 0.13, s + 0.13, v - 0.08, v - 0.02, o - 0.13, o + 0.13, iron);
      box('trim', s - 0.11, s + 0.11, v - 0.46, v - 0.42, o - 0.11, o + 0.11, iron);
      if (dark) {
        lit.push({ p: at(s, v - 0.25, o), wall: at(s, v - 0.25, 0.02), n: dir(0, 0, 1) });
      }
    }

    for (const m in sk) {
      if (sk[m].i.length) {
        G.add(sk[m].mesh(k.materials[m], m !== 'pane' && m !== 'glow'));
      }
    }

    return G;
  }

  window.Landmark = { build };
})();
