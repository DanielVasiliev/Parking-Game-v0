// node test/trees.js : the cypresses and pines behind the houses stand where nobody can come, and
// every tree on a square is of a kind that js/scenery/trees/ can grow.

import { WEATHER } from '../js/driving/cars.js';
import { groups } from '../js/town/background-trees.js';
import { SCENARIOS, makeCity } from '../js/town/city.js';

const KINDS = ['plane', 'oak', 'pine', 'cypress'];
const TRUNK = 0.5; // metres to keep free round the middle of one
const WIDEST_GROUP = 25; // metres; a wider one would be drawn too often

let failures = 0;

function check(passed, text) {
  if (!passed) {
    failures++;
  }

  console.log(`${passed ? 'ok  ' : 'FAIL'} ${text}`);
}

const city = makeCity(SCENARIOS[0].city, WEATHER.clear);
const behind = groups.flat();

const inTheStreet = behind.filter(({ x, z }) =>
  [
    [0, 0],
    [TRUNK, 0],
    [-TRUNK, 0],
    [0, TRUNK],
    [0, -TRUNK],
  ].some(([east, south]) => !city.inside(x + east, z + south)),
);
check(
  inTheStreet.length === 0,
  `${behind.length} trees behind the houses, none in a street ${JSON.stringify(inTheStreet)}`,
);

const widths = groups.map((trees) =>
  Math.max(...trees.map(({ x, z }) => Math.hypot(x - trees[0].x, z - trees[0].z))),
);
check(Math.max(...widths) < WIDEST_GROUP, 'the trees of a group stand near each other');

const onSquares = city.def.props.filter(({ type }) => type === 'tree' || type === 'bed');
const unknown = onSquares.filter(({ kind }) => !KINDS.includes(kind));
check(unknown.length === 0, `${onSquares.length} trees on the squares, all of a known kind`);
check(
  onSquares.every((prop) => city.obstacles.some((obstacle) => obstacle.prop === prop)),
  'and a car cannot drive through any of them',
);

process.exit(failures ? 1 : 0);
