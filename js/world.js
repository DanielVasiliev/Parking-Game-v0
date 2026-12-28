// Turns a city plan into a 3D street: ground, houses, lamps, washing lines, sky and weather.
(function () {
  'use strict';
  const T = THREE;
  const Parts = CarModel.Parts;
  const canvas = (n, draw) => {
    const c = document.createElement('canvas');
    c.width = c.height = n;
    draw(c.getContext('2d'), n);
    return c;
  };

  const tex = (c, color = true) => {
    const t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = 8;
    if (color) {
      t.colorSpace = T.SRGBColorSpace;
    }

    return t;
  };

  let soft = null;
  const aura = () =>
    (soft ??= tex(
      canvas(64, (c) => {
        const q = c.createRadialGradient(32, 32, 0, 32, 32, 32);
        q.addColorStop(0, '#ffffffcc');
        q.addColorStop(0.25, '#ffffff55');
        q.addColorStop(0.6, '#ffffff14');
        q.addColorStop(1, '#ffffff00');
        c.fillStyle = q;
        c.fillRect(0, 0, 64, 64);
      }),
    )); // the shine in the air around a light

  const { Skin } = Facade;

  function scooter(k, p, level = 0) {
    const m = CarModel.scooter(level);
    if (m) {
      return void k.join(m.paint, p.paint).join(m.rest);
    }

    k.disc(0, 0.2, -0.6, 0.2, 0.09, '#18181a', 'x')
      .disc(0, 0.2, 0.55, 0.2, 0.1, '#18181a', 'x')
      .box(0, 0.3, 0, 0.3, 0.06, 0.75, p.paint)
      .box(0, 0.6, -0.42, 0.42, 0.62, 0.05, p.paint)
      .box(0, 0.48, 0.5, 0.4, 0.4, 0.62, p.paint)
      .box(0, 0.74, 0.42, 0.27, 0.1, 0.62, '#3a2a20')
      .box(0, 0.98, -0.42, 0.6, 0.035, 0.035, '#b9bcc0')
      .disc(0, 0.96, -0.48, 0.08, 0.08, '#e8e2cc')
      .box(0, 0.33, -0.6, 0.16, 0.16, 0.34, p.paint);
  }

  // Pushes the metal of a mesh in where it was hit. Every dent is { p, d, deep } in the mesh's own
  // space. The metal goes in with a few broad folds, and gets an edge where it bends sharply.
  function crumple(mesh, dents) {
    if (mesh.geometry.index) {
      const g = mesh.geometry.toNonIndexed();
      mesh.geometry.dispose();
      mesh.geometry = g;
    }

    const P = mesh.geometry.attributes.position;
    const N = mesh.geometry.attributes.normal;
    const n = P.count;
    const bent = new Uint8Array(n / 3);
    const R = 0.5;
    for (const { p, d, deep } of dents) {
      for (let i = 0; i < n; i++) {
        const x = P.getX(i);
        const y = P.getY(i);
        const z = P.getZ(i);
        const f = 1 - ((x - p[0]) ** 2 + (y - p[1]) ** 2 + (z - p[2]) ** 2) / R / R;
        if (f <= 0) {
          continue;
        }

        const k =
          f *
          f *
          deep *
          (0.8 +
            0.45 * Math.sin(x * 17 + z * 23 + p[0] * 9) * Math.sin(y * 21 - z * 11 + p[2] * 7));
        P.setXYZ(i, x + d[0] * k, y + d[1] * k, z + d[2] * k);
        if (k > 0.003) {
          bent[(i / 3) | 0] = 1;
        }
      }
    }

    const a = new T.Vector3();
    const b = new T.Vector3();
    const c = new T.Vector3();
    const faces = [];
    const sum = new Map();
    const key = (i) =>
      Math.round(P.getX(i) * 2e3) +
      ',' +
      Math.round(P.getY(i) * 2e3) +
      ',' +
      Math.round(P.getZ(i) * 2e3);
    for (let i = 0; i < bent.length; i++) {
      if (bent[i]) {
        a.fromBufferAttribute(P, i * 3);
        b.fromBufferAttribute(P, i * 3 + 1).sub(a);
        c.fromBufferAttribute(P, i * 3 + 2).sub(a);
        b.cross(c);
        if (b.lengthSq() < 1e-16) {
          continue;
        }

        faces.push([i, b.clone().normalize()]);
        for (let k = 0; k < 3; k++) {
          const s = key(i * 3 + k);
          if (!sum.has(s)) {
            sum.set(s, new T.Vector3());
          }

          sum.get(s).add(b);
        }
      }
    }

    for (const [i, f] of faces) {
      for (let k = 0; k < 3; k++) {
        c.copy(sum.get(key(i * 3 + k))).normalize();
        const o = c.dot(f) > 0.86 ? c : f;
        N.setXYZ(i * 3 + k, o.x, o.y, o.z);
      }
    }

    P.needsUpdate = N.needsUpdate = true;
    mesh.geometry.computeBoundingSphere();
  }

  // Takes a second or more, so it stops now and then to say how far it has come, from 0 to 1. The
  // game draws its loading bar in those breaks.
  function* steps(city, weather, time, wkey) {
    let clearDots = () => {};
    let setDots = () => {};
    let pits = () => {};
    const root = new T.Group();
    const def = city.def;
    const rnd = city.random(def.seed);
    const snow = wkey === 'snow';
    const wet = wkey === 'rain';
    const dark = !!time.dark;
    const made = (what, c) => {
      c.what = Surface.WHAT[what];
      return c;
    };

    const darker = (c, k) => {
      const d = c.clone().multiplyScalar(k);
      d.what = c.what;
      return d;
    };

    const pick = (a) => a[Math.floor(rnd() * a.length)];
    const col = (h, v = 0) => new T.Color(h).offsetHSL((rnd() - 0.5) * 0.012, 0, (rnd() - 0.5) * v);
    const lit = [];
    const anim = [];
    const props = [];
    const shops = [];

    // ---------- ground
    Surface.survey(city);
    Surface.sharpen();
    Surface.uniforms.uSnowy.value = snow ? 1 : 0;
    const M = Surface.maps;
    const relief = Surface.quality.relief;
    const surface = (name, kind, o, tilt = 1, flags = {}) =>
      Surface.shade(
        new T.MeshStandardMaterial({
          vertexColors: true,
          map: M[name],
          normalMap: relief ? M[name + 'Relief'] : null,
          normalScale: new T.Vector2(tilt, tilt),
          ...o,
        }),
        kind,
        { skin: true, snow, wet, ...flags },
      );
    const SIZE = { cobble: 2.7, asphalt: 3.2, gravel: 1.6 }; // metres covered by one texture
    const ground = {
      cobble: surface(
        'cobble',
        'ground',
        { color: new T.Color(2.35, 2.32, 2.3), roughness: 0.78 },
        1.35,
        { floor: true },
      ),
      asphalt: surface(
        'asphalt',
        'ground',
        { color: new T.Color(0.62, 0.6, 0.57), roughness: 0.9 },
        1.2,
        { floor: true },
      ),
      gravel: surface(
        'gravel',
        'ground',
        { color: new T.Color(0.6, 0.55, 0.47), roughness: 1 },
        1.2,
        { floor: true, loose: true },
      ),
    };
    const [x0, z0, x1, z1] = def.bounds;
    const TILE = 40;
    const tiles = new Map();
    const G = (k, x, z) => {
      const id = k + ' ' + Math.floor(x / TILE) + ' ' + Math.floor(z / TILE);
      if (!tiles.has(id)) {
        tiles.set(id, { k, skin: new Skin() });
      }

      return tiles.get(id).skin;
    }; // in pieces, so that streets out of sight are not drawn

    const white = new T.Color('#fff');
    const up = (x, z) => {
      const e = 0.5;
      const a = (city.smooth(x + e, z) - city.smooth(x - e, z)) / (2 * e);
      const b = (city.smooth(x, z + e) - city.smooth(x, z - e)) / (2 * e);
      const l = Math.hypot(a, 1, b);
      return [-a / l, 1 / l, -b / l];
    };

    const patch = (skin, a, b, c, d, lift = 0, size = SIZE.cobble) => {
      const at = ([x, z]) => [x, city.smooth(x, z) + lift, z];
      const o = skin.p.length / 3;
      for (const q of [a, b, c, d]) {
        skin.p.push(...at(q));
        skin.n.push(...up(...q));
        skin.c.push(1, 1, 1);
        skin.s.push(1, q[2] ?? 0);
        skin.t.push(q[0] / size, q[1] / size);
      }

      skin.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
    };

    yield 0.02;
    // alleys too narrow for the check below
    const within = (x, z, g) => g.some(([a, b]) => Math.hypot(a - x, b - z) < 1.6);
    for (let x = x0; x < x1; x++) {
      if (x % 12 === 0) {
        yield 0.02 + (0.1 * (x - x0)) / (x1 - x0);
      }

      for (let z = z0; z < z1; z++) {
        if (
          [
            [-1, -1],
            [2, -1],
            [2, 2],
            [-1, 2],
          ].every(([i, j]) => city.inside(x + i, z + j)) &&
          !(def.gaps || []).some((g) => within(x + 0.5, z + 0.5, g))
        ) {
          continue;
        }

        if (
          city.stairs.length &&
          [
            [0, 0],
            [1, 0],
            [1, 1],
            [0, 1],
          ].every(([i, j]) => {
            const q = city.step(x + i, z + j);
            return q ? q.s > 2 && q.s < q.q.long - 2 : city.inside(x + i, z + j);
          })
        ) {
          continue;
        } // steps are laid further down

        if (
          [
            [0, 0],
            [1, 0],
            [1, 1],
            [0, 1],
          ].every(([i, j]) => city.tarred(x + i, z + j))
        ) {
          continue;
        } // the tar comes next

        const kind = city.floor(x + 0.5, z + 0.5);
        patch(G(kind, x, z), [x, z], [x, z + 1], [x + 1, z + 1], [x + 1, z], 0, SIZE[kind]);
      }
    }

    // Tar lies on the old stones as a thin sheet with an edge of its own, whichever way the street
    // runs.
    for (const {
      poly: [a, b, c, d],
    } of city.tar) {
      const mix = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
      const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]));
      const m = Math.ceil(Math.hypot(d[0] - a[0], d[1] - a[1]));
      for (let i = 0; i < n; i++) {
        for (let k = 0; k < m; k++) {
          const P = (u, v) => mix(mix(a, b, u / n), mix(d, c, u / n), v / m);
          const q = [P(i, k), P(i, k + 1), P(i + 1, k + 1), P(i + 1, k)];
          patch(G('asphalt', q[0][0], q[0][1]), ...q, 0.012, SIZE.asphalt);
        }
      }
    }

    for (const s of def.surfaces) {
      if (s.r) {
        const n = 26;
        const ring = [0, 0.5, 0.8, 1].map((f, k) =>
          Array.from({ length: n }, (_, i) => {
            const a = (i / n) * Math.PI * 2;
            const w =
              f *
              (k === 3 ? 1.08 + 0.18 * city.noise(Math.cos(a) * 3 + 9, Math.sin(a) * 3 + s.x) : 1) *
              (s.ragged
                ? 0.62 + 0.7 * city.noise(Math.cos(a) * 1.6 + s.x, Math.sin(a) * 1.6 + s.z)
                : 1);
            return [
              s.x + Math.cos(a) * s.r[0] * w,
              s.z + Math.sin(a) * s.r[1] * w,
              k === 3 ? 1 : k === 2 ? 0.45 : 0,
            ];
          }),
        );
        for (let k = 0; k < 3; k++) {
          for (let i = 0; i < n; i++) {
            patch(
              G('gravel', s.x, s.z),
              ring[k][i],
              ring[k][(i + 1) % n],
              ring[k + 1][(i + 1) % n],
              ring[k + 1][i],
              0.018,
              SIZE.gravel,
            );
          }
        }
      }
    }

    // Stairs: cobbled treads behind a worn stone edge. The edges go in with the kerbs below.
    const edges = [];
    for (const q of city.stairs) {
      const w = q.wide / 2 + 0.12;
      const spot = (s, o, y) => [
        q.a[0] + q.u[0] * s - q.u[1] * o,
        y,
        q.a[1] + q.u[1] * s + q.u[0] * o,
      ];
      const at = [2, ...q.at, q.long - 2];
      for (let i = 0; i < at.length - 1; i++) {
        const y = q.y0 + q.rise * i + 0.004;
        const s0 = at[i] + (i ? 0.2 : 0);
        const s1 = at[i + 1] + 0.02;
        const n = Math.max(1, Math.round((s1 - s0) / 1));
        if (i) {
          edges.push({
            a: spot(at[i], -w, 0),
            b: spot(at[i], w, 0),
            c: spot(at[i] + 0.2, w, 0),
            d: spot(at[i] + 0.2, -w, 0),
            y,
            low: y - q.rise,
            n: [-q.u[0], 0, -q.u[1]],
          });
        }

        for (let k = 0; k < n; k++) {
          for (let j = 0; j < 4; j++) {
            const A = s0 + ((s1 - s0) * k) / n;
            const B = s0 + ((s1 - s0) * (k + 1)) / n;
            const l = -w + (w / 2) * j;
            const r = l + w / 2;
            const mid = spot((A + B) / 2, 0, 0);
            const skin = G('cobble', mid[0], mid[2]);
            const o = skin.p.length / 3;
            for (const p of [spot(A, l, y), spot(A, r, y), spot(B, r, y), spot(B, l, y)]) {
              skin.p.push(...p);
              skin.n.push(0, 1, 0);
              skin.c.push(1, 1, 1);
              skin.s.push(1, 0);
              skin.t.push(p[0] / SIZE.cobble, p[2] / SIZE.cobble);
            }

            skin.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
          }
        }
      }
    }

    for (const b of city.broken) {
      for (const [q, h, tone] of Curbs.dirt(b)) {
        const skin = G('gravel', b.x, b.z);
        patch(skin, ...q, h, SIZE.gravel);
        for (let i = skin.c.length - 12; i < skin.c.length; i += 3) {
          skin.c[i] = tone * 1.08;
          skin.c[i + 1] = tone * 0.96;
          skin.c[i + 2] = tone * 0.82;
        }
      }
    } // the earth under a broken kerb

    for (const { k, skin } of tiles.values()) {
      const m = skin.mesh(ground[k]);
      m.castShadow = false;
      root.add(m);
    }

    yield 0.14;
    // ---------- sidewalks: worn slabs with a stone kerb
    const slab = new Skin();
    const kerb = new Skin();
    const kc = [made('stone', col('#a69e8f')), made('stone', col('#90887a'))];
    for (const w of city.walks) {
      const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      const lift = (p, h) => [p[0], city.smooth(p[0], p[1]) + h, p[1]];
      let run = 0;
      const side = (a, b, h, k) => {
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        const n = [-(b[1] - a[1]) / l, 0, (b[0] - a[0]) / l];
        kerb.quad(lift(a, -0.06), lift(b, -0.06), lift(b, h), lift(a, h), n, k);
      };

      for (let i = 1; i < w.kerb.length; i++) {
        const b = city.broken.find((b) => b.walk === w && b.i0 === i - 1);
        if (b) {
          Curbs.draw(b, {
            slab,
            kerb,
            lift,
            up,
            run,
            white,
            height: w.height,
            made: (hex) => made('stone', new T.Color(hex)),
          });
          run += b.long;
          i = b.i1;
          continue;
        }

        const len = Math.hypot(w.kerb[i][0] - w.kerb[i - 1][0], w.kerb[i][1] - w.kerb[i - 1][1]);
        const n = Math.max(1, Math.round(len));
        for (let k = 0; k < n; k++) {
          const o0 = mix(w.kerb[i - 1], w.kerb[i], k / n);
          const o1 = mix(w.kerb[i - 1], w.kerb[i], (k + 1) / n);
          const i0 = mix(w.wall[i - 1], w.wall[i], k / n);
          const i1 = mix(w.wall[i - 1], w.wall[i], (k + 1) / n);
          const d0 = Math.hypot(i0[0] - o0[0], i0[1] - o0[1]);
          const d1 = Math.hypot(i1[0] - o1[0], i1[1] - o1[1]);
          const m0 = mix(o0, i0, 0.17 / d0);
          const m1 = mix(o1, i1, 0.17 / d1);
          const u0 = run / 2;
          const u1 = (run + len / n) / 2;
          run += len / n;
          const top = (sk, a, b, c, d, n, k, uv) =>
            (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]) < 0
              ? sk.quad(
                  lift(a, w.height),
                  lift(b, w.height),
                  lift(c, w.height),
                  lift(d, w.height),
                  n,
                  k,
                  uv,
                )
              : sk.quad(
                  lift(b, w.height),
                  lift(a, w.height),
                  lift(d, w.height),
                  lift(c, w.height),
                  n,
                  k,
                  uv && [uv[2], uv[1], uv[0], uv[3]],
                ); // always facing up
          top(slab, m0, m1, i1, i0, up(...m0), white, [u0, 0, u1, d0 / 2]);
          top(kerb, o0, o1, m1, m0, up(...o0), kc[Math.floor(run) % 2]);
          side(o0, o1, w.height, kc[1]);
        }
      }

      side(w.wall[0], w.kerb[0], w.height, kc[1]);
      side(w.kerb.at(-1), w.wall.at(-1), w.height, kc[1]);
    }

    for (const [i, q] of edges.entries()) {
      const on = (p, y) => [p[0], y, p[2]];
      const k = kc[i % 2];
      kerb.quad(
        on(q.a, q.y + 0.006),
        on(q.b, q.y + 0.006),
        on(q.c, q.y + 0.006),
        on(q.d, q.y + 0.006),
        [0, 1, 0],
        k,
      );
      kerb.quad(
        on(q.a, q.low - 0.02),
        on(q.b, q.low - 0.02),
        on(q.b, q.y + 0.006),
        on(q.a, q.y + 0.006),
        q.n,
        k,
      );
    }

    for (const [s, m] of [
      [
        slab,
        surface(
          'slab',
          'ground',
          { color: new T.Color(1.55, 1.52, 1.45), roughness: 0.84, side: T.DoubleSide },
          1.3,
          { floor: true },
        ),
      ],
      [
        kerb,
        Surface.shade(
          new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: T.DoubleSide }),
          'plain',
          { skin: true, floor: true, snow, wet },
        ),
      ],
    ]) {
      const q = s.mesh(m);
      q.castShadow = false;
      root.add(q);
    }

    // flat shapes painted on the ground
    const paint = new Skin();
    const flat = (x, z, w, l, a, color, lift = 0.02) => {
      const c = Math.cos(a);
      const s = Math.sin(a);
      const k = col(color);
      const n = Math.max(1, Math.ceil(l));
      for (let i = 0; i < n; i++) {
        const f0 = -l / 2 + (l * i) / n;
        const f1 = f0 + l / n;
        const q = [
          [-w / 2, f0],
          [w / 2, f0],
          [w / 2, f1],
          [-w / 2, f1],
        ].map(([u, f]) => {
          const X = x + u * c + f * s;
          const Z = z + u * s - f * c;
          return [X, city.smooth(X, Z) + lift, Z];
        });
        paint.quad(...q, up(x, z), k);
      }
    };

    const mark = snow ? '#aeb4ba' : '#d9d5c8';
    for (const m of def.marks || []) {
      flat(m.x, m.z, m.w, m.l, m.a, mark);
    }

    for (const q of def.zebras) {
      for (let u = 0.5 - q.hx; u < q.hx; u += 1) {
        flat(q.x + u * Math.cos(q.a), q.z + u * Math.sin(q.a), 0.5, q.hz * 1.8, q.a, mark);
      }
    }

    // sewer caps and potholes, drawn as textured patches that follow the slope
    const cap = canvas(256, (c, n) => {
      c.translate(128, 128);
      const disc = (r, k) => {
        c.fillStyle = k;
        c.beginPath();
        c.arc(0, 0, r, 0, 7);
        c.fill();
      };

      disc(126, snow ? '#c3c7ca' : '#a59a86');
      disc(108, '#12100e');
      disc(104, '#6b6660');
      disc(94, '#2b2825');
      disc(91, '#5b5650');
      c.save();
      c.beginPath();
      c.arc(0, 0, 88, 0, 7);
      c.clip();
      for (let y = -96; y < 96; y += 16) {
        for (let x = -96; x < 96; x += 16) {
          const o = ((y / 16) & 1) * 8;
          c.fillStyle = '#26231f';
          c.fillRect(x + o, y, 14, 14);
          c.fillStyle = '#8b847a';
          c.fillRect(x + o + 1, y + 1, 11, 10);
        }
      }

      c.restore();
      disc(27, '#26231f');
      disc(24, '#77716a');
      c.fillStyle = '#1b1917';
      for (const x of [-60, 60]) {
        c.fillRect(x - 9, -4, 18, 8);
      }

      if (snow) {
        c.fillStyle = '#f2f5f755';
        c.beginPath();
        c.arc(10, 8, 100, 0, 7);
        c.fill();
      }
    });
    const decal = (list, image, rough, metal) => {
      const sk = new Skin();
      for (const [x, z, r] of list) {
        for (let i = 0; i < 4; i++) {
          for (let k = 0; k < 4; k++) {
            const q = [
              [i, k],
              [i, k + 1],
              [i + 1, k + 1],
              [i + 1, k],
            ].map(([a, b]) => {
              const X = x + (a / 2 - 1) * r;
              const Z = z + (b / 2 - 1) * r;
              return [X, city.smooth(X, Z) + 0.03, Z];
            });
            const o = sk.p.length / 3;
            q.forEach((p, m) => {
              sk.p.push(...p);
              sk.n.push(...up(p[0], p[2]));
              sk.c.push(1, 1, 1);
              sk.s.push(1, 0);
              const [a, b] = [
                [i, k],
                [i, k + 1],
                [i + 1, k + 1],
                [i + 1, k],
              ][m];
              sk.t.push(a / 4, 1 - b / 4);
            });
            sk.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
          }
        }
      }

      const t = tex(image);
      t.wrapS = t.wrapT = T.ClampToEdgeWrapping;
      const m = sk.mesh(
        new T.MeshStandardMaterial({
          map: t,
          transparent: true,
          roughness: rough,
          metalness: metal,
          depthWrite: false,
        }),
      );
      m.castShadow = false;
      m.renderOrder = 1;
      root.add(m);
    };

    decal(
      def.drains.map((d) => [...d, 0.42]),
      cap,
      wet ? 0.25 : 0.5,
      0.35,
    );
    // Potholes: the road is cut open (see the ground shader) and a bowl of dirt and gravel lies
    // underneath. Rain fills them all; some hold water in any weather, and it freezes in the snow.
    let earth;
    {
      const t = def.trench;
      Surface.uniforms.uTrench.value.set(...(t ? [t.x0, t.z0, t.x1, t.z1] : [0, 0, -1, -1]));
    }

    {
      const bowl = new Skin();
      const pond = new Skin();
      const n = 36;
      const k = new Parts();
      earth = Surface.shade(
        new T.MeshStandardMaterial({
          vertexColors: true,
          map: M.gravel,
          normalMap: relief ? M.gravelRelief : null,
          normalScale: new T.Vector2(1.6, 1.6),
          color: new T.Color(0.42, 0.37, 0.31),
          roughness: 1,
          side: T.DoubleSide,
        }),
        'ground',
        { skin: true, snow, wet },
      );
      for (const [x, z, r, deep, full] of def.holes) {
        const water = wet || full;
        const level = (X, Z) =>
          Math.min(
            city.smooth(x, z) * 0.25 +
              city.smooth(X, Z) * 0.75 -
              (wet ? 0.026 : 0.03 + deep * 0.12),
            city.smooth(X, Z) - 0.018,
          );
        const at = (f, i) => {
          const a = (i / n) * Math.PI * 2;
          const R = r * 1.3 * Surface.ragged(a, x) * f;
          const X = x + Math.cos(a) * R;
          const Z = z + Math.sin(a) * R;
          return [
            X,
            city.smooth(X, Z) - 0.03 - deep * (1 - f * f) * (0.8 + 0.4 * city.noise(X * 9, Z * 9)),
            Z,
          ];
        };

        const rings = [0, 0.35, 0.62, 0.82, 1];
        for (let q = 0; q < 4; q++) {
          for (let i = 0; i < n; i++) {
            const o = bowl.p.length / 3;
            const c = [
              [q, i],
              [q, i + 1],
              [q + 1, i + 1],
              [q + 1, i],
            ];
            for (const [u, v] of c) {
              const p = at(rings[u], v);
              const a = (v / n) * Math.PI * 2;
              const lean = rings[u] * 0.3;
              const m = Math.hypot(1, lean);
              const d =
                [1, 0.95, 0.8, 0.5, 0.25][u] *
                (water && !wet && p[1] < level(p[0], p[2]) + 0.012 ? 0.5 : 1);
              bowl.p.push(...p);
              bowl.n.push((-Math.cos(a) * lean) / m, 1 / m, (-Math.sin(a) * lean) / m);
              bowl.c.push(d, d, d);
              bowl.s.push(d, 0);
              bowl.t.push(p[0] / 0.9, p[2] / 0.9);
            }

            bowl.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
          }
        }

        if (water) {
          const o = pond.p.length / 3;
          // it leans a little with a steep street and never stands above the stones
          const tint = snow ? [0.8, 0.88, 0.92] : wet ? [0.2, 0.18, 0.15] : [0.34, 0.27, 0.18];
          for (let q = 0; q <= 4; q++) {
            for (let i = 0; i <= n; i++) {
              const a = (i / n) * Math.PI * 2;
              const R = (q / 4) * r * 1.35;
              const X = x + Math.cos(a) * R;
              const Z = z + Math.sin(a) * R;
              pond.p.push(X, level(X, Z), Z);
              pond.n.push(0, 1, 0);
              pond.c.push(...tint);
              pond.s.push(1, 0);
              pond.t.push(X, Z);
              if (q && i) {
                const e = o + q * (n + 1) + i;
                const f = e - n - 1;
                pond.i.push(f - 1, e, e - 1, f - 1, f, e);
              }
            }
          }
        }

        for (let i = 0; i < 16; i++) {
          const a = rnd() * 6.3;
          const R =
            r * Surface.ragged(a, x) * (i < 6 ? 0.3 + rnd() * 0.5 : 1.08 + rnd() * rnd() * 0.8);
          const X = x + Math.cos(a) * R;
          const Z = z + Math.sin(a) * R;
          const w = (i < 6 ? 0.025 : 0.018) + rnd() * 0.04;
          k.box(
            X,
            city.smooth(X, Z) + w * 0.2 - (i < 6 ? 0.03 + deep * 0.7 : 0),
            Z,
            w * 1.2,
            w * 0.8,
            w,
            snow ? '#b9bcbd' : pick(['#4c4a47', '#5a544b', '#3b3835']),
            rnd() * 3,
          );
        }
      }

      let hx = 1e9;
      let hz = 1e9;
      pits = (x, z) => {
        if (Math.hypot(x - hx, z - hz) < 4) {
          return;
        }

        hx = x;
        hz = z;
        const near = def.holes
          .map((h) => [Math.hypot(h[0] - x, h[1] - z), h])
          .sort((a, b) => a[0] - b[0]);
        Surface.uniforms.uHoles.value.forEach((v, i) => {
          const h = near[i]?.[1];
          h ? v.set(h[0], h[1], h[2], h[4] && !snow ? 1 : 0) : v.set(0, 0, -1, 0);
        });
      }; // the ground shader cuts six at a time: the nearest

      const b = bowl.mesh(earth);
      b.castShadow = false;
      root.add(b);
      if (pond.i.length) {
        const q = pond.mesh(
          Surface.shade(
            new T.MeshStandardMaterial({
              vertexColors: true,
              map: M.gravel,
              roughness: 0.08,
              transparent: true,
              depthWrite: false,
              side: T.DoubleSide,
            }),
            'ground',
            { skin: true, floor: true, wet: true, ice: snow, pond: true },
          ),
        );
        q.castShadow = false;
        q.renderOrder = -1;
        Surface.uniforms.uRain.value = wet ? 1 : 0;
        root.add(q);
      }

      const m = new T.Mesh(
        k.geo(),
        new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }),
      );
      m.castShadow = m.receiveShadow = true;
      root.add(m);
    }

    const pm = paint.mesh(
      new T.MeshStandardMaterial({
        vertexColors: true,
        roughness: wet ? 0.35 : 0.85,
        side: T.DoubleSide,
      }),
    );
    pm.castShadow = false;
    root.add(pm);

    yield 0.17;
    // ---------- houses
    const homes = [];
    const wash = wet || snow ? null : [];
    const sills = [];
    const green = new Grove(city.random(def.seed + 5), snow);
    const plan = Fronts.plan(city);
    const row = Facade.builder({
      city,
      rnd,
      dark,
      snow,
      lit,
      shops,
      leaves: green,
      doors: homes,
      wash,
      sills,
    });
    const std = (o) => new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, ...o });
    const skins = {
      wall: surface('plaster', 'wall', { roughness: 0.93 }, 1.5),
      roof: surface(
        'roof',
        'ground',
        { color: new T.Color(0.86, 0.8, 0.74), roughness: 0.85, side: T.DoubleSide },
        1,
      ),
      trim: Surface.shade(std({ roughness: 0.8 }), 'plain', { skin: true, snow, wet }),
      pane: Surface.shade(std({ roughness: 0.07 }), 'pane', { skin: true }),
      glow: new T.MeshBasicMaterial({ vertexColors: true, color: dark ? '#ffffff' : '#9a8a78' }),
    };
    for (const m of row.all(plan, skins)) {
      if (m.isMesh) {
        root.add(m);
      } else {
        yield 0.17 + 0.5 * m;
      }
    }

    if (def.backs) {
      root.add(...Behind.build({ city, dark, snow, wash }, skins));
    }

    const trade = new T.Group();
    const streets = new Map();
    trade.userData.leaves = [];
    for (const s of shops) {
      const id = Math.floor(s.p[0] / 50) + ' ' + Math.floor(s.p[2] / 50);
      if (!streets.has(id)) {
        streets.set(id, []);
      }

      streets.get(id).push(s);
    } // neighbours share their meshes

    for (const list of streets.values()) {
      const g = Shops.build(list, dark, city.random);
      trade.userData.leaves.push(...g.userData.leaves);
      trade.add(...g.children);
      yield Math.min(0.8, 0.67 + (0.13 * trade.children.length) / (trade.children.length + 20));
    }

    root.add(trade);
    const arches = (def.arches || []).map((a) => {
      const x = Arch.build(
        { city, rnd: city.random(def.seed + 9), dark, lit, materials: skins },
        a,
      );
      root.add(x.root);
      return x;
    });
    let bell = null;
    for (const l of def.landmarks || []) {
      const g = Landmark.build({ city, dark, lit, snow, materials: skins }, l);
      bell = g.getObjectByName('bell') || bell;
      root.add(...g.children);
      yield 0.81;
    }

    const rail = def.station ? Station.train({ city, dark, snow, wet }, def.station) : null;
    if (rail) {
      root.add(rail.root);
    }

    yield 0.84;

    // ---------- loose things: scooters, pots, tables. They can be knocked over.
    const stuff = Surface.shade(
      new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }),
      'plain',
      { snow, wet },
    );
    {
      // washing at the windows, and across the courtyards
      const own = city.random(def.seed + 53);
      const any = (a) => a[Math.floor(own() * a.length)];
      for (const line of wash || []) {
        const { a, b, n, cord } = line;
        const L = Math.hypot(b[0] - a[0], b[2] - a[2]);
        const g = new T.Group();
        const u = [(b[0] - a[0]) / L, (b[2] - a[2]) / L];
        const flip = u[0] * n[1] - u[1] * n[0] < 0;
        const from = flip ? b : a;
        g.position.set(...from);
        g.rotation.y = -Math.atan2(flip ? -u[1] : u[1], flip ? -u[0] : u[0]);
        if (cord) {
          const k = new Parts();
          k.box(L / 2, 0, 0, L, 0.012, 0.012, '#cfc8b8');
          g.add(new T.Mesh(k.geo(), stuff));
        }

        for (let s = cord ? 0.9 : 0.06 + own() * 0.15; s < L - 0.3;) {
          const kind = any(
            cord
              ? ['sheet', 'sheet', 'shirt', 'towel']
              : ['shirt', 'towel', 'towel', 'socks', 'shirt'],
          );
          const w = Math.min(
            L - s - 0.04,
            kind === 'sheet'
              ? 1.1 + own() * 0.4
              : kind === 'shirt'
                ? 0.56
                : kind === 'socks'
                  ? 0.3
                  : 0.36 + own() * 0.16,
          );
          if (w < 0.25) {
            break;
          }

          const q = Water.cloth(
            kind,
            w,
            own,
            any([
              '#f0ebdf',
              '#e8e2d2',
              '#b9685a',
              '#8398a4',
              '#d3b77e',
              '#efe9db',
              '#7d8c74',
              '#c9a09a',
            ]),
          );
          q.position.x = s;
          g.add(q);
          s += w + 0.03 + own() * (cord ? 0.5 : 0.1);
        }

        line.group = g;
        root.add(g);
      }
    }

    const enamel = Surface.shade(
      new T.MeshStandardMaterial({
        vertexColors: true,
        roughness: Surface.gloss(0.34, 0.12),
        metalness: 0.13,
        envMapIntensity: Surface.gloss(1, 1.5),
      }),
      'car',
      { settle: true },
    );
    enamel.userData.shiny = true;
    const make = {
      scooter: (k, p) => scooter(k, p),
      pot(k, p, leaves) {
        k.of('stone')
          .add(
            new T.CylinderGeometry(0.24, 0.17, 0.42, 14),
            '#b0623f',
            new T.Matrix4().setPosition(0, 0.21, 0),
          )
          .add(
            new T.CylinderGeometry(0.255, 0.25, 0.06, 14),
            '#b86a46',
            new T.Matrix4().setPosition(0, 0.4, 0),
          )
          .of();
        const flower = rnd() < 0.4;
        for (let i = 0; i < 15; i++) {
          leaves.add(
            (rnd() - 0.5) * 0.36,
            0.52 + rnd() * 0.5,
            (rnd() - 0.5) * 0.36,
            0.15 + rnd() * 0.09,
            pick(['#5f8f4e', '#6f9d58', '#507d44']),
            'broad',
            3,
          );
        }

        if (flower) {
          for (let i = 0; i < 7; i++) {
            leaves.add(
              (rnd() - 0.5) * 0.44,
              0.7 + rnd() * 0.42,
              (rnd() - 0.5) * 0.44,
              0.08,
              '#d8505a',
              'bloom',
              2,
            );
          }
        }
      },
      table(k, p) {
        Shops.table(k, 0, 0, p.cloth || null, 0.74);
        if (p.toast) {
          Shops.bubbly(k);
        } else if (p.cloth) {
          Shops.laid(k, 0, 0);
        } else {
          k.disc(-0.12, 0.765, 0.05, 0.055, 0.012, '#f2ede0', 'y', 10)
            .disc(-0.12, 0.79, 0.05, 0.032, 0.05, '#f2ede0', 'y', 8)
            .disc(0.16, 0.79, -0.1, 0.03, 0.1, '#c9863a', 'y', 8);
        }

        if ((p.toast && !snow && !wet) || p.local) {
          return;
        } // glasses meet where the pole would be

        k.disc(0, 1.35, 0, 0.024, 2.5, '#8a6a48', 'y', 8).of('cloth');
        const c = snow ? '#eef0ee' : '#e9dcbb';
        const R = 1.18;
        const y = 2.2;
        const top = 2.62;
        for (let i = 0; i < 4; i++) {
          const a = (i * Math.PI) / 2;
          const q = [
            [-R, -R],
            [R, -R],
          ].map(([x, z]) => [
            x * Math.cos(a) - z * Math.sin(a),
            y,
            x * Math.sin(a) + z * Math.cos(a),
          ]);
          const g = new T.BufferGeometry();
          const [A, B] = q;
          const dn = (v) => [v[0], v[1] - 0.13, v[2]];
          const tri = [[0, top, 0], B, A, A, B, dn(B), A, dn(B), dn(A)];
          g.setAttribute(
            'position',
            new T.Float32BufferAttribute(
              [
                ...tri,
                ...tri.map((_, n) =>
                  tri[n - (n % 3) + [0, 2, 1][n % 3]].map((v, m) => (m === 1 ? v - 0.012 : v)),
                ),
              ].flat(),
              3,
            ),
          );
          g.computeVertexNormals();
          k.add(g, c);
          k.add(
            new T.BoxGeometry(0.018, 0.018, R * 1.38),
            '#8a6a48',
            new T.Matrix4()
              .makeRotationFromEuler(
                new T.Euler(Math.atan2(top - y, R * 1.414), a + Math.PI / 4, 0, 'YXZ'),
              )
              .setPosition(
                Math.sin(a + Math.PI / 4) * R * 0.7,
                (top + y) / 2 - 0.05,
                Math.cos(a + Math.PI / 4) * R * 0.7,
              ),
          );
        }

        k.of();
        k.disc(0, 2.66, 0, 0.035, 0.09, '#8a6a48', 'y', 8);
      },
      chair(k) {
        Shops.chair(k, 0, 0, 0, '#84592f');
      },
      crate(k, p, leaves, noise, r, bare) {
        k.box(0, 0.1, 0, 0.58, 0.03, 0.42, '#8a6a42');
        for (const s of [-1, 1]) {
          for (const y of [0.12, 0.24]) {
            k.box(0, y, s * 0.2, 0.6, 0.09, 0.02, '#a8834f').box(
              s * 0.29,
              y,
              0,
              0.02,
              0.09,
              0.42,
              '#a8834f',
            );
          }
        }

        for (let i = bare ? 7 : 0; i < 12; i++) {
          const x = ((i % 4) - 1.5) * 0.13;
          const z = (Math.floor(i / 4) - 1) * 0.12;
          if (p.bottles) {
            Shops.bottle(k, x, 0.12, z, i % 3 ? p.fill : '#3a4f2c', 0.3);
          } else if (p.plant) {
            leaves.add(x, 0.33 + rnd() * 0.05, z, 0.1, '#6d8a52', 'broad', 2);
            leaves.add(
              x + 0.02,
              0.42 + rnd() * 0.1,
              z,
              0.06 + rnd() * 0.03,
              p.fill,
              i % 2 ? 'posy' : 'bloom',
              2,
            );
          } else {
            Shops.ball(k, x, 0.29 + rnd() * 0.03, z, 0.065, p.fill, 1, 1, 1, 1);
          }
        }
      },
      board(k) {
        for (const s of [-1, 1]) {
          k.add(
            new T.BoxGeometry(0.52, 0.86, 0.025),
            '#6b4a2e',
            Shops.M(0, 0.43, s * 0.13, -s * 0.28),
          );
          k.add(
            new T.BoxGeometry(0.44, 0.7, 0.03),
            '#262a28',
            Shops.M(0, 0.46, s * 0.132, -s * 0.28),
          );
          for (let i = 0; i < 5; i++) {
            k.add(
              new T.BoxGeometry(0.2 + ((i * 7) % 3) * 0.06, 0.018, 0.034),
              '#cfcab8',
              Shops.M(-0.03, 0.68 - i * 0.1, s * (0.066 + i * 0.03), -s * 0.28),
            );
          }
        }
      },
      bicycle(k, p) {
        for (const z of [-0.54, 0.54]) {
          k.add(
            new T.TorusGeometry(0.32, 0.017, 6, 24),
            '#201e1c',
            new T.Matrix4().makeRotationY(Math.PI / 2).setPosition(0, 0.34, z),
          );
          for (let i = 0; i < 6; i++) {
            k.add(
              new T.BoxGeometry(0.005, 0.62, 0.005),
              '#a8a8a2',
              Shops.M(0, 0.34, z, (i * Math.PI) / 6),
            );
          }

          k.disc(0, 0.34, z, 0.03, 0.08, '#8f8f88', 'x', 8);
        }

        const bar = (y0, z0, y1, z1) =>
          k.add(
            new T.CylinderGeometry(0.016, 0.016, Math.hypot(y1 - y0, z1 - z0), 6),
            p.paint,
            Shops.M(0, (y0 + y1) / 2, (z0 + z1) / 2, Math.atan2(z1 - z0, y1 - y0)),
          );
        bar(0.34, -0.54, 0.9, -0.38);
        bar(0.86, -0.4, 0.32, 0.06);
        bar(0.82, -0.38, 0.82, 0.22);
        bar(0.32, 0.06, 0.92, 0.26);
        bar(0.34, 0.54, 0.32, 0.06);
        bar(0.34, 0.54, 0.82, 0.22);
        k.box(0, 0.96, 0.27, 0.15, 0.06, 0.25, '#4a2c1c')
          .box(0, 0.98, -0.38, 0.5, 0.025, 0.025, '#a8a8a2')
          .box(0.24, 0.98, -0.32, 0.03, 0.03, 0.12, '#2a211c')
          .box(-0.24, 0.98, -0.32, 0.03, 0.03, 0.12, '#2a211c')
          .disc(0.04, 0.32, 0.06, 0.09, 0.02, '#77766f', 'x', 12);
      },
      bench(k) {
        for (let i = 0; i < 3; i++) {
          k.box(0, 0.45, -0.14 + i * 0.13, 1.5, 0.035, 0.11, '#7d5a36').box(
            0,
            0.62 + i * 0.13,
            0.2 + i * 0.02,
            1.5,
            0.1,
            0.03,
            '#7d5a36',
          );
        }

        for (const x of [-0.6, 0.6]) {
          k.box(x, 0.22, -0.12, 0.05, 0.44, 0.05, '#2f302c').box(
            x,
            0.45,
            0.2,
            0.05,
            0.9,
            0.05,
            '#2f302c',
          );
        }
      },
      bin(k) {
        k.add(new T.CylinderGeometry(0.2, 0.16, 0.66, 12), '#77807a', Shops.M(0, 0.35, 0));
        k.disc(0, 0.69, 0, 0.215, 0.04, '#8d958e', 'y', 12).disc(
          0,
          0.74,
          0,
          0.03,
          0.06,
          '#5d645f',
          'y',
          6,
        );
      },
      ...Street.make,
      ...Goods.make,
      basin(k) {
        k.disc(0, 0.5, 0, 0.17, 1, '#4a5049', 'y', 12)
          .disc(0, 1.03, 0, 0.2, 0.06, '#4a5049', 'y', 12)
          .add(new T.SphereGeometry(0.16, 12, 6, 0, 6.3, 0, 1.6), '#4a5049', Shops.M(0, 1.05, 0));
        k.add(new T.CylinderGeometry(0.018, 0.018, 0.2, 6), '#8d8264', Shops.M(0, 0.84, 0.24, 1.2));
        k.disc(0, 0.02, 0.3, 0.24, 0.06, '#a0957f', 'y', 14).disc(
          0,
          0.055,
          0.3,
          0.15,
          0.01,
          '#4b5a5c',
          'y',
          12,
        );
      },
      cat(k, p) {
        const c = p.paint || '#4a4640';
        const b = (x, y, z, r, sx, sy, sz) => Shops.ball(k, x, y, z, r, c, sx, sy, sz, 2);
        b(0, 0.1, 0.02, 0.12, 0.9, 0.8, 1.6);
        b(0, 0.16, -0.2, 0.068, 1, 1, 1);
        for (const s of [-1, 1]) {
          k.add(new T.ConeGeometry(0.022, 0.05, 4), c, Shops.M(s * 0.035, 0.235, -0.2));
          b(s * 0.05, 0.035, -0.15, 0.03, 1, 0.8, 2.4);
        }

        b(0.1, 0.035, 0.17, 0.022, 1.2, 1, 5);
      },
      fountain(k) {
        // a moulded basin on two steps, a baluster and an upper bowl
        const turn = (list, seg = 40) =>
          k.add(
            new T.LatheGeometry(
              (list[0][1] > list.at(-1)[1] || (list[0][0] < list.at(-1)[0] && list[0][1] > 0.3)
                ? list.slice().reverse()
                : list
              ).map(([r, y]) => new T.Vector2(r, y)),
              seg,
            ),
            '#b8ad97',
          );
        k.of('stone');
        turn([
          [0, 0.13],
          [1.78, 0.13],
          [1.8, 0.115],
          [1.8, -0.3],
        ]);
        turn([
          [1.2, 0.25],
          [1.52, 0.25],
          [1.54, 0.235],
          [1.54, 0.12],
        ]);
        turn([
          [1.02, 0.56],
          [1.05, 0.7],
          [1.1, 0.735],
          [1.21, 0.735],
          [1.255, 0.71],
          [1.265, 0.67],
          [1.24, 0.635],
          [1.19, 0.62],
          [1.215, 0.56],
          [1.2, 0.47],
          [1.12, 0.37],
          [1.06, 0.32],
          [1.1, 0.29],
          [1.16, 0.28],
          [1.17, 0.24],
        ]);
        turn(
          [
            [0.0, 0.6],
            [0.3, 0.6],
            [0.31, 0.66],
            [0.26, 0.7],
            [0.17, 0.75],
            [0.145, 0.84],
            [0.175, 0.95],
            [0.205, 1.02],
            [0.19, 1.09],
            [0.14, 1.13],
            [0.16, 1.17],
            [0.22, 1.19],
          ],
          24,
        );
        turn(
          [
            [0.1, 1.345],
            [0.4, 1.355],
            [0.55, 1.425],
            [0.585, 1.44],
            [0.62, 1.425],
            [0.625, 1.39],
            [0.58, 1.35],
            [0.5, 1.28],
            [0.34, 1.215],
            [0.2, 1.18],
          ],
          36,
        );
        turn(
          [
            [0.1, 1.35],
            [0.075, 1.45],
            [0.07, 1.56],
            [0.105, 1.62],
            [0.12, 1.67],
            [0.085, 1.72],
            [0.0, 1.735],
          ],
          18,
        );
        // time on the stone: slime where the water stands and runs, soot under the rims, dirt near
        // the ground, joints between the blocks
        for (let i = 0; i < k.p.length; i += 3) {
          const x = k.p[i];
          const y = k.p[i + 1];
          const z = k.p[i + 2];
          const r = Math.hypot(x, z);
          const a = Math.atan2(z, x);
          const nz = city.noise(a * 3 + 20, y * 5);
          const jets =
            Math.max(...[0, 1, 2, 3].map((q) => Math.cos(a - 0.4 - (q * Math.PI) / 2))) ** 24;
          const wet_ =
            r < 1.13 && y < 0.735 && y > 0.5
              ? 1
              : r < 0.3 && y < 1.2
                ? 0.55
                : r > 0.28 && r < 0.63 && y > 1.15 && y < 1.4
                  ? 0.35 + 0.5 * jets
                  : r > 1 && r < 1.27 && y < 0.72
                    ? 0.15 + 0.55 * jets * nz
                    : 0;
          const soil = (y < 0.3 ? 0.32 * nz : 0) + (k.n[i + 1] < -0.2 ? 0.3 : 0) + 0.12 * nz;
          const f = 1 - Math.min(0.6, soil + wet_ * 0.45);
          k.c[i] *= f * (1 - 0.28 * wet_);
          k.c[i + 1] *= f * (1 - 0.1 * wet_);
          k.c[i + 2] *= f * (1 - 0.3 * wet_);
        }

        for (const [r, y, n] of [
          [1.8, 0.0, 14],
          [1.54, 0.19, 12],
        ]) {
          for (let i = 0; i < n; i++) {
            const a = ((i + 0.5) / n) * Math.PI * 2;
            k.box(
              Math.cos(a) * (r - 0.06),
              y + (r > 1.7 ? 0.02 : -0.0),
              Math.sin(a) * (r - 0.06),
              0.13,
              r > 1.7 ? 0.225 : 0.125,
              0.006,
              '#6d6455',
              -a,
            );
          }
        }

        k.of();
        for (let i = 0; i < 4; i++) {
          const a = (i * Math.PI) / 2 + 0.4;
          k.add(
            new T.SphereGeometry(0.05, 10, 8),
            '#a89d86',
            new T.Matrix4().setPosition(Math.cos(a) * 0.61, 1.4, Math.sin(a) * 0.61),
          );
        }
      },
      bollard(k) {
        k.of('stone')
          .disc(0, 0.4, 0, 0.13, 0.8, '#b7ab93', 'y', 12)
          .add(
            new T.SphereGeometry(0.14, 12, 8),
            '#b7ab93',
            new T.Matrix4().setPosition(0, 0.82, 0),
          );
      },
      bed(k, p, leaves) {
        // a round stone bed with a tree and flowers, in the middle of a small square
        k.of('stone')
          .add(
            new T.LatheGeometry(
              [
                [1.62, 0.3],
                [1.62, 0.44],
                [1.66, 0.47],
                [1.88, 0.47],
                [1.92, 0.44],
                [1.9, 0.36],
                [1.84, 0.33],
                [1.86, -0.3],
              ]
                .reverse()
                .map(([r, y]) => new T.Vector2(r, y)),
              36,
            ),
            '#b3a88f',
          )
          .of();
        k.disc(0, 0.33, 0, 1.64, 0.1, '#5a4a36', 'y', 30);
        make.tree(k, p, leaves);
        for (let i = 0; i < 90; i++) {
          const a = rnd() * 6.283;
          const r = Math.sqrt(rnd()) * 1.5;
          if (r > 0.3) {
            leaves.add(
              Math.cos(a) * r,
              0.42 + rnd() * 0.12,
              Math.sin(a) * r,
              0.1 + rnd() * 0.08,
              pick(['#6b8349', '#7a8f52', '#5d7741']),
              'grass',
              2,
            );
          }
        }

        for (let i = 0; i < 26; i++) {
          const a = rnd() * 6.283;
          const r = 1.05 + rnd() * 0.42;
          leaves.add(
            Math.cos(a) * r,
            0.5 + rnd() * 0.12,
            Math.sin(a) * r,
            0.07 + rnd() * 0.03,
            pick(['#d8505a', '#e0b83a', '#e8e0d0']),
            'bloom',
            2,
          );
        }
      },
      tree(k, p, leaves) {
        // a leaning trunk that forks into boughs, each carrying its own cloud of leaves
        k.of('bark');
        const limb = (a, b, r0, r1) => {
          const d = new T.Vector3().subVectors(b, a);
          const m = new T.Matrix4().compose(
            a.clone().addScaledVector(d, 0.5),
            new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize()),
            new T.Vector3(1, 1, 1),
          );
          k.add(new T.CylinderGeometry(r1, r0, d.length() * 1.03, 9), '#6d5a49', m);
        };

        const V = (x, y, z) => new T.Vector3(x, y, z);
        const bough = (pts, r0, r1, seg = 9) => {
          const c = new T.CatmullRomCurve3(pts);
          const n = Math.max(4, Math.round(c.getLength() * 4));
          const g = new T.TubeGeometry(c, n, 1, seg);
          const P = g.attributes.position;
          const m = seg + 1;
          for (let i = 0; i < P.count; i++) {
            const u = Math.floor(i / m) / n;
            const q = c.getPointAt(u);
            const a = ((i % m) / seg) * 6.283;
            const e =
              (r0 + (r1 - r0) * u) *
              (1 + 0.13 * Math.sin(a * 3 + u * 9) + 0.07 * Math.sin(a * 5 - u * 17));
            P.setXYZ(
              i,
              q.x + (P.getX(i) - q.x) * e,
              q.y + (P.getY(i) - q.y) * e,
              q.z + (P.getZ(i) - q.z) * e,
            );
          }

          g.computeVertexNormals();
          k.add(g, '#6d5a49', new T.Matrix4());
        };

        const trunk = [
          V(0, -0.15, 0),
          V(0.05, 0.5, 0.02),
          V(0.12, 1.3, 0.05),
          V(0.02, 2.2, 0.12),
          V(0.1, 3.1, 0.08),
          V(0.22, 4.1, 0.02),
          V(0.15, 4.9, -0.06),
        ];
        const stem = new T.CatmullRomCurve3(trunk);
        bough(trunk, 0.2, 0.06, 12);
        for (let i = 0; i < 6; i++) {
          const a = i * 1.05 + 0.4;
          const q = V(Math.cos(a) * 0.42, -0.12, Math.sin(a) * 0.42);
          bough(
            [
              V(Math.cos(a) * 0.06, 0.55 + rnd() * 0.2, Math.sin(a) * 0.06),
              V(Math.cos(a) * 0.19, 0.16, Math.sin(a) * 0.19),
              q,
            ],
            0.09,
            0.04,
            7,
          );
        } // roots spreading at the foot

        const tones = ['#5d7a45', '#688750', '#56723f', '#759459'];
        const core = V(0.1, 3.9, 0);
        for (let i = 0; i < 11; i++) {
          const a = i * 2.4 + 0.3;
          const from = stem.getPointAt(0.52 + (0.44 * i) / 11);
          const out = i > 8 ? 0.5 : 1.15 + rnd() * 1.05;
          const E = V(
            from.x + Math.cos(a) * out,
            from.y + 0.75 + rnd() * 0.9,
            from.z + Math.sin(a) * out,
          );
          const M2 = from
            .clone()
            .lerp(E, 0.5)
            .add(V(0, -0.14 + rnd() * 0.1, 0));
          bough([from, M2, E], 0.062, 0.018, 6);
          for (let t = 0; t < 3; t++) {
            const b = a + (t - 1) * 1.1;
            const C = V(
              E.x + Math.cos(b) * (0.25 + rnd() * 0.5),
              E.y + (rnd() - 0.3) * 0.6,
              E.z + Math.sin(b) * (0.25 + rnd() * 0.5),
            );
            bough([M2.clone().lerp(E, 0.6), E.clone().lerp(C, 0.4), C], 0.022, 0.008, 5);
            const R = 0.5 + rnd() * 0.28;
            const tone = pick(tones);
            for (let q = 0; q < 13; q++) {
              const n = V(rnd() - 0.5, (rnd() - 0.45) * 0.75, rnd() - 0.5)
                .normalize()
                .multiplyScalar(R * (0.35 + rnd() * 0.7));
              leaves.add(
                C.x + n.x,
                C.y + n.y,
                C.z + n.z,
                0.24 + rnd() * 0.13,
                rnd() < 0.25 ? pick(tones) : tone,
                'tree',
                1,
                n.clone().normalize(),
                core,
              );
            }
          }
        }

        k.of();
      },
    };
    for (const q of city.sites) {
      root.add(Site.build({ city, dark, snow, wet, stuff }, q));
    }

    root.add(
      ...Street.signs(
        Signs.place(
          city,
          lit.filter((l) => !l.shop),
        ),
        city,
        stuff,
      ),
    );
    const rnd2 = city.random(def.seed + 31);
    {
      const t = Street.trench(city, earth, snow);
      if (t) {
        root.add(t);
      }
    }

    for (const f of def.flags || []) {
      const g = Street.flag(city, f, stuff, rnd2);
      if (g) {
        root.add(g);
        if (!anim.includes(Water.breeze)) {
          anim.push(Water.breeze);
        }
      }
    }

    yield 0.86;
    root.add(
      ...Roadblock.build(city, {
        dark,
        stuff,
        crumple,
        rnd: city.random(def.seed + 67),
        noise: city.noise,
      }),
    );
    let n = 0;
    for (const p of def.props) {
      if (++n % 12 === 0) {
        yield 0.86 + (0.07 * n) / def.props.length;
      }

      if (p.type === 'line') {
        // washing across the alley
        const up = p.high || 5.4;
        const y = city.smooth(p.a[0], p.a[1]) + up;
        const L = Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1]);
        const g = new T.Group();
        g.position.set(p.a[0], y, p.a[1]);
        g.rotation.y = -Math.atan2(p.b[1] - p.a[1], p.b[0] - p.a[0]);
        const sag = (x) => -0.16 * (1 - ((2 * x) / L - 1) ** 2);
        const k = new Parts();
        const S = 14;
        for (let i = 0; i < S; i++) {
          const a = (L * i) / S;
          const b = (L * (i + 1)) / S;
          const h = sag(b) - sag(a);
          k.add(
            new T.CylinderGeometry(0.006, 0.006, Math.hypot(b - a, h), 5),
            '#cfc8b8',
            new T.Matrix4()
              .makeRotationZ(-Math.PI / 2 + Math.atan2(h, b - a))
              .setPosition((a + b) / 2, (sag(a) + sag(b)) / 2, 0),
          );
        }

        p.posts?.forEach((post, i) => {
          if (post) {
            k.of('wood')
              .add(
                new T.CylinderGeometry(0.045, 0.06, up + 0.5, 7),
                '#5e4c3a',
                new T.Matrix4().makeTranslation(i ? L : 0, -up / 2 - 0.15, 0),
              )
              .of();
          }
        });
        if (!wet && !snow) {
          for (let s = 0.45; s < L - 0.75;) {
            const kind = pick(['sheet', 'sheet', 'shirt', 'towel', 'towel', 'socks']);
            const w =
              kind === 'sheet'
                ? 0.95 + rnd() * 0.5
                : kind === 'shirt'
                  ? 0.62
                  : kind === 'socks'
                    ? 0.34
                    : 0.42 + rnd() * 0.14;
            if (s + w > L - 0.3) {
              break;
            }

            const q = Water.cloth(
              kind,
              w,
              rnd,
              pick(
                kind === 'sheet'
                  ? ['#f0ebdf', '#e8e2d2', '#ece4d0']
                  : ['#e9e2d2', '#b9685a', '#8398a4', '#d3b77e', '#efe9db', '#7d8c74', '#c9a09a'],
              ),
            );
            q.position.set(s, 0, 0);
            q.userData.line = [s, sag];
            q.geometry.attributes.position.array.forEach((v, i, a) => {
              if (i % 3 === 0) {
                a[i + 1] += sag(s + v);
              }
            });
            g.add(q);
            for (const u of [0.04, w - 0.04]) {
              k.box(s + u, sag(s + u) - 0.012, 0, 0.014, 0.06, 0.02, '#a88a5c');
            }

            s += w + 0.07 + rnd() * 0.2;
          }
        }

        g.add(new T.Mesh(k.geo(), stuff));
        anim.push(Water.breeze);
        root.add(g);
        continue;
      }

      if (!make[p.type]) {
        continue;
      }

      const k = new Parts();
      const leaves = new Leaves(rnd, snow);
      make[p.type](k, p, leaves, city.noise, rnd2);
      const m = new T.Mesh(k.geo(), p.type === 'scooter' ? enamel : stuff);
      {
        const l = leaves.mesh();
        if (l) {
          m.add(l);
        }
      }

      if (p.lamp) {
        m.add(Street.lantern(dark));
      }

      if (p.type === 'fountain') {
        const w = Water.fountain(city.ground(p.x, p.z), snow, dark);
        m.add(w.g);
        anim.push(w.update);
      }

      if (p.type === 'bicycle') {
        m.geometry.rotateZ(0.11);
      }

      m.position.set(p.x, city.ground(p.x, p.z), p.z);
      m.rotation.y = -(p.heading || 0);
      m.castShadow = m.receiveShadow = true;
      root.add(m);
      props.push({
        p,
        m,
        o: city.obstacles.find((o) => o.prop === p),
        at: m.position.clone(),
        turn: m.quaternion.clone(),
      });
    }

    root.add(...green.meshes());
    if (def.wealth && !snow) {
      root.add(...Street.litter(city, stuff));
    }

    // Dark where things stand on the ground, so nothing seems to float.
    {
      const FEET = {
        ...Goods.FEET,
        barrier: [
          [-0.47, 0, 0.12, 0.5],
          [0.47, 0, 0.12, 0.5],
          [0, 0, 1.4, 0.5],
        ],
        warning: [[0, 0, 0.6, 0.5]],
        barrow: [
          [0, -0.6, 0.12, 0.3],
          [0, 0, 0.7, 1.3],
        ],
        sand: [[0, 0, 2.3, 2]],
        stones: [[0, 0, 1.3, 1.2]],
        pot: [[0, 0, 0.62, 0.62]],
        table: [
          [0, 0, 0.55, 0.55],
          [0, 0, 1.1, 1.1],
        ],
        chair: [
          [-0.2, -0.2, 0.16, 0.16],
          [0.2, -0.2, 0.16, 0.16],
          [-0.2, 0.2, 0.16, 0.16],
          [0.2, 0.2, 0.16, 0.16],
          [0, 0, 0.7, 0.7],
        ],
        fountain: [[0, 0, 4.3, 4.3]],
        tree: [[0, 0, 1.5, 1.5]],
        bed: [[0, 0, 4.5, 4.5]],
        bollard: [[0, 0, 0.5, 0.5]],
        bin: [[0, 0, 0.66, 0.66]],
        basin: [[0, 0, 0.62, 0.62]],
        bicycle: [
          [0, -0.54, 0.14, 0.5],
          [0, 0.54, 0.14, 0.5],
          [0, 0, 0.4, 1.9],
        ],
        scooter: [
          [0, -0.62, 0.2, 0.5],
          [0, 0.6, 0.2, 0.5],
          [0, 0, 0.75, 1.9],
        ],
        crate: [[0, 0, 0.85, 0.68]],
        board: [[0, 0, 0.75, 0.6]],
        bench: [
          [-0.62, 0, 0.3, 0.6],
          [0.62, 0, 0.3, 0.6],
          [0, 0, 1.8, 0.8],
        ],
        pole: [[0, 0, 0.4, 0.4]],
      };
      const list = [];
      for (const q of props) {
        const p = q.p;
        const h = p.heading || 0;
        const c = Math.cos(h);
        const s = Math.sin(h);
        q.dots = [list.length, 0];
        for (const [x, z, w, l] of FEET[p.type] || []) {
          const X = p.x + x * c - z * s;
          const Z = p.z + x * s + z * c;
          list.push([
            X,
            [
              [-1, -1],
              [1, -1],
              [1, 1],
              [-1, 1],
            ].map(([i, j]) => {
              const a = (i * w) / 2;
              const b = (j * l) / 2;
              const gx = X + a * c - b * s;
              const gz = Z + a * s + b * c;
              return (
                (Math.hypot(w, l) > 1.2
                  ? city.smooth(gx, gz) + Math.max(0, city.ground(X, Z) - city.smooth(X, Z))
                  : city.ground(X, Z) + (city.smooth(gx, gz) - city.smooth(X, Z))) + 0.012
              );
            }),
            Z,
            w,
            l,
            h,
          ]);
        }

        q.dots[1] = list.length;
      }

      const m = Surface.touches(list, 0.62);
      const P = m.geometry.attributes.position;
      root.add(m);
      clearDots = (q) => {
        if (!q.dots) {
          return;
        }

        for (let i = q.dots[0] * 4; i < q.dots[1] * 4; i++) {
          P.setY(i, -50);
        }

        P.needsUpdate = true;
        q.wiped = q.dots;
        q.dots = null;
      };

      const flat_ = P.array.slice();
      setDots = (q) => {
        if (!q.wiped) {
          return;
        }

        for (let i = q.wiped[0] * 4; i < q.wiped[1] * 4; i++) {
          P.setY(i, flat_[i * 3 + 1]);
        }

        P.needsUpdate = true;
        q.dots = q.wiped;
        q.wiped = null;
      };
    }

    yield 0.93;
    // ---------- traffic lights
    const lamps = { red: [], amber: [], green: [] };
    const COL = {
      red: ['#ff3b28', '#3a100c'],
      amber: ['#ffb52e', '#3a2a0c'],
      green: ['#3dffa0', '#0c3320'],
    };
    for (const s of def.signals) {
      const g = new T.Group();
      const k = new Parts();
      const y = city.ground(s.x, s.z);
      if (s.hang) {
        k.box(0, 3.24, 0, 11, 0.02, 0.02, '#2a2826');
      } else {
        k.disc(0, 1.3, 0, 0.055, 2.6, '#6a675f', 'y', 10);
      }

      k.box(0, 2.75, 0, 0.3, 0.88, 0.24, '#33403a');
      g.add(new T.Mesh(k.geo(), stuff));
      ['red', 'amber', 'green'].forEach((n, i) => {
        const m = new T.Mesh(
          new T.CircleGeometry(0.105, 18),
          new T.MeshBasicMaterial({ color: '#111' }),
        );
        m.position.set(0, 3.03 - i * 0.28, 0.125);
        g.add(m);
        lamps[n].push(m);
        const q = new T.Sprite(
          new T.SpriteMaterial({
            map: aura(),
            color: COL[n][0],
            transparent: true,
            depthWrite: false,
            blending: T.AdditiveBlending,
            opacity: dark ? 0.55 : wkey === 'clear' ? 0.16 : 0.3,
          }),
        );
        q.position.set(0, 0, 0.06);
        q.scale.setScalar(dark ? 0.95 : 0.6);
        m.add(q);
      });
      g.position.set(s.x, y + (s.hang ? s.hang - 2.75 : 0), s.z);
      g.rotation.y = s.hang ? 0 : -0.12;
      root.add(g);
    }

    const signal = (on) => {
      for (const n in lamps) {
        for (const m of lamps[n]) {
          m.material.color.set(COL[n][on === n ? 0 : 1]).multiplyScalar(on === n ? 1.5 : 1);
          m.children[0].visible = on === n;
        }
      }

      showing = on;
    };

    let showing = 'red';
    const beam = { red: [1, 0.16, 0.08], amber: [1, 0.6, 0.16], green: [0.14, 0.9, 0.5] };

    // ---------- the parking bay
    const bayMat = new T.MeshBasicMaterial({
      color: '#ffe08a',
      transparent: true,
      side: T.DoubleSide,
    });
    const fillMat = new T.MeshBasicMaterial({
      color: '#ffd76a',
      transparent: true,
      opacity: 0.15,
      side: T.DoubleSide,
      depthWrite: false,
    });
    let marks = [];

    // Drawn anew when the player takes on another job.
    function outline(B) {
      for (const m of marks) {
        root.remove(m);
        m.geometry.dispose();
      }

      const sketch = new Skin();
      const fill = new Skin();
      const line = (u, f, w, l, a) => {
        const c = Math.cos(B.heading);
        const s = Math.sin(B.heading);
        const x = B.x + u * c + f * s;
        const z = B.z + u * s - f * c;
        const n = up(x, z);
        const A = B.heading + a;
        const C = Math.cos(A);
        const S = Math.sin(A);
        const q = [
          [-w / 2, -l / 2],
          [w / 2, -l / 2],
          [w / 2, l / 2],
          [-w / 2, l / 2],
        ].map(([i, j]) => {
          const X = x + i * C + j * S;
          const Z = z + i * S - j * C;
          return [X, city.smooth(X, Z) + 0.035, Z];
        });
        sketch.quad(...q, n, white);
      };

      for (let f = -B.length / 2 + 0.35; f < B.length / 2; f += 0.78) {
        for (const u of [-B.width / 2, B.width / 2]) {
          line(u, f, 0.09, 0.5, 0);
        }
      }

      for (let u = -B.width / 2 + 0.2; u < B.width / 2; u += 0.6) {
        for (const f of [-B.length / 2, B.length / 2]) {
          line(u, f, 0.09, 0.4, Math.PI / 2);
        }
      }

      {
        const c = Math.cos(B.heading);
        const s = Math.sin(B.heading);
        for (let i = 0; i < 6; i++) {
          const q = [
            [-1, i],
            [1, i],
            [1, i + 1],
            [-1, i + 1],
          ].map(([u, k]) => {
            const U = (u * B.width) / 2;
            const f = -B.length / 2 + (B.length * k) / 6;
            const X = B.x + U * c + f * s;
            const Z = B.z + U * s - f * c;
            return [X, city.smooth(X, Z) + 0.03, Z];
          });
          fill.quad(...q, [0, 1, 0], white);
        }
      }

      marks = [sketch.mesh(bayMat, false), fill.mesh(fillMat, false)];
      root.add(...marks);
    }

    outline(def.bay);

    // ---------- light and sky
    const grey = { clear: 0, fog: 0.75, rain: 0.8, snow: 0.6 }[wkey];
    const haze = dark
      ? '#1a2032'
      : { fog: '#d2cabb', rain: '#99999a', snow: '#dad9d6', clear: time.low }[wkey];
    const top = new T.Color(time.sky).lerp(new T.Color(dark ? '#141a2a' : haze), grey);
    const low = new T.Color(time.low).lerp(new T.Color(haze), grey ? 1 : 0);
    const sunDir = new T.Vector3(...time.sun).normalize();
    const dome = new T.Mesh(
      new T.SphereGeometry(400, 24, 16),
      new T.ShaderMaterial({
        side: T.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          top: {
            value: dark || grey ? top : top.clone().offsetHSL(0, 0.14, 0).multiplyScalar(1.45),
          },
          low: { value: low },
          sun: { value: sunDir },
          tint: { value: new T.Color(time.light) },
          clear: { value: (1 - grey) ** 2 * (dark ? 0.25 : 1) },
          stars: { value: dark ? 1 - grey : 0 },
        },
        vertexShader: `
            varying vec3 d;
            void main() {
              d = normalize(position);
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
            }
          `,
        fragmentShader: `
          varying vec3 d;
          uniform vec3 top, low, sun, tint;
          uniform float clear, stars;
          float h(vec2 p) {
            return fract(sin(dot(p, vec2(12.98, 78.23))) * 43758.5);
          }
          float n(vec2 p) {
            vec2 i = floor(p), f = fract(p);
            f = f * f * (3. - 2. * f);
            return mix(mix(h(i), h(i + vec2(1, 0)), f.x),
                mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y);
          }
          void main() {
            vec3 v = normalize(d);
            float y = max(v.y, 0.);
            vec3 c = mix(low, top, min(1., pow(y, .5) * 1.15));
            float s = max(dot(v, sun), 0.);
            c += tint * (pow(s, 8.) * .28 + pow(s, 900.) * 2.) * clear;
            vec2 q = v.xz / (y + .12) * 1.3;
            float k = n(q) * .55 + n(q * 2.3) * .3 + n(q * 5.) * .15;
            c = mix(c, mix(low, vec3(1.), .6) * 1.12,
                smoothstep(.5, .85, k) * .75 * clear * smoothstep(.02, .25, y));
            c += step(.9985, h(floor(v.xz / (y + .3) * 160.))) * stars * .7;
            gl_FragColor = vec4(c, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          }
        `,
      }),
    );
    dome.renderOrder = -1;
    root.add(dome);
    const hemi = new T.HemisphereLight(
      top.clone().lerp(new T.Color('#fff'), dark ? 0.05 : 0.45),
      new T.Color(time.ground),
      time.ambient * (dark ? 1.7 : 1.35),
    );
    root.add(hemi);
    Surface.uniforms.uBounce.value
      .set(dark ? '#7d7a80' : '#bdb3a4')
      // light the walls hand on
      .lerp(new T.Color(grey ? '#a8a196' : '#c4b09a'), dark ? 0.1 : 0.45);
    Surface.uniforms.uMirrorSky.value
      .copy(low)
      .lerp(top, 0.35)
      .multiplyScalar(dark ? 0.5 : 0.95);
    Surface.uniforms.uMirrorWall.value
      .set(dark ? '#17161c' : '#8f7350')
      .multiplyScalar(dark ? 1 : 0.8);
    const sun = new T.DirectionalLight(
      new T.Color(time.light).lerp(new T.Color('#eef2f6'), grey * 0.8),
      time.power * (1 - grey * 0.9),
    );
    sun.castShadow = true;
    sun.shadow.mapSize.setScalar(Surface.quality.shadow);
    Object.assign(sun.shadow.camera, {
      left: -34,
      right: 34,
      top: 34,
      bottom: -34,
      near: 1,
      far: 160,
    });
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.04;
    root.add(sun, sun.target);
    const spots = [];
    if (dark) {
      const g = canvas(128, (c, n) => {
        const q = c.createRadialGradient(64, 64, 0, 64, 64, 64);
        q.addColorStop(0, '#ffffffff');
        q.addColorStop(0.35, '#ffffff66');
        q.addColorStop(1, '#ffffff00');
        c.fillStyle = q;
        c.fillRect(0, 0, n, n);
      });
      const gt = tex(g);
      const add = {
        map: gt,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
        fog: true,
      };
      for (const l of lit) {
        if (!l.shop) {
          const h = new T.Sprite(new T.SpriteMaterial({ ...add, color: '#ffb45a', opacity: 0.75 }));
          h.position.set(...l.p);
          h.scale.setScalar(1.7);
          root.add(h);
        }
      }

      for (let i = 0; i < 4; i++) {
        const p = new T.PointLight('#ffb866', 13, 17, 1.6);
        root.add(p);
        spots.push(p);
      }
    }

    // ---------- rain and snow around the camera
    let fallers = null;
    let splash = null;
    const R = 11;
    const flake =
      snow &&
      tex(
        canvas(32, (c) => {
          const q = c.createRadialGradient(16, 16, 0, 16, 16, 16);
          q.addColorStop(0, '#ffffffff');
          q.addColorStop(0.45, '#ffffffcc');
          q.addColorStop(1, '#ffffff00');
          c.fillStyle = q;
          c.fillRect(0, 0, 32, 32);
        }),
      );
    if (wet) {
      // rings where drops land: each lives a quarter of a second, then lands somewhere else
      const n = 260;
      const ring = tex(
        canvas(64, (c) => {
          c.strokeStyle = '#ffffff';
          c.lineWidth = 4;
          c.beginPath();
          c.arc(32, 32, 25, 0, 7);
          c.stroke();
        }),
      );
      const g = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
      const m = new T.InstancedMesh(
        g,
        new T.MeshBasicMaterial({
          map: ring,
          color: dark ? '#6f7c90' : '#cfd6d8',
          transparent: true,
          opacity: 0.33,
          depthWrite: false,
        }),
        n,
      );
      const M4 = new T.Matrix4();
      const hash = (v) => {
        const q = Math.sin(v) * 43758.5453;
        return q - Math.floor(q);
      };

      m.frustumCulled = false;
      root.add(m);
      splash = (t, cam) => {
        const fx = -Math.sin(cam.yaw) * 5;
        const fz = -Math.cos(cam.yaw) * 5;
        for (let i = 0; i < n; i++) {
          const k = t * 3.6 + i * 0.617;
          const life = k - Math.floor(k);
          const id = Math.floor(k) * 7.13 + i * 3.7;
          m.userData.p ??= [];
          let p = m.userData.p[i];
          if (!p || p.id !== id) {
            const x = cam.x + fx + (hash(id) - 0.5) * 13;
            const z = cam.z + fz + (hash(id + 1.7) - 0.5) * 13;
            p = m.userData.p[i] = {
              id,
              x,
              z,
              y: city.inside(x, z) ? -99 : city.ground(x, z) + 0.02,
            };
          }

          const s = 0.015 + life * 0.085 * (life > 0.92 ? 0 : 1);
          M4.makeScale(s, 1, s).setPosition(p.x, p.y, p.z);
          m.setMatrixAt(i, M4);
        }

        m.instanceMatrix.needsUpdate = true;
      };
    }

    if (wet || snow) {
      const n = wet ? 2400 : 1700;
      const pos = new Float32Array(n * (wet ? 6 : 3));
      const g = new T.BufferGeometry();
      const seeds = Array.from({ length: n }, () => [
        rnd() * R * 2,
        rnd() * 12,
        rnd() * R * 2,
        0.7 + rnd() * 0.6,
      ]);
      g.setAttribute('position', new T.BufferAttribute(pos, 3));
      const o = wet
        ? new T.LineSegments(
            g,
            new T.LineBasicMaterial({
              color: dark ? '#8c9ab0' : '#dfe6ea',
              transparent: true,
              opacity: 0.27,
            }),
          )
        : new T.Points(
            g,
            new T.PointsMaterial({
              color: '#fff',
              map: flake,
              size: 0.055,
              transparent: true,
              opacity: 0.95,
              depthWrite: false,
            }),
          );
      o.frustumCulled = false;
      root.add(o);
      const wrap = (v, m) => ((v % m) + m) % m;
      fallers = (t, cam) => {
        for (let i = 0; i < n; i++) {
          const s = seeds[i];
          const x =
            cam.x - R + wrap(s[0] - cam.x + (snow ? Math.sin(t * 0.9 + i) * 0.4 : 0), R * 2);
          const y = cam.y - 5 + wrap(s[1] - t * (wet ? 15 : 1.5) * s[3] - cam.y, 12);
          const z = cam.z - R + wrap(s[2] - cam.z, R * 2);
          if (wet) {
            pos.set([x, y, z, x + 0.015, y + 0.2 + s[3] * 0.12, z], i * 6);
          } else {
            pos.set([x, y, z], i * 3);
          }
        }

        g.attributes.position.needsUpdate = true;
      };
    }

    Leaves.wind.uWind.value = { clear: 1, fog: 0.45, rain: 1.5, snow: 1.15 }[wkey];
    signal('red');
    yield 0.95;
    const sight = Sight.make(city);
    yield 0.96;
    sight.add([
      ...root.children.filter((o) => o !== trade && !arches.some((a) => a.root === o)),
      ...trade.children,
    ]);
    Surface.uniforms.uLamps.value.forEach((v) => v.set(0, 0, 0, 0));
    Surface.uniforms.uSun.value.set(...sunDir, dark ? 0 : (1 - grey) ** 2);
    const from = new T.Vector3();
    const entries = Street.doors(root, trade, homes);
    const spilt = new Goods.Spilt(root, stuff, rnd2, snow);
    // A stall or crate that lost what was in it is drawn anew, without it.
    const empty = (q) => {
      const k = new Parts();
      const leaves = new Leaves(rnd, snow);
      make[q.p.type](k, q.p, leaves, city.noise, rnd2, true);
      keep(q);
      q.m.geometry.dispose();
      q.m.geometry = k.geo();
      for (const c of q.m.children) {
        c.visible = false;
      }

      q.bare = true;
    };

    const keep = (q) => {
      if (!q.whole) {
        q.whole = q.m.geometry;
        q.m.geometry = q.whole.clone();
      }
    };

    return {
      root,
      mark: outline,
      signal,
      entries,
      rail,
      bell,
      doors: homes,
      sills,
      sees: sight.sees,
      dome,
      sun,
      haze: new T.Color(haze).lerp(low, wkey === 'clear' ? 1 : 0.1),
      density: weather.fog,
      dark,
      bayMat,
      fillMat,
      update(t, dt, focus, cam) {
        const yaw = Math.atan2(cam.x - focus.x, cam.z - focus.z);
        sight.look(cam.x, cam.z);
        pits(focus.x, focus.z);
        for (const a of arches) {
          a.root.visible = !(
            cam.y - city.smooth(cam.x, cam.z) > 6 && a.near(focus.x, focus.z) < 11
          );
        } // seen from high above, the car must not vanish under the roof

        Surface.uniforms.uClock.value = Leaves.wind.uAir.value = t;
        for (const f of anim) {
          f(t);
        }

        dome.position.copy(cam);
        sun.target.position.copy(focus);
        sun.position.copy(focus).addScaledVector(sunDir, 80);
        fallers?.(t, cam);
        if (wet) {
          const v = Surface.uniforms.uLamps.value[6];
          let best = 40;
          v.w = 0;
          for (const m of lamps[showing]) {
            m.getWorldPosition(from);
            const far = Math.hypot(from.x - focus.x, from.z - focus.z);
            if (far < best && cam.z > from.z) {
              best = far;
              v.set(from.x, from.y, from.z, (dark ? 0.8 : 0.3) * Math.min(1, (40 - far) / 12));
            }
          }

          Surface.uniforms.uTint.value[6].setRGB(...beam[showing]);
        } // the traffic light on the wet stones

        splash?.(t, { x: cam.x, z: cam.z, yaw: yaw });
        if (spots.length) {
          const near = lit
            .map((l) => [Math.hypot(l.p[0] - focus.x, l.p[2] - focus.z), l])
            .sort((a, b) => a[0] - b[0]);
          if (wet) {
            Surface.uniforms.uLamps.value.slice(0, 6).forEach((v, i) => {
              const l = near[i];
              l ? v.set(...l[1].p, Math.min(1, Math.max(0, (46 - l[0]) / 12))) : v.set(0, 0, 0, 0);
            });
          }

          spots.forEach((s, i) => {
            const l = near[i][1];
            s.position.set(...l.p);
            s.position.x += l.n[0] * 0.4;
            s.position.z += l.n[2] * 0.4;
            s.intensity = 13 * Math.min(1, Math.max(0, (34 - near[i][0]) / 10));
          });
        }

        if (city.loose) {
          spilt.update(city.loose.bits);
        }

        for (const q of props) {
          if (q.o?.pose) {
            if (q.o.spilt && !q.bare) {
              empty(q);
            }

            if (q.o.dents && q.o.dents.length > (q.bent || 0)) {
              keep(q);
              crumple(q.m, q.o.dents.slice(q.bent || 0));
              q.bent = q.o.dents.length;
            }

            clearDots(q);
            q.m.position.set(...q.o.pose.p);
            q.m.quaternion.set(...q.o.pose.q);
          }
        }
      },
      // The same town for another run: everything that was knocked over stands in its place again.
      renew(next) {
        city = next;
        for (const q of props) {
          q.o = city.obstacles.find((o) => o.prop === q.p);
          if (q.whole) {
            q.m.geometry.dispose();
            q.m.geometry = q.whole;
            q.whole = null;
            for (const c of q.m.children) {
              c.visible = true;
            }
          }

          q.bare = false;
          q.bent = 0;
          q.m.position.copy(q.at);
          q.m.quaternion.copy(q.turn);
          setDots(q);
        }

        spilt.clear();
      },
      // Lets go of the town. What it gives back lets go of the materials too: call that once the
      // next town has been drawn, so that shaders both have in common need not be made again.
      dispose() {
        const shared = new Set(Object.values(Surface.maps));
        const paint = new Set();
        root.traverse((o) => {
          o.geometry?.dispose();
          if (o.material) {
            if (!shared.has(o.material.map) && !o.userData.shared) {
              o.material.map?.dispose();
            }

            paint.add(o.material);
          }
        });
        sun.shadow.map?.dispose();
        return () => {
          for (const m of paint) {
            m.dispose();
          }
        };
      },
    };
  }

  function build(...what) {
    const g = steps(...what);
    for (;;) {
      const { done, value } = g.next();
      if (done) {
        return value;
      }
    }
  }

  window.World = { build, steps, scooter };
})();
