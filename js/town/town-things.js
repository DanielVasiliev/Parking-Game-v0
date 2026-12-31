// Everything that stands about in the streets: benches, pots, bins, bicycles, market stalls.
// tidy-up.js moves away what stands in somebody's way.

import { lengthOf, partOf } from './curves.js';
import { EAST, SOUTH } from './directions.js';
import { island, placeOn, ways } from './street-plan.js';
import { outsideTables } from './tables.js';

// Things of one kind: [x, z, heading, more]. For trees "kind" is plane, oak, pine or cypress; they
// grow in js/scenery/trees/.
const several = (type, list) =>
  list.map(([x, z, heading = 0, options]) => ({ type, x, z, heading, ...options }));

const moved = (thing, east, south) => ({ ...thing, x: thing.x + east, z: thing.z + south });

/**
 * A thing by the houses along a way: "part" of the way along it (0 to 1), "side" l or r. Benches
 * look out into the street, everything else stands along the wall.
 */
function alongWall(way, part, side, type, options = {}) {
  const right = side === 'r' ? 1 : -1;
  const { x, z, heading } = placeOn(way, part, right * (ways[way].wide / 2 - 0.35));
  return {
    type,
    x,
    z,
    heading: type === 'bench' ? heading - right * EAST : heading,
    ...options,
  };
}

const pots = (way, side, ...parts) =>
  parts.flatMap((part) => [
    alongWall(way, part, side, 'pot'),
    alongWall(way, part + 0.012, side, 'pot'),
  ]);

// Washing across the way.
function washingLine(way, part) {
  const half = ways[way].wide / 2 + 0.1;
  const left = placeOn(way, part, -half);
  const right = placeOn(way, part + 0.006, half);
  return { type: 'line', a: [left.x, left.z], b: [right.x, right.z] };
}

// On the island between the street and the market: "part" of the way from west to east, "offset"
// metres towards the market.
function onIsland(part, offset) {
  const along = lengthOf(island) * part;
  const [[x, z], [nextX, nextZ]] = partOf(island, along, along + 0.5);
  const [dx, dz] = [nextX - x, nextZ - z];
  const length = Math.hypot(dx, dz);
  return {
    x: x - (dz / length) * offset,
    z: z + (dx / length) * offset,
    heading: Math.atan2(dx, -dz) + EAST,
  };
}

// The market: four rows, back to back, not quite straight.
const STALL_ROWS = [
  [184.8, 0],
  [188, SOUTH],
  [196, 0],
  [199.2, SOUTH],
];

const STALL_COLUMNS = [285.4, 289.2, 298.8, 302.6];
const GOODS = ['frutta', 'verdura', 'formaggi', 'fiori', 'pane', 'pesce', 'panni', 'vasi'];
const stalls = STALL_ROWS.flatMap(([z, heading], row) =>
  STALL_COLUMNS.map((x, column) => ({
    type: 'stall',
    x: x + (((row * 7) % 3) - 1) * 0.12,
    z,
    heading: heading + (((column * 3 + row) % 5) - 2) * 0.012,
    goods: GOODS[(column + row * 3) % 8],
    cloth: (column + row * 2) % 4,
  })),
);

const things = [
  ...outsideTables.flatMap(({ props }) => props),
  ...stalls,
  // the market
  { type: 'bed', kind: 'plane', x: 294, z: 192 },
  ...several('crate', [
    [287.3, 191.5, 0.2, { fill: '#c8432f' }],
    [287.9, 192.2, 0.5, { fill: '#7a9a3c' }],
    [300.8, 191.8, 1.2, { fill: '#d98a2c' }],
    [304.2, 191.2, 0.1, { fill: '#8a9a5c' }],
    [283.4, 191.4, 0.6, { fill: '#d8c98a' }],
  ]),
  ...several('cart', [
    [304.6, 193.6, 0.3],
    [282.6, 193.8, 2.9],
  ]),
  ...several('bench', [[294, 202.2, SOUTH]]),
  ...several('bin', [
    [296.8, 202],
    [268.6, 195.4],
    [319.8, 202.4],
  ]),
  ...several('basin', [[286, 157.8, SOUTH]]),
  ...[0.14, 0.38, 0.62, 0.86].map((part, i) => ({
    type: 'tree',
    kind: 'plane',
    ...onIsland(part, 0),
    heading: i * 1.7,
  })),
  ...[0.26, 0.5, 0.74].map((part) => ({ type: 'bench', ...onIsland(part, 0.75) })),
  { type: 'bin', ...onIsland(0.32, 0.7) },
  ...[0.03, 0.97, 0.2, 0.8, 0.44, 0.56].map((part) => ({
    type: 'bollard',
    ...onIsland(part, -1.05),
  })),
  ...several('bicycle', [
    [288.4, 216.9, EAST, { paint: '#3a4f48' }],
    [314, 215.2, EAST, { paint: '#6b2f2a' }],
  ]),
  ...several('pot', [
    [269.4, 161],
    [268.3, 205],
    [321, 189.6],
    [321.4, 206],
    [299.6, 155.6],
    [272.6, 160.2],
  ]),
  // the fountain
  { type: 'fountain', x: 176.6, z: 123.2 },
  { type: 'tree', kind: 'plane', x: 186.6, z: 135.2 },
  ...several('bench', [
    [172.2, 134.6, 0.74],
    [167.2, 114.4, 2.6],
  ]),
  ...several('bollard', [
    [166.9, 117.6],
    [165.4, 124.8],
    [198.6, 120.4],
  ]),
  ...several('pot', [
    [189.8, 109.4],
    [197.6, 131.6],
    [191.4, 137.6],
  ]),
  ...several('crate', [
    [165.9, 113.1, -0.5, { fill: '#d98a2c' }],
    [166.6, 112.8, -0.5, { fill: '#c8432f' }],
    [170.4, 110.7, -0.5, { fill: '#7a9a3c' }],
  ]),
  ...several('bin', [[188.4, 138.6]]),
  ...several('board', [[194.2, 111.9, 0.9]]),
  ...several('bicycle', [[175.4, 107.9, EAST - 0.5, { paint: '#33404f' }]]),
  // the church square
  { type: 'bed', kind: 'oak', x: 96.4, z: 82 },
  ...several('bench', [
    [96.4, 85, SOUTH],
    [93.6, 82, -EAST],
    [84.6, 95.6, 0.35],
    [79.6, 69.6, 2.4],
  ]),
  ...several('tree', [
    [84.6, 87, 0, { kind: 'cypress' }],
    [106.6, 89.4, 0, { kind: 'cypress' }],
  ]),
  ...several('bollard', [
    [86.8, 68.6],
    [90, 67.8],
    [99, 66.4],
    [102.2, 65.9],
  ]),
  ...several('basin', [[77.2, 80, EAST]]),
  ...several('pot', [
    [80.4, 93.4],
    [81.4, 95.4],
    [92.8, 100],
    [106.4, 99.6],
    [121.8, 75.6],
    [122.4, 77],
  ]),
  ...several('bin', [[108.6, 99.4]]),
  ...several('bicycle', [[112.4, 98.8, EAST - 0.1, { paint: '#4a4036' }]]),
  ...several('cat', [[88.6, 97.4, 1.4]]),
  ...several('crate', [
    [76.6, 88.6, 1.2, { fill: '#c8485a', plant: true }],
    [76.9, 89.4, 1.2, { fill: '#e0b83a', plant: true }],
    [79.4, 94.6, 1.2, { fill: '#e8e0d0', plant: true }],
  ]),
  // the small square among the homes
  ...several('pot', [
    [250.4, 63.4],
    [250.9, 65],
    [236.4, 66],
    [240.6, 64.9],
  ]),
  ...several('bench', [[241.6, 64.6, SOUTH - 0.28]]),
  ...several('bin', [
    [247.8, 62.6],
    [248.5, 62.5],
    [254.5, 80.6],
  ]),
  ...several('cat', [[245.6, 63.6, 0.8]]),
  { type: 'line', a: [249.6, 61.8], b: [237.4, 64.4] },
  // the yard between the workshops
  ...several('tyres', [
    [101.8, 266.2, 0],
    [102.8, 266.4, 1, { n: 3 }],
    [102.2, 265.2, 2, { n: 2 }],
    [131.8, 250.4, 0],
    [131.8, 262.2, 0.7, { n: 3 }],
    [131.1, 263.2, 2, { n: 2 }],
  ]),
  ...several('drum', [
    [111.1, 266.4],
    [111.8, 266.3, 1, { paint: '#7a4434' }],
    [111.4, 265.7, 2, { paint: '#50606a' }],
    [91.8, 248.6],
    [91.9, 249.4, 1, { paint: '#7a4434' }],
  ]),
  ...several('timber', [[120.2, 266.1, EAST]]),
  ...several('cart', [[118.6, 262.4, 0.6]]),
  ...several('crate', [
    [93.6, 266.1, 0.2, { fill: '#6a665e' }],
    [91.9, 262, 1.4, { fill: '#5c564c' }],
  ]),
  ...several('barrow', [[128.4, 265.4, 2.4]]),
  ...several('cat', [[109, 266.5, 1]]),
  ...several('bicycle', [[91.6, 258.2, 0, { paint: '#33404f' }]]),
  alongWall('cardatori', 0.2, 'r', 'pump', { heading: 0 }),
  alongWall('cardatori', 0.42, 'l', 'timber'),
  alongWall('fabbri', 0.5, 'r', 'drum'),
  alongWall('fabbri', 0.8, 'l', 'tyres'),
  alongWall('officine', 0.46, 'r', 'bench'),
  alongWall('officine', 0.2, 'l', 'timber'),
  alongWall('fabbri', 0.2, 'r', 'crate', { fill: '#6a665e' }),
  alongWall('cardatori', 0.75, 'l', 'crate', { fill: '#6a665e' }),
  alongWall('cardatori', 0.1, 'l', 'bicycle', { paint: '#54443a' }),
  // the station
  ...[
    { type: 'bed', kind: 'oak', x: 247, z: 206.6 },
    ...several('bench', [
      [250.2, 206.8, EAST],
      [243.8, 206.6, -EAST],
    ]),
    ...several('bollard', [
      [258.6, 214.6],
      [262.6, 214.6],
      [266.6, 214.6],
      [268.6, 214.4],
    ]),
    ...several('bicycle', [
      [256.2, 215.6, EAST],
      [255.1, 215.7, EAST + 0.1],
      [253.6, 215.6, EAST, { paint: '#6b2f2a' }],
    ]),
    ...several('cart', [[244.6, 214.4, 0.5]]),
    ...several('bin', [[251.6, 215.4]]),
    ...several('tree', [
      [227.6, 232.6, 0, { kind: 'pine' }],
      [230.3, 234.4, 0, { kind: 'cypress' }],
      [254.6, 233, 0, { kind: 'cypress' }],
      [257.4, 231.4, 0, { kind: 'cypress' }],
      [269, 233, 0, { kind: 'pine' }],
    ]),
    ...several('pot', [
      [269.9, 206.4],
      [270, 212.2],
      [228, 208],
    ]),
  ].map((thing) => moved(thing, 65, 90.6)),
  // the small square at the western end, the tax office, the theatre
  // A flower bed was here first. The kiosk of the gas station has taken its place, see gas-station.js.
  // This box inside it is for the traffic and the crash library, and has the size of the flower bed.
  { type: 'kiosk', x: 14.1, z: 179.8, heading: -1 },
  ...several('bench', [
    [9.2, 171.7, SOUTH + 0.32],
    [21.6, 171.8, SOUTH - 0.2],
  ]),
  ...several('bin', [
    [11.4, 171],
    [60.2, 160.4],
  ]),
  ...several('pot', [
    [24.6, 173.6],
    [59.6, 158.6],
    [97.2, 152],
    [59, 164],
    [144, 190],
    [164.6, 190],
  ]),
  ...several('bench', [
    [59.8, 168, EAST],
    [144.2, 186, EAST],
    [164.4, 184, -EAST],
  ]),
  ...several('bicycle', [
    [96.9, 160, 0, { paint: '#4a4036' }],
    [164.8, 187.4, 0, { paint: '#6b2f2a' }],
  ]),
  ...several('tree', [[93.6, 172, 0, { kind: 'oak' }]]),
  // road works
  ...[
    { type: 'barrier', x: -2, z: -62.4, heading: 0.05, lamp: true },
    { type: 'barrier', x: -0.82, z: -62.55, heading: -0.08 },
    { type: 'barrier', x: -0.2, z: -64.9, heading: EAST + 0.04, lamp: true },
    { type: 'barrier', x: -0.18, z: -71.2, heading: EAST - 0.05 },
    { type: 'barrier', x: -0.75, z: -73, heading: 0.06, lamp: true },
    { type: 'barrier', x: -2.1, z: -72.9, heading: -0.05 },
    { type: 'sand', x: -1.85, z: -64.15 },
    { type: 'stones', x: -0.78, z: -64.75 },
    { type: 'barrow', x: -0.72, z: -71.6, heading: 1.35 },
  ].map((thing) => moved(thing, 179.37, 158.5)),
  { type: 'warning', x: 178, z: 97.4, heading: -0.08 },
  // Parked scooters: along a wall or in pairs with the nose to the street, by the bars, the
  // garage, the station and at home, never in front of a door or a shop window.
  ...several('scooter', [
    [317.64, 159.81, -1.45, { paint: '#c0473a' }],
    [317.74, 160.64, -1.63, { paint: '#b9c8bd' }],
    [248.3, 166.12, -1.4, { paint: '#d8cfb4' }],
    [131.68, 259.83, -1.42, { paint: '#a8b49a' }],
    [131.71, 260.67, -1.55, { paint: '#5f7f8c' }],
    [303.19, 305.58, 0.12, { paint: '#a8b49a' }],
    [302.35, 305.58, 0.02, { paint: '#c9bfa2' }],
    [270.86, 160.48, -1.73, { paint: '#b9c8bd' }],
    [243.44, 63.61, -1.8, { paint: '#5f7f8c' }],
    [143.44, 191.63, 3.18, { paint: '#c9bfa2' }],
    [134.26, 200.15, -0.24, { paint: '#c9bfa2' }],
    [289.79, 109.33, -1.82, { paint: '#a8b49a' }],
    [311.93, 96.53, -2.83, { paint: '#c9bfa2' }],
    [205.41, 121.53, 1.28, { paint: '#8fa3a0' }],
  ]),
  // by the lights
  { type: 'pole', x: 131.6, z: 182.7 },
  alongWall('sarti', 0.07, 'r', 'bench'),
  alongWall('sarti', 0.105, 'r', 'bin'),
  alongWall('sarti', 0.17, 'r', 'bicycle', { paint: '#4a4036' }),
  ...several('board', [[132, 192.4, 0.4]]),
  alongWall('sarti', 0.36, 'l', 'bench'),
  // the main street and the lanes to the church and the fountain
  alongWall('corso', 0.16, 'l', 'bench'),
  alongWall('corso', 0.56, 'l', 'bench'),
  alongWall('corso', 0.82, 'r', 'bench'),
  alongWall('corso', 0.3, 'r', 'bicycle', { paint: '#3a4f48' }),
  alongWall('corso', 0.68, 'l', 'bicycle', { paint: '#6b2f2a' }),
  alongWall('corso', 0.6, 'r', 'bin'),
  alongWall('corso', 0.49, 'l', 'crate', { fill: '#c8485a', plant: true }),
  alongWall('corso', 0.497, 'l', 'crate', { fill: '#e8e0d0', plant: true }),
  alongWall('corso', 0.152, 'r', 'crate', { fill: '#7a9a3c' }),
  ...pots('campana', 'l', 0.16, 0.62),
  ...pots('campana', 'r', 0.5, 0.86),
  alongWall('campana', 0.8, 'l', 'bicycle', { paint: '#6b2f2a' }),
  ...pots('fontana', 'r', 0.7),
  ...pots('libri', 'l', 0.3, 0.7),
  alongWall('vino', 0.2, 'l', 'bicycle', { paint: '#33404f' }),
  alongWall('vino', 0.52, 'l', 'bench'),
  alongWall('vino', 0.68, 'l', 'bin'),
  // where people live: bins by the doors, pots, a bicycle here and there
  ...['nord', 'casa', 'colle', 'mura', 'forno', 'porta']
    .flatMap((way, k) =>
      [0.22, 0.47, 0.71].flatMap((part, i) => {
        const [side, otherSide] = (i + k) % 2 ? 'lr' : 'rl';
        const at = part + k * 0.013;
        return [
          alongWall(way, at, side, 'bin'),
          ...(i % 2 ? [alongWall(way, at + 0.008, side, 'bin')] : []),
          ...pots(way, otherSide, part + 0.07),
        ];
      }),
    )
    .filter(({ x, z }) => Math.abs(x - 179) > 4 || z > 100 || z < 80),
  alongWall('nord', 0.36, 'l', 'bench'),
  alongWall('casa', 0.2, 'l', 'bicycle', { paint: '#3a4f48' }),
  alongWall('mura', 0.6, 'l', 'bench'),
  alongWall('porta', 0.5, 'l', 'bicycle', { paint: '#54443a' }),
  alongWall('mura', 0.35, 'r', 'cat'),
  ...pots('tintori', 'r', 0.2, 0.7),
  ...pots('ponte', 'l', 0.6),
  alongWall('ponte', 0.5, 'r', 'bench'),
  alongWall('tintori', 0.5, 'l', 'bin'),
  alongWall('scalo', 0.4, 'l', 'bench'),
  alongWall('scalo', 0.7, 'r', 'bin'),
  ...pots('scalo', 'r', 0.3),
  alongWall('orto', 0.5, 'l', 'bicycle', { paint: '#6b2f2a' }),
  alongWall('stazione', 0.3, 'r', 'bin'),
  alongWall('ferrovia', 0.5, 'r', 'bench'),
  ...pots('vicolo', 'l', 0.35),
  ...pots('gatti', 'r', 0.6),
  alongWall('gatti', 0.4, 'l', 'cat'),
  ...pots('panni', 'l', 0.5),
  ...pots('orti', 'r', 0.45),
  ...pots('fieno', 'l', 0.3, 0.6),
  ...[
    ['campana', 0.57],
    ['campana', 0.9],
    ['forno', 0.42],
    ['forno', 0.6],
    ['forno', 0.78],
    ['casa', 0.22],
    ['nord', 0.4],
    ['colle', 0.62],
    ['mura', 0.28],
    ['mura', 0.7],
    ['porta', 0.35],
    ['porta', 0.7],
    ['monte', 0.3],
    ['monte', 0.62],
    ['panni', 0.3],
    ['panni', 0.6],
    ['vicolo', 0.4],
    ['vicolo', 0.7],
    ['corda', 0.4],
    ['gatti', 0.5],
    ['orti', 0.55],
    ['fieno', 0.4],
    ['fieno', 0.7],
    ['tintori', 0.4],
    ['tintori', 0.75],
    ['ponte', 0.3],
    ['libri', 0.5],
    ['orto', 0.4],
    ['fabbri', 0.3],
    ['officine', 0.3],
    ['officine', 0.36],
    ['officine', 0.62],
    ['officine', 0.84],
    ['scalo', 0.2],
    ['scalo', 0.32],
    ['scalo', 0.66],
    ['cardatori', 0.3],
    ['cardatori', 0.62],
    ['fabbri', 0.72],
    ['corda', 0.2],
    ['corda', 0.7],
    ['orti', 0.25],
    ['orti', 0.8],
    ['fieno', 0.2],
    ['fieno', 0.86],
    ['ponte', 0.62],
    ['ponte', 0.86],
    ['tintori', 0.56],
  ].map((place) => washingLine(...place)),
  // up the hill: planted pots by the doors
  ...pots('colle', 'l', 0.12, 0.34, 0.58, 0.86),
  ...pots('colle', 'r', 0.2, 0.44, 0.78),
  ...pots('mura', 'r', 0.56, 0.78, 0.9),
  ...pots('forno', 'l', 0.3, 0.66),
  ...pots('monte', 'r', 0.24, 0.7),
  alongWall('colle', 0.5, 'l', 'bench'),
  // down in the south: what may still be of use to someone
  alongWall('officine', 0.27, 'l', 'drum'),
  alongWall('officine', 0.282, 'l', 'drum', { paint: '#7a4434' }),
  alongWall('officine', 0.55, 'l', 'tyres', { n: 3 }),
  alongWall('officine', 0.66, 'l', 'crate', { fill: '#6a665e' }),
  alongWall('officine', 0.68, 'l', 'drum', { paint: '#7a4434' }),
  alongWall('officine', 0.79, 'l', 'timber'),
  alongWall('officine', 0.4, 'r', 'crate', { fill: '#7a6a50' }),
  alongWall('scalo', 0.24, 'l', 'timber'),
  alongWall('scalo', 0.5, 'l', 'drum', { paint: '#50606a' }),
  alongWall('scalo', 0.515, 'l', 'crate', { fill: '#6a665e' }),
  alongWall('scalo', 0.74, 'l', 'tyres', { n: 2 }),
  alongWall('scalo', 0.785, 'l', 'cart'),
  alongWall('scalo', 0.6, 'l', 'cat'),
  alongWall('cardatori', 0.52, 'l', 'drum', { paint: '#7a4434' }),
  alongWall('cardatori', 0.87, 'r', 'crate', { fill: '#7a6a50' }),
  alongWall('porta', 0.22, 'l', 'timber'),
  alongWall('porta', 0.5, 'l', 'drum'),
  alongWall('ponte', 0.7, 'l', 'crate', { fill: '#6a665e' }),
  alongWall('ponte', 0.84, 'r', 'drum', { paint: '#7a4434' }),
  alongWall('tintori', 0.84, 'l', 'crate', { fill: '#7a6a50' }),
  alongWall('fabbri', 0.64, 'l', 'timber'),
];

export { things };
