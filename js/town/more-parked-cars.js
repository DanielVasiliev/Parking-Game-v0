// Cars that were parked in the streets later than those in parked-cars.js, so replays of older
// drives are without them. In some of them somebody sits at the wheel and waits: "sits" says how
// they look. Every place leaves the traffic, the doors and both scored routes free, see
// test/comings-by-car.js.

import { parkedCar as obstacleOf } from './obstacles.js';

const car = (x, z, heading, type, paint, sits = null) => ({ x, z, heading, type, paint, sits });

const moreParked = [
  car(39.4, 80.1, 0.91, 'city65', '#8f9b86'),
  car(9.7, 135.7, 0.192, 'city65', '#cbbf9f', 7),
  car(44.3, 134.3, -0.793, 'city65', '#73564a'),
  car(83.9, 222, 0.45, 'city65', '#5d7280'),
  car(107.2, 244.3, -1.478, 'city65', '#b7b09a', 2),
  car(187.6, 69.9, 0.369, 'city65', '#9c4136', 1),
  car(229.9, 53.8, -0.296, 'city65', '#d9d2bd', 5),
  car(255.5, 28.6, 1.513, 'saloon66', '#55635a'),
  car(285.1, 39.2, 2.029, 'city65', '#c08f55'),
  car(316.4, 85.4, -2.755, 'city65', '#7f8d92'),
  car(238.1, 147.2, 3.029, 'city65', '#e4dcc4'),
  car(220.3, 117, 1.345, 'city65', '#4c5f72', 6),
  car(293, 109.9, -1.855, 'city65', '#8a9a78'),
  car(352, 243.6, -0.038, 'city65', '#cfc6ac', 4),
];

/** Puts them into the town. Call it before the traffic is made. */
function addMoreParkedCars(city) {
  city.moreParked = moreParked.map(obstacleOf);
  city.obstacles.push(...city.moreParked);
}

export { addMoreParkedCars, moreParked };
