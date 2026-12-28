// Small shops behind glass: the front with its painted sign, and a lit room with the goods or
// tables of that trade. Everything is built in the shop's own space: x along the front, y up, z out
// to the street, 0 at the wall and the floor.
(function () {
  'use strict';
  const T = THREE;
  const Parts = CarModel.Parts;
  const DEEP = 2.7;
  const HIGH = 2.72;
  const KIND = {
    // sign, lettering, board, woodwork, inner walls, floor, who serves
    trattoria: ['TRATTORIA', '#efe3c4', '#5a2a22', '#4b3323', '#d9c49a', '#8d6a4c', 0],
    bar: ['BAR', '#e9dcc0', '#27443d', '#3c4a42', '#cdbf9f', '#b9aa8c', 6],
    forno: ['FORNO', '#5a3a22', '#dcc896', '#7a5a3a', '#e2d6b8', '#b59a78', 4],
    alimentari: ['ALIMENTARI', '#efe3c4', '#6b3a26', '#5a4632', '#d8cba8', '#a08a6c', 5],
    frutta: ['FRUTTA E VERDURA', '#eadfbe', '#3d5236', '#41543a', '#d5c9a4', '#94836a', 1],
    fiori: ['FIORI', '#4a5a3c', '#ddd2b2', '#5d6f56', '#d3d2b4', '#8f8874', 7],
    sartoria: ['SARTORIA', '#d9bf82', '#26262b', '#33302f', '#c9b48c', '#7a5b40', 8],
    libri: ['LIBRI', '#e8dab4', '#4c2f2a', '#4a3224', '#bfa983', '#6f5138', 9],
    pesce: ['PESCHERIA', '#e8e2cc', '#2f4f5c', '#4a5a60', '#ccd0c4', '#8f9a98', 3],
    macelleria: ['MACELLERIA', '#efe3c8', '#7a2a24', '#5a3a30', '#dcd2be', '#a89a88', 5],
    officina: ['OFFICINA', '#e8d8a8', '#2f4a5a', '#4a4a44', '#9f937c', '#6d675c', 1],
    gommista: ['GOMMISTA', '#ecdcae', '#3a3a3c', '#55504a', '#a59a82', '#6a645a', 6],
    falegname: ['FALEGNAME', '#e6d2a0', '#5a3f26', '#5d4630', '#b5a483', '#8a7452', 5],
    fabbro: ['FABBRO', '#dcc89c', '#2e2b28', '#3f3a34', '#857a68', '#5a544a', 8],
    scarpe: ['CALZATURE', '#e6d7b0', '#3b3a4a', '#54402f', '#d2c09a', '#8a6e52', 2],
    vino: ['VINO E OLIO', '#e2cd9a', '#4a1f26', '#46301f', '#c4a97c', '#83674c', 3],
    friggitoria: ['FRIGGITORIA', '#8a2f22', '#d9cba0', '#5f6a5a', '#cbbd98', '#85796a', 6],
    osteria: ['OSTERIA', '#d8c48c', '#4a2a22', '#4a3626', '#bfa67a', '#75604a', 1],
    spaccio: ['PANE E PASTA', '#3a4a42', '#d3c8a4', '#6a5a44', '#c8ba96', '#857866', 5],
  };
  // open to the street under a rolled-up shutter
  const GATE = { officina: 1, gommista: 1, falegname: 1, fabbro: 1 };
  const AWNING = {
    pesce: ['#e2e0d2', '#4f7480'],
    macelleria: ['#ebe0c8', '#8f3a30'],
    frutta: ['#e6dcc0', '#5d7a52'],
    forno: ['#e8dcc0', '#b98a4e'],
    alimentari: ['#e8dfc8', '#a0503c'],
    friggitoria: ['#d8ccae', '#b08a4a'],
  };
  // the sign was painted by a neighbour
  const BRUSH = new Set(['friggitoria', 'osteria', 'spaccio']);
  const M = (x, y, z, rx = 0, ry = 0, rz = 0) =>
    new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz)).setPosition(x, y, z);
  const ball = (k, x, y, z, r, c, sx = 1, sy = 1, sz = 1, n = 0) =>
    k.add(new T.IcosahedronGeometry(r, n).scale(sx, sy, sz), c, M(x, y, z));
  const bottle = (k, x, y, z, c, h = 0.3) => {
    k.disc(x, y + h * 0.33, z, h * 0.13, h * 0.66, c, 'y', 7);
    k.disc(x, y + h * 0.83, z, h * 0.045, h * 0.34, c, 'y', 5);
  };

  // ---------- things to put in a room
  function chair(k, x, z, a, wood = '#7a5232') {
    // faces a, like a person: 0 looks to -z
    const s = Math.sin(a);
    const c = Math.cos(a);
    const at = (u, y, f, w, h, d) =>
      k.box(x + u * c + f * s, y, z + u * s - f * c, w, h, d, wood, -a);
    at(0, 0.45, 0, 0.38, 0.035, 0.38);
    for (const u of [-0.16, 0.16]) {
      at(u, 0.22, 0.16, 0.035, 0.44, 0.035);
      at(u, 0.46, -0.17, 0.035, 0.92, 0.035);
    }

    at(0, 0.84, -0.18, 0.34, 0.1, 0.02);
    at(0, 0.68, -0.18, 0.34, 0.05, 0.02);
  }

  function table(k, x, z, cloth, w = 0.72) {
    k.box(x, 0.72, z, w, 0.035, w, '#7d5736');
    for (const i of [-1, 1]) {
      for (const j of [-1, 1]) {
        k.box(x + i * w * 0.42, 0.36, z + j * w * 0.42, 0.045, 0.7, 0.045, '#6b4a2e');
      }
    }

    if (cloth) {
      k.box(x, 0.745, z, w + 0.03, 0.012, w + 0.03, '#efe6d2');
      for (let i = 0; i < 4; i++) {
        k.box(x - w / 2 + (w * (i + 0.5)) / 4, 0.753, z, w / 9, 0.003, w + 0.034, cloth);
        k.box(x, 0.7535, z - w / 2 + (w * (i + 0.5)) / 4, w + 0.034, 0.003, w / 9, cloth);
      }

      for (const j of [-1, 1]) {
        k.box(x + j * (w / 2 + 0.014), 0.66, z, 0.008, 0.18, w + 0.03, '#e6dcc6');
        k.box(x, 0.66, z + j * (w / 2 + 0.014), w + 0.03, 0.18, 0.008, '#e6dcc6');
      }
    }
  }

  function laid(k, x, z, n = 2) {
    for (let i = 0; i < n; i++) {
      const s = i ? 1 : -1;
      k.disc(x + s * 0.2, 0.765, z + s * 0.05, 0.105, 0.012, '#f4efe2', 'y', 12);
      k.disc(x + s * 0.13, 0.8, z - s * 0.17, 0.028, 0.09, '#cfd8d2', 'y', 7);
    }

    bottle(k, x, 0.76, z, i2(x) ? '#5a1d22' : '#3b5a34');
    k.disc(x + 0.1, 0.8, z + 0.2, 0.05, 0.08, '#a8794a', 'y', 8);
  }

  // Prosecco on ice, olives and bread.
  function bubbly(k) {
    const [x, z] = [0.2, 0.2];
    k.of('metal')
      .add(new T.CylinderGeometry(0.088, 0.066, 0.17, 16, 1, true), '#b9bcbd', M(x, 0.845, z))
      .add(new T.TorusGeometry(0.088, 0.006, 6, 18).rotateX(Math.PI / 2), '#c9cccd', M(x, 0.93, z))
      .of();
    k.disc(x, 0.9, z, 0.08, 0.02, '#dfe8ea', 'y', 12);
    k.disc(x + 0.01, 0.93, z, 0.037, 0.1, '#2f4a30', 'y', 10)
      .disc(x + 0.01, 1.0, z, 0.024, 0.06, '#2f4a30', 'y', 10)
      .disc(x + 0.01, 1.06, z, 0.017, 0.08, '#c9a544', 'y', 10)
      .disc(x + 0.01, 1.105, z, 0.019, 0.02, '#d8b654', 'y', 10);
    k.disc(-0.2, 0.775, 0.18, 0.06, 0.035, '#f0eadb', 'y', 14);
    for (let i = 0; i < 7; i++) {
      ball(
        k,
        -0.2 + Math.cos(i * 2.4) * 0.035 * Math.sqrt(i / 6),
        0.797,
        0.18 + Math.sin(i * 2.4) * 0.035 * Math.sqrt(i / 6),
        0.013,
        '#5f6b33',
        1,
        1,
        1,
        0,
      );
    }

    k.disc(-0.22, 0.772, -0.18, 0.085, 0.012, '#f4efe2', 'y', 14).box(
      -0.22,
      0.795,
      -0.18,
      0.11,
      0.03,
      0.05,
      '#b9803f',
      0.5,
    );
  }

  const i2 = (x) => Math.abs(Math.round(x * 7)) % 2;

  function counter(k, x0, x1, z, front, top) {
    k.box((x0 + x1) / 2, 0.5, z, x1 - x0, 1, 0.5, front).box(
      (x0 + x1) / 2,
      1.02,
      z,
      x1 - x0 + 0.06,
      0.05,
      0.58,
      top,
    );
    for (let x = x0 + 0.3; x < x1 - 0.1; x += 0.55) {
      k.box(x, 0.5, z + 0.255, 0.44, 0.74, 0.015, new T.Color(front).multiplyScalar(1.25));
    }
  }

  // Shelves on the back wall; "fill" is called for every place on them.
  function shelves(k, x0, x1, ys, z, d, wood, step, fill) {
    for (const x of [x0, x1]) {
      k.box(x, (ys.at(-1) + 0.4) / 2, z, 0.04, ys.at(-1) + 0.4, d, wood);
    }

    ys.forEach((y, r) => {
      k.box((x0 + x1) / 2, y - 0.015, z, x1 - x0, 0.03, d, wood);
      let i = 0;
      for (let x = x0 + step * 0.6; x < x1 - step * 0.4; x += step) {
        fill(x, y, z, r, i++);
      }
    });
  }

  function picture(k, x, y, w, h, c) {
    k.box(x, y, -DEEP + 0.03, w, h, 0.03, '#6a4a2c').box(
      x,
      y,
      -DEEP + 0.05,
      w - 0.07,
      h - 0.07,
      0.01,
      c,
    );
  }

  const dummy = (k, x, z, coat, shirt) => {
    k.disc(x, 0.03, z, 0.16, 0.04, '#2b2420', 'y', 12).disc(
      x,
      0.45,
      z,
      0.02,
      0.85,
      '#8a7048',
      'y',
      6,
    );
    k.add(new T.CylinderGeometry(0.19, 0.15, 0.34, 10).scale(1, 1, 0.62), coat, M(x, 1.32, z));
    k.add(new T.CylinderGeometry(0.15, 0.21, 0.42, 10).scale(1, 1, 0.66), coat, M(x, 0.98, z));
    k.add(
      new T.SphereGeometry(0.19, 10, 5, 0, 6.29, 0, 1.57).scale(1, 0.5, 0.62),
      coat,
      M(x, 1.49, z),
    );
    k.box(x, 1.38, z + 0.115, 0.07, 0.22, 0.02, shirt).box(
      x,
      1.36,
      z + 0.127,
      0.025,
      0.2,
      0.01,
      '#7a2a28',
    );
    k.disc(x, 1.6, z, 0.045, 0.08, '#b08d5a', 'y', 8);
  };

  const ROOM = {
    friggitoria(k, w, r) {
      // a stove with two wide pans of oil, what comes out of them on trays behind the glass, paper
      // to wrap it in
      counter(k, -w * 0.46, w * 0.14, -0.62, '#8f8a78', '#cfcabb');
      const heap = (x, y, z, c, R, n, long) => {
        for (let i = 0; i < n; i++) {
          const a = i * 2.4;
          const q = 0.15 * Math.sqrt(i / n);
          ball(
            k,
            x + Math.cos(a) * q,
            y + R * 0.7 + (1 - i / n) * 0.06,
            z + Math.sin(a) * q * 0.8,
            R,
            c,
            long,
            0.8,
            0.9,
            1,
          );
        }
      };

      for (const [i, [c, R, n, l]] of [
        ['#b8742c', 0.042, 13, 1.35],
        ['#cf9a48', 0.036, 12, 1.9],
        ['#a8622a', 0.05, 9, 1],
        ['#d8b064', 0.03, 16, 1.5],
      ].entries()) {
        const x = -w * 0.39 + i * w * 0.135;
        k.of('metal')
          .box(x, 1.06, -0.62, w * 0.12, 0.02, 0.42, '#b4b4ac')
          .of();
        heap(x, 1.07, -0.62, c, R, n, l);
      }

      k.of('stone')
        .box(-w * 0.12, 0.42, -DEEP + 0.42, w * 0.6, 0.84, 0.7, '#a0947c')
        .of('metal');
      for (const x of [-w * 0.28, w * 0.04]) {
        k.disc(x, 0.94, -DEEP + 0.42, 0.3, 0.15, '#3a3835', 'y', 20).disc(
          x,
          1.012,
          -DEEP + 0.42,
          0.275,
          0.012,
          '#a87a2c',
          'y',
          20,
        );
        k.box(x + 0.4, 1.02, -DEEP + 0.5, 0.26, 0.02, 0.03, '#3a3835');
        for (let i = 0; i < 6; i++) {
          ball(
            k,
            x + Math.cos(i * 2.4) * 0.15,
            1.025,
            -DEEP + 0.42 + Math.sin(i * 2.4) * 0.15,
            0.036,
            '#c08a3c',
            1.3,
            0.7,
            1,
            1,
          );
        }
      }

      k.box(-w * 0.12, 2.05, -DEEP + 0.4, w * 0.62, 0.4, 0.7, '#4a4640').of();
      for (let i = 0; i < 5; i++) {
        k.disc(w * 0.02 + i * 0.13, 1.45, -DEEP + 0.05, 0.012, 0.4, '#8a8a84', 'y', 6).disc(
          w * 0.02 + i * 0.13,
          1.22,
          -DEEP + 0.07,
          0.06,
          0.02,
          '#8a8a84',
          'z',
          10,
        );
      }

      k.box(w * 0.02, 1.16, -0.68, 0.26, 0.16, 0.2, '#c9b184').box(
        w * 0.33,
        1.55,
        -DEEP + 0.04,
        0.55,
        0.75,
        0.03,
        '#26302b',
      );
      for (let i = 0; i < 5; i++) {
        k.box(
          w * 0.33 - 0.04 * (i % 2),
          1.8 - i * 0.12,
          -DEEP + 0.06,
          0.36 - 0.05 * (i % 3),
          0.02,
          0.005,
          '#d8d4c4',
        );
      }

      for (let i = 0; i < 3; i++) {
        k.disc(
          w * 0.36,
          0.18 + i * 0.36,
          -1.7,
          0.15,
          0.34,
          ['#8a8f8a', '#b09a4a', '#8a8f8a'][i],
          'y',
          12,
        );
      }
    },
    osteria(k, w, r) {
      // bare tables, benches, barrels, wine by the carafe
      for (const [x, z] of [
        [-w * 0.26, -0.85],
        [w * 0.06, -1.35],
      ]) {
        table(k, x, z, null, 0.8);
        k.disc(x + 0.05, 0.82, z, 0.055, 0.17, '#6a1d26', 'y', 10).disc(
          x + 0.05,
          0.93,
          z,
          0.03,
          0.06,
          '#cfd8d2',
          'y',
          8,
        );
        for (const [a, b] of [
          [-0.24, 0.12],
          [0.25, -0.18],
          [-0.1, -0.25],
        ]) {
          k.disc(x + a, 0.785, z + b, 0.03, 0.09, '#a85a5c', 'y', 7);
        }

        for (const m of [-1, 1]) {
          k.box(x, 0.44, z + m * 0.62, 1, 0.05, 0.26, '#6a4a30');
          for (const q of [-0.4, 0.4]) {
            k.box(x + q, 0.21, z + m * 0.62, 0.06, 0.42, 0.2, '#5a3e28');
          }
        }

        for (let i = 0; i < 4; i++) {
          k.box(
            x - 0.2 + i * 0.05,
            0.743,
            z + 0.1 + i * 0.03,
            0.055,
            0.003,
            0.085,
            i % 2 ? '#e8dfc6' : '#a8483c',
            i * 0.5,
          );
        }
      }

      for (let i = 0; i < 4; i++) {
        const x = -w * 0.4 + i * 0.66;
        k.disc(x, 0.95, -DEEP + 0.45, 0.3, 0.8, '#6d4a2e', 'z', 16);
        for (const z of [-0.28, 0, 0.28]) {
          k.disc(x, 0.95, -DEEP + 0.45 + z, 0.306, 0.04, '#4a4640', 'z', 16);
        }

        k.box(x, 0.72, -DEEP + 0.92, 0.035, 0.05, 0.12, '#b89a5a');
      }

      k.box(-w * 0.13, 0.32, -DEEP + 0.45, w * 0.66, 0.6, 0.6, '#4a3626');
      shelves(k, -w * 0.46, w * 0.1, [1.75, 2.1], -DEEP + 0.14, 0.22, '#4a3626', 0.15, (x, y, z) =>
        bottle(k, x, y, z, r() < 0.6 ? '#4a1a20' : '#a89a48', 0.3),
      );
      counter(k, w * 0.2, w * 0.46, -2.1, '#5a4030', '#8a6a48');
      k.box(w * 0.33, 1.7, -DEEP + 0.04, 0.5, 0.6, 0.03, '#26302b');
      for (let i = 0; i < 3; i++) {
        k.box(w * 0.33, 1.86 - i * 0.14, -DEEP + 0.06, 0.3, 0.025, 0.005, '#d8d4c4');
      }
    },
    spaccio(k, w, r) {
      // half-empty shelves, sacks with the tops rolled down, loose pasta in drawers, a lamp-oil can
      for (let i = 0; i < 4; i++) {
        const x = -w * 0.38 + i * w * 0.145;
        k.of('cloth')
          .disc(x, 0.3, -0.55, 0.2, 0.6, '#b8a680', 'y', 12)
          .disc(x, 0.61, -0.55, 0.215, 0.07, '#a8966e', 'y', 12)
          .of();
        ball(
          k,
          x,
          0.62,
          -0.55,
          0.17,
          ['#e2d2a0', '#b8864a', '#8a5a34', '#efe8d8'][i],
          1,
          0.35,
          1,
          1,
        );
      }

      counter(k, -w * 0.46, w * 0.12, -1.6, '#75634a', '#a08a68');
      k.of('metal')
        .disc(-w * 0.02, 1.12, -1.6, 0.09, 0.14, '#5d605c', 'y', 10)
        .disc(-w * 0.02, 1.21, -1.6, 0.16, 0.025, '#c4bfae', 'y', 14)
        .of();
      for (let i = 0; i < 4; i++) {
        ball(k, -w * 0.4 + i * 0.24, 1.1, -1.6, 0.1, '#a8743a', 1.6, 0.75, 1, 1);
      }

      shelves(
        k,
        -w * 0.46,
        w * 0.46,
        [0.5, 0.92, 1.34, 1.76, 2.18],
        -DEEP + 0.16,
        0.26,
        '#6a563e',
        0.15,
        (x, y, z, row, i) => {
          const q = r();
          if (q < 0.36) {
            return;
          }

          const c = ['#a83a2c', '#c9a24a', '#5a6f60', '#cbbf98', '#7a5a3a'][
            (Math.floor(i / 4) + row * 2) % 5
          ];
          if (q < 0.7) {
            k.disc(x, y + 0.075, z, 0.05, 0.15, c, 'y', 8);
          } else {
            k.box(x, y + 0.1, z, 0.11, 0.2, 0.13, c);
          }
        },
      );
      k.disc(w * 0.3, 0.22, -1.2, 0.14, 0.44, '#6a6f5c', 'y', 12);
      for (let i = 0; i < 3; i++) {
        k.add(
          new T.CylinderGeometry(0.012, 0.012, 1.3, 5),
          '#a8865a',
          M(w * 0.42 + i * 0.05, 0.65, -0.9, 0, 0, 0.06),
        ).box(w * 0.42 + i * 0.05, 0.1, -0.9, 0.05, 0.2, 0.22, '#b89a5a');
      }
    },
    trattoria(k, w, r) {
      for (const [x, z, c] of [
        [-w * 0.3, -0.75, '#b8483c'],
        [w * 0.02, -0.95, '#b8483c'],
        [-w * 0.2, -1.95, '#b8483c'],
        [w * 0.17, -2.05, '#b8483c'],
      ]) {
        table(k, x, z, c);
        laid(k, x, z);
        chair(k, x - 0.62, z, Math.PI / 2);
        chair(k, x + 0.62, z, -Math.PI / 2);
      }

      k.box(0, 0.5, -DEEP + 0.02, w, 1, 0.03, '#6b4a30').box(
        0,
        1.02,
        -DEEP + 0.04,
        w,
        0.05,
        0.05,
        '#573a24',
      );
      picture(k, -w * 0.3, 1.65, 0.6, 0.42, '#8fa3a0');
      picture(k, -w * 0.06, 1.7, 0.34, 0.44, '#b39a6a');
      picture(k, w * 0.12, 1.62, 0.5, 0.36, '#7d8a5c');
      shelves(
        k,
        w * 0.24,
        w * 0.46,
        [1.25, 1.62, 1.99],
        -DEEP + 0.14,
        0.2,
        '#573a24',
        0.13,
        (x, y, z) => bottle(k, x, y, z, r() < 0.5 ? '#33502e' : '#5a1d22'),
      );
    },
    bar(k, w, r) {
      counter(k, -w * 0.46, w * 0.2, -1.55, '#5b3b28', '#d9d3c4');
      const m = -w * 0.26;
      k.box(m, 1.25, -1.6, 0.7, 0.36, 0.36, '#c9c9c4')
        .disc(m, 1.5, -1.6, 0.15, 0.66, '#dcdad2', 'x', 14)
        .box(m, 1.4, -1.41, 0.6, 0.05, 0.02, '#8f2f28');
      for (const x of [-0.18, 0.18]) {
        k.disc(m + x, 1.12, -1.38, 0.035, 0.06, '#3a2a20', 'y', 8).box(
          m + x,
          1.15,
          -1.32,
          0.03,
          0.03,
          0.14,
          '#1f1a17',
        );
      }

      for (const x of [-0.02, 0.1, 0.22]) {
        k.disc(x, 1.085, -1.45, 0.055, 0.012, '#f2ede0', 'y', 10).disc(
          x,
          1.11,
          -1.45,
          0.032,
          0.05,
          '#f2ede0',
          'y',
          8,
        );
      }

      k.disc(w * 0.12, 1.2, -1.6, 0.13, 0.3, '#dfe6e0', 'y', 12).disc(
        w * 0.12,
        1.36,
        -1.6,
        0.135,
        0.02,
        '#a88a50',
        'y',
        12,
      );
      k.box(-w * 0.13, 1.75, -DEEP + 0.02, w * 0.62, 0.95, 0.01, '#9fb0ac');
      shelves(
        k,
        -w * 0.45,
        w * 0.19,
        [1.4, 1.75, 2.1],
        -DEEP + 0.13,
        0.18,
        '#4c3323',
        0.12,
        (x, y, z) =>
          bottle(
            k,
            x,
            y,
            z,
            ['#6b2a1e', '#3b5a34', '#b98a3a', '#d8d2bc', '#7a4a1e'][Math.floor(r() * 5)],
            0.24 + r() * 0.08,
          ),
      );
      for (const x of [-w * 0.36, -w * 0.16, w * 0.04]) {
        k.disc(x, 0.66, -1.02, 0.15, 0.05, '#8d3226', 'y', 12)
          .disc(x, 0.33, -1.02, 0.02, 0.66, '#a9a9a4', 'y', 6)
          .disc(x, 0.02, -1.02, 0.15, 0.03, '#8b8b86', 'y', 12);
      }

      k.disc(w * 0.34, 0.72, -1.7, 0.28, 0.03, '#d9d3c4', 'y', 16)
        .disc(w * 0.34, 0.36, -1.7, 0.025, 0.72, '#3b3a38', 'y', 6)
        .disc(w * 0.34, 0.02, -1.7, 0.17, 0.03, '#3b3a38', 'y', 12);
      chair(k, w * 0.34, -2.25, Math.PI);
    },
    forno(k, w, r) {
      const loaf = (x, y, z, big) =>
        ball(
          k,
          x,
          y + 0.06,
          z,
          0.1,
          ['#b5793c', '#c48a48', '#a86a32'][Math.floor(r() * 3)],
          big ? 1.7 : 1.1,
          0.7,
          1.05,
          1,
        );
      counter(k, -w * 0.46, w * 0.16, -1.5, '#a98a5e', '#e2dac6');
      for (let i = 0; i < 6; i++) {
        loaf(-w * 0.42 + i * w * 0.095, 1.05, -1.5, false);
      }

      k.box(w * 0.1, 1.2, -1.55, 0.26, 0.28, 0.24, '#8a8f8a').disc(
        w * 0.1,
        1.36,
        -1.55,
        0.13,
        0.02,
        '#d8d6cc',
        'y',
        12,
      );
      shelves(
        k,
        -w * 0.45,
        w * 0.3,
        [0.95, 1.35, 1.75, 2.12],
        -DEEP + 0.2,
        0.36,
        '#8a6540',
        0.27,
        (x, y, z, row) => loaf(x, y, z, row % 2),
      );
      for (const [y, z] of [
        [0.62, -0.62],
        [0.98, -0.72],
      ]) {
        k.box(-w * 0.14, y, z, w * 0.56, 0.03, 0.34, '#9a7448');
        for (let i = 0; i < 7; i++) {
          loaf(-w * 0.38 + i * w * 0.08, y + 0.01, z, (i + (y > 0.8)) % 2);
        }
      }

      for (const x of [-w * 0.41, w * 0.13]) {
        k.box(x, 0.5, -0.68, 0.04, 1, 0.4, '#8a6540');
      }

      for (const x of [w * 0.24, w * 0.4]) {
        k.add(new T.CylinderGeometry(0.2, 0.16, 0.46, 12, 1, true), '#a5824e', M(x, 0.24, -1.9));
        k.disc(x, 0.3, -1.9, 0.18, 0.02, '#7a5a34', 'y', 10);
        for (let i = 0; i < 5; i++) {
          k.disc(x - 0.08 + i * 0.04, 0.56, -1.92 + (i % 2) * 0.08, 0.03, 0.62, '#c08a4c', 'y', 6);
        }
      }
    },
    alimentari(k, w, r) {
      k.box(-w * 0.12, 2.32, -0.55, w * 0.62, 0.025, 0.025, '#4a4540');
      for (let i = 0; i < 8; i++) {
        const x = -w * 0.4 + i * w * 0.08;
        const h = 0.28 + r() * 0.2;
        const ham = i % 3 === 1;
        k.box(x, 2.24, -0.55, 0.006, 0.16, 0.006, '#d8cba8');
        if (ham) {
          ball(k, x, 1.98, -0.55, 0.15, '#9c5a3c', 0.75, 1.45, 0.55, 1);
        } else {
          k.disc(
            x,
            2.16 - h / 2,
            -0.55,
            0.042,
            h,
            ['#7d3a30', '#8f4a3a', '#c9a878'][i % 3],
            'y',
            8,
          );
        }
      }

      k.box(-w * 0.13, 0.62, -0.6, w * 0.56, 0.03, 0.42, '#8a6a48');
      for (const x of [-w * 0.4, w * 0.13]) {
        k.box(x, 0.31, -0.6, 0.04, 0.62, 0.4, '#7a5a3c');
      }

      for (let i = 0; i < 4; i++) {
        const x = -w * 0.35 + i * w * 0.145;
        if (i % 2) {
          for (let j = 0; j < 3; j++) {
            k.disc(
              x,
              0.69 + j * 0.105,
              -0.6,
              0.17 - j * 0.02,
              0.1,
              ['#d8b45e', '#e2cf98', '#c89a48'][j],
              'y',
              16,
            );
          }
        } else {
          for (let j = 0; j < 7; j++) {
            k.disc(
              x - 0.13 + (j % 4) * 0.09 + (j > 3) * 0.045,
              0.7 + (j > 3) * 0.13,
              -0.6,
              0.04,
              0.12,
              ['#a83a2c', '#c9b46a', '#4a6a54'][j % 3],
              'y',
              8,
            );
          }
        }
      }

      counter(k, -w * 0.46, w * 0.14, -1.6, '#8c8a7c', '#e6e0d0');
      k.box(-w * 0.28, 1.2, -1.65, 0.5, 0.3, 0.3, '#b43a2e').disc(
        -w * 0.28,
        1.36,
        -1.5,
        0.15,
        0.03,
        '#d8d8d2',
        'z',
        16,
      );
      k.disc(w * 0.04, 1.1, -1.6, 0.12, 0.1, '#d8d6cc', 'y', 12).disc(
        w * 0.04,
        1.36,
        -1.62,
        0.14,
        0.04,
        '#efe8d6',
        'z',
        16,
      );
      shelves(
        k,
        -w * 0.46,
        w * 0.46,
        [0.5, 0.9, 1.3, 1.7, 2.1],
        -DEEP + 0.16,
        0.26,
        '#7a5a3c',
        0.115,
        (x, y, z, row, i) => {
          const c = ['#a83a2c', '#c9a24a', '#3f5f56', '#d8cba4', '#6b7f8a', '#8a4a2c'][
            (Math.floor(i / 3) + row * 2) % 6
          ];
          if (row % 2) {
            k.disc(x, y + 0.075, z, 0.046, 0.15, c, 'y', 8);
          } else {
            k.box(x, y + 0.11, z, 0.1, 0.22, 0.13, c);
          }
        },
      );
    },
    frutta(k, w, r) {
      const crate = (x, y, z, c, n = 14) => {
        k.add(new T.BoxGeometry(0.5, 0.16, 0.36), '#a8834f', M(x, y, z, 0.35));
        for (let i = 0; i < n; i++) {
          const u = ((i % 5) - 2) * 0.095;
          const v = (Math.floor(i / 5) - 1) * 0.11;
          ball(k, x + u, y + 0.1 - v * 0.36, z + v, 0.058, c, 1, 1, 1, 1);
        }
      };

      const ALL = [
        '#c8432f',
        '#d98a2c',
        '#7a9a3c',
        '#e0c04a',
        '#6a2f4c',
        '#4f7a3a',
        '#b5562c',
        '#d8c98a',
      ];
      for (let row = 0; row < 3; row++) {
        for (let i = 0; i < 5; i++) {
          crate(
            -w * 0.4 + i * 0.55,
            0.38 + row * 0.24,
            -0.42 - row * 0.4,
            ALL[(i * 3 + row * 5) % 8],
            15,
          );
        }
      }

      k.box(-w * 0.4 + 1.1, 0.2, -0.85, 2.8, 0.4, 1.1, '#6f5638');
      k.box(w * 0.3, 0.45, -1.9, 0.9, 0.9, 0.5, '#7a5f3e')
        .disc(w * 0.3, 1.1, -1.9, 0.1, 0.3, '#5d605c', 'y', 8)
        .disc(w * 0.3, 1.28, -1.9, 0.16, 0.03, '#d8d4c4', 'y', 14);
      for (let i = 0; i < 6; i++) {
        const x = -w * 0.38 + i * 0.42;
        k.box(x, 2.45, -1.5, 0.01, 0.3, 0.01, '#c9b88e');
        for (let j = 0; j < 5; j++) {
          ball(
            k,
            x + ((j % 2) - 0.5) * 0.06,
            2.3 - j * 0.07,
            -1.5 + ((j % 3) - 1) * 0.03,
            0.045,
            i % 2 ? '#efe6d2' : '#b03a28',
          );
        }
      }

      for (let i = 0; i < 4; i++) {
        k.box(-w * 0.36 + i * 0.62, 0.16, -2.4, 0.52, 0.3, 0.38, '#a07c4a');
        ball(
          k,
          -w * 0.36 + i * 0.62,
          0.34,
          -2.4,
          0.2,
          ['#c9b88a', '#6f8f4c', '#b7793c', '#d8cfae'][i],
          1.1,
          0.5,
          0.8,
          1,
        );
      }
    },
    fiori(k, w, r) {
      const green = Object.assign(new Leaves(r, false), { calm: true });
      const bunch = (x, y, z, c, h = 0.34) => {
        k.add(
          new T.CylinderGeometry(0.13, 0.1, 0.28, 14),
          ['#8b8f8a', '#a0583c', '#6f7f78'][Math.floor(r() * 3)],
          M(x, y + 0.14, z),
        );
        green.add(x, y + 0.34, z, 0.16, '#6d8a52', 'broad', 3);
        for (let i = 0; i < 5; i++) {
          const a = r() * 6.3;
          const q = r() * 0.1;
          green.add(
            x + Math.cos(a) * q,
            y + 0.3 + h * (0.35 + r() * 0.6),
            z + Math.sin(a) * q,
            0.075 + r() * 0.03,
            c,
            i % 2 ? 'posy' : 'bloom',
            2,
          );
        }
      };

      const C = ['#c8485a', '#e8e0d0', '#e0b83a', '#b45a9a', '#d8743c', '#c9a0b8', '#8a5aa0'];
      for (let row = 0; row < 3; row++) {
        k.box(
          -w * 0.13,
          0.1 + row * 0.22,
          -0.5 - row * 0.36,
          w * 0.62,
          0.2 + row * 0.02,
          0.36,
          '#6b5a42',
        );
        for (let i = 0; i < 6; i++) {
          bunch(
            -w * 0.39 + i * w * 0.105,
            0.2 + row * 0.23,
            -0.5 - row * 0.36,
            C[(i * 2 + row * 3) % 7],
          );
        }
      }

      k.box(w * 0.12, 0.45, -2.15, 1.3, 0.9, 0.5, '#5d6f56').box(
        w * 0.12,
        0.92,
        -2.15,
        1.4,
        0.04,
        0.6,
        '#c9bb98',
      );
      k.add(new T.ConeGeometry(0.12, 0.4, 8), '#e6dcc4', M(w * 0.05, 1, -2.1, 0, 0, 1.4));
      for (let i = 0; i < 5; i++) {
        const x = -w * 0.42 + i * w * 0.2;
        k.add(new T.CylinderGeometry(0.13, 0.09, 0.2, 9), '#a8603c', M(x, 1.92, -DEEP + 0.18));
        for (let j = 0; j < 5; j++) {
          green.add(
            x + (r() - 0.5) * 0.2,
            2.02 + (r() - 0.6) * 0.3,
            -DEEP + 0.24,
            0.12,
            ['#6d8a52', '#7a985c', '#5f7a48'][j % 3],
            'small',
            2,
          );
        }
      }

      k.box(0, 1.8, -DEEP + 0.14, w * 0.94, 0.03, 0.26, '#7a6a4c');
      return green;
    },
    sartoria(k, w, r) {
      dummy(k, -w * 0.34, -0.6, '#3a3f4c', '#ece6d8');
      dummy(k, -w * 0.13, -0.7, '#7a6a4c', '#e8dcc0');
      dummy(k, w * 0.07, -0.6, '#4a3a34', '#dfe4e4');
      k.box(-w * 0.13, 0.02, -0.65, w * 0.66, 0.06, 0.7, '#5d4430');
      shelves(
        k,
        -w * 0.46,
        w * 0.46,
        [0.4, 0.8, 1.2, 1.6, 2],
        -DEEP + 0.2,
        0.36,
        '#4c3524',
        0.17,
        (x, y, z, row, i) =>
          k
            .disc(
              x,
              y + 0.07,
              z,
              0.065,
              0.34,
              ['#4a5564', '#7a4438', '#8a7a58', '#39443c', '#a89a7c', '#5a4a5c', '#2e323c'][
                (i * 3 + row * 2) % 7
              ],
              'z',
              9,
            )
            .disc(
              x,
              y + 0.19,
              z,
              0.06,
              0.34,
              ['#6a5a44', '#3a4a5a', '#947a5a', '#54443c'][(i + row) % 4],
              'z',
              9,
            ),
      );
      k.box(w * 0.1, 0.76, -1.75, 1.5, 0.05, 0.7, '#8a6844');
      for (const x of [-0.7, 0.7]) {
        for (const z of [-0.3, 0.3]) {
          k.box(w * 0.1 + x, 0.38, -1.75 + z, 0.05, 0.74, 0.05, '#6b4e32');
        }
      }

      k.box(w * 0.22, 0.83, -1.7, 0.4, 0.08, 0.18, '#17171a')
        .box(w * 0.22 + 0.15, 0.95, -1.7, 0.09, 0.24, 0.1, '#17171a')
        .box(w * 0.22 - 0.02, 1.06, -1.7, 0.38, 0.08, 0.1, '#17171a')
        .disc(w * 0.22 + 0.22, 1.02, -1.7, 0.07, 0.02, '#b8a060', 'x', 12);
      k.box(w * 0.02, 0.8, -1.72, 0.5, 0.03, 0.4, '#5a6474');
    },
    libri(k, w, r) {
      const C = [
        '#7a2f28',
        '#2f4a44',
        '#a8884c',
        '#3a3f58',
        '#c9b48a',
        '#5a3a2a',
        '#87553a',
        '#4a5a3a',
        '#d8cba8',
      ];
      shelves(
        k,
        -w * 0.47,
        w * 0.47,
        [0.12, 0.5, 0.88, 1.26, 1.64, 2.02],
        -DEEP + 0.15,
        0.26,
        '#543a26',
        0.062,
        (x, y, z, row, i) => {
          if ((i * 7 + row * 3) % 19 === 0) {
            return;
          }

          const h = 0.2 + r() * 0.1;
          k.box(x, y + h / 2, z + 0.02, 0.035 + r() * 0.02, h, 0.18, C[Math.floor(r() * 9)]);
        },
      );
      const pile = (x, z, y, n) => {
        for (let i = 0; i < n; i++) {
          k.box(
            x + (r() - 0.5) * 0.02,
            y + 0.02 + i * 0.036,
            z,
            0.24,
            0.034,
            0.17,
            C[Math.floor(r() * 9)],
            (r() - 0.5) * 0.3,
          );
        }
      };

      k.box(0 - w * 0.1, 0.72, -1.55, 1.7, 0.05, 0.75, '#7a5836');
      for (const x of [-0.78, 0.78]) {
        for (const z of [-0.3, 0.3]) {
          k.box(-w * 0.1 + x, 0.36, -1.55 + z, 0.05, 0.7, 0.05, '#64472b');
        }
      }

      for (let i = 0; i < 5; i++) {
        pile(-w * 0.1 - 0.66 + i * 0.33, -1.45 - (i % 2) * 0.2, 0.75, 2 + Math.floor(r() * 6));
      }

      for (const [y, z] of [
        [0.56, -0.4],
        [0.8, -0.62],
      ]) {
        k.box(-w * 0.13, y, z, w * 0.62, 0.03, 0.26, '#6b4a2e');
        for (let i = 0; i < 9; i++) {
          k.add(
            new T.BoxGeometry(0.17, 0.24, 0.025),
            C[(i * 4 + (y > 0.7) * 3) % 9],
            M(-w * 0.4 + i * w * 0.067, y + 0.13, z, -0.28),
          );
        }
      }

      k.box(-w * 0.13, 0.27, -0.5, w * 0.62, 0.54, 0.4, '#5a3f28');
    },
    scarpe(k, w, r) {
      const shoe = (x, y, z, c) => {
        for (const s of [-0.055, 0.055]) {
          k.box(x + s, y + 0.025, z, 0.075, 0.05, 0.25, c).box(
            x + s,
            y + 0.07,
            z - 0.07,
            0.07,
            0.07,
            0.11,
            c,
          );
        }
      };

      const C = ['#3a2418', '#1d1a18', '#7a4424', '#8c2f28', '#c9b38c', '#54301c'];
      for (let row = 0; row < 3; row++) {
        k.box(
          -w * 0.13,
          0.28 + row * 0.14,
          -0.35 - row * 0.34,
          w * 0.62,
          0.5 + row * 0.28 - 0.0,
          0.34,
          row % 2 ? '#cdbd98' : '#d8caa6',
        );
        for (let i = 0; i < 6; i++) {
          shoe(
            -w * 0.38 + i * w * 0.1,
            0.53 + row * 0.28,
            -0.35 - row * 0.34,
            C[(i + row * 2) % 6],
          );
        }
      }

      shelves(
        k,
        -w * 0.46,
        w * 0.46,
        [0.3, 0.68, 1.06, 1.44, 1.82, 2.2],
        -DEEP + 0.18,
        0.34,
        '#6b4e34',
        0.34,
        (x, y, z, row, i) => {
          for (let j = 0; j < 2; j++) {
            k.box(
              x,
              y + 0.07 + j * 0.13,
              z,
              0.3,
              0.12,
              0.3,
              ['#d8caa8', '#a89470', '#7f8a80', '#b8664c', '#e2d8bc'][(i * 2 + row + j) % 5],
            );
          }
        },
      );
      chair(k, w * 0.3, -1.6, 2.6, '#5a3a26');
    },
    pesce(k, w, r) {
      const fish = (x, y, z, c, a = 0) => {
        k.add(new T.IcosahedronGeometry(0.055, 1).scale(2.9, 0.7, 1), c, M(x, y, z, 0, a));
        k.add(
          new T.ConeGeometry(0.045, 0.08, 4).rotateZ(Math.PI / 2),
          c,
          M(x + Math.cos(a) * 0.18, y, z - Math.sin(a) * 0.18, 0, a),
        );
      };

      k.of('stone');
      for (const [y, z] of [
        [0.62, -0.5],
        [0.86, -0.95],
      ]) {
        k.add(new T.BoxGeometry(w * 0.62, 0.06, 0.5), '#d8dcd6', M(-w * 0.13, y, z, 0.16));
        for (let i = 0; i < 14; i++) {
          fish(
            -w * 0.41 + i * w * 0.043,
            y + 0.05 + (i % 2) * 0.02,
            z + ((i % 2) - 0.5) * 0.2,
            ['#8d9a9c', '#a8786a', '#77858a', '#b9a890'][Math.floor(i / 3) % 4],
            1.4 + r() * 0.3,
          );
        }
      }

      k.box(-w * 0.13, 0.3, -0.75, w * 0.62, 0.55, 0.8, '#b8c0ba').of();
      counter(k, w * 0.02, w * 0.44, -1.9, '#9fb0b0', '#e2e4dc');
      k.disc(w * 0.12, 1.2, -1.9, 0.1, 0.3, '#5d605c', 'y', 8).disc(
        w * 0.12,
        1.38,
        -1.9,
        0.16,
        0.03,
        '#d8d4c4',
        'y',
        14,
      );
      for (let y = 0.3; y < 2; y += 0.28) {
        k.box(0, y, -DEEP + 0.02, w, 0.012, 0.02, '#aab4ac');
      }

      picture(k, -w * 0.2, 1.7, 0.7, 0.45, '#7f9aa0');
    },
    macelleria(k, w, r) {
      k.disc(0, 2.3, -1, 0.02, w * 0.85, '#a9a9a4', 'x', 8);
      for (let i = 0; i < 7; i++) {
        const x = -w * 0.38 + i * w * 0.09;
        const z = -1;
        k.box(x, 2.24, z, 0.008, 0.14, 0.008, '#c9c9c4');
        if (i % 3 === 0) {
          ball(k, x, 1.92, z, 0.15, '#a8685a', 0.75, 1.6, 0.5, 1);
        } else if (i % 3 === 1) {
          k.disc(x, 1.98, z, 0.05, 0.42, '#8f4a3a', 'y', 8);
        } else {
          for (let j = 0; j < 4; j++) {
            ball(k, x, 2.1 - j * 0.09, z, 0.05, '#9c4a3c', 1, 1, 1, 1);
          }
        }
      }

      k.of('stone')
        .box(-w * 0.13, 0.55, -0.7, w * 0.6, 0.05, 0.55, '#dcdcd2')
        .box(-w * 0.13, 0.27, -0.7, w * 0.58, 0.52, 0.5, '#c9c0ae')
        .of();
      for (let i = 0; i < 8; i++) {
        k.box(
          -w * 0.39 + i * w * 0.074,
          0.61,
          -0.7,
          0.2,
          0.07,
          0.3,
          ['#a8483c', '#b8685a', '#8f3a30', '#c98a78'][i % 4],
          r() * 0.3,
        );
      }

      counter(k, -w * 0.3, w * 0.2, -1.9, '#d8d2c2', '#ecebe4');
      k.disc(w * 0.34, 0.4, -1.7, 0.28, 0.8, '#a8824e', 'y', 14);
      k.box(w * 0.34, 0.85, -1.7, 0.3, 0.1, 0.02, '#b8bab6');
      for (let y = 0.3; y < 2; y += 0.28) {
        k.box(0, y, -DEEP + 0.02, w, 0.012, 0.02, '#c4baa4');
      }
    },
    officina(k, w, r) {
      // an engine on a stand, a bench under a board of tools, a jack, spare parts
      k.of('wood').box(-w * 0.12, 0.84, -DEEP + 0.34, w * 0.66, 0.07, 0.6, '#6b4a2e');
      for (const x of [-w * 0.43, -w * 0.12, w * 0.19]) {
        k.box(x, 0.42, -DEEP + 0.34, 0.08, 0.82, 0.5, '#5a3f28');
      }

      k.box(-w * 0.12, 1.62, -DEEP + 0.03, w * 0.64, 0.95, 0.03, '#7a6a50').of('metal');
      for (let i = 0; i < 16; i++) {
        const x = -w * 0.42 + i * w * 0.04;
        const h = 0.18 + ((i * 7) % 5) * 0.05;
        k.box(x, 1.95 - h / 2, -DEEP + 0.06, 0.022, h, 0.015, '#8f918c');
        k.box(x, 1.95 - h, -DEEP + 0.06, 0.05, 0.05, 0.016, i % 3 ? '#77797a' : '#8a3a2e');
      }

      k.box(-w * 0.3, 0.98, -DEEP + 0.36, 0.2, 0.2, 0.3, '#4a5a60').box(
        -w * 0.3,
        1.08,
        -DEEP + 0.5,
        0.26,
        0.06,
        0.06,
        '#77797a',
      );
      for (let i = 0; i < 4; i++) {
        k.disc(
          w * 0.0 + i * 0.13,
          0.94,
          -DEEP + 0.36,
          0.05,
          0.14,
          ['#a8402f', '#c9a24a', '#4a6a54', '#5a5a56'][i],
          'y',
          8,
        );
      }

      k.box(w * 0.2, 0.5, -1.1, 0.5, 0.06, 0.6, '#3f3d3a');
      for (const [x, z] of [
        [-0.2, -0.24],
        [0.2, -0.24],
        [-0.2, 0.24],
        [0.2, 0.24],
      ]) {
        k.box(w * 0.2 + x, 0.25, -1.1 + z, 0.04, 0.5, 0.04, '#3f3d3a');
      }

      k.box(w * 0.2, 0.74, -1.1, 0.34, 0.42, 0.46, '#6d6f6c')
        .box(w * 0.2, 0.99, -1.1, 0.22, 0.1, 0.44, '#8d8f8a')
        .disc(w * 0.2, 0.7, -0.84, 0.14, 0.05, '#55574f', 'z', 14)
        .disc(w * 0.2, 0.95, -0.84, 0.1, 0.03, '#8a3a2e', 'z', 5);
      for (let i = 0; i < 4; i++) {
        k.disc(w * 0.2 + 0.22, 0.84, -1.26 + i * 0.11, 0.025, 0.14, '#4a4a46', 'x', 6);
      }

      k.of();
      for (const [x, z, n] of [
        [-w * 0.38, -1.1, 3],
        [w * 0.4, -2.1, 4],
      ]) {
        for (let i = 0; i < n; i++) {
          k.add(
            new T.TorusGeometry(0.2, 0.065, 6, 16).rotateX(Math.PI / 2),
            '#242220',
            M(x, 0.07 + i * 0.13, z),
          );
        }
      }

      k.box(-w * 0.14, 0.1, -1.2, 0.16, 0.12, 0.8, '#8a3a2e').box(
        -w * 0.14,
        0.3,
        -0.86,
        0.03,
        0.5,
        0.03,
        '#3a3a38',
      );
      picture(k, w * 0.34, 1.6, 0.5, 0.7, '#b8a888');
    },
    gommista(k, w, r) {
      for (let q = 0; q < 2; q++) {
        const z = -DEEP + 0.3 + q * 0.0;
        const y = 0.62 + q * 0.85;
        k.of('metal')
          .box(-w * 0.1, y - 0.3, z, w * 0.74, 0.04, 0.06, '#5a5a52')
          .of();
        for (let i = 0; i < 9; i++) {
          k.add(
            new T.TorusGeometry(0.25, 0.075, 7, 18).rotateY(Math.PI / 2),
            i % 3 ? '#26241f' : '#32302b',
            M(-w * 0.44 + i * w * 0.082, y, z),
          );
        }
      }

      for (const [x, z, n] of [
        [-w * 0.32, -0.9, 5],
        [-w * 0.12, -1.1, 3],
        [w * 0.36, -1.0, 4],
      ]) {
        for (let i = 0; i < n; i++) {
          k.add(
            new T.TorusGeometry(0.22, 0.07, 7, 16).rotateX(Math.PI / 2),
            '#262421',
            M(x + Math.sin(i * 2) * 0.02, 0.07 + i * 0.135, z),
          );
        }
      }

      k.of('metal')
        .disc(w * 0.12, 0.3, -1.5, 0.17, 0.6, '#7a4434', 'y', 14)
        .disc(w * 0.12, 0.62, -1.5, 0.1, 0.06, '#4a4a46', 'y', 10)
        .disc(w * 0.12, 0.8, -1.5, 0.07, 0.02, '#e4dcc4', 'z', 12)
        .box(w * 0.36, 0.45, -2.1, 0.7, 0.9, 0.5, '#4a5a60')
        .box(w * 0.36, 0.92, -2.1, 0.76, 0.05, 0.56, '#3a3a38')
        .of();
    },
    falegname(k, w, r) {
      k.of('wood').box(-w * 0.05, 0.82, -1.35, 1.9, 0.09, 0.62, '#a07c4a');
      for (const x of [-0.8, 0.8]) {
        for (const z of [-0.22, 0.22]) {
          k.box(-w * 0.05 + x, 0.4, -1.35 + z, 0.09, 0.78, 0.09, '#8a6840');
        }
      }

      k.box(-w * 0.05, 0.3, -1.35, 1.6, 0.05, 0.4, '#8a6840')
        .box(-w * 0.05 - 0.3, 0.9, -1.35, 0.7, 0.05, 0.2, '#c9a468')
        .box(-w * 0.05 + 0.4, 0.92, -1.3, 0.24, 0.08, 0.07, '#6b4a2e');
      for (let i = 0; i < 12; i++) {
        k.add(
          new T.BoxGeometry(0.16, 1.9 + r() * 0.5, 0.035),
          ['#a8834f', '#b8935c', '#98744a', '#8a6840'][i % 4],
          M(-w * 0.44 + i * 0.17, 1.05, -DEEP + 0.16 + (i % 3) * 0.04, -0.06),
        );
      }

      for (let i = 0; i < 3; i++) {
        chair(k, w * 0.3, -0.8 - i * 0.75, 1.2 + i * 0.9, '#a07c4a');
      }

      for (let i = 0; i < 9; i++) {
        k.box(
          w * 0.06 + i * 0.16,
          1.75,
          -DEEP + 0.06,
          0.05,
          0.3 + (i % 3) * 0.08,
          0.02,
          i % 2 ? '#8f918c' : '#7a5636',
        );
      }

      for (let i = 0; i < 26; i++) {
        k.box(
          -w * 0.05 + (r() - 0.5) * 2.2,
          0.015,
          -1.0 + (r() - 0.5) * 1.1,
          0.09,
          0.015,
          0.05,
          '#cfae78',
          r() * 3,
        );
      }

      k.of();
    },
    fabbro(k, w, r) {
      k.of('stone')
        .box(-w * 0.3, 0.5, -2.1, 1.1, 1, 0.9, '#6f5a4a')
        .of();
      ball(k, -w * 0.3, 1.02, -2.1, 0.26, '#e0662a', 1.3, 0.35, 1, 1);
      k.add(
        new T.CylinderGeometry(0.18, 0.5, 0.8, 4).rotateY(Math.PI / 4),
        '#4a4038',
        M(-w * 0.3, 2.1, -2.1),
      );
      k.of('wood')
        .disc(w * 0.02, 0.28, -1.2, 0.22, 0.56, '#6b4a2e', 'y', 12)
        .of('metal')
        .box(w * 0.02, 0.66, -1.2, 0.16, 0.2, 0.36, '#4a4a48')
        .box(w * 0.02, 0.76, -1.2, 0.18, 0.07, 0.52, '#5d5f5e');
      k.add(
        new T.ConeGeometry(0.07, 0.24, 8).rotateX(-Math.PI / 2),
        '#5d5f5e',
        M(w * 0.02, 0.76, -1.56),
      );
      k.box(w * 0.02 + 0.04, 0.82, -1.12, 0.07, 0.06, 0.16, '#77797a');
      for (let i = 0; i < 12; i++) {
        const x = w * 0.12 + i * 0.13;
        k.box(x, 1.5, -DEEP + 0.05, 0.02, 1.0 + (i % 3) * 0.2, 0.02, '#3a3a38');
        if (i % 4 === 1) {
          k.add(new T.TorusGeometry(0.1, 0.012, 5, 14), '#3a3a38', M(x, 1.7, -DEEP + 0.07));
        }
      }

      for (let i = 0; i < 6; i++) {
        k.add(
          new T.CylinderGeometry(0.015, 0.015, 2.2, 5),
          '#55524c',
          M(w * 0.4 + i * 0.03, 1.1, -1.5 + i * 0.04, 0.08, 0, -0.06),
        );
      }

      k.of();
    },
    vino(k, w, r) {
      for (let i = 0; i < 3; i++) {
        const x = -w * 0.38 + i * 0.62;
        k.disc(x, 0.42, -1.9, 0.3, 0.8, '#7d5534', 'z', 16);
        for (const z of [-0.3, 0, 0.3]) {
          k.disc(x, 0.42, -1.9 + z, 0.306, 0.04, '#4a4640', 'z', 16);
        }

        k.disc(x, 0.42, -1.49, 0.26, 0.02, '#9a7044', 'z', 16).box(
          x,
          0.2,
          -1.44,
          0.04,
          0.05,
          0.1,
          '#b89a5a',
        );
      }

      shelves(
        k,
        -w * 0.46,
        w * 0.46,
        [1.15, 1.52, 1.89, 2.26],
        -DEEP + 0.16,
        0.24,
        '#553a24',
        0.105,
        (x, y, z, row) =>
          bottle(k, x, y, z, row % 2 ? '#3a4f2c' : r() < 0.3 ? '#a8a04a' : '#4a1a20'),
      );
      for (const [y, z] of [
        [0.55, -0.45],
        [0.82, -0.72],
      ]) {
        k.box(-w * 0.13, y - 0.02, z, w * 0.62, 0.04, 0.28, '#7a5636');
        for (let i = 0; i < 8; i++) {
          const x = -w * 0.4 + i * w * 0.077;
          if (i % 4 === 2) {
            ball(k, x, y + 0.14, z, 0.14, '#5f7a4a', 1, 1, 1, 1);
            k.disc(x, y + 0.1, z, 0.145, 0.2, '#b8955a', 'y', 10).disc(
              x,
              y + 0.32,
              z,
              0.03,
              0.16,
              '#5f7a4a',
              'y',
              6,
            );
          } else {
            bottle(k, x, y, z, i % 2 ? '#4a1a20' : '#b5a83e', 0.32);
          }
        }
      }

      k.box(-w * 0.13, 0.25, -0.6, w * 0.62, 0.5, 0.5, '#5a3f28');
      counter(k, w * 0.12, w * 0.45, -1.75, '#6b4a30', '#b99a6c');
    },
  };

  // ---------- the front and the shell of the room
  function front(k, w, kind) {
    if (GATE[kind]) {
      const [, , board, wood] = KIND[kind];
      for (const x of [-w / 2 + 0.09, w / 2 - 0.09]) {
        k.of('stone').box(x, HIGH / 2 - 0.35, 0.01, 0.18, HIGH + 0.7, 0.2, '#a2967e');
      }

      k.of()
        .box(0, 2.54, 0.02, w, 0.38, 0.16, board)
        .box(0, 2.75, 0.05, w + 0.12, 0.05, 0.26, wood);
      k.of('metal').disc(0, 2.24, -0.12, 0.16, w - 0.4, '#6f6f66', 'x', 14);
      for (const x of [-w / 2 + 0.2, w / 2 - 0.2]) {
        k.box(x, 1.1, -0.08, 0.05, 2.2, 0.07, '#5a5a52');
      }

      k.box(0, 2.06, -0.1, w - 0.4, 0.07, 0.03, '#5d5d55');
      k.of('stone')
        .box(0, -0.33, 0.02, w - 0.3, 0.66, 0.3, '#8f8776')
        .of();
      return;
    }

    const [, , board, wood] = KIND[kind];
    const door = w / 2 - 1.14;
    const a = -w / 2;
    const c = new T.Color(wood);
    const pale = c.clone().multiplyScalar(1.35);
    for (const x of [a + 0.06, door, w / 2 - 0.06]) {
      k.box(x, HIGH / 2 - 0.35, 0.0, 0.12, HIGH + 0.7, 0.17, c);
    }

    k.of('wood');
    k.box(0, 2.54, 0.02, w, 0.38, 0.16, board)
      .box(0, 2.75, 0.05, w + 0.12, 0.05, 0.26, c)
      .box(0, 2.34, 0.03, w, 0.04, 0.2, c);
    k.box((a + door) / 2, -0.1, 0, door - a, 1.14, 0.13, c).box(
      (a + door) / 2,
      0.485,
      0.03,
      door - a,
      0.05,
      0.24,
      pale,
    );
    const n = Math.max(1, Math.round((door - a) / 1.25));
    for (let i = 0; i < n; i++) {
      const p = (door - a - 0.12) / n;
      k.box(a + 0.06 + p * (i + 0.5), 0.17, 0.07, p - 0.2, 0.4, 0.02, pale);
      if (i) {
        k.box(a + 0.06 + p * i, 1.42, 0, 0.055, 1.86, 0.1, c);
      }
    }

    k.box((a + door) / 2, 1.98, 0, door - a, 0.045, 0.09, c);
    const m = (door + w / 2) / 2;
    k.of('stone')
      .box(m, -0.3, 0.1, 1.1, 0.64, 0.42, '#a99c84')
      .box(m, -0.5, 0.3, 1.2, 0.64, 0.56, '#9f927b')
      .of();
    if (AWNING[kind]) {
      k.of('cloth');
      const s = 12;
      const l = 0.82;
      const tilt = 0.42;
      const f = w / s;
      for (let i = 0; i < s; i++) {
        const x = a + f * (i + 0.5);
        const q = AWNING[kind][i % 2];
        k.add(
          new T.BoxGeometry(f, 0.015, l),
          q,
          M(x, 2.33 - (Math.sin(tilt) * l) / 2, 0.1 + (Math.cos(tilt) * l) / 2, tilt),
        );
        k.box(x, 2.33 - Math.sin(tilt) * l - 0.07, 0.1 + Math.cos(tilt) * l, f, 0.14, 0.012, q);
      }

      for (const x of [a + 0.05, w / 2 - 0.05]) {
        k.add(new T.BoxGeometry(0.02, 0.02, l), '#4a4640', M(x, 2.0, 0.1 + l * 0.46, 0.05));
      }
    }
  }

  // The door leaf, from its hinge at x = 0 towards the shop window.
  function leaf(kind) {
    const c = new T.Color(KIND[kind][3]);
    const pale = c.clone().multiplyScalar(1.35);
    const k = new Parts();
    const m = -0.43;
    k.of('wood').box(m, 0.24, 0, 0.86, 0.44, 0.06, c).box(m, 0.25, 0.035, 0.62, 0.26, 0.02, pale);
    for (const x of [m - 0.39, m + 0.39]) {
      k.box(x, 1.2, 0, 0.09, 2.3, 0.06, c);
    }

    k.box(m, 2.28, 0, 0.86, 0.1, 0.06, c);
    for (const z of [-0.06, 0.06]) {
      k.box(m - 0.34, 1.08, z, 0.03, 0.2, 0.05, '#c2a35c');
    }

    return k.geo();
  }

  function shell(k, w, kind) {
    const [, , , , wall, floor] = KIND[kind];
    const g = (W, H, n, m) => new T.PlaneGeometry(W, H, ...n);
    const put = (geo, c, m) => k.add(geo, c, m);
    const h = HIGH;
    k.of('stone');
    put(g(w, h, [8, 5]), wall, M(0, h / 2, -DEEP));
    put(g(DEEP, h, [5, 5]), wall, M(-w / 2, h / 2, -DEEP / 2, 0, Math.PI / 2));
    put(g(DEEP, h, [5, 5]), wall, M(w / 2, h / 2, -DEEP / 2, 0, -Math.PI / 2));
    put(g(w, DEEP, [8, 5]), '#d8cdb2', M(0, h, -DEEP / 2, Math.PI / 2));
    const n = Math.round(w / 0.45);
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < 6; j++) {
        put(
          g(w / n, DEEP / 6, [1, 1]),
          new T.Color(floor).multiplyScalar((i + j) % 2 ? 1.12 : 0.82),
          M(-w / 2 + (w * (i + 0.5)) / n, 0.004, (-DEEP * (j + 0.5)) / 6, -Math.PI / 2),
        );
      }
    }

    k.of();
    k.box(0, h - 0.28, -1.25, 0.012, 0.56, 0.012, '#2f2a26').add(
      new T.ConeGeometry(0.19, 0.15, 14, 1, true),
      '#e9dfc4',
      M(0, h - 0.56, -1.25),
    );
    ball(k, 0, h - 0.62, -1.25, 0.06, '#fff6d8', 1, 1, 1, 1);
  }

  // Wood grain and stone on what stands in the rooms, although they are lit in advance.
  function grained(m) {
    m.onBeforeCompile = (s) => {
      s.uniforms.uDetailA = { value: Surface.maps.detailA };
      s.uniforms.uDetailB = { value: Surface.maps.detailB };
      s.vertexShader = s.vertexShader
        .replace(
          '#include <common>',
          `
            #include <common>
            attribute float stuff;
            varying vec3 vOwn, vOwnFacing;
            varying float vStuff;
            varying vec2 vSheet;
          `,
        )
        .replace(
          '#include <project_vertex>',
          `
            #include <project_vertex>
            vOwn = position;
            vOwnFacing = normal;
            vStuff = stuff;
            vSheet = vec2(0.);
          `,
        );
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>' + Surface.DETAIL)
        .replace(
          '#include <color_fragment>',
          '#include <color_fragment>\ndiffuseColor.rgb *= mix(1., detailOf(detailAt())*2., vStuff > .5 ? .75 : 0.);',
        );
    };

    m.customProgramCacheKey = () => 'room';
    return m;
  }

  // One lamp and the street's daylight, worked out once per corner so the rooms cost nothing to
  // light.
  function lamp(geo, w, dark) {
    const p = geo.attributes.position;
    const n = geo.attributes.normal;
    const c = geo.attributes.color;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const z = p.getZ(i);
      const dx = -x;
      const dy = HIGH - 0.6 - y;
      const dz = -1.25 - z;
      const d = Math.hypot(dx, dy, dz) || 1;
      const f = (dx * n.getX(i) + dy * n.getY(i) + dz * n.getZ(i)) / d;
      const bulb = d < 0.13;
      const L = bulb
        ? 2
        : 0.3 +
          (0.95 * Math.max(0, f * 0.85 + 0.15)) / (1 + 0.16 * d * d) +
          0.22 * Math.max(0, n.getZ(i)) * Math.max(0, 1 + z / 2.2) +
          0.08 * n.getY(i);
      const side = Math.min(1, 0.55 + (w / 2 - Math.abs(x)) * 0.9);
      const low = Math.min(1, 0.6 + y * 0.8);
      const deep = dark ? 1 : Math.max(0.3, 0.78 + z * 0.2);
      const G = (bulb ? 1 : side * low) * deep;
      c.setXYZ(i, c.getX(i) * L * G, c.getY(i) * L * G, c.getZ(i) * L * G);
    }

    return geo;
  }

  let board = null; // all signs on one picture

  function signs() {
    if (board) {
      return board;
    }

    const names = Object.keys(KIND);
    const c = document.createElement('canvas');
    const W = 1024;
    const H = 84;
    const TALL = Math.ceil((names.length * H) / 512) * 512;
    c.width = W;
    c.height = TALL;
    const g = c.getContext('2d');
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    names.forEach((k, i) => {
      const [text, ink, back] = KIND[k];
      const y = i * H;
      g.fillStyle = back;
      g.fillRect(0, y, W, H);
      g.font = BRUSH.has(k)
        ? 'italic 700 58px "Trebuchet MS", Verdana, sans-serif'
        : `600 ${text.length > 12 ? 52 : 58}px Georgia, "Noto Serif", "Times New Roman", serif`;
      g.fillStyle = ink;
      const wide = 12;
      const total = [...text].reduce((a, l) => a + g.measureText(l).width + wide, -wide);
      let x = W / 2 - total / 2;
      g.textAlign = 'left';
      for (const [j, l] of [...text].entries()) {
        if (BRUSH.has(k)) {
          g.save();
          g.translate(x, y + H / 2 + 3 + Math.sin(j * 2.7 + i) * 2.6);
          g.rotate(Math.sin(j * 1.9 + i * 3) * 0.045);
          g.scale(1, 1 + Math.sin(j * 4.1) * 0.05);
          g.fillText(l, 0, 0);
          g.restore();
        } else {
          g.fillText(l, x, y + H / 2 + 3);
        }

        x += g.measureText(l).width + wide;
      }

      g.globalAlpha = 0.35;
      g.fillStyle = back;
      for (let j = 0; j < 260; j++) {
        g.fillRect((j * 379) % W, y + ((j * 37) % H), 1 + (j % 5), 1 + (j % 2));
      }

      g.globalAlpha = 1;
    });
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 8;
    return (board = {
      map,
      uv: (k) => {
        const i = names.indexOf(k);
        return [0, 1 - ((i + 1) * H) / TALL, 1, 1 - (i * H) / TALL];
      },
    });
  }

  // "list" has { kind, w, p: [x, floor, z], n: [x, z] } for each shop. Returns one group.
  function build(list, dark, random) {
    const root = new T.Group();
    const out = new Parts();
    const S = signs();
    const glass = [];
    const lit = grained(
      new T.MeshBasicMaterial({
        vertexColors: true,
        color: new T.Color(dark ? '#ffe2b0' : '#c4b8a2').multiplyScalar(dark ? 1.15 : 0.95),
      }),
    );
    const outside = Surface.shade(
      new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.72 }),
      'plain',
      { snow: Surface.uniforms.uSnowy.value > 0 },
    );
    const signPos = [];
    const signUv = [];
    const leaves = (root.userData.leaves = []);
    const glazing = Surface.shade(
      new T.MeshStandardMaterial({
        color: '#33403d',
        roughness: 0.05,
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
      }),
      'glass',
    );
    const fill = (m) => {
      const f = Crowd.cloth().clone();
      const base = Crowd.cloth();
      f.onBeforeCompile = base.onBeforeCompile;
      f.customProgramCacheKey = base.customProgramCacheKey;
      f.defines = { ...base.defines };
      f.emissive = new T.Color(dark ? '#ffdca8' : '#cbbca0');
      f.emissiveMap = f.map;
      f.emissiveIntensity = dark ? 0.62 : 0.3;
      return f;
    };

    let who = null;
    const people = [];
    for (const s of list) {
      const m = new T.Matrix4()
        .makeBasis(
          new T.Vector3(s.n[1], 0, -s.n[0]),
          new T.Vector3(0, 1, 0),
          new T.Vector3(s.n[0], 0, s.n[1]),
        )
        .setPosition(...s.p);
      const w = s.w;
      const k = new Parts();
      const f = new Parts();
      const r = random(Math.round(Math.abs(s.p[0] * 31 + s.p[2] * 17)) + 3);
      shell(k, w, s.kind);
      const plants = ROOM[s.kind](k, w, r);
      if (plants?.mesh) {
        const q = plants.mesh();
        q.castShadow = false;
        q.applyMatrix4(m);
        root.add(q);
      }

      const inner = new T.Mesh(lamp(k.geo(), w, dark), lit);
      inner.applyMatrix4(m);
      root.add(inner);
      front(f, w, s.kind);
      const g = f.geo().applyMatrix4(m);
      const col = [...g.attributes.color.array];
      const o = out.p.length / 3;
      for (const v of g.attributes.position.array) {
        out.p.push(v);
      }

      for (const v of g.attributes.normal.array) {
        out.n.push(v);
      }

      for (const v of col) {
        out.c.push(v);
      }

      for (const v of g.attributes.stuff.array) {
        out.s.push(v);
      }

      for (const v of g.index.array) {
        out.i.push(v + o);
      }

      const door = w / 2 - 1.14;
      if (!GATE[s.kind]) {
        glass.push(
          new T.PlaneGeometry(door + w / 2 - 0.1, 1.86).applyMatrix4(
            m.clone().multiply(M((door - w / 2) / 2, 1.42, 0.01)),
          ),
        );
      }

      if (!GATE[s.kind]) {
        const hinge = new T.Group();
        const turnTo = new T.Group();
        turnTo.matrixAutoUpdate = false;
        turnTo.matrix.copy(m).multiply(M(w / 2 - 0.14, 0, -0.03));
        const a = new T.Mesh(leaf(s.kind), outside);
        const b = new T.Mesh(new T.PlaneGeometry(0.72, 1.8).translate(-0.43, 1.36, 0), glazing);
        a.castShadow = a.receiveShadow = true;
        b.renderOrder = 1;
        hinge.add(a, b);
        turnTo.add(hinge);
        root.add(turnTo);
        const at = new T.Vector3(w / 2 - 0.57, 0, 0).applyMatrix4(m);
        leaves.push({ x: at.x, z: at.z, hinge, way: -1 });
      }

      {
        const [u0, v0, u1, v1] = S.uv(s.kind);
        const sw = Math.min(w - 0.3, 3.7);
        const h = (sw * 84) / 1024;
        const q = [
          [-sw / 2, -h / 2],
          [sw / 2, -h / 2],
          [sw / 2, h / 2],
          [-sw / 2, h / 2],
        ].map(([x, y]) => new T.Vector3(x, 2.54 + y, 0.106).applyMatrix4(m));
        const t = [
          [u0, v0],
          [u1, v0],
          [u1, v1],
          [u0, v1],
        ];
        for (const i of [0, 1, 2, 0, 2, 3]) {
          signPos.push(...q[i].toArray());
          signUv.push(...t[i]);
        }
      }

      const at = {
        trattoria: [w * 0.36, -1.5],
        bar: [-w * 0.02, -2.05],
        forno: [-w * 0.05, -2.0],
        alimentari: [-w * 0.1, -2.05],
        frutta: [w * 0.3, -2.35],
        fiori: [w * 0.3, -1.6],
        sartoria: [w * 0.32, -1.35],
        libri: [w * 0.32, -1.5],
        scarpe: [w * 0.34, -2.15],
        vino: [w * 0.28, -2.1],
        pesce: [w * 0.16, -2.35],
        macelleria: [-w * 0.05, -2.35],
        officina: [-w * 0.02, -1.75],
        gommista: [w * 0.02, -1.9],
        falegname: [-w * 0.05, -2.0],
        fabbro: [w * 0.02, -1.85],
        friggitoria: [-w * 0.12, -1.5],
        osteria: [w * 0.33, -2.45],
        spaccio: [-w * 0.16, -2.1],
      }[s.kind];
      const geo = Crowd.seated(
        KIND[s.kind][6],
        1,
        Doll.standing(
          {
            x: at[0],
            z: at[1],
            face: Math.PI - 0.35,
            state: 'stay',
            phase: at[0],
            clock: 1,
            pace: 0,
            jump: 0,
          },
          { ground: () => 0, smooth: () => 0, base: () => 0 },
        ),
      );
      if (geo) {
        const p = new T.Mesh(geo, (who ??= fill()));
        p.applyMatrix4(m);
        p.userData.shared = 'geometry';
        root.add(p);
      }
    }

    const o = new T.Mesh(out.geo(), outside);
    o.castShadow = o.receiveShadow = true;
    root.add(o);
    const sg = new T.BufferGeometry();
    sg.setAttribute('position', new T.Float32BufferAttribute(signPos, 3));
    sg.setAttribute('uv', new T.Float32BufferAttribute(signUv, 2));
    sg.computeVertexNormals();
    const sm = new T.Mesh(
      sg,
      new T.MeshStandardMaterial({
        map: S.map,
        roughness: 0.75,
        emissive: '#fff',
        emissiveMap: S.map,
        emissiveIntensity: dark ? 0.16 : 0,
      }),
    );
    sm.receiveShadow = true;
    root.add(sm);
    sm.userData.shared = 'map';
    const gp = [];
    const gn = [];
    for (const g of glass) {
      const q = g.toNonIndexed();
      gp.push(...q.attributes.position.array);
      gn.push(...q.attributes.normal.array);
    }

    const gg = new T.BufferGeometry();
    gg.setAttribute('position', new T.Float32BufferAttribute(gp, 3));
    gg.setAttribute('normal', new T.Float32BufferAttribute(gn, 3));
    const pane = new T.Mesh(gg, glazing);
    pane.renderOrder = 1;
    root.add(pane);
    return root;
  }

  window.Shops = { build, chair, table, laid, bubbly, ball, bottle, M, HIGH };
})();
