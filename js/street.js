// What people have put in the street for a while: a hole in the road with everything around it,
// flags on leaning poles, the doors that open when somebody goes in, and what lies about where
// nobody sweeps.
(function () {
  'use strict';
  const T = THREE;
  const { Parts } = CarModel;
  const M = Shops.M;
  const RED = '#a63a2e';
  const PALE = '#ddd5c2';
  const WOOD = '#8a6a45';

  // ---------- road works. Each function builds one thing around its own middle; world.js puts it
  // in place.
  const make = {
    barrier(k) {
      // a striped board on two trestles
      const L = 1.24;
      const n = 8;
      k.of('wood');
      for (const z of [-0.02, 0.02]) {
        for (let i = 0; i < n; i++) {
          k.add(
            new T.BoxGeometry(L / n, 0.17, 0.022),
            i % 2 ? PALE : RED,
            M(-L / 2 + (L * (i + 0.5)) / n, 0.84, z),
          );
        }
      }

      k.box(0, 0.36, 0, L * 0.86, 0.05, 0.03, WOOD);
      for (const x of [-L * 0.38, L * 0.38]) {
        for (const s of [-1, 1]) {
          k.add(new T.BoxGeometry(0.05, 0.98, 0.035), WOOD, M(x, 0.45, s * 0.15, s * 0.33));
        }
      }

      k.of();
    },
    sand(k, p, leaves, noise) {
      // tipped off a cart: steep on one side, spread at the foot
      const R = 0.92;
      const H = 0.58;
      const N = 34;
      const K = 13;
      const at = (r, a) => {
        const e = 1 + 0.16 * Math.sin(a * 2 + 1) + 0.09 * Math.sin(a * 5);
        const h = H * Math.max(0, 1 - Math.pow(r, 1.15)) * (1 + 0.12 * Math.sin(a * 3) * r);
        return [
          Math.cos(a) * r * R * e,
          h +
            (noise(Math.cos(a) * r * 5 + 40, Math.sin(a) * r * 5 + 9) - 0.5) *
              0.09 *
              Math.min(1, (1 - r) * 4) -
            0.045,
          Math.sin(a) * r * R * e * 0.86,
        ];
      };

      const pos = [];
      const ix = [];
      for (let j = 0; j <= K; j++) {
        for (let i = 0; i <= N; i++) {
          pos.push(...at(j / K, (i / N) * Math.PI * 2));
        }
      }

      for (let j = 0; j < K; j++) {
        for (let i = 0; i < N; i++) {
          const a = j * (N + 1) + i;
          const b = a + N + 1;
          ix.push(a, a + 1, b, a + 1, b + 1, b);
        }
      }

      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      g.setIndex(ix);
      g.computeVertexNormals();
      k.of('stone').add(g, '#b8986a').of();
    },
    stones(k, p, leaves, noise, rnd) {
      // the cobbles that came out, waiting to go back in
      k.of('stone');
      for (let i = 0; i < 74; i++) {
        const u = i / 74;
        const a = rnd() * 6.283;
        const r = Math.sqrt(rnd()) * 0.46 * (1 - u * 0.72);
        const y = 0.045 + u * 0.24;
        k.add(
          new T.BoxGeometry(0.105, 0.095, 0.105),
          ['#55534e', '#625e56', '#4a4945', '#6d675c'][i % 4],
          M(Math.cos(a) * r, y, Math.sin(a) * r * 0.85, rnd() * 2, rnd() * 3, rnd() * 2),
        );
      }

      for (let i = 0; i < 9; i++) {
        const a = rnd() * 6.283;
        const r = 0.55 + rnd() * 0.3;
        k.add(
          new T.BoxGeometry(0.105, 0.095, 0.105),
          '#5b5851',
          M(Math.cos(a) * r, 0.045, Math.sin(a) * r, 0, rnd() * 3, 0),
        );
      }

      k.of();
    },
    barrow(k) {
      // one iron wheel in front, a dented tray, two handles
      const iron = '#6a6d66';
      k.of('metal');
      k.add(
        new T.TorusGeometry(0.17, 0.022, 6, 20).rotateY(Math.PI / 2),
        '#2b2926',
        M(0, 0.19, -0.62),
      );
      k.disc(0, 0.19, -0.62, 0.035, 0.09, '#4a4844', 'x', 8);
      for (let i = 0; i < 3; i++) {
        k.add(
          new T.BoxGeometry(0.012, 0.32, 0.02),
          '#4a4844',
          M(0, 0.19, -0.62, (i * Math.PI) / 3),
        );
      }

      const top = [
        [-0.31, -0.5],
        [0.31, -0.5],
        [0.27, 0.36],
        [-0.27, 0.36],
      ];
      const low = [
        [-0.17, -0.3],
        [0.17, -0.3],
        [0.18, 0.22],
        [-0.18, 0.22],
      ];
      const P = [];
      const q = (a, b, c, d) => P.push(...a, ...b, ...c, ...a, ...c, ...d);
      const t = (i) => [top[i % 4][0], 0.62, top[i % 4][1]];
      const l = (i) => [low[i % 4][0], 0.34, low[i % 4][1]];
      for (let i = 0; i < 4; i++) {
        q(l(i), t(i), t(i + 1), l(i + 1));
        const s = (v) => [v[0] * 0.97, v[1] + 0.006, v[2] * 0.97];
        q(s(l(i + 1)), s(t(i + 1)), s(t(i)), s(l(i)));
      }

      q(l(0), l(1), l(2), l(3));
      q(
        l(3).map((v, i) => (i === 1 ? v + 0.012 : v)),
        l(2).map((v, i) => (i === 1 ? v + 0.012 : v)),
        l(1).map((v, i) => (i === 1 ? v + 0.012 : v)),
        l(0).map((v, i) => (i === 1 ? v + 0.012 : v)),
      );
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
      g.computeVertexNormals();
      k.add(g, iron);
      k.add(
        new T.SphereGeometry(0.26, 14, 6, 0, 6.3, 0, 1.5).scale(0.95, 0.5, 1.35),
        '#a98b60',
        M(0, 0.5, -0.05),
      );
      k.of('wood');
      for (const s of [-1, 1]) {
        k.add(
          new T.CylinderGeometry(0.017, 0.02, 1.42, 7),
          WOOD,
          M(s * 0.22, 0.43, 0.12, Math.PI / 2 - 0.17, 0, 0),
        );
        k.add(new T.BoxGeometry(0.03, 0.36, 0.03), '#4a4844', M(s * 0.22, 0.18, 0.34, -0.1));
      }

      k.of();
    },
    warning(k) {
      // men at work: a red-edged triangle on a stand
      const tri = (r, z, c) =>
        k.add(
          new T.CylinderGeometry(r, r, 0.014, 3).rotateX(Math.PI / 2).rotateZ(Math.PI),
          c,
          M(0, 0.92, z),
        );
      k.of('metal');
      tri(0.36, 0, '#a5382c');
      tri(0.235, 0.009, '#e5ddc8');
      tri(0.33, -0.009, '#77736a');
      const ink = '#24211e';
      const b = (x, y, w, h, r) =>
        k.add(new T.BoxGeometry(w, h, 0.006), ink, M(x, y, 0.02, 0, 0, r));
      k.add(new T.SphereGeometry(0.022, 10, 6).scale(1, 1, 0.3), ink, M(0.005, 1.035, 0.02));
      b(-0.012, 0.965, 0.032, 0.1, -0.35);
      b(-0.055, 0.895, 0.02, 0.09, -0.5);
      b(0.012, 0.89, 0.02, 0.09, 0.3);
      b(0.035, 0.955, 0.08, 0.014, -0.6);
      b(0.07, 0.895, 0.012, 0.1, 0.5);
      k.add(
        new T.SphereGeometry(0.045, 10, 5, 0, 6.3, 0, 1.57).scale(1, 0.8, 0.15),
        ink,
        M(0.09, 0.845, 0.02),
      );
      for (const [x, z, a, c] of [
        [-0.2, 0.02, 0, 0.1],
        [0.2, 0.02, 0, -0.1],
        [0, -0.2, 0.3, 0],
      ]) {
        k.add(new T.BoxGeometry(0.028, 0.92, 0.028), '#55524b', M(x, 0.45, z, a, 0, c));
      }

      k.of();
    },
  };

  // A lantern with red glass hangs on the trestles at the corners. It is lit in the dark.
  function lantern(dark) {
    const k = new Parts();
    k.disc(0, 0.72, 0.07, 0.05, 0.02, '#2f2c28', 'y', 10).disc(
      0,
      0.87,
      0.07,
      0.045,
      0.03,
      '#2f2c28',
      'y',
      10,
    );
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + 0.4;
      k.box(Math.cos(a) * 0.045, 0.795, 0.07 + Math.sin(a) * 0.045, 0.006, 0.14, 0.006, '#2f2c28');
    }

    const g = new T.Group();
    g.add(new T.Mesh(k.geo(), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 })));
    const glass = new T.Mesh(
      new T.CylinderGeometry(0.036, 0.036, 0.125, 10).translate(0, 0.795, 0.07),
      new T.MeshStandardMaterial({
        color: '#8c1f16',
        roughness: 0.25,
        emissive: '#ff3a1c',
        emissiveIntensity: dark ? 2.6 : 0.12,
      }),
    );
    g.add(glass);
    return g;
  }

  // The trench itself: the paving is cut away over it (see the ground shader), and this is what one
  // sees inside.
  function trench(city, material, snow) {
    const t = city.def.trench;
    if (!t) {
      return null;
    }

    const sk = new Facade.Skin();
    const N = Math.ceil((t.z1 - t.z0) / 0.35);
    const W = 5;
    const lay = [
      [0, '#7d7868'],
      [0.13, '#5f5a4e'],
      [0.2, '#86694a'],
      [0.38, '#6b5139'],
      [1, '#4b3a2a'],
    ];
    const col = (d) => {
      let i = 1;
      while (i < 4 && d > lay[i][0]) {
        i++;
      }

      const a = lay[i - 1];
      const b = lay[i];
      return new T.Color(a[1]).lerp(new T.Color(b[1]), (d - a[0]) / (b[0] - a[0]));
    };

    const n = (x, z) => city.noise(x * 6 + 3, z * 6) - 0.5;
    // points across the hole: down one side, along the floor and up the other. Then the two ends.
    const over = 0.1;
    const y = (x, z, d) => city.smooth(x, z) - (d ? d * t.deep : 0.014);
    const row = (z) => {
      const e0 = t.x0 - over;
      const e1 = t.x1 + over;
      const p = [];
      for (const d of [0, 0.2, 0.55, 1]) {
        p.push([t.x0 + (d ? d * 0.1 + n(d * 3, z) * 0.09 : -over), d, z]);
      }

      for (let i = 1; i < W; i++) {
        p.push([t.x0 + 0.1 + ((t.x1 - t.x0 - 0.2) * i) / W, 1 + n(i, z) * 0.2, z]);
      }

      for (const d of [1, 0.55, 0.2, 0]) {
        p.push([t.x1 - (d ? d * 0.1 + n(d * 3 + 9, z) * 0.09 : -over), d, z]);
      }

      return p;
    };

    const quad = (a, b, c, d, nor) => {
      const P = [a, b, c, d].map(([x, q, z]) => [x, y(x, z, q), z]);
      const k = col(Math.min(1, (a[1] + b[1] + c[1] + d[1]) / 4));
      k.multiplyScalar(3.6 - 0.5 * Math.min(1, (a[1] + c[1]) / 2));
      const o = sk.p.length / 3;
      for (const [i, v] of P.entries()) {
        sk.p.push(...v);
        sk.n.push(...nor);
        const f = 0.85 + 0.35 * (n(v[0] * 3, v[2] * 3) + 0.5);
        sk.c.push(k.r * f, k.g * f, k.b * f);
        sk.s.push(1 - 0.3 * Math.min(1, [a, b, c, d][i][1]), 0);
        sk.t.push((v[0] + v[1]) / 0.9, v[2] / 0.9);
        sk.w.push(3);
      }

      sk.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
    };

    const rows = Array.from({ length: N + 1 }, (_, i) => row(t.z0 + ((t.z1 - t.z0) * i) / N));
    for (let i = 0; i < N; i++) {
      for (let j = 0; j + 1 < rows[0].length; j++) {
        quad(
          rows[i][j],
          rows[i + 1][j],
          rows[i + 1][j + 1],
          rows[i][j + 1],
          j < 3 ? [0.9, 0.43, 0] : j > rows[0].length - 5 ? [-0.9, 0.43, 0] : [0, 1, 0],
        );
      }
    }

    for (const [z, s] of [
      [t.z0, 1],
      [t.z1, -1],
    ]) {
      for (let i = 0; i < 6; i++) {
        const a = t.x0 - over + ((t.x1 - t.x0 + over * 2) * i) / 6;
        const b = t.x0 - over + ((t.x1 - t.x0 + over * 2) * (i + 1)) / 6;
        quad(
          [a, 0, z - s * over],
          [b, 0, z - s * over],
          [b, 0, z + s * 0.01],
          [a, 0, z + s * 0.01],
          [0, 1, 0],
        );
      }
    }

    for (const [z, s] of [
      [t.z0, 1],
      [t.z1, -1],
    ]) {
      for (let i = 0; i < 6; i++) {
        for (const [d0, d1] of [
          [0, 0.3],
          [0.3, 1.05],
        ]) {
          const a = t.x0 + ((t.x1 - t.x0) * i) / 6;
          const b = t.x0 + ((t.x1 - t.x0) * (i + 1)) / 6;
          quad(
            [a, d0, z],
            [b, d0, z],
            [b, d1, z + s * 0.05],
            [a, d1, z + s * 0.05],
            [0, 0.3, s * 0.95],
          );
        }
      }
    }

    const g = new T.Group();
    const m = sk.mesh(material);
    m.castShadow = false;
    g.add(m);
    const k = new Parts();
    const mid = (t.x0 + t.x1) / 2;
    const pipe = (x, d, r, c, z0, z1) => {
      const S = 6;
      const at = (z) => new T.Vector3(x, city.smooth(x, z) - d, z);
      const curve = new T.CatmullRomCurve3(
        Array.from({ length: S + 1 }, (_, i) => at(z0 + ((z1 - z0) * i) / S)),
      );
      k.add(new T.TubeGeometry(curve, S * 2, r, 10), c);
    };

    k.of('metal');
    pipe(mid + 0.12, t.deep * 0.78, 0.085, '#7a5a44', t.z0 + 0.06, t.z1 - 0.06);
    for (const z of [t.z0 + 1.3, t.z0 + 3.4]) {
      k.add(
        new T.TorusGeometry(0.094, 0.02, 6, 16),
        '#5f5148',
        M(mid + 0.12, city.smooth(mid, z) - t.deep * 0.78, z),
      );
    }

    pipe(mid - 0.2, t.deep * 0.9, 0.03, '#4f5a58', t.z0 + 0.06, t.z1 - 0.06);
    k.of('wood');
    for (const z of [t.z0 + 1.05, t.z1 - 1.5]) {
      k.add(
        new T.BoxGeometry(t.x1 - t.x0 + 0.02, 0.07, 0.09),
        WOOD,
        M(mid, city.smooth(mid, z) - 0.2, z),
      );
    }

    k.of(); // props that keep the sides apart
    {
      const heap = [];
      const ix = [];
      const S = 26;
      const H = 6;
      for (let i = 0; i <= S; i++) {
        for (let j = 0; j <= H; j++) {
          const z = t.z0 + 0.1 + ((t.z1 - t.z0 - 0.2) * i) / S;
          const u = j / H;
          const w = 0.34 + 0.1 * n(i * 0.4, 3);
          const X = t.x0 - 0.02 - u * w;
          heap.push(
            X,
            city.smooth(X, z) -
              0.01 +
              Math.sin(u * Math.PI) *
                (0.13 + 0.12 * n(z * 0.5, 9)) *
                Math.min(1, Math.min(i, S - i) / 3) +
              0.05 * n(X * 3, z * 3) * (j && j < H ? 1 : 0),
            z,
          );
        }
      }

      for (let i = 0; i < S; i++) {
        for (let j = 0; j < H; j++) {
          const a = i * (H + 1) + j;
          const b = a + H + 1;
          ix.push(a, a + 1, b, a + 1, b + 1, b);
        }
      }

      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(heap, 3));
      g.setIndex(ix);
      g.computeVertexNormals();
      k.of('stone').add(g, '#6b5438'); // the earth that came out, thrown up along the side
      for (let i = 0; i < 120; i++) {
        const z = t.z0 + 0.1 + ((i * 0.618) % 1) * (t.z1 - t.z0 - 0.2);
        const X = t.x0 - 0.05 - ((i * 7) % 13) * 0.032;
        const r = 0.012 + ((i * 13) % 9) * 0.003;
        k.add(
          new T.IcosahedronGeometry(r, 0),
          i % 4 ? '#5f4a32' : '#6a675f',
          M(
            X,
            city.smooth(X, z) +
              0.02 +
              0.11 * Math.sin(Math.min(1, (t.x0 - 0.02 - X) / 0.36) * Math.PI),
            z,
            i,
            i * 2,
            0,
          ),
        );
      }

      k.of();
    }

    const x = new T.Mesh(
      k.geo(),
      new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }),
    );
    x.receiveShadow = true;
    g.add(x);
    return g;
  }

  // ---------- direction signs: white enamel with black letters on an iron bracket, chipped and
  // rusty where the screws are (places: js/signs.js)
  const BOARD = { wide: 1.36, high: 0.27, tip: 0.17, step: 0.3, low: 2.75 };
  let enamel = null;

  function faces() {
    // all boards on one picture: a row for every text and arrow
    if (enamel) {
      return enamel;
    }

    const W = 1024;
    const H = 204;
    const texts = Object.values(Signs.TEXT);
    const arrows = ['left', 'on', 'right'];
    const c = document.createElement('canvas');
    c.width = W;
    c.height = 2048;
    const g = c.getContext('2d');
    const tip = (W * BOARD.tip) / BOARD.wide;
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    texts.forEach((text, i) =>
      arrows.forEach((arrow, j) => {
        const y = (i * 3 + j) * H;
        const ink = '#24221f';
        const shape = (d) => {
          const l = arrow === 'left' ? tip : 0;
          const r = arrow === 'right' ? tip : 0;
          const k = l || r ? d * 1.25 : d;
          g.beginPath();
          g.moveTo(l ? k : d, y + H / 2);
          g.lineTo(l || d, y + d);
          g.lineTo(W - (r || d), y + d);
          g.lineTo(W - (r ? k : d), y + H / 2);
          g.lineTo(W - (r || d), y + H - d);
          g.lineTo(l || d, y + H - d);
          g.closePath();
        };

        g.fillStyle = '#e6dfcd';
        g.fillRect(0, y, W, H);
        shape(15);
        g.strokeStyle = ink;
        g.lineWidth = 9;
        g.stroke();
        g.fillStyle = ink;
        g.textBaseline = 'middle';
        g.textAlign = 'center';
        g.font =
          '700 112px "Arial Narrow", "Liberation Sans Narrow", "Roboto Condensed", Arial, sans-serif';
        const from = arrow === 'left' ? tip * 0.8 : arrow === 'on' ? 150 : 64;
        const to = W - (arrow === 'right' ? tip * 0.8 : 64);
        const room = to - from;
        const w = g.measureText(text).width;
        const k = Math.min(0.92, room / w);
        g.save();
        g.translate((from + to) / 2, y + H / 2 + 7);
        g.scale(k, 1);
        g.fillText(text, 0, 0);
        g.restore();
        if (arrow === 'on') {
          const x = 92;
          g.fillRect(x - 10, y + 74, 20, 92);
          g.beginPath();
          g.moveTo(x, y + 32);
          g.lineTo(x + 40, y + 92);
          g.lineTo(x - 40, y + 92);
          g.fill();
        }

        for (const x of [W * 0.27, W * 0.73]) {
          for (const v of [24, H - 24]) {
            g.fillStyle = '#5a3d28';
            g.beginPath();
            g.arc(x, y + v, 6, 0, 7);
            g.fill();
            g.fillStyle = '#7b4a2a40';
            g.fillRect(x - 3, y + v, 6, 20 + rnd() * 46);
          }
        } // screws, and what the rain has washed out of them

        for (let n = 0; n < 11; n++) {
          const x = rnd() * W;
          const v = rnd() < 0.6 ? (rnd() < 0.5 ? 3 : H - 3) : rnd() * H;
          const r = 3 + rnd() * 9;
          g.fillStyle = '#4d3524';
          g.beginPath();
          for (let a = 0; a < 7; a++) {
            g.lineTo(
              x + Math.cos(a * 0.9) * r * (0.6 + rnd() * 0.6),
              y + Math.min(H - 1, Math.max(1, v + Math.sin(a * 0.9) * r * (0.6 + rnd() * 0.5))),
            );
          }

          g.fill();
        }
      }),
    );
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 8;
    return (enamel = {
      map,
      uv: (text, arrow) => {
        const y = (texts.indexOf(text) * 3 + arrows.indexOf(arrow)) * H;
        return [1 - (y + H - 1) / 2048, 1 - (y + 1) / 2048];
      },
    });
  }

  function signs(list, city, stuff) {
    const { wide, high, tip, step, low } = BOARD;
    const E = faces();
    const front = { p: [], n: [], t: [], c: [] };
    const iron = new Parts();
    const M4 = new T.Matrix4();
    iron.of('metal');
    let any = false;
    for (const s of list) {
      if (!s.boards.length) {
        continue;
      }

      any = true;
      const [ox, oz] = s.n;
      const [tx, tz] = s.to;
      const y0 =
        city.ground(s.x + ox * 0.6, s.z + oz * 0.6) +
        (city.def.signals.some((q) => Math.hypot(q.x - s.x, q.z - s.z) < 4) ? 3.6 : low);
      const at = (o, v, f = 0) => [s.x + ox * o + tx * f, y0 + v, s.z + oz * o + tz * f];
      // higher up beside a traffic light. o: out of the wall, f: away from the reader
      const tall = s.boards.length * step;
      const bar = (a, b, r) => {
        const A = new T.Vector3(...a);
        const d = new T.Vector3(...b).sub(A);
        const g = new T.CylinderGeometry(r, r, d.length(), 6);
        iron.add(
          g,
          '#2f2d2a',
          M4.clone().compose(
            A.addScaledVector(d, 0.5),
            new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize()),
            new T.Vector3(1, 1, 1),
          ),
        );
      };

      for (const o of [0.42, wide * 0.85]) {
        bar(at(o, -0.02, 0.03), at(o, tall + 0.07, 0.03), 0.014);
      }

      bar(at(-0.05, tall + 0.05, 0.03), at(wide + 0.24, tall + 0.05, 0.03), 0.017);
      bar(at(-0.03, tall + 0.46, 0.03), at(wide * 0.85, tall + 0.05, 0.03), 0.01);
      bar(at(-0.05, -0.01, 0.03), at(0.42, -0.01, 0.03), 0.014);
      s.boards.forEach((b, i) => {
        const v0 = tall - (i + 1) * step + 0.015;
        const v1 = v0 + high;
        const vm = (v0 + v1) / 2;
        const [t0, t1] = E.uv(b.text, b.arrow);
        const tm = (t0 + t1) / 2;
        const near = 0.3;
        const away = near + wide;
        const L = b.arrow === 'left' ? tip : 0;
        const R = b.arrow === 'right' ? tip : 0; // seen by the reader the wall is on the right
        const ring = [
          [0, vm, tm],
          [L, v0, t0],
          [wide - R, v0, t0],
          [wide, vm, tm],
          [wide - R, v1, t1],
          [L, v1, t1],
        ];
        const P = ([x, v], f) => at(away - x, v, f);
        for (const [f, side] of [
          [0, -1],
          [0.014, 1],
        ]) {
          for (let k = 1; k < 5; k++) {
            const tri =
              side < 0 ? [ring[0], ring[k], ring[k + 1]] : [ring[0], ring[k + 1], ring[k]];
            for (const q of tri) {
              front.p.push(...P(q, f));
              front.n.push(tx * side, 0, tz * side);
              front.t.push(side < 0 ? q[0] / wide : 0.004, side < 0 ? q[2] : t0 + 0.001);
              const g = side < 0 ? 1 : 0.32;
              front.c.push(g, g, g);
            }
          }
        }
      });
    }

    if (!any) {
      return [];
    }

    const g = new T.BufferGeometry();
    for (const [k, a, n] of [
      ['position', front.p, 3],
      ['normal', front.n, 3],
      ['uv', front.t, 2],
      ['color', front.c, 3],
    ]) {
      g.setAttribute(k, new T.Float32BufferAttribute(a, n));
    }

    const m = new T.Mesh(
      g,
      new T.MeshStandardMaterial({ map: E.map, vertexColors: true, roughness: 0.42 }),
    );
    m.material.userData.keep = true;
    m.userData.shared = true;
    m.castShadow = true;
    const q = new T.Mesh(iron.geo(), stuff);
    q.castShadow = true;
    return [m, q];
  }

  // ---------- flags: the pole leans out from the wall, the cloth hangs from it in folds and stirs
  // with the washing
  const COLORS = { country: ['#4c7a58', '#e6dfcd', '#ad4a40'], town: ['#7a2f30', '#cf9f42'] };

  function flag(city, f, material, rnd) {
    const wall = f.n
      ? { w: { a: [f.x, f.z], u: [f.n[1], -f.n[0]], n: f.n }, s: 0 }
      : city.walls
          .map((w) => ({
            w,
            s: (f.x - w.a[0]) * w.u[0] + (f.z - w.a[1]) * w.u[1],
            off: Math.abs((f.x - w.a[0]) * w.n[0] + (f.z - w.a[1]) * w.n[1]),
          }))
          .filter((q) => q.s > 0 && q.s < q.w.len)
          .sort((a, b) => a.off - b.off)[0];
    if (!wall) {
      return null;
    }

    const { w, s } = wall;
    const n = w.n;
    const X = w.a[0] + w.u[0] * s;
    const Z = w.a[1] + w.u[1] * s;
    const g = new T.Group();
    g.position.set(X, city.ground(X + n[0] * 0.4, Z + n[1] * 0.4) + (f.y || 4.4), Z);
    g.rotation.y = Math.atan2(-n[1], n[0]);
    const lean = f.lean || 0.92;
    const L = 2.15;
    const dx = Math.sin(lean);
    const dy = Math.cos(lean);
    const k = new Parts();
    k.of('metal').box(0.02, 0, 0, 0.04, 0.3, 0.12, '#3a3733');
    k.add(
      new T.CylinderGeometry(0.032, 0.032, 0.2, 10),
      '#3a3733',
      M(dx * 0.1, dy * 0.1, 0, 0, 0, -lean),
    ).of('wood');
    k.add(
      new T.CylinderGeometry(0.017, 0.024, L, 9),
      '#7d6242',
      M((dx * L) / 2, (dy * L) / 2, 0, 0, 0, -lean),
    ).of();
    k.add(new T.SphereGeometry(0.038, 12, 9), '#b8954a', M(dx * L, dy * L, 0));
    const pole = new T.Mesh(k.geo(), material);
    pole.castShadow = true;
    g.add(pole);
    const hoist = 1.12;
    const from = L - hoist - 0.06;
    const long = 1.55;
    const nu = 20;
    const nv = 24;
    const p = [];
    const uv = [];
    const c = [];
    const st = [];
    const ix = [];
    const bands = COLORS[f.kind];
    const o = rnd() * 6;
    for (let j = 0; j <= nv; j++) {
      for (let i = 0; i <= nu; i++) {
        const a = i / nu;
        const u = j / nv;
        const d = from + a * hoist;
        const loose = Math.min(1, u * 2.2);
        const gather = 1 - 0.24 * loose * (1 - 0.35 * u);
        const mid = from + hoist * 0.5;
        const fold =
          Math.sin(a * 15.5 + o + u * 0.8) * 0.62 + Math.sin(a * 27 + o * 2 - u * 1.1) * 0.3;
        const x = dx * (mid + (d - mid) * gather);
        const y = dy * d - u * long - 0.05 * loose * Math.sin(a * Math.PI);
        p.push(x, y, fold * (0.012 + 0.075 * loose) + 0.02 * Math.sin(u * 4 + o));
        uv.push(a, u * long * 0.95);
        const b = new T.Color(
          bands[Math.min(bands.length - 1, Math.floor(u * bands.length - 1e-6))],
        );
        const l = 0.9 + 0.16 * fold;
        c.push(b.r * l, b.g * l, b.b * l);
        st.push(5);
      }
    }

    // a band of colour ends at a seam: the row on the seam is there twice
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) {
        const band = Math.floor(((j + 0.5) / nv) * bands.length);
        const q = [
          [j, i],
          [j + 1, i],
          [j + 1, i + 1],
          [j, i + 1],
        ].map(([r, e]) => {
          const v = r * (nu + 1) + e;
          const own = Math.min(bands.length - 1, Math.floor((r / nv) * bands.length - 1e-6));
          if (own === band || (r === 0 && band === 0)) {
            return v;
          }

          const b = new T.Color(bands[band]);
          const m = p.length / 3;
          p.push(p[v * 3], p[v * 3 + 1], p[v * 3 + 2]);
          uv.push(uv[v * 2], uv[v * 2 + 1]);
          const l = 0.97;
          c.push(b.r * l, b.g * l, b.b * l);
          st.push(5);
          return m;
        });
        ix.push(q[0], q[1], q[2], q[0], q[2], q[3]);
      }
    }

    const cloth = Water.linen(p, uv, c, st, ix);
    g.add(cloth);
    return g;
  }

  // ---------- doors. Shops have a glazed leaf on a hinge. House doors open inwards: a flat piece
  // in the doorway works out for every point what one would see through it, the leaf on its hinge
  // as far as it has swung, and the dark hall behind.
  const LEAF = `
    uniform vec3 uTint, uIn, uAlong;
    uniform float uOpen;
    uniform vec2 uSize;
    varying vec3 vAt;
    varying vec2 vLeaf;
    vec3 doorway(out float lit) {
      vec3 ray = vAt - cameraPosition;
      vec2 d = vec2(dot(ray, uAlong), max(.02, dot(ray, uIn)));
      float turn = uOpen * 1.45, c = cos(turn), s = sin(turn),
          u = (uSize.x - vLeaf.x) / max(.001, c + s * d.x / d.y), deep = u * s,
          y = vLeaf.y + ray.y * deep / d.y;
      if (u >= 0. && u <= uSize.x && y > 0. && y < uSize.y) {
        // the leaf, with three sunk panels
        vec2 p = vec2(abs(u / uSize.x - .5) * 2., fract(y / uSize.y * 3.));
        float edge = max(p.x - .68, abs(p.y - .5) * 2. - .78),
            line = smoothstep(-.02, .03, edge) - smoothstep(.05, .1, edge);
        lit = mix(.62, .26, smoothstep(0., .5, uOpen)) * (1. - .45 * line)
            * (.86 + .14 * sin(u * 190. + sin(y * 7.) * 2.) * sin(u * 83.));
        return uTint;
      }
      float floor_ = -vLeaf.y / min(-.001, ray.y) * d.y;
      lit = ray.y < 0. && floor_ < 1.6 ? .16 * (1. - floor_ / 1.6) : .012;
      return vec3(.5, .42, .33);
      // a bit of floor, then darkness
    }
  `;

  function leaf(d, n) {
    const u = {
      uTint: { value: d.tint ? new T.Color(d.tint.r, d.tint.g, d.tint.b) : new T.Color('#4a3324') },
      uIn: { value: new T.Vector3(-n[0], 0, -n[1]) },
      uAlong: { value: new T.Vector3(d.u[0], 0, d.u[1]) },
      uOpen: { value: 0 },
      uSize: { value: new T.Vector2(d.w - 0.03, d.h - 0.06) },
    };
    const m = new T.MeshStandardMaterial({ roughness: 0.8, side: T.DoubleSide });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader
        .replace(
          '#include <common>',
          `
            #include <common>
            varying vec3 vAt;
            varying vec2 vLeaf;
            uniform vec2 uSize;
          `,
        )
        .replace(
          '#include <begin_vertex>',
          `
            #include <begin_vertex>
            vLeaf = position.xy * uSize;
            vAt = (modelMatrix * vec4(position, 1.)).xyz;
          `,
        );
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\n' + LEAF)
        .replace(
          '#include <color_fragment>',
          `
          float lit_;
          diffuseColor.rgb = doorway(lit_) * lit_;
        `,
        );
    };

    m.customProgramCacheKey = () => 'doorway';
    m.userData.u = u;
    return m;
  }

  function doors(root, trade, homes) {
    const leaves = trade.userData.leaves || [];
    const ways = new Map();
    if (homes[0]) {
      const warm = new T.Mesh(new T.PlaneGeometry(1, 1), leaf(homes[0], homes[0].n));
      warm.visible = false;
      root.add(warm);
    } // never seen: the shader is ready before the first door opens

    return {
      homes,
      update(places) {
        for (const q of places) {
          if (q.open === undefined) {
            continue;
          }

          if (q.type === 'shop') {
            q.leaf ??= leaves.find((l) => Math.hypot(l.x - q.x, l.z - q.z) < 0.6) || null;
            if (q.leaf) {
              q.leaf.hinge.rotation.y = q.leaf.way * 1.45 * q.open;
            }

            continue;
          }

          const id = q.x + ',' + q.z;
          let m = ways.get(id);
          if (!q.open && !m) {
            continue;
          }

          if (!m) {
            const d = q.door;
            const k = -0.085;
            m = new T.Mesh(new T.PlaneGeometry(1, 1).translate(0.5, 0.5, 0), leaf(d, q.n));
            m.receiveShadow = true;
            m.position.set(d.mid[0] + q.n[0] * k, d.y, d.mid[1] + q.n[1] * k);
            m.rotation.y = Math.atan2(-d.u[1], d.u[0]);
            m.scale.set(d.w - 0.03, d.h - 0.06, 1);
            root.add(m);
            ways.set(id, m);
          }

          m.visible = q.open > 0.004;
          m.material.userData.u.uOpen.value = q.open * q.open * (3 - 2 * q.open);
        }
      },
      close() {
        for (const l of leaves) {
          l.hinge.rotation.y = 0;
        }

        for (const m of ways.values()) {
          m.visible = false;
        }
      },
    };
  }

  // ---------- what nobody sweeps up. The poorer the place (see "wealth" in js/town.js), the more
  // lies along the walls: paper, cabbage leaves, rags, tins, and bricks and plaster that fell off
  // the houses. All flat or small enough to drive over without noticing. One mesh for every bit of
  // town, so that hidden streets cost nothing.
  function litter(city, stuff) {
    const rnd = city.random(6101);
    const cells = new Map();
    const pick = (a) => a[Math.floor(rnd() * a.length)];
    const m = new T.Matrix4();
    const e = new T.Euler();
    const q = new T.Quaternion();
    const one = new T.Vector3(1, 1, 1);
    const pos = new T.Vector3();
    const put = (what, geo, color, x, z, up, a = 0, b = 0) => {
      const id = Math.floor(x / 36) + ',' + Math.floor(z / 36);
      if (!cells.has(id)) {
        cells.set(id, new Parts());
      }

      cells
        .get(id)
        .of(what)
        .add(
          geo,
          new T.Color(color).multiplyScalar(0.8 + rnd() * 0.35),
          m.compose(
            pos.set(x, city.ground(x, z) + up, z),
            q.setFromEuler(e.set(a, rnd() * 6.283, b)),
            one,
          ),
        );
    };

    for (const w of city.walls) {
      for (let s = 0.3 + rnd(); s < w.len - 0.3; s += 0.35 + rnd() * 1.1) {
        const X = w.a[0] + w.u[0] * s;
        const Z = w.a[1] + w.u[1] * s;
        const poor = Math.min(1, Math.max(0, (0.44 - city.def.wealth(X, Z)) / 0.3));
        const kind = rnd();
        const out = 0.12 + rnd() * rnd() * 1.5;
        const x = X + w.n[0] * out;
        const z = Z + w.n[1] * out;
        if (rnd() > poor * 0.8 || city.inside(x, z)) {
          continue;
        }

        if (kind < 0.4) {
          put(
            'paper',
            new T.PlaneGeometry(0.08 + rnd() * 0.16, 0.06 + rnd() * 0.14).rotateX(-Math.PI / 2),
            pick(['#d8cfb6', '#cbbf9f', '#b9ab8c', '#c7a98a']),
            x,
            z,
            0.022,
            (rnd() - 0.5) * 0.16,
            (rnd() - 0.5) * 0.16,
          );
        } else if (kind < 0.54) {
          put(
            'cloth',
            new T.CircleGeometry(0.05 + rnd() * 0.07, 6).rotateX(-Math.PI / 2).scale(1, 1, 0.7),
            pick(['#6f7a45', '#8a8a52', '#5d6638']),
            x,
            z,
            0.024,
            (rnd() - 0.5) * 0.3,
            (rnd() - 0.5) * 0.3,
          );
        } else if (kind < 0.6) {
          put(
            'metal',
            new T.CylinderGeometry(0.037, 0.037, 0.1, 9).rotateZ(Math.PI / 2),
            pick(['#8d8a80', '#8a6a50', '#7c7f78']),
            x,
            z,
            0.036,
          );
        } else if (kind < 0.68) {
          put(
            'cloth',
            new T.IcosahedronGeometry(0.13, 1).scale(1.3, 0.22, 0.8),
            pick(['#6d655a', '#7a5f50', '#5f6668']),
            x,
            z,
            0.015,
          );
        } else {
          // a little heap at the foot of the wall it came from
          const n = 3 + Math.floor(rnd() * 9);
          const brick = rnd() < 0.55;
          for (let i = 0; i < n; i++) {
            const r = rnd() * 0.42;
            const a = rnd() * 6.283;
            const o = 0.1 + Math.abs(Math.sin(a)) * r * 0.8;
            const S = s + Math.cos(a) * r;
            const bx = w.a[0] + w.u[0] * S + w.n[0] * o;
            const bz = w.a[1] + w.u[1] * S + w.n[1] * o;
            const k = brick && rnd() < 0.7 ? 1 : 0.35 + rnd() * 0.5;
            if (!city.inside(bx, bz)) {
              put(
                'stone',
                new T.BoxGeometry(0.2 * k, 0.055 * (k < 1 ? 0.8 : 1), 0.1 * k),
                k === 1 || brick
                  ? pick(['#8a6250', '#97705c', '#7b5745'])
                  : pick(['#b7a687', '#a8977c', '#c2b293']),
                bx,
                bz,
                0.02 + (i > 5 ? 0.05 : 0),
                (rnd() - 0.5) * 0.35,
                (rnd() - 0.5) * 0.35,
              );
            }
          }
        }
      }
    }

    return [...cells.values()].map((k) => {
      const g = new T.Mesh(k.geo(), stuff);
      g.receiveShadow = true;
      return g;
    });
  }

  window.Street = { signs, make, lantern, trench, flag, doors, litter };
})();
