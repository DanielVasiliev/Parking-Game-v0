// The gas station on a plot of its own, on the south side of the main street west of the small square:
// where it stands and what of it is solid. What it looks like is in js/scenery/gas-station/. The plot
// itself is "stationPlot" in street-plan.js. Nobody in town passes there, and it lies far from both
// scored routes.
//
// Two lanes lead in from the main street and out to it again. Cars from the town turn in at the
// western lane, pass the pumps and leave by the eastern one, which takes them back to the town.
//
// Places are [to the right, out to the street] in metres, for somebody who stands on the main street
// and looks at it. The middle of the kiosk's front is [0, 0].

import { softCurve } from './curves.js';

const PLACE = { x: 2.28, z: 203.28 };
const TURN = Math.PI + 0.063; // from looking south, towards the east: it looks north, to the street

const KIOSK = { width: 5.2, depth: 3.2 };
const ISLAND = { out: 3.55, width: 4.4, depth: 0.74 }; // the kerb with the pumps
const POSTS = [-1.95, 1.95]; // of the roof, on the island
const AIR = [3.4, -1.1]; // the column with air and water, beside the kiosk
const SIGN = [-1.5, 12.2]; // the tall sign, beside the main street
const LANE = 3.2; // metres wide
// The lanes in the direction of driving. They start or end on the tar of the main street.
const WAY_IN = [
  [6.6, 16.4],
  [6.2, 13],
  [5.6, 9.4],
  [4.8, 5.6],
];
const WAY_OUT = [
  [-4.8, 5.6],
  [-5.6, 9.4],
  [-6.4, 13],
  [-8.6, 16.4],
];
const APRON = { half: 8, back: 0.15, front: 7.6 }; // the tar around the pumps
const LANE_SIGNS = { in: [3.9, 12.5], out: [-4, 12.5] }; // small ones on posts beside the lanes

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

const OUTWARDS = Math.PI - TURN;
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
      stop([2.95, 4.2], OUTWARDS, 'look', 11),
      stop([0.44, ISLAND.out - 0.86], OUTWARDS, 'wipe', 7),
      stop([-1.5, 0.62], TO_STATION, 'talk', 10),
    ],
  },
  {
    // sweeps in front of the station
    look: OVERALLS + 1,
    cap: true,
    tool: 'broom',
    stops: [
      stop([-4.3, 2.2], OUTWARDS - 0.5, 'sweep', 12),
      stop([-4.9, 5.4], OUTWARDS + 0.6, 'sweep', 10),
      stop([-3.6, 7.4], OUTWARDS, 'rest', 9),
      stop([-4.1, 4.2], TO_STATION - 0.8, 'sweep', 11),
      stop([-3.7, 0.9], OUTWARDS, 'rest', 6),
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
