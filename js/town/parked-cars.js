import { EAST, SOUTH } from './directions.js';
import { placeOn } from './street-plan.js';

const parkedCar = (x, z, heading, type, paint) => ({ x, z, heading, type, paint });

const parked = [
  parkedCar(252, 81.5, 1.274, 'city65', '#e8dcb8'),
  parkedCar(249.4, 67, 2.88, 'city65', '#262d33'),
  parkedCar(167.2, 129.3, 2.41, 'city65', '#a63e33'),
  parkedCar(170.2, 132.7, 2.43, 'saloon66', '#c9c2b0'), // the first four get tickets
  ...[
    [0.1, 'city65', '#e8e4d6'],
    [0.14, 'city65', '#8c9a7c'],
    [0.42, 'saloon66', '#7e8f96'],
    [0.8, 'city65', '#c98f4e'],
    [0.86, 'city65', '#4d6076'],
  ].map(([part, type, paint]) => {
    const { x, z, heading } = placeOn('sarti', part, 3.2);
    return parkedCar(x, z, heading, type, paint);
  }),
  parkedCar(119.4, 82, SOUTH + 0.1, 'saloon66', '#8a8f7c'),
  parkedCar(94.4, 254, 0.1, 'saloon66', '#8d857a'),
  parkedCar(108, 258.6, SOUTH - 0.12, 'city65', '#a59b8a'),
  parkedCar(127, 257.6, 0.3, 'city65', '#7a5a4c'),
  parkedCar(116, 251, EAST + 0.05, 'saloon66', '#4e5f73'),
  parkedCar(313.2, 213.2, EAST, 'city65', '#8c9a7c'),
  parkedCar(319.6, 207.6, 0.02, 'saloon66', '#c9c2b0'),
  parkedCar(279.6, 160.4, EAST - 0.2, 'city65', '#a63e33'),
  parkedCar(297.2, 303.8, 0, 'saloon66', '#35473d'),
  parkedCar(300.4, 303.9, 0.04, 'city65', '#cfc4a6'),
  parkedCar(5.6, 176.2, 0.1, 'city65', '#5f7a86'),
  parkedCar(95.6, 164.6, 0.03, 'saloon66', '#7d8a74'),
  parkedCar(95.8, 169.6, -0.02, 'city65', '#b7a98a'),
  { ...parkedCar(163.6, 188.6, 0.04, 'saloon66', '#4f5a45'), isPolice: true },
];

export { parked };
