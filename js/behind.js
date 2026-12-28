// The tenements that look over the roofs of the shacks. Nobody can drive there, so only what shows
// above the roofs is made: walls, windows from the second floor up, balconies, roofs. Which streets
// have them is "backs" in js/town.js.
(function () {
  'use strict';
  const T = THREE;
  const CELL = 36;
  const PLASTER = [
    '#b99a70',
    '#a9876a',
    '#b0785c',
    '#a89a84',
    '#c0a479',
    '#98897a',
    '#b58c66',
    '#a39279',
  ];
  const SHUT = ['#4d4036', '#59584c', '#4b5148', '#6b5f50', '#3f4f46'];
  const FIRST = 4.4;
  const FLOOR = 3.05; // height of the ground floor and of the others

  // Where they stand: along every line, on its outer side, with a gap here and there. A second row,
  // further back, shows in the gaps.
  function lots(def, city) {
    const { long, part } = window.Layout;
    const out = [];
    const rnd = city.random(8111);
    const corners = (l, m = 0) =>
      [
        [-1, 0],
        [1, 0],
        [1, -1],
        [-1, -1],
      ].map(([a, b]) => {
        const s = a * (l.w / 2 + m);
        const o = b * (l.d + m) + (b ? 0 : m);
        return [l.x + l.u[0] * s + l.n[0] * o, l.z + l.u[1] * s + l.n[1] * o];
      });
    const apart = (a, b) =>
      [a, b].some((l) =>
        [l.u, l.n].some((k) => {
          const p = corners(a, 0.3).map((q) => q[0] * k[0] + q[1] * k[1]);
          const r = corners(b, 0.3).map((q) => q[0] * k[0] + q[1] * k[1]);
          return Math.max(...p) < Math.min(...r) || Math.max(...r) < Math.min(...p);
        }),
      );
    const free = (l) =>
      !out.some((q) => !apart(l, q)) &&
      !(def.landmarks || []).some((m) => {
        const dx = l.x - m.x;
        const dz = l.z - m.z;
        const s = Math.abs(dx * m.n[1] - dz * m.n[0]);
        const o = dx * m.n[0] + dz * m.n[1];
        return s < m.w / 2 + 16 + l.w / 2 && o < 12 && o > -48;
      }); // the station's track and tunnel, and the yards of the big houses
    for (const far of [0, 1]) {
      for (const { line, wide, side, from, to } of def.backs || []) {
        const L = long(line).at(-1);
        for (let s = from * L + rnd() * 4; s < to * L - 3;) {
          const w = 9 + rnd() * 7;
          const [[x, z], [X, Z]] = part(
            line,
            Math.min(L - 0.6, s + w / 2),
            Math.min(L - 0.1, s + w / 2 + 0.5),
          );
          const l = Math.hypot(X - x, Z - z) || 1;
          const n = [((Z - z) / l) * side, (-(X - x) / l) * side];
          const off = wide / 2 + (far ? 31 : 14.6) + rnd() * 3.4;
          const turn = (rnd() - 0.5) * 0.14;
          const N = [
            n[0] * Math.cos(turn) - n[1] * Math.sin(turn),
            n[0] * Math.sin(turn) + n[1] * Math.cos(turn),
          ];
          const lot = {
            x: x - n[0] * off,
            z: z - n[1] * off,
            y: city.smooth(x, z),
            n: N,
            u: [N[1], -N[0]],
            w,
            d: 9 + rnd() * 2.5,
            floors: far ? 5 + Math.floor(rnd() * 2.4) : 3 + Math.floor(rnd() * rnd() * 3.6),
            far: !!far,
          };
          if (free(lot)) {
            out.push(lot);
          }

          s += w * 0.92 + (rnd() < 0.34 ? 4 + rnd() * 6 : 0.7) + (far ? 7 + rnd() * 12 : 0);
        }
      }
    }

    return out;
  }

  // k: { city, dark, snow, wash (a list for washing lines, or null) }, mats: the materials of the
  // houses, see world.js. Gives back meshes.
  function build(k, mats) {
    const { city, dark, snow, wash } = k;
    const cells = new Map();
    const all = lots(city.def, city);
    for (const [index, l] of all.entries()) {
      const id = Math.floor(l.x / CELL) + ',' + Math.floor(l.z / CELL);
      if (!cells.has(id)) {
        cells.set(id, {
          wall: new Facade.Skin(),
          roof: new Facade.Skin(),
          trim: new Facade.Skin(),
          pane: new Facade.Skin(),
        });
      }

      const { wall, roof, trim, pane } = cells.get(id);
      const rnd = city.random(9001 + index * 173);
      rnd();
      rnd();
      const night = city.random(1207 + index * 91);
      night();
      const pick = (a) => a[Math.floor(rnd() * a.length)];
      const col = (h, what, v = 0.08) => {
        const c = new T.Color(h).offsetHSL(
          (rnd() - 0.5) * 0.02,
          (rnd() - 0.5) * 0.06,
          (rnd() - 0.5) * v,
        );
        c.what = Surface.WHAT[what] || 0;
        return c;
      };

      const { w, d, floors } = l;
      const H = FIRST + floors * FLOOR + 0.5;
      const at = (s, v, o) => [
        l.x + l.u[0] * s + l.n[0] * o,
        l.y + v,
        l.z + l.u[1] * s + l.n[1] * o,
      ];
      const dir = (s, v, o) => [l.u[0] * s + l.n[0] * o, v, l.u[1] * s + l.n[1] * o];
      const quad = (sk, a, b, c, e, n, q, uv = [0, 0, 1, 1]) => {
        const x = b.map((v, i) => v - a[i]);
        const y = e.map((v, i) => v - a[i]);
        const f =
          (x[1] * y[2] - x[2] * y[1]) * n[0] +
          (x[2] * y[0] - x[0] * y[2]) * n[1] +
          (x[0] * y[1] - x[1] * y[0]) * n[2];
        if (f > 0) {
          sk.quad(a, b, c, e, n, q, uv);
        } else {
          sk.quad(b, a, e, c, n, q, [uv[2], uv[1], uv[0], uv[3]]);
        }
      };

      // One side of the house at a time: "to" turns metres along it, up and out into metres of the
      // house.
      const faces = [
        { long: w, to: (a, v, o) => at(a - w / 2, v, o), n: dir(0, 0, 1), out: 1 },
        { long: d, to: (a, v, o) => at(w / 2 + o, v, -a), n: dir(1, 0, 0) },
        { long: d, to: (a, v, o) => at(-w / 2 - o, v, -a), n: dir(-1, 0, 0) },
        { long: w, to: (a, v, o) => at(a - w / 2, v, -d - o), n: dir(0, 0, -1), blind: true },
      ];
      const box = (F, a, b, v0, v1, o0, o1, q, sk = trim) => {
        const P = F.to;
        const side = P(1, 0, 0).map((v, i) => v - P(0, 0, 0)[i]);
        quad(sk, P(a, v0, o1), P(b, v0, o1), P(b, v1, o1), P(a, v1, o1), F.n, q);
        quad(sk, P(a, v1, o1), P(b, v1, o1), P(b, v1, o0), P(a, v1, o0), [0, 1, 0], q);
        quad(sk, P(a, v0, o1), P(b, v0, o1), P(b, v0, o0), P(a, v0, o0), [0, -1, 0], q);
        for (const [x, m] of [
          [a, -1],
          [b, 1],
        ]) {
          quad(
            sk,
            P(x, v0, o0),
            P(x, v0, o1),
            P(x, v1, o1),
            P(x, v1, o0),
            side.map((v) => v * m),
            q,
          );
        }
      };

      const flat = rnd() < 0.5;
      const raw = rnd() < 0.22;
      const shade = col(raw ? '#a58a72' : pick(PLASTER));
      const stone = col('#b3a68e', 'stone');
      const wood = col(pick(SHUT), 'louver');
      const frame = col(pick(['#cfc4ac', '#8a7a62', '#6a4c36']), 'wood');
      const iron = col('#3a3632', 'metal');
      const top = flat ? H + 0.75 : H;
      for (const sk of [wall, trim, pane]) {
        sk.foot = l.y - 1;
        sk.top = l.y + top + (flat ? 1.5 : 0.4);
      }

      wall.wear = 100 + Math.round(100 * (raw ? 1 : 0.6 + rnd() * 0.36));
      const hu = rnd() * 7;
      for (const F of faces) {
        quad(
          wall,
          F.to(0, -1.5, 0),
          F.to(F.long, -1.5, 0),
          F.to(F.long, top, 0),
          F.to(0, top, 0),
          F.n,
          shade,
          [hu, 0, hu + F.long / 6, top / 6],
        );
      }

      // ---------- roof
      if (flat) {
        // a terrace with a wall round it, and the hut over the stairs
        quad(
          trim,
          at(-w / 2, H, 0),
          at(w / 2, H, 0),
          at(w / 2, H, -d),
          at(-w / 2, H, -d),
          [0, 1, 0],
          snow ? col('#dfe3e6', 'stone', 0) : stone,
        );
        for (const F of faces) {
          box(F, -0.05, F.long + 0.05, top, top + 0.09, -0.22, 0.06, stone);
        }

        const a = w * (0.15 + rnd() * 0.4);
        const F = { to: (x, v, o) => at(x - w / 2, v, o - 2.6), n: dir(0, 0, 1) };
        box(F, a, a + 2.6, H, H + 2.5, -2.8, 0, col('#a89a84', 'stone'), trim);
        if (rnd() < 0.6) {
          const x = a > w * 0.35 ? w * 0.16 : w * 0.8;
          box(F, x - 0.55, x + 0.55, H + 0.9, H + 2, -1.1, 0, col('#8d8a80', 'metal'));
          for (const s of [-0.45, 0.45]) {
            box(F, x + s - 0.05, x + s + 0.05, H, H + 0.9, -0.6, -0.5, iron);
          }
        }

        if (wash && rnd() < 0.7) {
          wash.push({
            a: at(-w / 2 + 0.6, H + 1.95, -1),
            b: at(Math.min(w / 2 - 0.6, -w / 2 + 5), H + 1.95, -1),
            n: l.n,
            cord: true,
          });
        }
      } else {
        const R = 1.5 + rnd() * 0.5;
        const o = 0.5;
        const lie = R / (d / 2);
        const clay = new T.Color().setScalar(0.62 + rnd() * 0.3);
        const len = Math.hypot(d / 2 + o, R);
        const e = H - o * lie;
        for (const [y, m] of [
          [o, 1],
          [-d - o, -1],
        ]) {
          quad(
            roof,
            at(-w / 2 - 0.3, e, y),
            at(w / 2 + 0.3, e, y),
            at(w / 2 + 0.3, H + R, -d / 2),
            at(-w / 2 - 0.3, H + R, -d / 2),
            dir(0, 1 / Math.hypot(1, lie), (m * lie) / Math.hypot(1, lie)),
            clay,
            [0, 0, (w + 0.6) / 3.6, len / 3.6],
          );
        }

        quad(
          trim,
          at(-w / 2 - 0.3, e - 0.02, o),
          at(w / 2 + 0.3, e - 0.02, o),
          at(w / 2 + 0.3, H - 0.02, -0.05),
          at(-w / 2 - 0.3, H - 0.02, -0.05),
          [0, -1, 0],
          col('#5a4636', 'wood'),
        ); // the gables, and boards under the eaves
        for (const s of [-1, 1]) {
          const uv = [
            [0, H / 6],
            [d / 6, H / 6],
            [d / 12, (H + R) / 6],
          ];
          const p = [
            at((s * w) / 2, H, 0),
            at((s * w) / 2, H, -d),
            at((s * w) / 2, H + R - 0.03, -d / 2),
          ];
          wall.fan(s > 0 ? p : p.reverse(), dir(s, 0, 0), shade, s > 0 ? uv : uv.reverse());
        }
      }

      {
        const F = { to: (x, v, o) => at(x - w / 2, v, o - d * 0.62), n: dir(0, 0, 1) };
        for (let i = 0; i < 1 + Math.floor(rnd() * 2.5); i++) {
          const x = w * (0.12 + rnd() * 0.76);
          box(
            F,
            x - 0.28,
            x + 0.28,
            H,
            H + 2 + rnd() * 0.7,
            -0.5,
            0,
            col(pick(['#9a6a52', '#a89a84']), 'stone'),
          );
        } // chimneys, and aerials for the few sets there are

        if (rnd() < 0.5) {
          const x = w * (0.2 + rnd() * 0.6);
          const y = H + 3.6 + rnd();
          box(F, x - 0.022, x + 0.022, H, y, -0.04, 0, iron);
          for (const [v, r] of [
            [0, 0.62],
            [0.24, 0.5],
            [0.46, 0.4],
          ]) {
            box(F, x - r, x + r, y - 0.1 - v, y - 0.075 - v, -0.03, 0, iron);
          }
        }
      }

      // ---------- windows, only as low as anybody can see
      const low = l.far ? floors - 3 : 0;
      const unit = 2.5 + rnd() * 0.6;
      const balcony = rnd() < 0.5 ? Math.floor(rnd() * 3) : -1;
      for (const F of faces) {
        if (F.blind || (!F.out && rnd() < 0.3)) {
          continue;
        }

        const n = Math.max(1, Math.floor((F.long - 0.8) / unit));
        const step = F.long / n;
        const P = F.to;
        for (let f = low; f < floors; f++) {
          for (let i = 0; i < n; i++) {
            const c = step * (i + 0.5);
            const door = F.out && i % 3 === balcony;
            const v0 = FIRST + f * FLOOR + (door ? 0.08 : 0.9);
            const v1 = FIRST + f * FLOOR + 2.32;
            const hw = 0.47;
            const luck = rnd();
            const blind = rnd() < 0.16;
            const on = dark && night() < 0.2;
            const t = rnd();
            if (!F.out && (i + f) % 2 && luck < 0.5) {
              continue;
            }

            box(F, c - hw - 0.1, c + hw + 0.1, v1, v1 + 0.1, 0, 0.06, stone);
            if (!door) {
              box(F, c - hw - 0.14, c + hw + 0.14, v0 - 0.09, v0, 0, 0.13, stone);
            }

            if (blind) {
              box(F, c - hw, c + hw, v0, v1, 0, 0.035, wood);
            } else {
              quad(
                pane,
                P(c - hw, v0, 0.012),
                P(c + hw, v0, 0.012),
                P(c + hw, v1, 0.012),
                P(c - hw, v1, 0.012),
                F.n,
                new T.Color(on ? 1 : 0, rnd(), rnd()),
              );
              const slat = (a, b, y0, y1) =>
                quad(
                  trim,
                  P(a, y0, 0.03),
                  P(b, y0, 0.03),
                  P(b, y1, 0.03),
                  P(a, y1, 0.03),
                  F.n,
                  frame,
                );
              slat(c - 0.04, c + 0.04, v0, v1);
              slat(c - hw, c - hw + 0.06, v0, v1);
              slat(c + hw - 0.06, c + hw, v0, v1);
              slat(c - hw, c + hw, v0, v0 + 0.07);
              slat(c - hw, c + hw, v1 - 0.06, v1);
              slat(c - hw, c + hw, (v0 + v1) / 2 - 0.018, (v0 + v1) / 2 + 0.018);
              if (t > 0.12) {
                for (const m of [-1, 1]) {
                  if (t > 0.3 || m > 0) {
                    const a = c + m * (hw + 0.02);
                    const b = c + m * (hw * 2 + 0.02);
                    box(F, Math.min(a, b), Math.max(a, b), v0, v1, 0.01, 0.05, wood);
                  }
                }
              }
            }

            if (door) {
              box(F, c - 1.05, c + 1.05, v0 - 0.16, v0 - 0.02, 0, 0.95, stone);
              for (let j = 0; j <= 8; j++) {
                const x = c - 1.02 + j * 0.255;
                box(F, x - 0.011, x + 0.011, v0 - 0.02, v0 + 0.92, 0.88, 0.902, iron);
              }

              box(F, c - 1.05, c + 1.05, v0 + 0.9, v0 + 0.94, 0.87, 0.915, iron);
              if (rnd() < 0.35) {
                box(
                  F,
                  c - 1,
                  c - 0.1 - rnd() * 0.5,
                  v0 + 0.12,
                  v0 + 0.96,
                  0.9,
                  0.93,
                  col(pick(['#e4dcc8', '#a7665a', '#8796a0', '#c9b27c']), 'cloth'),
                );
              }
            } else if (F.out && wash && !l.far && f && luck < 0.2) {
              wash.push({
                a: at(c - w / 2 - 0.75, v0 - 0.2, 0.5),
                b: at(c - w / 2 + 0.75, v0 - 0.2, 0.5),
                n: l.n,
              });
            }
          }
        }
      }

      if (raw || rnd() < 0.5) {
        box(faces[0], w - 0.35, w - 0.25, 0, H - 0.1, 0.02, 0.12, iron);
      }

      wall.wear = undefined;
    }

    return [...cells.values()].flatMap((c) =>
      Object.entries(c)
        .filter(([, sk]) => sk.i.length)
        .map(([n, sk]) => sk.mesh(mats[n], n !== 'pane')),
    );
  }

  window.Behind = { build, lots };
})();
