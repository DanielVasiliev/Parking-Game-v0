// The lines that cars drive along: the loops of the traffic, the way of the parking officer, and
// the two routes of the player. A line is a list of points [x, z].

import { easeBetween } from '../numbers.js';
import { beside, howFarAlong, joinLines, lengthOf, partOf, withPointEvery } from './curves.js';
import { EAST } from './directions.js';
import { bow, junctions, path, ways } from './street-plan.js';
import { laterStops } from './town-lights.js';

// Too narrow for two: everyone goes the same way.
const ONE_WAY = new Set(['campana', 'forno', 'monte']);
const SIDEWALK = 1.4; // metres of the street it takes up

// How far to the right of the middle of a street cars drive.
function offsetInStreet(name, isBackwards) {
  if (name === 'sarti') {
    return isBackwards ? 2.55 : 0.95; // the two lanes here are not alike
  }

  if (ONE_WAY.has(name)) {
    return 0.15;
  }

  const { wide, walk } = ways[name];
  const left = wide / 2 - (walk?.includes('l') ? SIDEWALK : 0);
  const right = wide / 2 - (walk?.includes('r') ? SIDEWALK : 0);
  return ((right - left) / 2) * (isBackwards ? -1 : 1) + (left + right) / 4 - 0.05;
}

/**
 * A piece of a street as one drives it, on the right: from the place nearest to one point to the
 * place nearest to another. Both ends are cut back a little, to leave room for the turns.
 */
function lane(name, from, to, cutStart = 7, cutEnd = 7) {
  const street = path[name];
  const start = howFarAlong(street, from);
  const end = howFarAlong(street, to);
  const isBackwards = end < start;
  const piece = isBackwards
    ? partOf(street, end + cutEnd, start - cutStart).reverse()
    : partOf(street, start + cutStart, end - cutEnd);
  return beside(piece, offsetInStreet(name, isBackwards));
}

// Where streets open onto a square, besides the junctions of the street plan.
const churchLaneEnd = [115, 92];
const churchEast = [116, 68];
const churchWest = [79, 74];
const fountainEast = [196, 121];
const fountainSouth = [181, 134];
const market = { w: [268, 174], n: [293, 160], e: [319, 181], s: [299, 213], sw: [270, 199] };
const rail = { sw: [296, 290], n: [308, 288], se: [334, 287] };
// round the tree on the small square at the western end
const WESTERN_SQUARE = [
  [9.4, 179.5],
  [10.6, 183.8],
  [13.6, 186.2],
  [17.5, 186.6],
];

// The market square goes round against the clock.
const MARKET_ROUND = [
  [275.4, 171],
  [274.4, 184],
  [275.4, 202],
  [281, 208],
  [292, 209.2],
  [303, 208.6],
  [309.5, 203.6],
  [311.6, 187],
  [310.2, 169.4],
  [304.5, 165],
  [293, 165],
  [283, 165.6],
];

// The part of it from one of its points to another.
function marketRound(first, last) {
  const points = [];
  for (let i = first; i !== last; i = (i + 1) % MARKET_ROUND.length) {
    points.push(MARKET_ROUND[i]);
  }

  return [...points, MARKET_ROUND[last]];
}

// The road works in this street take up half of it: whoever comes by squeezes past.
const pastRoadWorks = (line) =>
  withPointEvery(line, 2).map(([x, z]) => [
    x + 1.05 * easeBetween(z, 80.5, 86) * easeBetween(-z, -101, -95),
    z,
  ]);

/** The loops of the traffic, and "patrol" and "beat" for the officer. */
const lines = {
  centro: joinLines(
    [
      lane('corso', junctions.largo, junctions.books, 11),
      lane('libri', junctions.books, junctions.well),
      lane('vino', junctions.well, fountainEast, 7, 1),
      lane('fontana', fountainSouth, junctions.corner, 1, 8),
      lane('corso', junctions.corner, junctions.largo, 8, 11),
      [
        [15.5, 175.2],
        [11.8, 176.1],
      ],
      WESTERN_SQUARE,
    ],
    true,
  ),
  chiesa: joinLines(
    [
      lane('campana', junctions.light, churchLaneEnd, 6.5, 1),
      [
        [112.8, 86.5],
        [111.6, 80],
        [112.8, 74],
      ],
      lane('nord', churchEast, junctions.ridge, 1, 7.5),
      lane('casa', junctions.ridge, junctions.well, 7.5),
      lane('vino', junctions.well, fountainEast, 7, 1),
      lane('fontana', fountainSouth, junctions.corner, 1, 8),
      lane('corso', junctions.corner, junctions.light, 8, 7.5),
    ],
    true,
  ),
  colle: joinLines(
    [
      lane('nord', junctions.top, churchEast, 5, 1),
      [
        [110.6, 72.6],
        [103, 70.4],
        [90, 71.2],
      ],
      lane('mura', churchWest, junctions.largo, 2, 7.5),
      WESTERN_SQUARE,
      lane('corso', junctions.largo, junctions.books, 11),
      lane('libri', junctions.books, junctions.well, 7, 8),
      lane('vino', junctions.well, junctions.hill, 8),
      lane('colle', junctions.hill, junctions.top),
    ],
    true,
  ),
  mercato: joinLines(
    [
      lane('corso', junctions.light, market.w, 7, 2),
      partOf(beside(bow, 1.75), 2, lengthOf(bow) - 2),
      lane('est', market.e, junctions.line, 1),
      lane('ferrovia', junctions.line, rail.se, 7, 1),
      [
        [329.5, 290.4],
        [322, 291.4],
        [309, 291.6],
      ],
      lane('scalo', rail.sw, junctions.south, 1, 9),
      lane('sarti', junctions.south, junctions.light, 9, 7.5),
    ],
    true,
  ),
  giro: joinLines(
    [
      lane('stazione', rail.n, market.s, 1, 1),
      marketRound(5, 9),
      lane('orto', market.n, junctions.garden, 1),
      lane('vino', junctions.garden, junctions.hill),
      lane('colle', junctions.hill, junctions.east),
      lane('ferrovia', junctions.east, rail.se, 7, 1),
      [
        [329, 290.2],
        [322, 291.4],
        [315, 291.2],
      ],
    ],
    true,
  ),
  tintori: joinLines(
    [
      lane('stazione', rail.n, market.s, 1, 1),
      marketRound(5, 1),
      lane('tintori', market.sw, junctions.wool, 1),
      lane('sarti', junctions.wool, junctions.south, 7.5, 7.5),
      lane('scalo', junctions.south, rail.sw, 6.5, 1),
      [
        [300, 291.8],
        [305, 291.4],
      ],
    ],
    true,
  ),
  officine: joinLines(
    [
      lane('officine', junctions.south, junctions.gate, 6.5),
      lane('porta', junctions.gate, junctions.largo, 5.5, 12),
      lane('corso', junctions.largo, junctions.finanza, 15),
      lane('fabbri', junctions.finanza, junctions.smith, 7),
      lane('cardatori', junctions.smith, junctions.wool),
      lane('sarti', junctions.wool, junctions.south, 7.5, 7.5),
    ],
    true,
  ),
  ponte: joinLines(
    [
      lane('ponte', junctions.corner, junctions.dock, 7),
      lane('scalo', junctions.dock, junctions.south, 7, 7.5),
      lane('sarti', junctions.south, junctions.wool, 7.5, 9),
      lane('tintori', junctions.wool, market.sw, 9, 1),
      marketRound(3, 11),
      lane('corso', market.w, junctions.corner, 2, 7),
    ],
    true,
  ),
  forno: joinLines(
    [
      pastRoadWorks(lane('forno', [180, 113], junctions.north, 1)),
      lane('nord', junctions.north, junctions.ridge, 7, 7.5),
      lane('casa', junctions.ridge, junctions.well, 7.5),
      lane('vino', junctions.well, fountainEast, 7, 1),
      [
        [190.5, 120.6],
        [185.4, 117.6],
      ],
    ],
    true,
  ),
  monte: joinLines(
    [
      lane('mura', junctions.bend, junctions.largo, 5.5, 7.5),
      WESTERN_SQUARE,
      lane('corso', junctions.largo, [50, 190], 11, 0),
      [
        [60.5, 183],
        [63.6, 175],
        [63.8, 163],
      ],
      lane('monte', [64, 154], junctions.bend, 1),
    ],
    true,
  ),
  patrol: joinLines([
    [
      [310, 169],
      [304.5, 165],
      [299, 164.4],
    ],
    lane('orto', market.n, junctions.garden, 1),
    lane('vino', junctions.garden, junctions.well),
    lane('casa', junctions.well, [236, 79], 5.5, 3),
    [
      [242, 77],
      [247.5, 75.6],
      [250.4, 75.4],
    ],
  ]),
  beat: joinLines([
    [
      [250.2, 75.4],
      [251.2, 74.4],
    ],
    [
      [249, 69.8],
      [245, 69.2],
    ],
    lane('casa', [236, 79], junctions.well, 1),
    lane('vino', junctions.well, fountainEast, 7, 1),
    [
      [190, 125],
      [184, 129.6],
    ],
    [
      [178, 130.4],
      [174.4, 129.4],
    ],
  ]),
};

// Where they stop for red, and the heading of who stops there. "own" is the player's street. Those
// of the other crossings are in town-lights.js.
const STOP_LINES = [
  { x: 118.9, z: 177.6, heading: EAST },
  { x: 135.4, z: 172.8, heading: -EAST },
  { x: 129.5, z: 182.4, heading: 0, own: true },
];

function stopsOn(line) {
  const stops = [];
  for (const stop of [...STOP_LINES, ...laterStops]) {
    const along = howFarAlong(line, [stop.x, stop.z]);
    const piece = partOf(line, along, along + 1);
    const [x, z] = piece[0];
    const [nextX, nextZ] = piece.at(-1);
    const heading = Math.atan2(nextX - x, z - nextZ);
    if (Math.hypot(x - stop.x, z - stop.z) < 1.6 && Math.cos(heading - stop.heading) > 0.7) {
      const { across, crossing, isMain, own } = stop;
      stops.push({
        at: [x, z],
        ...(own ? { own: true } : {}),
        ...(crossing ? { across, crossing, isMain: !!isMain } : {}),
      });
    }
  }

  return stops;
}

/** The stops of every line that has any. */
const lights = Object.fromEntries(
  Object.entries(lines)
    .map(([name, line]) => [name, stopsOn(line)])
    .filter(([, stops]) => stops.length),
);

function pointOn(name, part) {
  const length = lengthOf(lines[name]);
  return partOf(lines[name], length * part * 0.999, length)[0];
}

function startingPlace([line, part, type, paint, speed, look]) {
  return {
    line,
    type,
    paint,
    at: pointOn(line, part),
    speed,
    ...(look === undefined ? {} : { look }),
  };
}

/** Who drives where at the start: the line, how far along it (0 to 1), and the speed in m/s. */
const riders = [
  ['centro', 0.163, 'saloon66', '#7f8d92', 7.6],
  ['centro', 0.27, 'city65', '#b7a98a', 7],
  ['centro', 0.698, 'city65', '#a24a3a', 7],
  ['centro', 0.85, 'bike', '#39453f', 3.6, 1],
  ['chiesa', 0.5, 'saloon66', '#4e5f73', 6],
  ['chiesa', 0.74, 'scooter', '#9fb4a6', 5.6, 0],
  ['colle', 0.12, 'city65', '#7d8f86', 6],
  ['colle', 0.571, 'scooter', '#b5483a', 6, 6],
  ['colle', 0.8, 'city65', '#6a4a44', 6],
  ['mercato', 0.08, 'city65', '#5f7466', 7],
  ['mercato', 0.42, 'saloon66', '#74463c', 6.6],
  ['mercato', 0.7, 'city65', '#8fa0a6', 7],
  ['giro', 0.1, 'city65', '#d8cdb0', 6],
  ['giro', 0.55, 'saloon66', '#a59b84', 6.4],
  ['giro', 0.8, 'scooter', '#8a3f36', 6, 5],
  ['tintori', 0.3, 'city65', '#c7b489', 5.8],
  ['tintori', 0.5, 'bike', '#3c4a44', 3.8, 2],
  ['officine', 0.15, 'saloon66', '#5a6a5c', 6],
  ['officine', 0.6, 'city65', '#b98a5a', 6.2],
  ['ponte', 0.1, 'city65', '#6f7f5e', 6],
  ['ponte', 0.6, 'saloon66', '#ded8c6', 6.2],
  ['forno', 0.02, 'city65', '#c9b26a', 4.6],
  ['monte', 0.3, 'scooter', '#c9bfa2', 5.6, 1],
  ['monte', 0.7, 'city65', '#8a5a4a', 5.6],
].map(startingPlace);

/**
 * With these there is a car in every street and alley at the start of a drive. The line of each
 * says where it starts. In the order of the streets: mura, porta, cardatori, campana, fontana, casa,
 * vino, orto, est, tintori and
 * sarti.
 */
const moreCars = [
  ['colle', 0.373, 'city65', '#a8b5a0', 6.2],
  ['officine', 0.386, 'city65', '#6b4f45', 6],
  ['officine', 0.789, 'saloon66', '#8f9a92', 6.1],
  ['chiesa', 0.149, 'city65', '#e3dcc6', 6.2],
  ['chiesa', 0.835, 'saloon66', '#3d4a44', 6.4],
  ['chiesa', 0.596, 'city65', '#8c3b32', 6],
  ['forno', 0.9, 'city65', '#9fb0b8', 4.8],
  ['giro', 0.383, 'city65', '#556b78', 6.1],
  ['mercato', 0.324, 'saloon66', '#b9a582', 6.8],
  ['ponte', 0.44, 'city65', '#cfa25c', 6],
  ['tintori', 0.629, 'saloon66', '#5b4a3f', 6],
].map(startingPlace);

// A place seen from a parking spot: "ahead" metres in front of its middle and "left" to the left.
const seenFrom = (spot, ahead, left) => [
  spot.x + Math.sin(spot.heading) * ahead - Math.cos(spot.heading) * left,
  spot.z - Math.cos(spot.heading) * ahead - Math.sin(spot.heading) * left,
];

/**
 * The way home: over the crossing, up the winding alley and under the arch, across the church
 * square, along the ridge and down to the small square, in one line.
 */
const bay = { x: 246.6, z: 83, heading: 1.274, length: 6.2, width: 2.2 };
const towardsBay = (ahead, left) => seenFrom(bay, ahead, left);
const home = joinLines([
  [
    [129.55, 185.2],
    [129.5, 181],
  ],
  lane('campana', junctions.light, churchLaneEnd, 8, 1),
  [
    [113.6, 87.5],
    [112.8, 80.6],
    [115.4, 73.6],
  ],
  lane('nord', churchEast, junctions.ridge, 1, 7.5),
  lane('casa', junctions.ridge, [234, 74.2], 7.5, 1),
  [
    [234.6, 77.4],
    [236, 80.4],
  ],
  [towardsBay(-6.6, 0.7), towardsBay(-4.8, 0.4), towardsBay(-2.6, 0.3), towardsBay(0.3, 0.25)],
]);

/**
 * The delivery: right along the main street, up past the bookseller, along the lane of the wine
 * shop and down to the market, to the kerb in front of the grocer.
 */
const shop = { x: 306.2, z: 156.75, heading: EAST - 0.03, length: 5.6, width: 2.2 };
const towardsShop = (ahead, left) => seenFrom(shop, ahead, left);
const delivery = joinLines([
  [
    [129.4, 185.2],
    [129.2, 181.2],
  ],
  lane('corso', junctions.light, junctions.books, 10.5, 8),
  lane('libri', junctions.books, junctions.well, 8, 7.5),
  [
    [231.2, 116],
    [232.8, 114.4],
    [235.4, 114.7],
  ],
  lane('vino', junctions.well, junctions.garden, 13, 11),
  [
    [275.6, 118.2],
    [277.6, 117.5],
  ],
  lane('orto', junctions.garden, [293, 160], 9, 3),
  [
    towardsShop(-12.4, -1.9),
    towardsShop(-10.4, -1.1),
    towardsShop(-8.4, -0.3),
    towardsShop(-6.4, 0.12),
    towardsShop(-3, 0.06),
    towardsShop(0.4, 0),
  ],
]);

export { STOP_LINES, bay, delivery, home, lane, lights, lines, moreCars, riders, shop, stopsOn };
