// Is a place on a sidewalk? The quick way to tell has to give the same answer as the plain one.
// Use: node test/inside.js

import { dice } from '../js/numbers.js';
import { insideTest, isInside } from '../js/town/curves.js';
import { boxAround } from '../js/town/place-grid.js';
import { Town } from '../js/town/town.js';

const TRIES = 4000; // places for each sidewalk
const AROUND = 3; // metres beside it
const random = dice(1960);
let places = 0;
let onThem = 0;
let different = 0;
for (const { kerb, wall } of Town.walks) {
  const shape = [...wall, ...kerb.toReversed()];
  const isOn = insideTest(shape);
  const { maxX, maxZ, minX, minZ } = boxAround(shape);
  const between = (from, to) => from - AROUND + random() * (to - from + 2 * AROUND);
  const tries = Array.from({ length: TRIES }, () => [between(minX, maxX), between(minZ, maxZ)]);
  for (const [x, z] of [...shape, ...tries]) {
    const expected = isInside(shape, x, z);
    places++;
    onThem += expected ? 1 : 0;
    different += isOn(x, z) === expected ? 0 : 1;
  }
}

const isFine = onThem > 1000 && different === 0;
console.log(
  `${isFine ? 'ok  ' : 'FAIL'} ${places} places, ${onThem} on a sidewalk, ${different} different answers`,
);
process.exit(isFine ? 0 : 1);
