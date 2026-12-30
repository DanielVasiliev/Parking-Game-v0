// The two crossings with traffic lights that came later than the one at the start: at the eastern
// end of the main street, and where Via dei Sarti meets the lane of the dyers in the south. Neither
// is on the way of a job, so that the times in the top 10 stay fair. What they show, and when, is in
// js/traffic/town-lights.js.
//
// "isMain" is said of the busier of the two streets. Of each crossing:
//   middle    [x, z]
//   headStart seconds, so that the crossings don't all change at once
//   stops     where they wait for red, and the heading of who waits there; "across" is how many
//             metres further on the crossing is behind them; "lane" is for the line on the road: its
//             exact heading, its width, and how far right of the drivers its middle lies
//   signals   posts with a head for each street, each looking at those who wait; "signsFrom" is how
//             high a direction sign beside it hangs, in metres, if not as high as usual

import { EAST } from './directions.js';

const SOUTH = Math.PI;

const crossings = [
  {
    middle: [348, 175],
    headStart: 6,
    stops: [
      {
        x: 338.4,
        z: 179.1,
        heading: EAST,
        isMain: true,
        across: 14,
        lane: { heading: 1.355, width: 3.5, right: 0.05 },
      },
      {
        x: 344.9,
        z: 164.6,
        heading: SOUTH,
        across: 17,
        lane: { heading: 2.86, width: 3, right: 0.05 },
      },
    ],
    signals: [
      {
        x: 352.45,
        z: 179.55,
        heads: [{ facing: [-0.12, 1] }, { facing: [-1, 0.12], isCross: true }],
      },
      {
        x: 343.45,
        z: 170.95,
        heads: [{ facing: [0.25, -1] }, { facing: [1, -0.05], isCross: true }],
      },
    ],
  },
  {
    middle: [149, 240],
    headStart: 19,
    stops: [
      {
        x: 154.2,
        z: 249.6,
        heading: 0,
        isMain: true,
        across: 14,
        lane: { heading: -0.19, width: 3, right: -0.15 },
      },
      {
        x: 159.9,
        z: 242.9,
        heading: -EAST,
        across: 13,
        lane: { heading: -1.19, width: 2.9, right: 0.05 },
      },
      {
        x: 140.4,
        z: 243.4,
        heading: EAST,
        across: 13,
        lane: { heading: 1.365, width: 3.1, right: 0.05 },
      },
    ],
    signals: [
      {
        x: 156.4,
        z: 246.9,
        signsFrom: 3.22, // the house juts out above
        heads: [{ facing: [0.2, 1], isCross: true }, { facing: [-1, 0.1] }],
      },
      {
        x: 141.15,
        z: 236.55,
        heads: [{ facing: [-0.45, -1], isCross: true }, { facing: [1, 0.4] }],
      },
    ],
  },
];

/** All of these with the number of their crossing, from 1. The one at the start has none. */
const listOf = (part) =>
  crossings.flatMap((crossing, i) => crossing[part].map((one) => ({ ...one, crossing: i + 1 })));

const laterStops = listOf('stops');
const laterSignals = listOf('signals').map((signal) => ({ ...signal, isLater: true }));

export { crossings, laterSignals, laterStops };
