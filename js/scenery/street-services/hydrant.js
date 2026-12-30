// A fire hydrant as in Italian towns: a slim column of cast iron with a collar in the middle, two
// capped outlets at the sides and a nut on top that opens it. The front is z.

import { placeAt } from '../../picture/shapes.js';

const T = THREE;
const RED = '#8f2a1e';
const DARK_RED = '#6f2219';
const IRON = '#3a3835';
const BRASS = '#8c7440';
const SIDES = 20;
const OUTLET = { up: 0.6, reach: 0.17, radius: 0.052 }; // metres

// The outline of the column from the ground up: radius and height in metres.
const COLUMN = [
  [0.165, -0.12],
  [0.165, 0.045],
  [0.15, 0.06],
  [0.105, 0.075],
  [0.092, 0.12],
  [0.086, 0.42],
  [0.112, 0.435],
  [0.112, 0.475],
  [0.098, 0.49],
  [0.104, 0.72],
  [0.122, 0.735],
  [0.122, 0.77],
  [0.108, 0.8],
  [0.075, 0.85],
  [0.03, 0.872],
  [0, 0.874],
];

function addOutlet(shapes, side) {
  const { radius, reach, up } = OUTLET;
  shapes.disc(side * (reach - 0.05), up, 0, radius, 0.1, RED, 'x', 14);
  shapes.disc(side * reach, up, 0, radius + 0.014, 0.045, DARK_RED, 'x', 14); // the cap
  shapes.disc(side * (reach + 0.03), up, 0, 0.018, 0.03, BRASS, 'x', 6);
}

function buildHydrant(shapes) {
  const outline = COLUMN.map(([radius, up]) => new T.Vector2(radius, up));
  shapes.madeOf('metal').add(new T.LatheGeometry(outline, SIDES), RED);
  shapes.disc(0, 0.895, 0, 0.026, 0.05, IRON, 'y', 5);
  for (const side of [-1, 1]) {
    addOutlet(shapes, side);
  }

  // the bolts of the foot and of the collar
  for (let i = 0; i < 8; i++) {
    const angle = ((i + 0.5) / 8) * Math.PI * 2;
    const [x, z] = [Math.sin(angle), Math.cos(angle)];
    shapes.disc(x * 0.132, 0.068, z * 0.132, 0.012, 0.022, IRON, 'y', 6);
    shapes.disc(x * 0.1, 0.484, z * 0.1, 0.01, 0.02, DARK_RED, 'y', 6);
  }

  // the plate with the maker's name
  shapes.add(new T.BoxGeometry(0.075, 0.05, 0.012), DARK_RED, placeAt(0, 0.6, 0.1));
}

export { buildHydrant };
