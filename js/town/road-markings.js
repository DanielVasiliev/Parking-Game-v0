// What is painted on the roads, as in an Italian town of the 1960s: zebra crossings, stop lines and
// a broken middle line on the two main streets, a broken yellow line where the main street runs
// along an open square, the lanes of the gas station, and a few parking spaces. The lanes have none. It is only a picture: no
// driver and nobody on foot looks at it.
//
// Each strip has a middle (x, z), a heading, a width across that and a length along it, in metres.
// "coat" is the state the paint is in, one of COATS in js/scenery/road-paint.js, and "wear" says
// how much is gone before any car has driven over it, from 0 to 1. "isTip" makes it a triangle that
// points along its heading.

import { dice } from '../numbers.js';
import { beside, howFarAlong, lengthOf, partOf } from './curves.js';
import { STOP_LINES } from './driving-lines.js';
import { LANE as STATION_LANE, gasStation } from './gas-station.js';
import { zebras } from './road-surface.js';
import { bow, junctions, path, ways } from './street-plan.js';
import { laterStops } from './town-lights.js';
import { isOnRails } from './tram-link.js';

const LINE = 0.15; // width of a line
const DASH = 2; // metres long, with as much space behind it
const STOP_LINE = 0.35;
const LANE = 3.4;
const SOLID_BEFORE_LIGHTS = 9; // metres of unbroken middle line
const STRIPE = 0.5; // of a zebra crossing, with as much space between
const STRIPE_LENGTH = 2.5;
const NEAR_ZEBRA = 2.6; // metres from its middle where no line runs
const MARGIN = { width: 0.3, length: 0.5, offset: 3.55 }; // the yellow line
const JUNCTION = 9; // metres from the crossing with the lights
const chance = dice(1963);

/** Coats by how often they come up. */
const pick = (coats) => coats[Math.floor(chance() * coats.length)];
const OLD_COATS = ['worn', 'worn', 'worn', 'flaked', 'flaked', 'faded', 'faded', 'grimy', 'ghost'];

// ---------- zebra crossings

const onMainStreet = (along) => {
  const [[x, z], [nextX, nextZ]] = partOf(path.corso, along, along + 1);
  return { x, z, heading: Math.atan2(nextX - x, z - nextZ) };
};

const [atLights, atOffice, atCorner, , atMarket] = zebras.map(({ a, hx, x, z }) => ({
  ...{ x, z, heading: a, half: hx },
}));
const alongCorso = (place) => howFarAlong(path.corso, place);

/** "half" is half the way from kerb to kerb. */
const crossings = [
  { ...atLights, z: 180.45, coat: 'worn', wear: 0.36 },
  { ...atOffice, coat: 'flaked', wear: 0.42 },
  { ...onMainStreet(alongCorso([154, 175])), half: 3.6, coat: 'ghost', wear: 0.25 }, // the theatre
  { ...atCorner, coat: 'grimy', wear: 0.3 },
  // people cross a few metres further on, but there a side street opens
  {
    ...onMainStreet(alongCorso([229, 172])),
    half: 3.6,
    coat: 'worn',
    wear: 0.4,
    isRepainted: true,
  },
  { ...atMarket, coat: 'faded', wear: 0.35 },
];

function zebraStripes({ coat, half, heading, isRepainted, wear, x, z }) {
  const stripes = [];
  for (let across = STRIPE - half; across < half; across += 2 * STRIPE) {
    const stripe = {
      kind: 'zebra',
      x: x + across * Math.cos(heading),
      z: z + across * Math.sin(heading),
      ...{ heading, width: STRIPE, length: STRIPE_LENGTH, coat },
      wear: wear + (chance() - 0.5) * 0.16,
    };
    if (isRepainted) {
      // the coat before shows beside the new one
      stripes.push({
        ...stripe,
        x: stripe.x + 0.16 * Math.cos(heading) + 0.3 * Math.sin(heading),
        z: stripe.z + 0.16 * Math.sin(heading) - 0.3 * Math.cos(heading),
        ...{ coat: 'ghost', wear: 0.2 },
      });
    }

    stripes.push(stripe);
  }

  return stripes;
}

// ---------- stop lines, where the drivers really stop

const [fromWest, fromEast, ownStop] = STOP_LINES;

function stopLine({ x, z }, isAgainst, coat, wear) {
  const along = alongCorso([x, z]) + (isAgainst ? -0.4 : 0.4);
  const place = onMainStreet(along);
  const right = (isAgainst ? -1 : 1) * (LANE / 2 + 0.2);
  return {
    kind: 'stop',
    x: place.x + Math.cos(place.heading) * right,
    z: place.z + Math.sin(place.heading) * right,
    ...{ heading: place.heading, width: LANE, length: STOP_LINE, coat, wear },
  };
}

const stopLines = [
  {
    kind: 'stop',
    x: 129,
    z: ownStop.z,
    heading: 0,
    width: 3.6,
    length: STOP_LINE,
    coat: 'worn',
    wear: 0.25,
  },
  stopLine(fromWest, false, 'worn', 0.35),
  stopLine(fromEast, true, 'flaked', 0.35),
];

// At the other crossings, square to the lane, just ahead of where they stand.
const LATER_COATS = ['worn', 'faded', 'flaked', 'worn', 'faded'];
const laterStopLines = laterStops.map(({ lane, x, z }, i) => {
  const { heading, width } = lane;
  return {
    kind: 'stop',
    x: x + 0.4 * Math.sin(heading) + lane.right * Math.cos(heading),
    z: z - 0.4 * Math.cos(heading) + lane.right * Math.sin(heading),
    ...{ heading, width, length: STOP_LINE, coat: LATER_COATS[i], wear: 0.35 },
  };
});

// ---------- middle lines

/** Where other streets open into this one: how far along it, and how wide the mouth is. */
function mouthsAlong(line, own) {
  return Object.entries(path)
    .filter(([way]) => !own.includes(way) && !ways[way].foot)
    .flatMap(([way, other]) =>
      [other[0], other.at(-1)].map((end) => ({ end, half: ways[way].wide / 2 + 0.6 })),
    )
    .map(({ end, half }) => {
      const along = howFarAlong(line, end);
      const [[x, z]] = partOf(line, along, along + 0.5);
      return { along, half, isHere: Math.hypot(x - end[0], z - end[1]) < 5 };
    })
    .filter(({ isHere }) => isHere);
}

function strip(line, from, to, options) {
  const [[x1, z1], [x2, z2]] = [partOf(line, from, to)[0], partOf(line, from, to).at(-1)];
  return {
    ...{ x: (x1 + x2) / 2, z: (z1 + z2) / 2, heading: Math.atan2(x2 - x1, z1 - z2) },
    ...{ width: LINE, length: Math.hypot(x2 - x1, z2 - z1), ...options },
  };
}

const isAtZebra = ({ x, z }, room) =>
  crossings.some((zebra) => Math.hypot(x - zebra.x, z - zebra.z) < NEAR_ZEBRA + room);

/** Dashes, except at crossings, at the mouths of side streets and where "isBare" says so. */
function brokenLine(line, own, { from = 0, isBare = () => false }) {
  const mouths = mouthsAlong(line, own);
  const end = lengthOf(line);
  const dashes = [];
  for (let along = from; along + DASH < end; along += 2 * DASH) {
    const middle = along + DASH / 2;
    const dash = strip(line, along, along + DASH, {
      kind: 'middle',
      ...{ coat: pick(OLD_COATS), wear: 0.1 + chance() * 0.35 },
    });
    const isInMouth = mouths.some((mouth) => Math.abs(mouth.along - middle) < mouth.half + 1);
    const isAtLights =
      Math.hypot(dash.x - junctions.light[0], dash.z - junctions.light[1]) <
      JUNCTION + SOLID_BEFORE_LIGHTS;
    if (!isInMouth && !isAtLights && !isAtZebra(dash, DASH / 2) && !isBare(dash)) {
      dashes.push(dash);
    }
  }

  return dashes;
}

/** The unbroken piece in front of a stop line, in short pieces that follow the bend. */
function solidLine(line, stopAlong, direction) {
  const PIECE = 1.5;
  return Array.from({ length: SOLID_BEFORE_LIGHTS / PIECE }, (_, i) => {
    const far = stopAlong - direction * PIECE * i;
    const near = far - direction * PIECE;
    return strip(line, Math.min(far, near), Math.max(far, near), {
      ...{ kind: 'solid', coat: 'worn', wear: 0.3 },
    });
  });
}

// From one end of the map to the other, past the market.
const mainStreet = [
  ...path.ponente.toReversed(),
  ...path.corso.slice(2, -1),
  ...bow.slice(0, -1),
  ...path.est.slice(0, -1),
  ...path.levante,
];
const isOnWesternSquare = ({ x }) => x > 4 && x < 27; // cars go round the tree there
const isDugUp = ({ x }) => x > -32 && x < -9; // the road works
const isBetweenRails = ({ x, z }) => isOnRails([x, z]); // the rails mark the middle there
const mainWays = ['corso', 'est', 'ponente', 'levante'];

// The sidewalk on the west side of this street has cars parked along it, so its middle line lies
// further east.
const sarti = path.sarti.slice(1, -1).map(([x, z], i) => {
  const [nextX, nextZ] = path.sarti[i + 2];
  const length = Math.hypot(nextX - x, nextZ - z);
  return [x + ((nextZ - z) / length) * 0.8, z - ((nextX - x) / length) * 0.8];
});

const middleLines = [
  ...brokenLine(mainStreet, mainWays, {
    isBare: (dash) => isOnWesternSquare(dash) || isDugUp(dash) || isBetweenRails(dash),
  }),
  ...[
    ...solidLine(mainStreet, howFarAlong(mainStreet, [fromWest.x, fromWest.z]), 1),
    ...solidLine(mainStreet, howFarAlong(mainStreet, [fromEast.x, fromEast.z]), -1),
  ].filter((piece) => !isBetweenRails(piece)),
  ...brokenLine(sarti, ['sarti'], { from: 2 }),
  ...solidLine(sarti, howFarAlong(sarti, [127.8, ownStop.z + 0.4]), -1),
];

// ---------- the lanes of the gas station: a line at each edge, an arrow, and where to stop

const { laneIn, laneOut } = gasStation;
const LANE_EDGE = STATION_LANE / 2 - 0.16;
const ON_STREET = 2.4; // metres of each lane that lie on the tar of the main street
const EDGE_PIECE = 1.2; // metres; short, because the lanes bend

const isAtStationLane = ({ x, z }) =>
  [laneIn, laneOut].some((lane) =>
    lane.some(([laneX, laneZ]) => Math.hypot(x - laneX, z - laneZ) < STATION_LANE / 2 + 0.6),
  );

function laneEdges(lane, from, to) {
  return [-1, 1].flatMap((side) => {
    const edge = beside(lane, side * LANE_EDGE);
    const pieces = Math.floor((to - from) / EDGE_PIECE);
    return Array.from({ length: pieces }, (_, i) =>
      strip(edge, from + i * EDGE_PIECE, from + (i + 1) * EDGE_PIECE, {
        ...{ kind: 'lane', coat: side < 0 ? 'worn' : 'flaked', wear: 0.2 + chance() * 0.25 },
      }),
    );
  });
}

/** An arrow that ends so many metres along a lane. */
function arrow(lane, end) {
  const paint = { kind: 'arrow', coat: 'worn', wear: 0.18 };
  return [
    strip(lane, end - 2.3, end - 0.95, { ...paint, width: 0.18 }),
    strip(lane, end - 0.95, end, { ...paint, width: 0.7, isTip: true }),
  ];
}

const lengthOut = lengthOf(laneOut);
const stationLanes = [
  ...laneEdges(laneIn, ON_STREET, lengthOf(laneIn)),
  ...laneEdges(laneOut, 0, lengthOut - ON_STREET),
  ...arrow(laneIn, 7.4),
  ...arrow(laneOut, 6.2),
  strip(laneOut, lengthOut - ON_STREET - 0.35, lengthOut - ON_STREET, {
    ...{ kind: 'lane', width: STATION_LANE - 0.5, coat: 'worn', wear: 0.3 },
  }),
];

// ---------- the yellow line at the edge of the road along a square

// Streets run on beside these: from, to, and the side (-1 left, 1 right).
const ALONG_SQUARES = [
  [[60, 188], [96, 181], -1], // in front of the tax office and the bank
  [[145, 175], [163, 176], 1], // the theatre
  [[272, 171], [314, 174], -1], // the market
];

const marginLines = ALONG_SQUARES.flatMap(([start, end, side]) => {
  const from = howFarAlong(mainStreet, start);
  const to = howFarAlong(mainStreet, end);
  const blocks = [];
  for (let along = from; along < to; along += 2 * MARGIN.length) {
    const block = strip(mainStreet, along, along + MARGIN.length, {
      kind: 'margin',
      ...{ width: MARGIN.width, isYellow: true },
      ...{ coat: pick(['worn', 'flaked', 'faded', 'ghost']), wear: 0.3 + chance() * 0.4 },
    });
    block.x += Math.cos(block.heading) * MARGIN.offset * side;
    block.z += Math.sin(block.heading) * MARGIN.offset * side;
    if (!isAtZebra(block, 1.5) && !isAtStationLane(block)) {
      blocks.push(block);
    }
  }

  return blocks;
});

// ---------- parking spaces

const spaceLine = (x, z, width, length, coat, wear) => ({
  ...{ kind: 'space', x, z, heading: 0, width, length, coat, wear },
});

const spaces = [
  // along the wall beside the bank
  spaceLine(94.55, 167.1, LINE, 10.7, 'flaked', 0.4),
  ...[161.8, 167.1, 172.4].map((z) => spaceLine(95.6, z, 2, LINE, 'worn', 0.4)),
  // at the station
  ...[295.6, 298.8, 302, 305.2].map((x, i) =>
    spaceLine(x, 303.6, LINE, 4.6, i % 2 ? 'flaked' : 'faded', 0.35),
  ),
];

export const markings = [
  ...crossings.flatMap(zebraStripes),
  ...stopLines,
  ...laterStopLines,
  ...middleLines,
  ...stationLanes,
  ...marginLines,
  ...spaces,
];
