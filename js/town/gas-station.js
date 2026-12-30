// The gas station on the square in front of the bank: where it stands and what of it is solid. What
// it looks like is in js/scenery/gas-station/. It lies beside both scored routes and off every way
// that people and cars take in the town.
//
// Two lanes lead in from the main street and out to it again. Cars keep right here, so those on the
// near side of the street come in at the eastern lane, pass the pumps and leave by the western one.
//
// Places are [to the right, out to the street] in metres, for somebody who stands on the main street
// and looks at it. The middle of the kiosk's front is [0, 0].

import { softCurve } from './curves.js';

const PLACE = { x: 82.6, z: 163 };
const TURN = 0.19; // from looking south, towards the east: the main street runs at this angle

const KIOSK = { width: 5.2, depth: 3 };
const ISLAND = { out: 3.55, width: 4.4, depth: 0.74 }; // the kerb with the pumps
const POSTS = [-1.95, 1.95]; // of the roof, on the island
const AIR = [3.4, -1.1]; // the column with air and water, beside the kiosk
const SIGN = [-1.5, 12.7]; // the tall sign, beside the main street
const LANE = 3.2; // metres wide
// The lanes in the direction of driving. They start or end on the tar of the main street.
const WAY_IN = [
  [10.6, 16.2],
  [7.6, 13],
  [6, 9.4],
  [4.8, 5.6],
];
const WAY_OUT = [
  [-4.8, 5.6],
  [-6, 9.4],
  [-7.7, 13.2],
  [-10.8, 17.4],
];
const APRON = { half: 6.6, back: 0.15, front: 7.6 }; // the tar around the pumps
const LANE_SIGNS = { in: [3.7, 13.1], out: [-5, 13.3] }; // small ones on posts beside the lanes

/** From a place at the station to [x, z] in the town. */
function placeAtStation([right, out]) {
  const cos = Math.cos(TURN);
  const sin = Math.sin(TURN);
  return [PLACE.x + right * cos + out * sin, PLACE.z - right * sin + out * cos];
}

const solid = (place, width, depth) => {
  const [x, z] = placeAtStation(place);
  return { x, z, hx: width / 2, hz: depth / 2, a: -TURN };
};

const laneIn = softCurve(WAY_IN, 1.5).map(placeAtStation);
const laneOut = softCurve(WAY_OUT, 1.5).map(placeAtStation);
const middleOfApron = (APRON.back + APRON.front) / 2;

/** The tar here came later than the first replays, see "isLater" in surfaces.js. */
const forecourt = [
  { path: laneIn, wide: LANE },
  { path: laneOut, wide: LANE },
  {
    path: softCurve(
      [
        [-APRON.half, middleOfApron],
        [APRON.half, middleOfApron],
      ],
      2,
    ).map(placeAtStation),
    wide: APRON.front - APRON.back,
  },
].map((area) => ({ type: 'asphalt', isLater: true, ...area }));

const gasStation = {
  ...PLACE,
  turn: TURN,
  laneIn,
  laneOut,
  /** What stops a car, as boxes like those in obstacles.js. */
  solids: [
    solid([0, -KIOSK.depth / 2], KIOSK.width, KIOSK.depth),
    solid([0, ISLAND.out], ISLAND.width, ISLAND.depth),
    solid(AIR, 0.36, 0.36),
    solid(SIGN, 0.24, 0.24),
    solid(LANE_SIGNS.in, 0.1, 0.1),
    solid(LANE_SIGNS.out, 0.1, 0.1),
  ],
};

// ---------- who works outside

const TO_STREET = Math.PI - TURN;
const TO_STATION = -TURN;
const OVERALLS = 1000; // the first of UNIFORMS in js/people/looks.js

/** One thing to do, for so many seconds. "face" is a heading, "act" as in js/people/waiting.js. */
const stop = (place, face, act, lasts) => {
  const [x, z] = placeAtStation(place);
  return { x, z, face, act, lasts };
};

const [kiosk, island] = gasStation.solids;
const stationWorkers = [
  {
    // wipes the pumps, looks out for customers and has a word with the man in the kiosk
    look: OVERALLS,
    cap: true,
    stops: [
      stop([-1.02, ISLAND.out + 0.86], TO_STATION, 'wipe', 9),
      stop([0.48, ISLAND.out + 0.86], TO_STATION, 'wipe', 8),
      stop([2.95, 4.2], TO_STREET, 'look', 11),
      stop([0.44, ISLAND.out - 0.86], TO_STREET, 'wipe', 7),
      stop([-1.5, 0.62], TO_STATION, 'talk', 10),
    ],
  },
  {
    // sweeps in front of the station
    look: OVERALLS + 1,
    cap: true,
    tool: 'broom',
    stops: [
      stop([-4.3, 2.2], TO_STREET - 0.5, 'sweep', 12),
      stop([-4.9, 5.4], TO_STREET + 0.6, 'sweep', 10),
      stop([-3.6, 7.4], TO_STREET, 'rest', 9),
      stop([-4.1, 4.2], TO_STATION - 0.8, 'sweep', 11),
      stop([-3.7, 0.9], TO_STREET, 'rest', 6),
    ],
  },
].map((worker) => ({ ...worker, around: [kiosk, island] }));

export {
  AIR,
  ISLAND,
  KIOSK,
  LANE,
  LANE_SIGNS,
  POSTS,
  SIGN,
  forecourt,
  gasStation,
  placeAtStation,
  stationWorkers,
};
