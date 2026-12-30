// What covers the streets: tar, gravel, and the long island at the market.

import { beside, lengthOf, partOf, softCurve } from './curves.js';
import { EAST } from './directions.js';
import { forecourt } from './gas-station.js';
import { bow, island, path, placeOn, ways } from './street-plan.js';

// The main street in one piece, from one end of the map to the other: round the tree on the
// western square and past the stalls on the market.
const mainStreet = [
  ...partOf(path.ponente, 14, 999).reverse(),
  ...softCurve(
    [
      [-4, 185.9],
      [5, 186.9],
      [14, 187.3],
      [22, 185.6],
    ],
    3,
  ),
  ...partOf(path.corso, 16, lengthOf(path.corso) - 3),
  ...partOf(bow, 2, lengthOf(bow) - 1),
  ...partOf(path.est, 2, 999),
  ...partOf(path.levante, 1, 999),
];

/** "even" is the part of it that is flatter than the rest of the town. */
const tar = {
  type: 'asphalt',
  path: mainStreet,
  even: partOf(path.corso, 13, lengthOf(path.corso) - 3),
  wide: ways.corso.wide - 2.8,
};

// Where the stones are gone and nobody puts them back: the way, how far along it, metres to the
// right of its middle, half the width and half the length.
const BARE_GROUND = [
  ['ponente', 0.4, 0, 5.4, 5.6],
  ['officine', 0.16, 1.2, 2.2, 1.5],
  ['officine', 0.34, -1.7, 1.5, 2.4],
  ['officine', 0.56, 0.6, 2.4, 1.7],
  ['officine', 0.8, -1.4, 1.8, 2.3],
  ['scalo', 0.27, -1.5, 2.6, 1.5],
  ['scalo', 0.47, 1.2, 1.7, 1.4],
  ['scalo', 0.72, -1, 2.4, 1.8],
  ['cardatori', 0.3, 1.4, 1.9, 1.3],
  ['cardatori', 0.7, -1.3, 2.3, 1.4],
  ['fabbri', 0.74, 1.2, 1.4, 2.4],
  ['porta', 0.2, -1.3, 1.5, 2.3],
  ['corda', 0.5, 0.3, 1.5, 1.2],
  ['orti', 0.35, 0.2, 1.1, 1.9],
  ['orti', 0.7, -0.2, 1.4, 1.2],
  ['fieno', 0.55, 0.2, 1.1, 2.1],
  ['tintori', 0.8, 1.2, 2, 1.3],
  ['gatti', 0.62, 0, 1.8, 1],
];

const underTheBalcony = placeOn('casa', 0.62, 1.6);

/** Rectangles have x0 to z1, ellipses a middle and the radii r. The rest of the town is cobbles. */
const surfaces = [
  tar,
  ...forecourt,
  { type: 'gravel', x0: 90, x1: 133.6, z0: 246.4, z1: 268 },
  { type: 'gravel', x: 114.4, z: 88.4, r: [2.6, 3.4] },
  { type: 'gravel', x: underTheBalcony.x, z: underTheBalcony.z, r: [1.7, 3.4] },
  ...BARE_GROUND.map(([way, part, offset, ...r]) => {
    const { x, z } = placeOn(way, part, offset);
    return { type: 'gravel', x, z, r, ragged: true };
  }),
];

const ISLAND_HALF_WIDTH = 1.55;
const END_POINTS = 5; // that make each end of the island round

// The island as two strips, one for each side (-1 or 1), round at both ends.
function islandStrip(side) {
  const heading = (from, to) => Math.atan2(to[0] - from[0], -(to[1] - from[1]));
  const first = island[0];
  const last = island.at(-1);
  const outAtStart = heading(first, island[1]) + side * EAST;
  const outAtEnd = heading(island.at(-2), last) + side * EAST;
  const around = ([x, z], direction) => [
    x + Math.sin(direction) * ISLAND_HALF_WIDTH,
    z - Math.cos(direction) * ISLAND_HALF_WIDTH,
  ];
  const start = Array.from({ length: END_POINTS }, (_, i) =>
    around(first, outAtStart + side * (1 - i / END_POINTS) * EAST),
  );
  const end = Array.from({ length: END_POINTS }, (_, i) =>
    around(last, outAtEnd - ((side * (i + 1)) / END_POINTS) * EAST),
  );
  return {
    island: true,
    height: 0.13,
    kerb: [...start, ...beside(island, ISLAND_HALF_WIDTH * side), ...end],
    wall: [...Array(END_POINTS).fill(first), ...island, ...Array(END_POINTS).fill(last)],
  };
}

const islandWalks = [-1, 1].map(islandStrip);

const crossing = (way, part, hx) => {
  const { x, z, heading } = placeOn(way, part);
  return { x, z, a: heading, hx, hz: 1.2 };
};

/**
 * Where people like to cross. What is painted there is in road-markings.js. Moving one sends people
 * other ways, and replays in the top 10 would no longer fit.
 */
const zebras = [
  { x: 127, z: 180.9, a: 0, hx: 3.9, hz: 0.8 },
  crossing('corso', 0.235, 3.6),
  crossing('corso', 0.69, 3.6),
  crossing('corso', 0.875, 3.6),
  crossing('stazione', 0.08, 3),
];

export { islandWalks, surfaces, tar, zebras };
