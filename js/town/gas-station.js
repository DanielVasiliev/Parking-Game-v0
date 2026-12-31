// The gas station in the middle of the small western square: where it stands and what of it is solid.
// What it looks like is in js/scenery/gas-station/. All traffic goes round it, against the clock, as
// it went round the flower bed that was here before (see "kiosk" in town-things.js).
//
// The lane in turns off the round on the side of the main street and runs between the kiosk and the
// pumps. The lane out joins the round again on the other side.
//
// Places are [to the right, out] in metres, for somebody who looks at the front of the kiosk. The
// middle of that front is [0, 0].

import { softCurve } from './curves.js';

const PLACE = { x: 15.45, z: 180.66 };
const TURN = 1; // from looking south, towards the east: down the main street

const KIOSK = { width: 5.2, depth: 3.2 };
const ISLAND = { out: 3.3, width: 4.4, depth: 0.74 }; // the kerb with the pumps
const POSTS = [-1.95, 1.95]; // of the roof, on the island
const AIR = [3, -0.6]; // the column with air and water, beside the kiosk
const SIGN = [3.2, -1.9]; // the tall sign; it can be read above the roof
const LANE = 2.8; // metres wide
const ROUND = 3.6;
const WAY_IN = [
  [-4.4, -3.2],
  [-5, -1.6],
  [-4.9, -0.1],
  [-4, 1.1],
  [-2.7, 1.5],
];
const WAY_OUT = [
  [2.7, 1.5],
  [4, 1.1],
  [4.8, 0.1],
  [5, -1.5],
  [4.4, -3],
];
// The road round the station, in [x, z]: from the main street and back to it.
const WAY_ROUND = [
  [29, 183.6],
  [25, 182.2],
  [21, 178.3],
  [17.8, 175.8],
  [14, 175.3],
  [10.8, 176.5],
  [9.5, 180],
  [10.6, 183.8],
  [13.6, 186.2],
];
const APRON = { half: 3.2, back: 0.15, front: 6.6 }; // the tar around the pumps
// Small ones on posts beside the lanes, and how far they are turned.
const LANE_SIGNS = {
  in: { place: [-3.3, -1.9], turn: -2.88 },
  out: { place: [3.2, 3.1], turn: -2 },
};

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
const round = softCurve(WAY_ROUND, 1.5);
const middleOfApron = (APRON.back + APRON.front) / 2;

/** The tar here came later than the first replays, see "isLater" in surfaces.js. */
const forecourt = [
  { path: round, wide: ROUND },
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
  round,
  /** What stops a car, as boxes like those in obstacles.js. */
  solids: [
    solid([0, -KIOSK.depth / 2], KIOSK.width, KIOSK.depth),
    solid([0, ISLAND.out], ISLAND.width, ISLAND.depth),
    solid(AIR, 0.36, 0.36),
    solid(SIGN, 0.24, 0.24),
    solid(LANE_SIGNS.in.place, 0.1, 0.1),
    solid(LANE_SIGNS.out.place, 0.1, 0.1),
  ],
};

/**
 * For replays of drives from before the station stood here. People and drivers went round a flower
 * bed then, a little differently. Call it before the crash library and the traffic are started.
 */
function bringBackFlowerBed(city) {
  const kiosk = city.obstacles.find(({ kind }) => kind === 'kiosk');
  Object.assign(kiosk, { x: 14.6, z: 180.8, hx: 1.6, hz: 1.6, a: 0 });
}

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
      stop([0.48, ISLAND.out + 0.86], TO_STATION, 'wipe', 9),
      stop([1.7, 4.1], OUTWARDS, 'look', 11),
      stop([0.44, ISLAND.out - 0.86], OUTWARDS, 'wipe', 8),
      stop([-1.02, ISLAND.out - 0.86], OUTWARDS, 'wipe', 7),
      stop([0.3, 0.62], TO_STATION, 'talk', 10),
    ],
  },
  {
    // sweeps in front of the station
    look: OVERALLS + 1,
    cap: true,
    tool: 'broom',
    stops: [
      stop([-2.2, 1.9], TO_STATION - 0.8, 'sweep', 12),
      stop([-2.1, 0.6], OUTWARDS, 'rest', 9),
      stop([-1.2, 1.6], OUTWARDS - 0.6, 'sweep', 10),
      stop([1.6, 1.3], OUTWARDS + 0.5, 'sweep', 11),
      stop([2.4, 2], OUTWARDS + 0.6, 'rest', 6),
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
  bringBackFlowerBed,
  forecourt,
  gasStation,
  placeAtStation,
  stationWorkers,
};
