// The street plan of the town, as someone would draw it on paper: where the ways lead, how wide
// they are, and the squares they meet on. Whatever is left between them is houses: tools/blocks.js
// cuts those out and writes js/blocks.js. Run it after a change here.
(function (root) {
  'use strict';
  const { curve, beside, part, long } = root.Layout || require('./layout.js').Layout;

  // Corners where ways meet.
  const J = {
    largo: [14, 180],
    bend: [19, 106],
    finanza: [79, 185],
    light: [127, 175],
    corner: [180, 180],
    books: [235, 170], // along the main street, from west to east
    well: [228, 113],
    ridge: [223, 36],
    north: [182, 24],
    top: [295, 41],
    hill: [314, 106],
    garden: [283, 115],
    east: [336, 139],
    line: [348, 175], // the hill in the north-east
    smith: [74, 238],
    wool: [149, 240],
    bridge: [180, 250],
    south: [146, 295],
    dock: [180, 288],
    gate: [26, 250],
    path: [86, 211],
    bow: [36, 221],
    mill: [133, 212],
    half: [180, 84],
    yardway: [7, 144],
    lane: [322, 70],
  };
  // Ways: the points they run through, how wide from house to house, "walk" where there is a
  // sidewalk (l, r or both, seen in the direction they run) and how far the kerb is from the wall.
  const ways = {
    corso: {
      via: [
        J.largo,
        [46, 190],
        J.finanza,
        [108, 177],
        J.light,
        [146, 175],
        J.corner,
        [210, 177],
        J.books,
        [268, 174],
      ],
      wide: 10.4,
      walk: 'lr',
      tar: true,
    }, // the only long, fairly straight one
    // follows the old edge of the town up to the church
    mura: { via: [J.largo, J.yardway, J.bend, [43, 76], [79, 74]], wide: 6.8 },
    nord: { via: [[116, 68], [127, 48], [147, 32], J.north, J.ridge, [257, 26], J.top], wide: 6.8 },
    colle: { via: [J.top, J.lane, J.hill, J.east], wide: 6.8 },
    ferrovia: { via: [J.east, J.line, [341, 211], [350, 247], [334, 287]], wide: 8, walk: 'r' },
    scalo: { via: [[296, 290], [257, 283], [221, 296], J.dock, J.south], wide: 7.2 },
    officine: { via: [J.south, [110, 300], [72, 286], [41, 278], J.gate], wide: 7 },
    porta: { via: [J.gate, J.bow, [22, 199], J.largo], wide: 6.8 },
    campana: {
      via: [J.light, [127, 158], [133, 143], [124, 126], [130, 108], [115, 92]],
      wide: 5.6,
    }, // up to the church, under the arch
    fontana: { via: [J.corner, [175, 158], [181, 134]], wide: 7 },
    forno: { via: [[180, 113], [180, 98], J.half, [189, 55], J.north], wide: 6 },
    vino: { via: [[196, 121], J.well, [254, 125], J.garden, J.hill], wide: 7.8, walk: 'r' },
    libri: { via: [J.books, [241, 149], [236, 130], J.well], wide: 6.8 },
    casa: { via: [J.well, [236, 79], [229, 56], J.ridge], wide: 6.8 },
    orto: { via: [[293, 160], [288, 137], J.garden], wide: 6.6 },
    est: { via: [[319, 181], [333, 178.4], J.line], wide: 10.4, walk: 'lr' },
    // The main street goes on out of town at both ends and bends away out of sight. Nobody gets
    // that far by car: see "shut" in js/town.js.
    ponente: {
      via: [
        [8, 185],
        [-14, 186.4],
        [-29, 190.5],
        [-40, 199],
        [-45, 213],
        [-44, 234],
      ],
      wide: 10.4,
      walk: 'lr',
      out: true,
    },
    levante: {
      via: [J.line, [363, 173.4], [379, 172.4], [391, 177.5], [397.5, 190], [398, 211]],
      wide: 10.4,
      walk: 'lr',
      out: true,
    },
    stazione: {
      via: [
        [299, 213],
        [304, 235],
        [297, 260],
        [308, 288],
      ],
      wide: 9,
      walk: 'lr',
    },
    tintori: { via: [[270, 199], [237, 214], [211, 238], J.bridge, J.wool], wide: 6.6 },
    ponte: { via: [J.corner, [189, 209], J.bridge, [180, 262], [180, 276], J.dock], wide: 7 },
    fabbri: { via: [J.finanza, J.path, J.smith, [69, 262], [72, 286]], wide: 7 },
    sarti: {
      via: [J.light, [127, 190], J.mill, J.wool, [153, 268], J.south],
      wide: 11,
      walk: 'lr',
    },
    cardatori: { via: [J.smith, [110, 246], J.wool], wide: 6.8 },
    monte: { via: [[64, 154], [41, 134], J.bend], wide: 5.6 },
    // for people on foot: a small car fits through, and nobody else drives here
    vicolo: { via: [[251, 72], [268, 81], [292, 67], J.lane], wide: 3.3, foot: true },
    gatti: { via: [J.path, [108, 217], J.mill], wide: 3.3, foot: true },
    corda: { via: [J.bow, [55, 226], J.smith], wide: 3.3, foot: true },
    panni: { via: [J.half, [205, 88], [236, 79]], wide: 3.3, foot: true },
    fieno: {
      via: [
        [237, 214],
        [250, 229],
        [243, 250],
        [258, 268],
        [257, 283],
      ],
      wide: 3.3,
      foot: true,
    },
    orti: {
      via: [
        [41, 278],
        [52, 258],
        [74, 238],
      ],
      wide: 3.3,
      foot: true,
    },
  };
  // the stairs from the fountain to the church
  const steps = { a: [167, 121], b: [119.5, 82], wide: 4.6, rise: 0.13, tread: 0.85, flights: 4 };
  // Squares, as outlines.
  const squares = {
    largo: [
      [5, 172],
      [14, 169],
      [24, 172],
      [27, 182],
      [22, 191],
      [11, 192],
      [3, 184],
    ],
    finanza: [
      [60.2, 150],
      [61.4, 147],
      [95.6, 147],
      [97.4, 150],
      [98.6, 178],
      [80, 184],
      [57, 186],
      [58.4, 158],
    ],
    chiesa: [
      [78, 68],
      [84.6, 62],
      [104.4, 58.8],
      [116, 60],
      [121, 72],
      [123.5, 88],
      [116, 99],
      [98, 101],
      [82, 97],
      [75.5, 84],
    ],
    fontana: [
      [165, 113],
      [176, 107],
      [191, 108.5],
      [201, 116],
      [200, 128],
      [189, 139],
      [173, 137.5],
      [163.5, 127],
    ],
    svolta: [
      [207, 34],
      [226, 38],
      [230.5, 55],
    ], // the corner house is set back where the street turns down
    casa: [
      [233, 66],
      [249.5, 61.5],
      [255, 82],
      [237, 87.5],
    ],
    mercato: [
      [266, 161],
      [291, 156],
      [318, 154],
      [321, 180],
      [322.6, 214],
      [297, 218],
      [268, 217],
    ],
    teatro: [
      [143, 172],
      [165.4, 174],
      [165.4, 196],
      [143, 196],
    ],
    officine: [
      [91, 242],
      [132, 242],
      [133, 267.5],
      [90.5, 267],
    ],
    stazione: [
      [292, 284],
      [336, 284],
      [336, 307],
      [292, 307],
    ],
    // in front of the monastery and the wall fountain, where the main street bends out of sight
    convento: [
      [-26, 185.6],
      [-49.6, 180.9],
      [-46.9, 199.3],
      [-40, 199.6],
    ],
    acqua: [
      [377, 167.8],
      [401.2, 163.8],
      [402.5, 177.1],
      [394, 177.6],
    ],
  };
  // A walled yard behind the street along the old edge, with just enough room to turn a car.
  const yard = [
    [6, 140.6],
    [-7.9, 141],
    [-15.4, 140.7],
    [-15.2, 135.4],
    [-30, 135.5],
    [-30, 152.5],
    [-15.4, 152.4],
    [-15.6, 146.4],
    [6, 146.9],
  ];
  // Big buildings: the middle of the front, its width, which way it looks and how far its steps
  // come out.
  const lean = (x, z, w, a, step, kind) => ({
    kind,
    x,
    z,
    w,
    n: [+Math.sin(a).toFixed(4), +(-Math.cos(a)).toFixed(4)],
    step,
  });
  const landmarks = [
    lean(94.5, 60.4, 16, Math.PI - 0.162, 1.8, 'church'),
    lean(71, 147, 19, Math.PI, 1.6, 'office'),
    { ...lean(88, 147, 15, Math.PI, 1.6, 'bank'), level: [71, 147] },
    lean(154.2, 196, 18, 0, 1.6, 'theatre'),
    { kind: 'palazzo', x: -30, z: 144, w: 17, n: [1, 0], step: 1.6 },
    { kind: 'station', x: 314, z: 307, w: 44, n: [0, -1], step: 0.4 },
    lean(-49.2, 190.1, 18, Math.PI / 2 + 0.065, 2.6, 'convent'),
    lean(402, 170, 12, -Math.PI / 2 - 0.11, 4.2, 'mostra'),
  ];
  // Shops: the way or square, how far along it (0 to 1; round the outline for a square), the side
  // for a way, the trade and the width of the front.
  const trades = [
    ['corso', 0.1, 'l', 'vino'],
    ['corso', 0.145, 'r', 'alimentari'],
    ['corso', 0.37, 'l', 'bar'],
    ['corso', 0.4, 'r', 'sartoria'],
    ['corso', 0.475, 'l', 'fiori'],
    ['corso', 0.62, 'l', 'libri'],
    ['corso', 0.655, 'r', 'trattoria', 5],
    ['corso', 0.71, 'l', 'scarpe'],
    ['corso', 0.76, 'r', 'alimentari'],
    ['corso', 0.84, 'l', 'bar'],
    ['corso', 0.925, 'r', 'fiori'],
    ['campana', 0.24, 'l', 'sartoria'],
    ['campana', 0.3, 'r', 'libri'],
    ['campana', 0.72, 'r', 'forno'],
    ['fontana', 0.4, 'r', 'vino'],
    ['fontana', 0.5, 'l', 'scarpe'],
    ['vino', 0.14, 'l', 'alimentari'],
    ['vino', 0.42, 'r', 'vino'],
    ['vino', 0.62, 'l', 'forno'],
    ['libri', 0.45, 'r', 'libri'],
    ['nord', 0.5, 'r', 'alimentari'],
    ['sarti', 0.2, 'r', 'bar'],
    ['sarti', 0.3, 'l', 'sartoria'],
    [[99.6, 101], 'bar'],
    [[78, 91.5], 'fiori'],
    [[196, 112.2], 'trattoria', 5],
    [[194.6, 133.4], 'bar'],
    [[172.9, 108.7], 'forno'],
    [[168, 111.4], 'frutta'],
    [[279, 158.6], 'forno'],
    [[304, 155], 'alimentari'],
    [[319.6, 166], 'bar'],
    [[321.9, 196], 'trattoria', 5],
    [[309, 216.2], 'pesce', 4.4],
    [[284, 217.6], 'macelleria', 4.4],
    [[267, 184], 'trattoria', 5],
    [[276, 217.3], 'frutta'],
    [[98, 267.2], 'officina', 5],
    [[106.6, 267.3], 'gommista', 4.8],
    [[115.6, 267.3], 'officina', 5],
    [[124.6, 267.4], 'falegname', 4.8],
    [[90.8, 254], 'fabbro', 4.6],
    [[132.6, 256], 'gommista', 4.6],
    ['cardatori', 0.3, 'l', 'officina', 5],
    ['cardatori', 0.62, 'l', 'falegname', 4.8],
    ['fabbri', 0.4, 'r', 'fabbro', 4.6],
    ['fabbri', 0.74, 'l', 'officina', 5],
    ['officine', 0.3, 'r', 'falegname', 4.8],
    ['stazione', 0.4, 'l', 'bar'],
    ['stazione', 0.55, 'r', 'libri'],
    ['tintori', 0.3, 'r', 'sartoria'],
    ['ponte', 0.3, 'l', 'alimentari'],
    ['officine', 0.215, 'l', 'friggitoria', 4.4],
    ['officine', 0.67, 'l', 'spaccio', 4.2],
    ['scalo', 0.365, 'l', 'osteria', 4.8],
  ];
  const path = {};
  for (const k in ways) {
    path[k] = curve(ways[k].via);
  }

  // The main street goes round the market in a bow to the north. Between the two lies a long island
  // with trees.
  const bow = curve([
    [268, 174],
    [279, 168.6],
    [292, 166.3],
    [303, 167],
    [313, 173],
    [319, 181],
  ]);
  const island = part(beside(bow, 6.1), 14.5, long(bow).at(-1) - 13);

  // A place beside a way: "t" along it from 0 to 1, "off" metres to the right of the middle. Gives
  // x, z and the heading of the way there.
  function on(name, t, off = 0) {
    const p = path[name];
    const d = [0];
    for (let i = 1; i < p.length; i++) {
      d.push(d[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
    }

    const s = t * d.at(-1);
    let i = 1;
    while (i < p.length - 1 && d[i] < s) {
      i++;
    }

    const k = (s - d[i - 1]) / (d[i] - d[i - 1]);
    const [a, b] = p[i - 1];
    const [c, e] = p[i];
    const l = Math.hypot(c - a, e - b);
    const u = [(c - a) / l, (e - b) / l];
    return {
      x: a + (c - a) * k - u[1] * off,
      z: b + (e - b) * k + u[0] * off,
      heading: Math.atan2(u[0], -u[1]),
      u,
    };
  }

  // Cut out of the row of shacks along the southern edge, which is on the left of these streets:
  // shacks set back from the street, yards, and alleys that curl out of sight between the walls,
  // narrower than any car. "s" runs along the street, "o" in from the wall.
  const dents = [
    ['officine', 0.06, 'back', 7, 1.7],
    ['officine', 0.135, 'alley', 1],
    ['officine', 0.3, 'yard'],
    ['officine', 0.39, 'back', 6, 2.3],
    ['officine', 0.475, 'alley', -1],
    ['officine', 0.56, 'back', 8, 1.5],
    ['officine', 0.765, 'yard'],
    ['officine', 0.85, 'alley', 1],
    ['scalo', 0.2, 'alley', -1],
    ['scalo', 0.275, 'back', 6, 1.6],
    ['scalo', 0.365, 'back', 7.6, 1.95],
    ['scalo', 0.47, 'yard'],
    ['scalo', 0.55, 'alley', 1],
    ['scalo', 0.64, 'back', 6, 2.1],
    ['scalo', 0.74, 'yard'],
    ['scalo', 0.85, 'alley', -1],
    ['porta', 0.1, 'alley', -1],
  ].map(([way, t, kind, a, b], i) => {
    const c = on(way, t);
    const w = ways[way].wide / 2;
    const P = ([s, o]) => [
      c.x + c.u[0] * s + c.u[1] * (w + o),
      c.z + c.u[1] * s - c.u[0] * (w + o),
    ];
    const k = i % 2 ? 1 : -1;
    let line = null;
    let shape;
    if (kind === 'back') {
      shape = [
        [-a / 2, -1],
        [a / 2, -1],
        [a / 2 - 0.1, b],
        [-a / 2, b * 0.93],
      ];
    } else if (kind === 'yard') {
      shape = [
        [-1.6, -1],
        [1.6, -1],
        [1.6, 1.9],
        [3.9 * k, 1.9],
        [3.6 * k, 7.4],
        [-3.3 * k, 7.9],
        [-3.5 * k, 2.1],
        [-1.6 * k, 1.9],
      ].map(([s, o], j) => (j === 0 || j === 1 ? [s * k, o] : j === 2 ? [1.6 * k, o] : [s, o]));
    } else {
      line = curve([
        [0, -1],
        [0, 2.4],
        [0.5 * a, 4.8],
        [2.4 * a, 6.9],
        [5.4 * a, 7.9],
        [9 * a, 7.3],
      ]);
      shape = [...beside(line, -0.575), ...beside(line, 0.575).reverse()];
    }

    return {
      way,
      t,
      kind,
      shape: shape.map(P),
      mid: P(kind === 'yard' ? [0, 4.8] : [0, 1]),
      at: (s, o) => P([s, o]),
      u: c.u,
    };
  });
  root.Plan = {
    J,
    ways,
    steps,
    squares,
    yard,
    dents,
    landmarks,
    trades,
    path,
    bow,
    island,
    on,
    bounds: [-70, 4, 420, 326],
    ring: (p, w) => [...beside(p, -w / 2), ...beside(p, w / 2).reverse()],
  };
})(typeof module === 'undefined' ? window : module.exports);
