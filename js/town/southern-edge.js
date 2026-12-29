// The outer side of the southern streets. Nobody planned what stands there: shacks with yards
// between them, and a tavern, a grocer and a fry shop that serve the people of these streets.

import { howFarAlong, lengthOf, partOf } from './curves.js';
import { shops } from './house-blocks.js';
import { dents, path, ways } from './street-plan.js';
import { table } from './tables.js';
import { walkAlong } from './town-people.js';

const MIDDLE = [180, 170]; // of the town
// The streets along the edge, and which part of them (0 to 1).
const EDGE = [
  ['officine', 0, 1],
  ['scalo', 0.1, 1],
  ['porta', 0, 0.62],
];

/** Is this place among the shacks? */
const isAtEdge = (x, z) =>
  x < 283 &&
  EDGE.some(([way, from, to]) => {
    const line = path[way];
    const along = howFarAlong(line, [x, z]);
    const length = lengthOf(line);
    const [streetX, streetZ] = partOf(line, along, along + 0.01)[0];
    return (
      along > from * length &&
      along < to * length &&
      Math.hypot(x - streetX, z - streetZ) < ways[way].wide / 2 + 14 &&
      Math.hypot(x - MIDDLE[0], z - MIDDLE[1]) >
        Math.hypot(streetX - MIDDLE[0], streetZ - MIDDLE[1]) + 1
    );
  });

/**
 * Taller houses behind the shacks, see js/scenery/houses/tenements.js. "side" is the side of the line
 * that looks away from the town.
 */
const backs = EDGE.map(([way, from, to]) => {
  const line = path[way];
  const length = lengthOf(line);
  const [[x, z], [nextX, nextZ]] = partOf(line, length / 2, length / 2 + 1);
  const isTownOnTheLeft = (nextZ - z) * (MIDDLE[0] - x) - (nextX - x) * (MIDDLE[1] - z) > 0;
  return { line, wide: ways[way].wide, from, to, side: isTownOnTheLeft ? 1 : -1 };
});

// In the yards between the shacks: washing, a tub, things kept for later.
function thingsInYard(yard, number) {
  const corners = yard.shape;
  const onSide = (from, to, part) => [
    corners[from][0] + (corners[to][0] - corners[from][0]) * part,
    corners[from][1] + (corners[to][1] - corners[from][1]) * part,
  ];
  // "inwards" metres from a point of the outline towards the middle
  const put = (type, [x, z], inwards, options = {}) => {
    const [dx, dz] = [yard.mid[0] - x, yard.mid[1] - z];
    const distance = Math.hypot(dx, dz);
    return {
      type,
      x: x + (dx / distance) * inwards,
      z: z + (dz / distance) * inwards,
      heading: Math.atan2(yard.u[0], -yard.u[1]),
      ...options,
    };
  };

  const isOdd = number % 2 === 1;
  const things = [
    { type: 'line', a: onSide(3, 4, 0.35), b: onSide(5, 6, 0.6), high: 2.35 },
    put('drum', corners[4], 0.75, isOdd ? { paint: '#50606a' } : {}),
    put('basin', corners[5], 0.55),
    isOdd
      ? put('tyres', corners[6], 0.9, { n: 2 })
      : put('crate', corners[6], 0.9, { fill: '#6a665e' }),
  ];
  if (number % 3 === 0) {
    things.push(put('cat', onSide(4, 5, 0.5), 0.7));
  }

  if (number % 3 === 1) {
    things.push(put('bicycle', onSide(4, 5, 0.55), 0.5, { paint: '#54443a' }));
  }

  return things;
}

// Gives places in front of a shop: metres along its front, to the left from outside being below
// 0, and metres out from it.
function inFrontOf(kind, way) {
  const shop = shops.find((other) => other.kind === kind);
  const line = path[way];
  const along = howFarAlong(line, [shop.x, shop.z]);
  const [x, z] = partOf(line, along, along + 0.5)[0];
  const distance = Math.hypot(x - shop.x, z - shop.z);
  const out = [(x - shop.x) / distance, (z - shop.z) / distance];
  return (sideways, outwards) => ({
    x: +(shop.x + out[1] * sideways + out[0] * outwards).toFixed(2),
    z: +(shop.z - out[0] * sideways + out[1] * outwards).toFixed(2),
  });
}

const beforeTavern = inFrontOf('osteria', 'scalo');
const beforeGrocer = inFrontOf('spaccio', 'officine');
const beforeFryShop = inFrontOf('friggitoria', 'officine');
const tavernTable = table(...Object.values(beforeTavern(-2.9, 1.25)), [
  [-1.3, 9],
  [1.9, 5],
]);

const edgeThings = [
  ...dents.filter((dent) => dent.kind === 'yard').flatMap(thingsInYard),
  ...tavernTable.props.map((thing) => ({ ...thing, local: true })),
  { type: 'crate', ...beforeGrocer(-2.6, 0.45), heading: 0, fill: '#b8863c' },
  { type: 'crate', ...beforeGrocer(-3.2, 0.45), heading: 0.2, fill: '#6f8a45' },
  { type: 'bin', ...beforeFryShop(-2.7, 0.4), heading: 0 },
];

const atDoor = beforeFryShop(0, 0);
const outside = beforeFryShop(0, 1);

/** People of these streets. They keep to them, and their dice are their own. */
const edgePeople = [
  ...tavernTable.people,
  {
    ...beforeFryShop(-1.1, 1.15),
    face: Math.atan2(atDoor.x - outside.x, outside.z - atDoor.z),
    look: 3,
  },
  { path: walkAlong('officine', 0.3, 0.16, -2.6), look: 7 },
  { path: walkAlong('officine', 0.56, 0.72, -2.6), look: 2 },
  { path: walkAlong('scalo', 0.5, 0.34, -2.7), look: 4 },
  { path: walkAlong('scalo', 0.2, 0.4, 2.7), look: 1 },
];

export { backs, edgePeople, edgeThings, isAtEdge };
