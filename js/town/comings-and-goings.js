// Cars that come and go: each drives its round through the town, parks beside a house, its driver
// goes in at a door, comes out again after a while, gets in and drives to the next place. No
// graphics here: js/traffic/visitor-car.js drives them, js/picture/cars/visitor-car.js draws them.
//
// Every place leaves the traffic, the doors and both scored routes free, see test/comings-by-car.js.

import { howFarAlong } from './curves.js';
import { lines, stopsOn } from './driving-lines.js';
import { withBays } from './mail-rounds.js';

/** Where a car parks, [x, z] of its middle, and the house door that its driver goes in at. */
const stop = (car, door) => ({ car, door });

// At the start of a drive a car either stands at its first place, and its driver comes out of the
// house after "wait" seconds, or it is on its way there, "ahead" metres before it.
const ROUNDS = [
  {
    name: 'visit-centre',
    way: lines.centro,
    car: ['city65', '#c8d0c0'],
    look: 4,
    wait: 2, // the player at the red light sees it drive off
    stops: [
      stop([122, 171.2], [123.2, 169.2]),
      stop([38.6, 184.2], [34.1, 181.9]),
      stop([96.8, 184.1], [94.5, 186.2]),
    ],
  },
  {
    name: 'visit-hill',
    way: lines.colle,
    car: ['saloon66', '#6d7a82'],
    look: 1,
    ahead: 30,
    stops: [
      stop([115.9, 180], [120.4, 181.4]),
      stop([84.2, 68.6], [82.7, 63.7]),
      stop([81.2, 188.4], [76.7, 192.2]),
    ],
  },
  {
    name: 'visit-market',
    way: lines.mercato,
    car: ['city65', '#b5533f'],
    look: 8,
    ahead: 45,
    stops: [
      stop([146.6, 180.6], [142, 181]),
      stop([244.1, 174.7], [241.4, 175.4]),
      stop([156.3, 276.2], [156.4, 279.9]),
      stop([136.6, 208.6], [136.4, 205.5]),
    ],
  },
  {
    name: 'visit-east',
    way: lines.giro,
    car: ['city65', '#e6dfca'],
    look: 6,
    wait: 24,
    stops: [
      stop([336.4, 147.6], [334.4, 145.8]),
      stop([338.9, 203.1], [338.6, 199.6]),
      stop([305.2, 244.1], [307.4, 240.6]),
    ],
  },
  {
    name: 'visit-workshops',
    way: lines.officine,
    car: ['saloon66', '#8c6a4f'],
    look: 0,
    ahead: 60,
    stops: [stop([97.4, 248.6], [90.9, 249.1]), stop([122, 249], [132.3, 250.7])],
  },
  {
    name: 'visit-bridge',
    way: lines.ponte,
    car: ['city65', '#7c93a0'],
    look: 9,
    ahead: 80,
    stops: [
      stop([216.2, 170.8], [213.3, 170.7]),
      stop([192.3, 175.7], [188.5, 174.6]),
      stop([272.5, 206.5], [267.7, 207.5]),
    ],
  },
  {
    name: 'visit-west',
    way: lines.monte,
    car: ['city65', '#a39a5e'],
    look: 3,
    wait: 40,
    stops: [stop([8.2, 175.4], [4.8, 173.5]), stop([38, 192.6], [34.2, 192.8])],
  },
];

const visits = ROUNDS.map(({ ahead, car: [type, paint], look, name, stops, wait, way }) => {
  const line = withBays({ keepsOff: [], stops: stops.map(({ car }) => ({ van: car })), way });
  return {
    name,
    line,
    type,
    paint,
    look,
    wait,
    ahead,
    lights: stopsOn(line),
    stops: stops.map(({ car, door }) => ({ door, along: howFarAlong(line, car) })),
  };
});

export { visits };
