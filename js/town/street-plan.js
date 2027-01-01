// The street plan of the town, as someone would draw it on paper: where the ways lead, how wide
// they are, and the squares they meet on. Whatever is left between them is houses: tools/blocks.js
// cuts those out and writes js/town/house-blocks.js. Run it after a change here.

import { beside, distancesAlong, lengthOf, partOf, softCurve, withPointEvery } from './curves.js';

// Corners where ways meet.
const junctions = {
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
      junctions.largo,
      [46, 190],
      junctions.finanza,
      [108, 177],
      junctions.light,
      [146, 175],
      junctions.corner,
      [210, 177],
      junctions.books,
      [268, 174],
    ],
    wide: 10.4,
    walk: 'lr',
    tar: true,
  }, // the only long, fairly straight one
  // follows the old edge of the town up to the church
  mura: {
    via: [junctions.largo, junctions.yardway, junctions.bend, [43, 76], [79, 74]],
    wide: 6.8,
  },
  nord: {
    via: [
      [116, 68],
      [127, 48],
      [147, 32],
      junctions.north,
      junctions.ridge,
      [257, 26],
      junctions.top,
    ],
    wide: 6.8,
  },
  colle: { via: [junctions.top, junctions.lane, junctions.hill, junctions.east], wide: 6.8 },
  ferrovia: {
    via: [junctions.east, junctions.line, [341, 211], [350, 247], [334, 287]],
    wide: 8,
    walk: 'r',
  },
  scalo: { via: [[296, 290], [257, 283], [221, 296], junctions.dock, junctions.south], wide: 7.2 },
  officine: { via: [junctions.south, [110, 300], [72, 286], [41, 278], junctions.gate], wide: 7 },
  porta: { via: [junctions.gate, junctions.bow, [22, 199], junctions.largo], wide: 6.8 },
  campana: {
    via: [junctions.light, [127, 158], [133, 143], [124, 126], [130, 108], [115, 92]],
    wide: 5.6,
  }, // up to the church, under the arch
  fontana: { via: [junctions.corner, [175, 158], [181, 134]], wide: 7 },
  forno: { via: [[180, 113], [180, 98], junctions.half, [189, 55], junctions.north], wide: 6 },
  vino: {
    via: [[196, 121], junctions.well, [254, 125], junctions.garden, junctions.hill],
    wide: 7.8,
    walk: 'r',
  },
  libri: { via: [junctions.books, [241, 149], [236, 130], junctions.well], wide: 6.8 },
  casa: { via: [junctions.well, [236, 79], [229, 56], junctions.ridge], wide: 6.8 },
  orto: { via: [[293, 160], [288, 137], junctions.garden], wide: 6.6 },
  est: { via: [[319, 181], [333, 178.4], junctions.line], wide: 10.4, walk: 'lr' },
  // The main street goes on out of town at both ends and bends away out of sight. Nobody gets
  // that far by car: see "shut" in js/town/town.js.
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
    via: [junctions.line, [363, 173.4], [379, 172.4], [391, 177.5], [397.5, 190], [398, 211]],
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
  tintori: {
    via: [[270, 199], [237, 214], [211, 238], junctions.bridge, junctions.wool],
    wide: 6.6,
  },
  ponte: {
    via: [junctions.corner, [189, 209], junctions.bridge, [180, 262], [180, 276], junctions.dock],
    wide: 7,
  },
  fabbri: {
    via: [junctions.finanza, junctions.path, junctions.smith, [69, 262], [72, 286]],
    wide: 7,
  },
  sarti: {
    via: [junctions.light, [127, 190], junctions.mill, junctions.wool, [153, 268], junctions.south],
    wide: 11,
    walk: 'lr',
  },
  cardatori: { via: [junctions.smith, [110, 246], junctions.wool], wide: 6.8 },
  monte: { via: [[64, 154], [41, 134], junctions.bend], wide: 5.6 },
  // for people on foot: a small car fits through, and nobody else drives here
  vicolo: { via: [[251, 72], [268, 81], [292, 67], junctions.lane], wide: 3.3, foot: true },
  gatti: { via: [junctions.path, [108, 217], junctions.mill], wide: 3.3, foot: true },
  corda: { via: [junctions.bow, [55, 226], junctions.smith], wide: 3.3, foot: true },
  panni: { via: [junctions.half, [205, 88], [236, 79]], wide: 3.3, foot: true },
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
// The plot of the gas station, on the south side of the main street west of the small square. It was
// cut out of the houses later, see town-before-station.js. The first corner and the last lie in the
// street.
const stationPlot = [
  [-8.2, 189],
  [-7.3, 207.7],
  [12.2, 206.5],
  [11.1, 189],
];
/** Places along the back walls of the houses round it. They have windows there, but no doors. */
const wallsOfPlot = withPointEvery(stationPlot, 1);
// Big buildings: the middle of the front, its width, which way it looks and how far its steps
// come out.
const building = (x, z, width, heading, steps, kind) => ({
  kind,
  x,
  z,
  w: width,
  n: [+Math.sin(heading).toFixed(4), +(-Math.cos(heading)).toFixed(4)],
  step: steps,
});
const landmarks = [
  building(94.5, 60.4, 16, Math.PI - 0.162, 1.8, 'church'),
  building(71, 147, 19, Math.PI, 1.6, 'office'),
  { ...building(88, 147, 15, Math.PI, 1.6, 'bank'), level: [71, 147] },
  building(154.2, 196, 18, 0, 1.6, 'theatre'),
  { kind: 'palazzo', x: -30, z: 144, w: 17, n: [1, 0], step: 1.6 },
  { kind: 'station', x: 314, z: 307, w: 44, n: [0, -1], step: 0.4 },
  building(-49.2, 190.1, 18, Math.PI / 2 + 0.065, 2.6, 'convent'),
  building(402, 170, 12, -Math.PI / 2 - 0.11, 4.2, 'mostra'),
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

// Shops that moved into a house later. The walls and all places people go to stay exactly as they
// were, so replays of older drives still fit. "wall" are the two ends of the wall and "w" is the
// width of the shop. It either uses the old front door ("houseDoor" is where that was), or it takes
// the place of ground floor windows: then the middle of it is "along" metres from the first end of
// the wall, and people keep going in and out at the house door beside it.
const DOOR_TO_EDGE = 0.57; // metres from the middle of a shop door to the end of the shop
const laterShops = [
  {
    kind: 'romazza',
    w: 4.2,
    houseDoor: [131.93405139011747, 105.75793124162188],
    wall: [
      [132.93, 107.47],
      [129.62, 101.78],
    ],
  },
  {
    kind: 'daggia',
    w: 4.2,
    houseDoor: [128.18129186123983, 100.30248852969649],
    wall: [
      [129.62, 101.78],
      [124.8, 96.83],
    ],
  },
  {
    kind: 'norcineria',
    w: 4.2,
    houseDoor: [125.34177468927462, 114.74892579759563],
    wall: [
      [126.32, 112.96],
      [123.05, 118.94],
    ],
  },
  {
    kind: 'garage',
    w: 5.4,
    along: 12.4,
    wall: [
      [232.22, 54.9],
      [227.73, 39.94],
    ],
  },
  {
    kind: 'cantina',
    w: 3.8,
    along: 4.75,
    wall: [
      [291.22, 136.28],
      [287.42, 119.52],
    ],
  },
  // two barbers in the better streets, and two between the shacks
  {
    kind: 'salone',
    w: 4.4,
    along: 5.5,
    wall: [
      [119.54, 68.49],
      [123.29, 60.52],
    ],
  },
  {
    kind: 'salone',
    w: 4.4,
    along: 6.6,
    wall: [
      [232.67, 108.89],
      [235.72, 98.33],
    ],
  },
  {
    kind: 'barbiere',
    w: 3.4,
    along: 5,
    wall: [
      [81.01, 293.32],
      [88.13, 296.47],
    ],
  },
  {
    kind: 'barbiere',
    w: 3.4,
    along: 4.6,
    wall: [
      [228.55, 298.18],
      [234.72, 295.78],
    ],
  },
].map(({ along, houseDoor, kind, w, wall: [a, b] }) => {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const start = houseDoor || a;
  const toMiddle = (houseDoor ? w / 2 - DOOR_TO_EDGE : along) / length;
  return {
    kind,
    w,
    houseDoor,
    isLater: true,
    x: start[0] + (b[0] - a[0]) * toMiddle,
    z: start[1] + (b[1] - a[1]) * toMiddle,
  };
});

// Public buildings that moved into a house later. "x" and "z" are a place on its wall, and the house
// has that wall to itself. Everything people and cars touch stayed as it was, also the old front
// door, so replays of older drives still fit. What they look like: js/scenery/public-buildings.
// "flag" is [x, z, height] of a flag on the wall. "houses" has a place on each house if it took over
// several that stand side by side; the second one sets the height for all. "hasBars" says that the
// windows at the street kept their bars, which people grab in an emergency (barred-windows.js).
const publicBuildings = [
  { kind: 'police', x: 165.4, z: 190.3, w: 11.4, n: [-1, 0], flag: [165.4, 188.0, 4.9] },
  { kind: 'fire', x: 318.53, z: 158.6, w: 9.2, n: [-0.9934, 0.1146], flag: [318.53, 158.6, 5.3] },
  { kind: 'clinic', x: 250.74, z: 66.11, w: 9.5, n: [-0.9657, 0.2595] },
  {
    kind: 'school',
    x: 97.88,
    z: 161.35,
    w: 22.6,
    n: [-0.9991, 0.0427],
    hasBars: true,
    flag: [97.95, 162.95, 5.4],
    houses: [
      [98.2, 169.1],
      [97.9, 161.6],
      [97.6, 153.9],
    ],
  },
  { kind: 'middleSchool', x: 258.36, z: 167.18, w: 9.1, n: [-0.1648, 0.9863], hasBars: true },
  { kind: 'nursery', x: 19.29, z: 170.58, w: 9.7, n: [-0.2877, 0.9577], hasBars: true },
  { kind: 'kindergarten', x: 224.62, z: 53.22, w: 8, n: [0.9577, -0.2879], hasBars: true },
];

/** The outline of a street of this width along a line. */
const strip = (line, width) => [...beside(line, -width / 2), ...beside(line, width / 2).reverse()];

/** The middle of every way as a soft line. */
const path = {};
for (const k in ways) {
  path[k] = softCurve(ways[k].via);
}

// The main street goes round the market in a bow to the north. Between the two lies a long island
// with trees.
const bow = softCurve([
  [268, 174],
  [279, 168.6],
  [292, 166.3],
  [303, 167],
  [313, 173],
  [319, 181],
]);
const island = partOf(beside(bow, 6.1), 14.5, lengthOf(bow) - 13);

/**
 * A place beside a way: "part" of the way along it (0 to 1), "offset" metres to the right of its
 * middle. Gives x, z, the heading of the way there and its direction u.
 */
function placeOn(way, part, offset = 0) {
  const line = path[way];
  const distances = distancesAlong(line);
  const along = part * distances.at(-1);
  let i = 1;
  while (i < line.length - 1 && distances[i] < along) {
    i++;
  }

  const share = (along - distances[i - 1]) / (distances[i] - distances[i - 1]);
  const [x1, z1] = line[i - 1];
  const [x2, z2] = line[i];
  const length = Math.hypot(x2 - x1, z2 - z1);
  const u = [(x2 - x1) / length, (z2 - z1) / length];
  return {
    x: x1 + (x2 - x1) * share - u[1] * offset,
    z: z1 + (z2 - z1) * share + u[0] * offset,
    heading: Math.atan2(u[0], -u[1]),
    u,
  };
}

// Cut out of the row of shacks along the southern edge, which is on the left of these streets:
// shacks set back from the street (with their width and depth), yards, and alleys that curl out of
// sight between the walls (to the right for 1, to the left for -1), narrower than any car.
const DENTS = [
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
];

// The outlines of those three. Points are [along the street, in from the wall].
const outlineOf = {
  back: (width, depth) => [
    [-width / 2, -1],
    [width / 2, -1],
    [width / 2 - 0.1, depth],
    [-width / 2, depth * 0.93],
  ],
  /** "side" is -1 or 1: every other yard is mirrored. */
  yard: (side) =>
    [
      [-1.6, -1],
      [1.6, -1],
      [1.6, 1.9],
      [3.9, 1.9],
      [3.6, 7.4],
      [-3.3, 7.9],
      [-3.5, 2.1],
      [-1.6, 1.9],
    ].map(([along, inwards]) => [along * side, inwards]),
  alley: (side) => {
    const middle = softCurve([
      [0, -1],
      [0, 2.4],
      [0.5 * side, 4.8],
      [2.4 * side, 6.9],
      [5.4 * side, 7.9],
      [9 * side, 7.3],
    ]);
    return strip(middle, 1.15);
  },
};

const dents = DENTS.map(([way, part, kind, ...size], i) => {
  const { x, z, u } = placeOn(way, part);
  const toWall = ways[way].wide / 2;
  const at = (along, inwards) => [
    x + u[0] * along + u[1] * (toWall + inwards),
    z + u[1] * along - u[0] * (toWall + inwards),
  ];
  const outline = kind === 'yard' ? outlineOf.yard(i % 2 ? 1 : -1) : outlineOf[kind](...size);
  return {
    way,
    t: part,
    kind,
    shape: outline.map((point) => at(...point)),
    mid: kind === 'yard' ? at(0, 4.8) : at(0, 1),
    at,
    u,
  };
});

/** The end of the map: west, north, east, south. */
const bounds = [-70, 4, 420, 326];

export {
  bounds,
  junctions,
  ways,
  steps,
  squares,
  strip,
  yard,
  stationPlot,
  wallsOfPlot,
  dents,
  landmarks,
  trades,
  laterShops,
  publicBuildings,
  path,
  bow,
  island,
  placeOn,
};
