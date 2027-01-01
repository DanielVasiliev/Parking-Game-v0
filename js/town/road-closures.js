// The main street is closed at both ends. In the west it is being dug up; in the east a bus on its
// way into town and a car ran into each other.

import { lengthOf } from './curves.js';
import { SOUTH } from './directions.js';
import { path, placeOn } from './street-plan.js';

// A place on the way out of town: "along" metres out, "right" of the middle of the street.
function outOfTown(way, along, right = 0, turn = 0) {
  const { x, z, heading } = placeOn(way, along / lengthOf(path[way]), right);
  return { x: +x.toFixed(2), z: +z.toFixed(2), heading: heading + turn };
}

// In the west the tram comes through the middle of the works. "before" is where a thing stood until it
// did, see town-before-tramway.js.
const ponente = (...now) => ({
  ...outOfTown('ponente', ...now),
  before: (...then) => ({ ...outOfTown('ponente', ...now), before: outOfTown('ponente', ...then) }),
});

/** What closes the street: too heavy to move. scenery/road-closures.js builds it. */
const closures = [
  { type: 'roller', ...ponente(24, -2.15, 0.06).before(23.5, -2, 1.2) },
  { type: 'pipes', ...ponente(22.4, 4.05, 0.05).before(22.4, 2.4, 0.12) },
  { type: 'heap', size: 1.5, ...outOfTown('ponente', 23.4, 4.6, 0.6) },
  { type: 'heap', size: 1.25, ...outOfTown('ponente', 22, -4.7, 2) },
  { type: 'heap', size: 1.9, ...ponente(29.9, -2.6, 1.57).before(28.5, 0.6, 1) },
  { type: 'tools', ...outOfTown('ponente', 19.6, 3.9) },
  {
    type: 'bus',
    ...outOfTown('levante', 17.5, 0, SOUTH + 1.02),
    dents: [
      [0.55, 0.3, 0.32],
      [0.55, 1.05, 0.3],
      [0.95, 0.7, 0.3],
      [0.95, 1.3, 0.2],
      [0.7, -0.05, 0.2],
    ].map(([y, z, deep]) => ({ p: [-1.24, y, z], d: [1, 0, 0], deep })),
  },
  { type: 'wreck', car: 'saloon66', paint: '#c9c2b0', ...outOfTown('levante', 14.35, 1.35, -0.2) },
  { type: 'mess', ...outOfTown('levante', 15, 2.9) },
];

/** What stands before it, light enough to be knocked over. */
const closureThings = [
  // [where it stood before the tram came: right, turn, lamp, and where it is now]. Two are turned
  // aside like gates.
  ...[
    [-4.1, 0.06, true, [17, -4.1, 0.06]],
    [-2.75, -0.05, false, [17, -2.75, -0.05]],
    [-1.4, 0.04, false, [17, -1.4, 0.04]],
    [-0.05, -0.03, true, [17.9, -0.8, 1.5]],
    [1.3, 0.05, false, [17.9, 2.85, 1.66]],
    [2.65, -0.04, false, [17, 3.4, -0.04]],
    [4, 0.03, true, [17, 4.65, 0.03]],
  ].map(([right, turn, lamp, now]) => ({
    type: 'barrier',
    ...ponente(...now).before(17, right, turn),
    ...(lamp ? { lamp } : {}),
  })),
  { type: 'warning', ...outOfTown('ponente', 12.6, 3.2, SOUTH) },
  { type: 'stones', ...outOfTown('ponente', 20.4, -3.6) },
  { type: 'barrow', ...ponente(18.9, -2.4, 2).before(19.4, 0.4, 2) },
];

function bystander(way, along, right, look, act, turn, options) {
  const { x, z, heading } = outOfTown(way, along, right, turn);
  return { x, z, face: heading, look, act, ...options };
}

/** Who works there or has a look. */
const closurePeople = [
  bystander('ponente', 27.4, -2.3, 3, 'dig', SOUTH + 0.4, { day: true }),
  bystander('ponente', 21, -1.6, 8, 'lean', SOUTH - 0.3, { day: true }),
  bystander('levante', 10.4, -0.6, 5, 'talk', 1.35),
  bystander('levante', 10.7, 0.7, 1, 'talk', -1.45),
  bystander('levante', 8.6, -3.9, 7, 'look', 0.5),
  bystander('levante', 8.3, -3.1, 4, 'listen', 0.35),
  bystander('levante', 9.4, 4.9, 2, 'listen', 0.1),
];

/** The two who work in the west, where they were before the tram came through. */
const workersBefore = [
  bystander('ponente', 25.8, 2.4, 3, 'dig', SOUTH + 0.4, { day: true }),
  bystander('ponente', 20.4, -1, 8, 'lean', SOUTH - 0.3, { day: true }),
];

/**
 * Between the roller and the pipes the paving is gone: the rails lie on bare sleepers in a bed of earth.
 * The tram gets across, a car doesn't. "along" is from where to where, "right" where its middle is.
 */
const trackBed = { way: 'ponente', along: [20.4, 30.4], right: 1, halfWidth: 1.45 };
const trackBedSolid = (() => {
  const [from, to] = trackBed.along;
  const { heading, x, z } = outOfTown('ponente', (from + to) / 2, trackBed.right);
  return { x, z, hx: trackBed.halfWidth, hz: (to - from) / 2, a: heading };
})();

export { closurePeople, closureThings, closures, trackBed, trackBedSolid, workersBefore };
