// node test/road-markings.js : what is painted on the roads makes sense: drivers stop at the stop
// lines, crossings lead from kerb to kerb or onto a square, lines end before side streets.

import { WEATHER } from '../js/driving/cars.js';
import { SCENARIOS, makeCity } from '../js/town/city.js';
import { howFarAlong, isInside, partOf } from '../js/town/curves.js';
import { STOP_LINES, lights } from '../js/town/driving-lines.js';
import { laterStops } from '../js/town/town-lights.js';
import { path, squares, ways } from '../js/town/street-plan.js';

const city = makeCity(SCENARIOS[0].city, WEATHER.clear);
const { markings } = city.def;
const ofKind = (...kinds) => markings.filter(({ kind }) => kinds.includes(kind));
const apart = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
let failures = 0;

function check(passed, text) {
  if (!passed) {
    failures++;
  }

  console.log((passed ? 'ok   ' : 'FAIL ') + text);
}

/** The four corners and the middle of a strip. */
function pointsOf({ heading, length, width, x, z }) {
  const at = (right, forward) => [
    x + right * Math.cos(heading) + forward * Math.sin(heading),
    z + right * Math.sin(heading) - forward * Math.cos(heading),
  ];
  const [w, l] = [width / 2, length / 2];
  return [at(-w, -l), at(w, -l), at(w, l), at(-w, l), [x, z]];
}

const outside = markings.filter((mark) =>
  pointsOf(mark).some(([x, z]) => city.inside(x, z) || city.walkAt(x, z)),
);
check(
  !outside.length,
  `all ${markings.length} strips lie on the road, not under houses or sidewalks`,
);
outside.slice(0, 9).forEach((mark) => console.log('      ', JSON.stringify(mark)));

const stops = ofKind('stop');
const real = Object.values(lights).flat();
check(
  stops.length === STOP_LINES.length + laterStops.length,
  `${stops.length} stop lines, one for each place to wait`,
);
for (const stop of stops) {
  const nearest = Math.min(...real.map(({ at: [x, z] }) => apart(stop, { x, z })));
  check(nearest < 1, `cars stop ${nearest.toFixed(2)} m from the middle of a stop line`);
}

const lines = ofKind('middle', 'solid');
const mouths = Object.entries(path)
  .filter(([way]) => !ways[way].foot)
  .flatMap(([way, line]) => [line[0], line.at(-1)].map(([x, z]) => ({ way, x, z })));
const main = ['corso', 'est', 'ponente', 'levante', 'sarti'];
const inMouth = lines.filter((line) =>
  mouths.some((mouth) => !main.includes(mouth.way) && apart(line, mouth) < 3),
);
check(!inMouth.length, `none of the ${lines.length} pieces of middle line runs through a junction`);

const stripes = ofKind('zebra').filter(({ coat }) => coat !== 'ghost');
const onZebra = lines.filter((line) => stripes.some((stripe) => apart(line, stripe) < 1.5));
check(!onZebra.length, 'no middle line runs over a zebra crossing');

// The first and the last stripe of a crossing: a little further on there has to be a sidewalk or a
// square, not a side street.
const isGoodEnd = ({ heading, x, z }) =>
  [-1, 1].some((side) => {
    const ends = [0.8, 1.2, 1.6, 2, 2.4].map((far) => [
      x + side * far * Math.cos(heading),
      z + side * far * Math.sin(heading),
    ]);
    return ends.some(
      ([x, z]) =>
        city.walkAt(x, z) || Object.values(squares).some((shape) => isInside(shape, x, z)),
    );
  });
const isEnd = (stripe) =>
  [-1, 1].some((side) => {
    const next = {
      x: stripe.x + side * Math.cos(stripe.heading),
      z: stripe.z + side * Math.sin(stripe.heading),
    };
    return !stripes.some((other) => apart(other, next) < 0.2);
  });
const ends = stripes.filter(isEnd);
const lost = ends.filter((end) => !isGoodEnd(end));
check(
  ends.length === 10 && !lost.length,
  `both ends of all ${ends.length / 2} clear crossings lead somewhere`,
);
lost.forEach((end) => console.log('      ', JSON.stringify(end)));

const coats = new Set(markings.map(({ coat }) => coat));
check(coats.size >= 5, `the paint is in ${coats.size} different states: ${[...coats].join(', ')}`);

const along = howFarAlong(path.corso, [180, 180]);
const [[x, z]] = partOf(path.corso, along, along + 1);
check(
  !lines.some((line) => apart(line, { x, z }) < 3),
  'the junction by the fountain street is clear',
);

console.log(failures ? `${failures} failed` : 'all good');
process.exit(failures ? 1 : 0);
