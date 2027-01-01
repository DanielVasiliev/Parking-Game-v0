// What a car can run into, as boxes seen from above: { x, z } the middle, hx and hz half the size,
// a the heading, kind, and mass for the things that give way.

import { CARS } from '../driving/cars.js';
import { wallObstacles } from './walls.js';

// Things without a mass stand like a wall.
const MASS = {
  stall: 95,
  scooter: 170, // as much as one with a rider: both kinds take a hit the same way
  pot: 22,
  table: 14,
  chair: 5,
  crate: 11,
  board: 7,
  bicycle: 15,
  bench: 38,
  bin: 9,
  barrier: 13,
  warning: 8,
  barrow: 32,
  tyres: 28,
  drum: 35,
  cart: 60,
};
// Half the width and half the length.
const HALF_SIZE = {
  scooter: [0.33, 0.88],
  pot: [0.24, 0.24],
  table: [0.42, 0.42],
  fountain: [1.25, 1.25],
  bollard: [0.14, 0.14],
  chair: [0.2, 0.2],
  crate: [0.3, 0.22],
  board: [0.28, 0.2],
  bicycle: [0.16, 0.85],
  bench: [0.75, 0.22],
  bin: [0.2, 0.2],
  basin: [0.2, 0.2],
  pole: [0.09, 0.09],
  tree: [0.3, 0.3],
  bed: [1.6, 1.6],
  barrier: [0.62, 0.17],
  warning: [0.26, 0.16],
  barrow: [0.3, 0.62],
  sand: [0.78, 0.68],
  stones: [0.45, 0.4],
  stall: [1.25, 0.62],
  tyres: [0.34, 0.34],
  drum: [0.3, 0.3],
  timber: [0.45, 1.3],
  cart: [0.55, 0.95],
  pump: [0.27, 0.22],
};
// What closes the main street, see js/scenery/road-closures.js.
const CLOSURE_HALF_SIZE = {
  bus: [1.22, 4.3],
  wreck: [0.8, 2.1],
  roller: [1.02, 2.15],
  pipes: [1.27, 1.1],
  heap: [0.8, 0.68],
  tools: [0.27, 0.27],
};
const STALL_STANDS_BELOW = 0.9; // m/s; a slower car doesn't move a market stall

function parkedCar(place) {
  const car = CARS[place.type];
  return {
    x: place.x,
    z: place.z,
    hx: car.width / 2,
    hz: car.length / 2,
    a: place.heading,
    kind: 'car',
    parked: place,
    body: {
      m: car.mass,
      I: (car.mass * (car.length ** 2 + car.width ** 2)) / 12,
      vx: 0,
      vz: 0,
      w: 0,
      awake: false,
    },
  };
}

function streetThing(thing) {
  const [hx, hz] = HALF_SIZE[thing.type];
  return {
    x: thing.x,
    z: thing.z,
    hx,
    hz,
    a: thing.heading || 0,
    kind: thing.type,
    mass: MASS[thing.type],
    prop: thing.sameAs ?? thing,
    ...(thing.type === 'stall' ? { firm: STALL_STANDS_BELOW } : {}),
  };
}

function closure(thing) {
  const [halfWidth, halfLength] = CLOSURE_HALF_SIZE[thing.type];
  const scale = thing.size || 1;
  return {
    x: thing.x,
    z: thing.z,
    hx: halfWidth * scale,
    hz: halfLength * scale,
    a: thing.heading,
    kind: thing.type,
  };
}

const scaffold = (site) => ({
  x: site.x + site.n[0] * 0.75,
  z: site.z + site.n[1] * 0.75,
  hx: 0.72,
  hz: site.w / 2 + 0.1,
  a: Math.atan2(site.u[0], -site.u[1]),
  kind: 'scaffold',
});

/**
 * Something that came later than the first replays. It counts as a piece of wall: that stops a car,
 * and nobody in town changes their way for it. "isLater" keeps it out of the crash library, where
 * one more thing changes how all others tumble. So older replays still fit.
 */
const laterThing = (box) => ({ ...box, kind: 'wall', isLater: true });

const laterPost = ({ crossing, x, z }) =>
  laterThing({ x, z, crossing, hx: HALF_SIZE.pole[0], hz: HALF_SIZE.pole[1], a: 0 });

function listObstacles(town, walls, sites) {
  const has = (sizes) => (thing) => thing.type in sizes;
  return [
    ...walls.flatMap(wallObstacles),
    ...town.parked.map(parkedCar),
    ...town.props.filter(has(HALF_SIZE)).map(streetThing),
    ...(town.shut || []).filter(has(CLOSURE_HALF_SIZE)).map(closure),
    ...sites.map(scaffold),
    ...(town.signals || []).filter(({ isLater }) => isLater).map(laterPost),
    ...(town.gasStation?.solids || []).map(laterThing),
    ...(town.poles || []).map(laterThing),
    ...(town.tramLoop?.solids || []).map(laterThing),
    ...(town.trackBed ? [laterThing(town.trackBed.solid)] : []),
    ...(town.liftTruck ? [laterThing(town.liftTruck.solid)] : []),
  ];
}

export { HALF_SIZE, listObstacles, parkedCar };
