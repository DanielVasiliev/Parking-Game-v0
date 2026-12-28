// What stands in the street in the market and around the workshops: stalls with their goods, tyres,
// drums, timber, a hand cart, a petrol pump. Each function builds one thing around its own middle;
// world.js puts it in place. The front of a stall looks to -z.
(function () {
  'use strict';
  const T = THREE;
  const { Parts } = CarModel;
  const { M, ball, bottle } = Shops;
  const CLOTH = [
    ['#e6dcc0', '#5d7a52'],
    ['#e8dcc0', '#a8503c'],
    ['#ddd2b4', '#b98a4e'],
    ['#e3dac4', '#5f7480'],
  ];
  const WOOD = '#8a6a45';
  const TONE = {
    frutta: ['#c8432f', '#d98a2c', '#7a9a3c', '#e0c04a', '#6a2f4c'],
    verdura: ['#6f8f4c', '#5f7a4a', '#8a9a5c', '#a8663a', '#d8cfae'],
    formaggi: ['#d8b45e', '#e2cf98', '#c89a48'],
    pane: ['#b5793c', '#c48a48', '#a86a32'],
    pesce: ['#8d9a9c', '#a8786a', '#77858a'],
  };
  const heap = {
    // what lies on the table: (x, y, z) is the middle of a tray .5 by .4; "less" is after part of
    // it rolled away
    frutta(k, x, y, z, i, l, r, less) {
      const c = TONE.frutta[i % 5];
      for (let n = 0; n < 9; n++) {
        if (!less || n % 2) {
          ball(
            k,
            x + ((n % 3) - 1) * 0.13,
            y + 0.06 + (n === 4 ? 0.06 : 0),
            z + (Math.floor(n / 3) - 1) * 0.11,
            0.068,
            c,
            1,
            1,
            1,
            1,
          );
        }
      }
    },
    verdura(k, x, y, z, i, leaves, r, less) {
      const c = TONE.verdura[i % 5];
      for (let n = 0; n < 5; n++) {
        if (!less || n > 1) {
          ball(
            k,
            x + ((n % 3) - 1) * 0.14,
            y + 0.06,
            z + (n > 2 ? 0.09 : -0.08),
            0.085,
            c,
            1.1,
            0.8,
            1,
            1,
          );
        }
      }

      if (i % 2) {
        for (let n = 0; n < 3; n++) {
          leaves.add(x + (n - 1) * 0.14, y + 0.16, z, 0.11, '#6d8a52', 'broad', 2);
        }
      }
    },
    formaggi(k, x, y, z, i, l, r, less) {
      if (i % 2) {
        for (let j = 0; j < (less ? 2 : 3); j++) {
          k.disc(
            x,
            y + 0.05 + j * 0.1,
            z,
            0.17 - j * 0.02,
            0.095,
            ['#d8b45e', '#e2cf98', '#c89a48'][j],
            'y',
            12,
          );
        }
      } else {
        for (let j = 0; j < 3; j++) {
          ball(k, x + (j - 1) * 0.15, y + 0.07, z + (j % 2) * 0.08, 0.075, '#e8e0c8', 1, 1.1, 1, 1);
        }
      }
    },
    pane(k, x, y, z, i, l, r, less) {
      for (let j = less ? 2 : 0; j < 4; j++) {
        ball(
          k,
          x + ((j % 2) - 0.5) * 0.22,
          y + 0.05,
          z + (j > 1 ? 0.1 : -0.09),
          0.1,
          TONE.pane[(i + j) % 3],
          1.2,
          0.7,
          0.8,
          1,
        );
      }
    },
    pesce(k, x, y, z, i, l, r, less) {
      k.box(x, y + 0.02, z, 0.48, 0.05, 0.38, '#c9d0ce');
      for (let j = less ? 2 : 0; j < 4; j++) {
        ball(
          k,
          x + (j % 2) * 0.04,
          y + 0.065,
          z + (j - 1.5) * 0.09,
          0.05,
          TONE.pesce[i % 3],
          3.1,
          0.7,
          0.8,
          1,
        );
      }
    },
    fiori(k, x, y, z, i, leaves, r) {
      k.add(
        new T.CylinderGeometry(0.12, 0.09, 0.22, 10),
        ['#8b8f8a', '#a0583c'][i % 2],
        M(x, y + 0.11, z),
      );
      leaves.add(x, y + 0.3, z, 0.18, '#6d8a52', 'broad', 3);
      for (let j = 0; j < 6; j++) {
        leaves.add(
          x + (r() - 0.5) * 0.26,
          y + 0.34 + r() * 0.2,
          z + (r() - 0.5) * 0.26,
          0.08 + r() * 0.03,
          ['#c8485a', '#e8e0d0', '#e0b83a', '#b45a9a', '#d8743c'][i % 5],
          j % 2 ? 'posy' : 'bloom',
          2,
        );
      }
    },
    panni(k, x, y, z, i) {
      k.of('cloth');
      for (let j = 0; j < 4; j++) {
        k.box(
          x,
          y + 0.03 + j * 0.05,
          z,
          0.42,
          0.046,
          0.32,
          ['#8398a4', '#b9685a', '#d3b77e', '#7d8c74', '#e9e2d2'][(i + j * 2) % 5],
        );
      }

      k.of();
    },
    vasi(k, x, y, z, i) {
      k.of('stone');
      for (let j = 0; j < 2; j++) {
        const s = x + (j - 0.5) * 0.22;
        const h = 0.2 + ((i + j) % 3) * 0.05;
        k.add(
          new T.CylinderGeometry(0.09, 0.06, h, 10),
          ['#b0623f', '#c9b58c', '#7f8f86'][(i + j) % 3],
          M(s, y + h / 2, z),
        );
        k.disc(s, y + h, z, 0.1, 0.025, ['#b86a46', '#d6c49c', '#8c9c92'][(i + j) % 3], 'y', 10);
      }

      k.of();
    },
  };

  // One tray, (x, y, z) being the middle of it. back: it stands in the row behind, on a step.
  function tray(k, goods, x, y, z, back, n, leaves, r, less) {
    if (goods !== 'panni' && goods !== 'fiori') {
      k.of('wood').box(x, y - 0.01, z, 0.55, back ? 0.16 : 0.05, 0.42, '#a8834f');
    }

    k.of('wood');
    (heap[goods] || heap.frutta)(k, x, y + (back ? 0.06 : 0.015), z, n, leaves, r, less);
  }

  const make = {
    stall(k, p, leaves, noise, r, bare) {
      // a table on trestles under a striped cloth on four poles
      const [A, B] = CLOTH[p.cloth || 0];
      const w = 2.5;
      const d = 1.2;
      k.of('wood');
      k.box(0, 0.74, 0, w, 0.04, d - 0.1, WOOD);
      for (const x of [-1.05, 1.05]) {
        for (const z of [-0.42, 0.42]) {
          k.box(x, 0.36, z, 0.05, 0.74, 0.05, '#7a5a3c');
        }
      }

      k.box(0, 0.3, 0.1, w - 0.3, 0.03, 0.5, '#7a5a3c');
      for (const x of [-w / 2, w / 2]) {
        for (const [z, h] of [
          [-0.72, 2.02],
          [0.6, 2.4],
        ]) {
          k.disc(x, h / 2, z, 0.024, h, '#7d6242', 'y', 6);
        }
      }

      for (const [z, y] of [
        [-0.72, 2.02],
        [0.6, 2.4],
      ]) {
        k.box(0, y, z, w + 0.1, 0.035, 0.035, '#7d6242');
      }

      k.of('cloth');
      {
        const n = 10;
        const tilt = Math.atan2(0.38, 1.32);
        const L = 1.72;
        for (let i = 0; i < n; i++) {
          const c = i % 2 ? B : A;
          const x = -w / 2 - 0.1 + ((w + 0.2) * (i + 0.5)) / n;
          k.add(new T.BoxGeometry((w + 0.2) / n, 0.014, L), c, M(x, 2.2, -0.1, -tilt));
          k.box(x, 1.86 - (i % 2) * 0.02, -0.93, (w + 0.2) / n, 0.2, 0.012, c);
        }
      }

      k.box(0, 0.52, -d / 2 + 0.02, w, 0.46, 0.012, new T.Color(A).multiplyScalar(0.82));
      k.of('wood');
      if (!bare) {
        for (let j = 0; j < 2; j++) {
          for (let i = 0; i < 4; i++) {
            tray(
              k,
              p.goods,
              (i - 1.5) * 0.6,
              0.78 + j * 0.12,
              -0.27 + j * 0.48,
              j,
              i * 2 + j * 3,
              leaves,
              r,
            );
          }
        }
      }

      k.of();
      k.disc(1.02, 1.1, 0.42, 0.1, 0.025, '#d8d4c4', 'y', 12).box(
        1.02,
        0.98,
        0.42,
        0.12,
        0.2,
        0.12,
        '#5d605c',
      );
      if (p.goods === 'formaggi') {
        for (let i = 0; i < 5; i++) {
          k.disc(-0.9 + i * 0.3, 1.98, 0.3, 0.045, 0.3, i % 2 ? '#8f4a3a' : '#c9a878', 'y', 7);
        }
      }

      if (p.goods === 'panni') {
        k.of('cloth');
        for (let i = 0; i < 4; i++) {
          k.box(
            -0.9 + i * 0.6,
            1.78,
            0.56,
            0.5,
            0.9,
            0.015,
            ['#b9685a', '#e9e2d2', '#8398a4', '#c9a86a'][i],
          );
        }

        k.of();
      }

      for (let i = 0; i < 2; i++) {
        k.of('wood')
          .box(-0.7 + i * 0.75, 0.13, -0.86, 0.52, 0.22, 0.36, '#a07c4a')
          .of();
      }

      if (p.goods === 'frutta' || p.goods === 'verdura') {
        for (let i = 0; i < 2; i++) {
          for (let n = 0; n < 6; n++) {
            ball(
              k,
              -0.7 + i * 0.75 + ((n % 3) - 1) * 0.14,
              0.27,
              -0.86 + (n > 2 ? 0.08 : -0.08),
              0.07,
              ['#d8a03c', '#7a9a3c'][i],
              1,
              1,
              1,
              1,
            );
          }
        }
      }
    },
    tyres(k, p) {
      for (let i = 0; i < (p.n || 5); i++) {
        const x = Math.sin(i * 2.1) * 0.03;
        const z = Math.cos(i * 3.3) * 0.03;
        k.add(
          new T.TorusGeometry(0.225, 0.07, 7, 18).rotateX(Math.PI / 2),
          i % 2 ? '#26241f' : '#2e2b27',
          M(x, 0.07 + i * 0.132, z),
        );
      }
    },
    drum(k, p) {
      const c = p.paint || '#5a6a5c';
      k.of('metal').disc(0, 0.43, 0, 0.28, 0.86, c, 'y', 18);
      for (const y of [0.02, 0.3, 0.57, 0.85]) {
        k.disc(0, y, 0, 0.295, 0.03, new T.Color(c).multiplyScalar(0.8), 'y', 18);
      }

      k.disc(0.12, 0.875, 0.05, 0.035, 0.02, '#2a2826', 'y', 8).of();
    },
    timber(k, p) {
      k.of('wood');
      for (const z of [-0.9, 0, 0.9]) {
        k.box(0, 0.05, z, 0.8, 0.1, 0.09, '#6b4a2e');
      }

      for (let j = 0; j < 5; j++) {
        for (let i = 0; i < 4; i++) {
          k.box(
            -0.3 + i * 0.2 + (j % 2) * 0.02,
            0.135 + j * 0.07,
            Math.sin(j * 5 + i * 3) * 0.09,
            0.18,
            0.055,
            2.5,
            ['#a8834f', '#b8935c', '#98744a', '#b08a55'][(i * 3 + j) % 4],
          );
        }
      }

      k.of();
    },
    cart(k) {
      // two spoked wheels and a flat bed, resting on its legs
      k.of('wood');
      k.box(0, 0.62, 0.1, 0.86, 0.05, 1.3, WOOD);
      for (const x of [-0.43, 0.43]) {
        k.box(x, 0.72, 0.1, 0.04, 0.16, 1.3, '#7a5a3c');
      }

      for (const x of [-0.36, 0.36]) {
        k.box(x, 0.6, -0.86, 0.045, 0.045, 0.9, '#7a5a3c');
        k.box(x, 0.3, -0.5, 0.045, 0.6, 0.045, '#7a5a3c');
      }

      for (const x of [-0.52, 0.52]) {
        k.add(
          new T.TorusGeometry(0.4, 0.028, 6, 24).rotateY(Math.PI / 2),
          '#3a332c',
          M(x, 0.42, 0.2),
        );
        for (let i = 0; i < 5; i++) {
          k.add(
            new T.BoxGeometry(0.025, 0.78, 0.035),
            '#7a5a3c',
            M(x, 0.42, 0.2, (i * Math.PI) / 5),
          );
        }

        k.disc(x, 0.42, 0.2, 0.06, 0.12, '#4a4038', 'x', 8);
      }

      k.disc(0, 0.42, 0.2, 0.025, 1.04, '#3a332c', 'x', 6).of();
    },
    pump(k) {
      // for petrol, with a round glass on top
      k.of('metal')
        .box(0, 0.06, 0, 0.56, 0.12, 0.46, '#8d8a80')
        .box(0, 0.78, 0, 0.46, 1.32, 0.36, '#a8402f')
        .box(0, 1.48, 0, 0.5, 0.08, 0.4, '#e2d8bc')
        .box(0, 1.14, -0.185, 0.32, 0.34, 0.012, '#e9e2cc')
        .box(0, 0.62, -0.185, 0.36, 0.5, 0.01, '#8f3426');
      k.disc(0, 1.2, -0.194, 0.11, 0.008, '#f4efe0', 'z', 16).box(
        0.02,
        1.22,
        -0.2,
        0.015,
        0.1,
        0.004,
        '#24211e',
      );
      k.add(
        new T.TorusGeometry(0.17, 0.016, 6, 16, 4),
        '#1f1d1b',
        M(0.27, 0.72, 0.02, 0, Math.PI / 2, 0),
      );
      k.box(0.27, 1.0, -0.02, 0.06, 0.2, 0.07, '#77736a').of();
      k.disc(0, 1.56, 0, 0.06, 0.1, '#c9c2ae', 'y', 10).add(
        new T.SphereGeometry(0.17, 14, 10),
        '#f0ead6',
        M(0, 1.74, 0),
      );
    },
  };
  const FEET = {
    stall: [[0, 0, 2.8, 1.9]],
    tyres: [[0, 0, 0.85, 0.85]],
    drum: [[0, 0, 0.8, 0.8]],
    timber: [[0, 0, 1.1, 2.8]],
    cart: [
      [0, 0.2, 1.3, 1],
      [0, -0.5, 0.9, 0.3],
    ],
    pump: [[0, 0, 0.75, 0.65]],
  }; // where they darken the ground

  // What has slid off the stalls (crash.js moves it): each tray is a mesh of its own, and all that
  // rolls about shares one, written anew while it moves.
  class Spilt {
    constructor(root, stuff, random, snow) {
      Object.assign(this, { root, stuff, random, snow, trays: [], used: 0, list: null });
    }

    begin() {
      // room for everything that can roll, made at the first spill
      const MOST = 200;
      const ball = new T.SphereGeometry(1, 9, 6);
      const n = ball.attributes.position.count;
      const g = new T.BufferGeometry();
      const ix = [];
      for (let i = 0; i < MOST; i++) {
        for (const v of ball.index.array) {
          ix.push(v + i * n);
        }
      }

      for (const k of ['position', 'normal', 'color']) {
        g.setAttribute(k, new T.BufferAttribute(new Float32Array(MOST * n * 3), 3));
      }

      g.setAttribute('stuff', new T.BufferAttribute(new Uint8Array(MOST * n), 1));
      g.setIndex(ix);
      g.setDrawRange(0, 0);
      this.P = ball.attributes.position.array;
      this.n = n;
      this.each = ball.index.count;
      this.m = new T.Mesh(g, this.stuff);
      this.m.frustumCulled = false;
      this.m.castShadow = this.m.receiveShadow = true;
      this.root.add(this.m);
    }

    clear() {
      for (const m of this.trays) {
        if (m) {
          this.root.remove(m);
          m.traverse((o) => o.geometry?.dispose());
        }
      }

      this.trays = [];
      this.used = 0;
      this.m?.geometry.setDrawRange(0, 0);
    }

    update(list) {
      if (!list.length) {
        if (this.trays.length) {
          this.clear();
        }

        return;
      }

      if (list !== this.list) {
        this.clear();
        this.list = list;
      }

      if (!this.m) {
        this.begin();
      }

      const { position: A, normal: B, color: C } = this.m.geometry.attributes;
      const { P, n } = this;
      const v = new T.Vector3();
      const u = new T.Vector3();
      const q = new T.Quaternion();
      const tone = new T.Color();
      let slot = 0;
      let wrote = false;
      list.forEach((k, i) => {
        if (k.kind === 'tray') {
          let m = this.trays[i];
          if (!m) {
            const parts = new Parts();
            const leaves = new Leaves(this.random, this.snow);
            const y =
              k.goods === 'panni' || k.goods === 'fiori'
                ? k.back
                  ? -0.06
                  : -0.015
                : k.back
                  ? 0.09
                  : 0.035;
            tray(parts, k.goods, 0, y, 0, k.back, k.n, leaves, this.random, true);
            m = this.trays[i] = new T.Mesh(parts.geo(), this.stuff);
            const l = leaves.mesh();
            if (l) {
              m.add(l);
            }

            m.castShadow = m.receiveShadow = true;
            this.root.add(m);
          }

          if (k.moved) {
            m.position.set(...k.p);
            m.quaternion.set(...k.q);
            k.moved = false;
          }

          return;
        }

        const at = slot++;
        this.trays[i] ??= null;
        if (!k.moved || at >= 200) {
          return;
        }

        k.moved = false;
        wrote = true;
        q.set(...k.q);
        if (at >= this.used) {
          this.used = at + 1;
          tone
            .set(k.goods === 'crate' ? k.from.prop.fill : TONE[k.goods][k.n % TONE[k.goods].length])
            .multiplyScalar(0.92 + (at % 3) * 0.06);
          for (let j = 0; j < n; j++) {
            C.setXYZ(at * n + j, tone.r, tone.g, tone.b);
          }

          C.needsUpdate = true;
          this.m.geometry.setDrawRange(0, this.used * this.each);
        }

        const [a, b, c] = k.half;
        for (let j = 0; j < n; j++) {
          const x = P[j * 3];
          const y = P[j * 3 + 1];
          const z = P[j * 3 + 2];
          v.set(x * a, y * b, z * c).applyQuaternion(q);
          A.setXYZ(at * n + j, v.x + k.p[0], v.y + k.p[1], v.z + k.p[2]);
          u.set(x / a, y / b, z / c)
            .normalize()
            .applyQuaternion(q);
          B.setXYZ(at * n + j, u.x, u.y, u.z);
        }
      });
      if (wrote) {
        A.needsUpdate = B.needsUpdate = true;
      }
    }
  }
  window.Goods = { make, FEET, Spilt };
})();
