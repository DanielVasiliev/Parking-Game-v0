// Where the street is dug up at the road works the rails of the tram lie on bare wooden sleepers, in a
// bed of earth and stones. Cars can't get across it. Where: "trackBed" in js/town/road-closures.js.

import { Shapes, placeAt } from '../../picture/shapes.js';
import { beside, partOf } from '../../town/curves.js';
import { path } from '../../town/street-plan.js';
import { placeAlong } from '../../town/tram-line.js';
import { Line } from '../../traffic/line.js';

const T = THREE;
const APART = 0.72; // metres between two sleepers
const SLEEPER = { length: 2.35, width: 0.24, height: 0.07 };
const TOP = 0.031; // metres above the street, just under the top of the rails
const WOODS = ['#4b3a2b', '#56432f', '#413327', '#5d4a35'];

/** The middle of the bed, from its eastern end. */
const lineOfBed = ({ along, right, way }) => new Line(beside(partOf(path[way], ...along), right));

/** The sleepers as one object. "random" makes them lie a little askew, as by hand. */
function makeSleepers(city, { material, random }) {
  const line = lineOfBed(city.def.trackBed);
  const shapes = new Shapes();
  for (let s = 0.35; s < line.len; s += APART) {
    const [x, z] = line.at(s);
    const turn = -line.heading(s - 0.3, s + 0.3) + (random() - 0.5) * 0.07;
    const [left, right] = [-1, 1].map((side) => city.smooth(...placeAlong(line, s, side)));
    const middle = (left + right) / 2 + TOP - SLEEPER.height / 2;
    const roll = Math.atan2(right - left, 2);
    const wood = WOODS[Math.floor(random() * WOODS.length)];
    const { height, length, width } = SLEEPER;
    shapes.add(
      new T.BoxGeometry(length, height, width),
      wood,
      placeAt(x, middle, z, 0, turn, roll),
    );
  }

  const mesh = new T.Mesh(shapes.geometry(), material);
  mesh.receiveShadow = true;
  return mesh;
}

export { lineOfBed, makeSleepers };
