// What closes the main street where it leaves the town: road works at one end, at the other a bus
// and a car that ran into each other. Where it all stands is in "shut" in js/town.js. Everything
// here is built around its own middle, with the front to the north (-z).
(function () {
  'use strict';
  const T = THREE;
  const { Parts } = CarModel;
  const M = Shops.M;
  const tube = (r0, r1, l) =>
    new T.LatheGeometry(
      [
        [r1, -l / 2],
        [r1, l / 2],
        [r0, l / 2],
        [r0, -l / 2],
        [r1, -l / 2],
      ].map(([x, y]) => new T.Vector2(x, y)),
      28,
    ).toNonIndexed();
  const flat = (g) => {
    g.computeVertexNormals();
    return g;
  };

  // ---------- road works
  function roller(k) {
    // a three-wheeled steamroller's younger sister, with a diesel under the bonnet and a tin roof
    const paint = '#b07a2c';
    const dull = '#8f6426';
    const iron = '#4b4844';
    const roll = '#7b766d';
    const dark = '#26231f';
    k.of('metal');
    const drum = (x, z, r, w) => {
      k.add(new T.CylinderGeometry(r, r, w, 36, 1, true).rotateZ(Math.PI / 2), roll, M(x, r, z));
      for (const q of [-1, 1]) {
        k.add(
          new T.RingGeometry(r * 0.84, r, 36).rotateY((q * Math.PI) / 2),
          iron,
          M(x + (q * w) / 2, r, z),
        );
        k.add(
          new T.CircleGeometry(r * 0.84, 32).rotateY((q * Math.PI) / 2),
          dull,
          M(x + q * (w / 2 - 0.05), r, z),
        );
        for (let i = 0; i < 6; i++) {
          k.add(
            new T.BoxGeometry(0.03, r * 1.5, 0.06),
            dull,
            M(x + q * (w / 2 - 0.035), r, z, (i * Math.PI) / 6),
          );
        }

        k.disc(x + q * (w / 2 + 0.01), r, z, 0.1, 0.07, iron, 'x', 14);
      }
    };

    drum(0, -1.62, 0.56, 1.1);
    for (const q of [-1, 1]) {
      drum(q * 0.76, 1.05, 0.74, 0.44);
    }

    k.disc(0, 0.74, 1.05, 0.07, 1.9, iron, 'x', 12);
    for (const q of [-1, 1]) {
      k.box(q * 0.66, 0.72, -1.62, 0.07, 0.5, 0.22, paint);
    }

    // the fork that steers
    k.box(0, 1.23, -1.62, 1.4, 0.1, 0.3, paint).disc(0, 1.35, -1.55, 0.12, 0.3, iron, 'y', 14);
    k.box(0, 0.98, -0.2, 0.5, 0.22, 2.9, dull);
    k.box(0, 1.32, -0.42, 0.82, 0.62, 1.55, paint);
    k.add(
      new T.CylinderGeometry(0.41, 0.41, 1.55, 20, 1, false, 0, Math.PI)
        .rotateZ(Math.PI / 2)
        .rotateY(Math.PI / 2),
      paint,
      M(0, 1.6, -0.42),
    ); // engine
    for (let i = 0; i < 9; i++) {
      k.box(0, 1.12 + i * 0.055, -1.205, 0.6, 0.022, 0.03, dark);
    }

    for (const q of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        k.box(q * 0.415, 1.32, -0.95 + i * 0.13, 0.012, 0.34, 0.05, dark);
      }
    }

    k.disc(0.2, 2.25, -0.55, 0.035, 0.75, iron, 'y', 10)
      .disc(0.2, 2.66, -0.55, 0.05, 0.1, dark, 'y', 10)
      .disc(-0.12, 2.05, -0.8, 0.06, 0.1, iron, 'y', 12);
    k.box(0, 0.86, 1.15, 1.02, 0.06, 1.35, iron);
    k.box(0, 1.22, 1.5, 0.5, 0.08, 0.42, '#3a2b20')
      .box(0, 1.45, 1.72, 0.5, 0.42, 0.06, '#3a2b20')
      .box(0, 1.03, 1.5, 0.12, 0.34, 0.2, iron); // platform and seat
    k.add(new T.CylinderGeometry(0.018, 0.018, 0.7, 8), iron, M(0, 1.5, 0.72, 0.45));
    k.add(
      new T.TorusGeometry(0.2, 0.014, 8, 26).rotateX(Math.PI / 2),
      dark,
      M(0, 1.82, 0.87, 0.45),
    );
    for (const x of [-0.24, 0.27]) {
      k.add(new T.CylinderGeometry(0.011, 0.011, 0.6, 6), iron, M(x, 1.2, 0.62, -0.2));
      k.add(new T.SphereGeometry(0.028, 8, 6), dark, M(x, 1.5, 0.56));
    }

    for (const x of [-0.6, 0.6]) {
      for (const z of [0.15, 1.95]) {
        k.box(x, 1.75, z, 0.04, 1.8, 0.04, iron);
      }
    }

    const n = 14;
    for (let i = 0; i < n; i++) {
      k.box(
        -0.8 + (1.6 * (i + 0.5)) / n,
        2.68 + (i % 2) * 0.018,
        1.05,
        1.6 / n + 0.004,
        0.02,
        2.2,
        i % 2 ? '#8d8a7c' : '#807c6e',
      );
    }

    k.box(0, 2.64, -0.04, 1.6, 0.05, 0.03, iron).box(0, 2.64, 2.14, 1.6, 0.05, 0.03, iron);
    for (const q of [-1, 1]) {
      k.disc(q * 0.33, 1.5, -1.23, 0.085, 0.08, iron, 'z', 16).disc(
        q * 0.33,
        1.5,
        -1.275,
        0.07,
        0.02,
        '#d8d2bc',
        'z',
        16,
      );
    }

    k.box(0, 0.3, 1.9, 0.3, 0.16, 0.12, iron).of();
  }

  function pipes(k) {
    // drains of cement, two on the ground and one on top, held by wedges
    const g = '#a29b8d';
    k.of('stone');
    for (const [z, y, c, x] of [
      [-0.52, 0.5, g, 0],
      [0.52, 0.5, '#979082', 0.06],
      [0, 1.4, '#aaa394', -0.05],
    ]) {
      k.add(tube(0.39, 0.5, 2.5).rotateZ(Math.PI / 2), c, M(x, y, z));
      k.add(tube(0.5, 0.565, 0.22).rotateZ(Math.PI / 2), c, M(x + 1.14, y, z));
    }

    k.of('wood');
    for (const x of [-0.8, 0.8]) {
      for (const q of [-1, 1]) {
        k.box(x, 0.07, q * 1.08, 0.16, 0.14, 0.22, '#7a5a36');
      }
    }

    k.of();
  }

  function tools(k) {
    // a shovel and a pick against the pile, a brazier for the tar
    k.of('metal')
      .add(new T.CylinderGeometry(0.26, 0.2, 0.5, 14, 1, true), '#3a332c', M(0, 0.5, 0))
      .disc(0, 0.3, 0, 0.2, 0.04, '#241d18', 'y', 14)
      .disc(0, 0.72, 0, 0.23, 0.03, '#17130f', 'y', 14);
    for (let i = 0; i < 3; i++) {
      const a = i * 2.1;
      k.box(Math.cos(a) * 0.17, 0.15, Math.sin(a) * 0.17, 0.03, 0.32, 0.03, '#3a332c');
    }

    k.of();
  }

  // ---------- the bus. A town bus with a round face: dark green below, pale green above.
  const L = 8.6;
  const W = 2.44;
  const LOW = 0.4;
  const TOP = 2.86;
  const WAIST = 1.34;

  function bus(dark, crumple, dents) {
    const g = new T.Group();
    const body = new Parts();
    const ring = (z, inset, drop) => {
      // the outline of the body, cut across
      const w = W / 2 - inset;
      const top = TOP - drop;
      const r = 0.42;
      const low = LOW + drop * 0.35;
      const out = [[w - 0.05, low]];
      for (const y of [
        0.55,
        0.8,
        1.05,
        WAIST - 0.03,
        WAIST,
        WAIST + 0.05,
        WAIST + 0.055,
        1.7,
        2.05,
      ]) {
        out.push([w - (y > WAIST + 0.06 ? (y - WAIST) * 0.05 : 0), y]);
      }

      for (let i = 0; i <= 6; i++) {
        const a = ((i / 6) * Math.PI) / 2;
        out.push([w - 0.06 - r + Math.cos(a) * r, top - r * 0.8 + Math.sin(a) * r * 0.8]);
      }

      out.push([(w - 0.06 - r) * 0.5, top + 0.02]);
      const half = out;
      return [
        ...half,
        [0, top + 0.035],
        ...half
          .slice()
          .reverse()
          .map(([x, y]) => [-x, y]),
      ].map(([x, y]) => [x, y, z]);
    };

    const st = [];
    for (let i = 0; i <= 8; i++) {
      const a = ((i / 8) * Math.PI) / 2;
      const R = 0.43;
      st.push([
        -L / 2 + R * 0.8 * (1 - Math.sin(a)),
        R * (1 - Math.cos(a)),
        0.2 * (1 - Math.cos(a)),
      ]);
    }

    st.sort((a, b) => a[0] - b[0]);
    for (let z = -L / 2 + 0.7; z < L / 2 - 0.5; z += 0.42) {
      st.push([z, 0, 0]);
    }

    for (let i = 0; i <= 6; i++) {
      const a = ((i / 6) * Math.PI) / 2;
      const R = 0.4;
      st.push([
        L / 2 - R * 0.6 + R * 0.6 * Math.sin(a),
        R * (1 - Math.cos(a)),
        0.18 * (1 - Math.cos(a)),
      ]);
    }

    const rings = st.map((q) => ring(...q));
    const pos = [];
    const col = [];
    const lower = new T.Color('#3f5c43');
    const line = new T.Color('#d9d2b4');
    const upper = new T.Color('#93a883');
    const roof = new T.Color('#a9b79a');
    const put = (y, ...v) => {
      const c = y < WAIST - 0.01 ? lower : y < WAIST + 0.055 ? line : y < TOP - 0.36 ? upper : roof;
      for (const p of v) {
        pos.push(...p);
        col.push(c.r, c.g, c.b);
      }
    };

    for (let i = 1; i < rings.length; i++) {
      for (let j = 1; j < rings[0].length; j++) {
        const a = rings[i - 1][j - 1];
        const b = rings[i - 1][j];
        const c = rings[i][j];
        const d = rings[i][j - 1];
        const y = (a[1] + b[1] + c[1] + d[1]) / 4;
        put(y, a, c, b);
        put(y, a, d, c);
      }
    }

    for (const [r, back] of [
      [rings[0], false],
      [rings.at(-1), true],
    ]) {
      const n = r.length;
      for (let j = 1; j < n; j++) {
        const a = r[j - 1];
        const b = r[j];
        const m = n - 1 - j;
        const c = r[m];
        const d = r[m + 1];
        if (j > (n - 1) / 2) {
          break;
        }

        const f = back ? [a, b, c, d] : [d, c, b, a];
        const y = (a[1] + b[1]) / 2;
        put(y, f[0], f[1], f[2]);
        put(y, f[0], f[2], f[3]);
      }
    } // both faces

    let geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    smooth(geo);
    const paint = Surface.shade(
      new T.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.38,
        metalness: 0.12,
        side: T.DoubleSide,
      }),
      'plain',
    );
    const skin = new T.Mesh(geo, paint);
    crumple(skin, dents);
    skin.castShadow = skin.receiveShadow = true;
    g.add(skin);
    // everything that is not painted metal. A side is given as z and y, "q" says which one.
    const k = body;
    const chrome = '#a9a89f';
    const rub = '#1d1b19';
    const side = (y) => W / 2 - (y > WAIST + 0.06 ? (y - WAIST) * 0.05 : 0);
    const glass = [];
    const pane = (q, z0, z1, y0, y1) => {
      const x = (y) => q * (side(y) + 0.012);
      const P = [
        [x(y0), y0, z0],
        [x(y0), y0, z1],
        [x(y1), y1, z1],
        [x(y1), y1, z0],
      ];
      glass.push(q > 0 ? P.reverse() : P);
      const m = (y0 + y1) / 2;
      for (const z of [z0, z1]) {
        k.box(q * (side(m) + 0.012), m, z, 0.02, y1 - y0 + 0.05, 0.035, rub);
      }

      for (const y of [y0, y1]) {
        k.box(q * (side(y) + 0.012), y, (z0 + z1) / 2, 0.02, 0.035, z1 - z0 + 0.03, rub);
      }

      if (y1 - y0 > 0.5 && z1 - z0 > 0.5 && y0 > 1.3) {
        k.box(
          q * (side(y1 - 0.24) + 0.018),
          y1 - 0.24,
          (z0 + z1) / 2,
          0.014,
          0.022,
          z1 - z0,
          chrome,
        );
      }
    };

    k.of('metal');
    const doors = [
      [-3.42, -2.62],
      [0.35, 1.35],
      [3.05, 3.85],
    ]; // on the right-hand side
    for (const q of [-1, 1]) {
      let z = -3.42;
      const cuts =
        q > 0
          ? [
              [-2.5, -1.62],
              [-1.54, -0.66],
              [-0.58, 0.24],
              [1.47, 2.2],
              [2.28, 2.96],
            ]
          : [
              [-3.5, -2.76],
              [-2.66, -1.78],
              [-1.7, -0.82],
              [-0.74, 0.14],
              [0.22, 1.1],
              [1.18, 2.06],
              [2.14, 3.02],
              [3.1, 3.84],
            ];
      for (const [a, b] of cuts) {
        pane(q, a, b, 1.5, 2.3);
      }
    }

    for (const [a, b] of doors) {
      const m = (a + b) / 2;
      for (const [c, d] of [
        [a, m - 0.01],
        [m + 0.01, b],
      ]) {
        pane(1, c + 0.07, d - 0.07, 1.36, 2.26);
        pane(1, c + 0.07, d - 0.07, 0.72, 1.22);
      }

      for (const z of [a, m, b]) {
        k.box(side(1.4) + 0.008, 1.42, z, 0.018, 1.9, 0.022, rub);
      }

      k.box(side(0.45) - 0.02, 0.4, m, 0.12, 0.05, b - a, rub);
    }

    for (const q of [-1, 1]) {
      k.box(q * (W / 2 + 0.012), 0.62, 0, 0.02, 0.035, L - 1.3, chrome);
      for (const z of [-2.05, 2.72 - 0.35]) {
        k.add(
          new T.CircleGeometry(0.6, 26, 0, Math.PI).rotateY((q * Math.PI) / 2),
          '#0d0c0b',
          M(q * (W / 2 + 0.004), 0.47, z),
        );
        k.add(
          new T.TorusGeometry(0.6, 0.022, 6, 24, Math.PI).rotateY(Math.PI / 2),
          '#31493a',
          M(q * (W / 2 + 0.006), 0.47, z),
        );
        k.disc(q * (W / 2 - 0.15), 0.47, z, 0.47, 0.28, rub, 'x', 28)
          .disc(q * (W / 2 - 0.005), 0.47, z, 0.27, 0.03, '#8c8778', 'x', 24)
          .disc(q * (W / 2 + 0.015), 0.47, z, 0.1, 0.06, '#5d5a50', 'x', 14);
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4;
          k.disc(
            q * (W / 2 + 0.012),
            0.47 + Math.sin(a) * 0.18,
            z + Math.cos(a) * 0.18,
            0.018,
            0.03,
            '#3c3a35',
            'x',
            8,
          );
        }
      }
    }

    // the face: two panes with a post between them, the number above, round lamps and a grille with
    // bars
    const F = -L / 2 - 0.012;
    const B = L / 2 + 0.012;
    const front = (x0, x1, y0, y1, lean = 0) => {
      glass.push([
        [x1, y0, F],
        [x0, y0, F],
        [x0, y1, F + lean],
        [x1, y1, F + lean],
      ]);
      for (const x of [x0, x1]) {
        k.box(x, (y0 + y1) / 2, F, 0.035, y1 - y0 + 0.05, 0.02, rub);
      }

      for (const y of [y0, y1]) {
        k.box((x0 + x1) / 2, y, F, x1 - x0 + 0.03, 0.035, 0.02, rub);
      }
    };

    front(-0.73, -0.02, 1.46, 2.16);
    front(0.02, 0.73, 1.46, 2.16);
    k.box(0, 2.36, F + 0.02, 1.1, 0.24, 0.06, rub);
    for (const x of [-0.52, 0.52]) {
      k.disc(x, 0.92, F - 0.01, 0.125, 0.07, chrome, 'z', 22)
        .disc(x, 0.92, F - 0.05, 0.1, 0.02, '#e4dfcc', 'z', 22)
        .disc(x * 1.17, 1.17, F, 0.045, 0.05, '#b8742e', 'z', 14);
    }

    for (let i = 0; i < 6; i++) {
      k.box(0, 0.74 + i * 0.07, F - 0.008, 0.62, 0.022, 0.03, chrome);
    }

    k.box(0, 0.92, F, 0.7, 0.46, 0.012, '#20241f');
    k.box(0, 0.47, F - 0.05, 1.5, 0.13, 0.09, chrome);
    for (const q of [-1, 1]) {
      k.add(new T.BoxGeometry(0.36, 0.13, 0.09), chrome, M(q * 0.9, 0.47, F + 0.05, 0, q * -0.6));
    }

    k.box(0, 0.47, B + 0.03, 1.8, 0.12, 0.08, chrome);
    for (const x of [-0.36, 0.36]) {
      k.box(x - 0.1, 1.7, F - 0.02, 0.012, 0.46, 0.012, rub);
    }

    for (const q of [-1, 1]) {
      k.add(
        new T.CylinderGeometry(0.01, 0.01, 0.34, 6),
        chrome,
        M(q * 1.12, 2.0, F + 0.1, 0.5, 0, q * -0.9),
      );
      k.box(q * 1.3, 1.92, F + 0.02, 0.12, 0.24, 0.03, rub);
    }

    {
      glass.push([
        [-0.7, 1.5, B],
        [0.7, 1.5, B],
        [0.68, 2.12, B],
        [-0.68, 2.12, B],
      ]);
      for (const y of [1.5, 2.12]) {
        k.box(0, y, B, 1.42, 0.035, 0.02, rub);
      }

      for (const x of [-0.7, 0.7]) {
        k.box(x, 1.81, B, 0.035, 0.64, 0.02, rub);
      }

      for (const x of [-0.74, 0.74]) {
        k.disc(x, 0.82, B, 0.055, 0.04, '#7d1f17', 'z', 14).disc(
          x,
          0.97,
          B,
          0.04,
          0.04,
          '#b8742e',
          'z',
          14,
        );
      }

      for (let i = 0; i < 7; i++) {
        k.box(0, 0.7 + i * 0.07, B, 0.9, 0.025, 0.02, '#2b3a2e');
      }

      k.disc(-0.95, 0.36, L / 2 - 0.05, 0.035, 0.3, '#3a3733', 'z', 10);
    }

    k.of();
    const rest = new T.Mesh(
      k.geo(),
      Surface.shade(
        new T.MeshStandardMaterial({
          vertexColors: true,
          roughness: 0.5,
          metalness: 0.1,
          side: T.DoubleSide,
        }),
        'plain',
      ),
    );
    rest.castShadow = true;
    g.add(rest);
    {
      const p = [];
      for (const [a, b, c, d] of glass) {
        p.push(...a, ...c, ...b, ...a, ...d, ...c);
      }

      const q = new T.BufferGeometry();
      q.setAttribute('position', new T.Float32BufferAttribute(p, 3));
      q.computeVertexNormals();
      g.add(
        new T.Mesh(
          q,
          new T.MeshStandardMaterial({
            color: dark ? '#14161a' : '#2f3a3c',
            roughness: 0.12,
            metalness: 0.35,
            side: T.DoubleSide,
          }),
        ),
      );
    }

    const sign = (text, w, h, x, y, z, turn, ink = '#efe6c8', back = '#17150f') => {
      const c = document.createElement('canvas');
      c.width = 512;
      c.height = Math.round((512 * h) / w);
      const q = c.getContext('2d');
      q.fillStyle = back;
      q.fillRect(0, 0, c.width, c.height);
      q.fillStyle = ink;
      q.font = `700 ${Math.round(c.height * 0.74)}px "Gill Sans", "Trebuchet MS", "Liberation Sans", Arial, sans-serif`;
      q.textAlign = 'center';
      q.textBaseline = 'middle';
      q.fillText(text, c.width / 2, c.height * 0.54, c.width * 0.92);
      const t = new T.CanvasTexture(c);
      t.colorSpace = T.SRGBColorSpace;
      t.anisotropy = 4;
      const m = new T.Mesh(
        new T.PlaneGeometry(w, h),
        new T.MeshStandardMaterial({
          map: t,
          roughness: 0.6,
          ...(dark ? { emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.35 } : {}),
        }),
      );
      m.position.set(x, y, z);
      m.rotation.y = turn;
      g.add(m);
    };

    sign('12   MERCATO', 1.02, 0.19, 0, 2.36, F - 0.018, Math.PI);
    sign('12', 0.3, 0.2, W / 2 + 0.014 - 0.03, 2.42, -1.1, Math.PI / 2);
    return g;
  }

  // Soft where the metal is round, sharp where it bends.
  function smooth(g) {
    const P = g.attributes.position;
    const n = P.count;
    const sum = new Map();
    const key = (i) =>
      Math.round(P.getX(i) * 500) +
      ',' +
      Math.round(P.getY(i) * 500) +
      ',' +
      Math.round(P.getZ(i) * 500);
    const a = new T.Vector3();
    const b = new T.Vector3();
    const c = new T.Vector3();
    const F = [];
    const N = new Float32Array(n * 3);
    for (let i = 0; i < n; i += 3) {
      a.fromBufferAttribute(P, i);
      b.fromBufferAttribute(P, i + 1).sub(a);
      c.fromBufferAttribute(P, i + 2).sub(a);
      b.cross(c);
      F.push(b.clone().normalize());
      for (let j = 0; j < 3; j++) {
        const s = key(i + j);
        if (!sum.has(s)) {
          sum.set(s, new T.Vector3());
        }

        sum.get(s).add(b);
      }
    }

    for (let i = 0; i < n; i++) {
      const f = F[(i / 3) | 0];
      const v = a.copy(sum.get(key(i))).normalize();
      const o = v.dot(f) > 0.6 ? v : f;
      N.set([o.x, o.y, o.z], i * 3);
    }

    g.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
  }

  // The car that hit it: nobody inside, its nose pushed in.
  function wreck(q, dark, crumple) {
    const s = CARS[q.car];
    const { g } = CarModel.mover(s, q.paint, false, null);
    const z = -s.length / 2;
    const D = [
      [-0.45, 0.55, 0.5],
      [0.1, 0.6, 0.62],
      [0.5, 0.62, 0.55],
      [-0.2, 0.85, 0.4],
      [0.35, 0.9, 0.42],
      [0.62, 0.5, 0.5],
      [-0.62, 0.6, 0.32],
    ].map(([x, y, deep]) => ({
      p: [x * s.width * 0.8, y, z + 0.05],
      d: [-0.12 * x, 0.12, 1],
      deep: deep * 0.62,
    }));
    for (const m of g.children) {
      if (
        m.isMesh &&
        m.userData.shared &&
        m.geometry.attributes.normal &&
        m.geometry.attributes.position.count > 200
      ) {
        m.geometry = m.geometry.clone();
        m.userData.shared = false;
        crumple(m, D);
      }
    }

    return g;
  }

  // Splinters of glass, a bent bumper and what ran out of the radiator.
  function mess(k, q, rnd) {
    k.of('metal');
    for (let i = 0; i < 70; i++) {
      const a = rnd() * 6.283;
      const r = Math.sqrt(rnd()) * 1.5;
      const w = 0.012 + rnd() * 0.03;
      k.add(
        new T.BoxGeometry(w, 0.006, w * (0.5 + rnd())),
        i % 4 ? '#b9c4bd' : '#8c1f16',
        M(Math.cos(a) * r, 0.012, Math.sin(a) * r, rnd() * 0.3, rnd() * 3, rnd() * 0.3),
      );
    }

    k.add(
      new T.CylinderGeometry(0.035, 0.035, 1.05, 8).rotateZ(Math.PI / 2),
      '#a3a29a',
      M(0.95, 0.05, 0.75, 0, 0.7),
    )
      .add(
        new T.TorusGeometry(0.12, 0.014, 6, 20).rotateX(Math.PI / 2),
        '#a3a29a',
        M(-1.1, 0.02, 0.5),
      )
      .of();
  }

  // Puts it all in place: a list of objects.
  function build(city, { dark, stuff, crumple, rnd, noise }) {
    const out = [];
    const put = (g, q, lift = 0) => {
      const s = Math.sin(q.heading);
      const c = Math.cos(q.heading);
      const e = q.reach || 0.6;
      const y = (z, x = 0) => city.ground(q.x - z * s + x * c, q.z + z * c + x * s);
      const a = y(-e);
      const b = y(e);
      const l = y(0, -0.6);
      const r = y(0, 0.6);
      g.position.set(q.x, (a + b) / 2 + lift, q.z);
      g.rotation.set(Math.atan2(a - b, 2 * e), -q.heading, Math.atan2(r - l, 1.2), 'YXZ');
      out.push(g);
    };

    const solid = (f) => {
      const k = new Parts();
      f(k);
      const m = new T.Mesh(k.geo(), stuff);
      m.castShadow = m.receiveShadow = true;
      return m;
    };

    for (const q of city.def.shut || []) {
      if (q.type === 'bus') {
        const g = bus(dark, crumple, q.dents || []);
        put(g, { ...q, reach: 2.2 });
      } else if (q.type === 'wreck') {
        put(wreck(q, dark, crumple), { ...q, reach: 1 });
      } else if (q.type === 'heap') {
        const m = solid((k) => Street.make.sand(k, q, null, noise));
        m.scale.set(q.size, q.size * 1.15, q.size);
        put(m, q);
      } else {
        put(
          solid((k) => ({ roller, pipes, tools, mess })[q.type](k, q, rnd)),
          { ...q, reach: q.type === 'roller' ? 1.4 : 0.5 },
        );
      }

      if (['bus', 'roller'].includes(q.type)) {
        const [w, l] = q.type === 'bus' ? [3.3, 9.6] : [2.6, 5];
        const u = Surface.under(w, l);
        const m = new T.Mesh(u.geo, u.mat);
        out.at(-1).add(m);
      }
    }

    return out;
  }

  window.Roadblock = { build };
})();
