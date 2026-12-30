// The body of the tram: walls with openings around a floor plan that gets narrower towards both
// ends, and a rounded roof. Its space: the front is at -z, x is to the right, y up from the rails.

import { TRAM } from '../../town/tram-line.js';

const T = THREE;
const LOWER = '#3d5a44'; // the two greens of all trams and buses then
const UPPER = '#8fa684';
const LINE = '#d6cfb0';
const ROOF = '#7f8075';
const FRAME = '#33382f';
const LINING = '#8a6844';
const CLEAR = '#ffffff';
// Heights.
const SKIRT = 0.62;
const BELT = 1.4;
const SILL = 1.5;
const HEAD = 2.4; // of the windows
const EAVES = 2.7;
const TOP = 3.12;
const THICK = 0.05; // of the walls
const [FRONT_DOOR] = TRAM.doors;
const HALF_DOOR = 0.5;
const WINDOWS = 8; // on each side
const POST = 0.07; // metres of wall beside an opening

const wide = (z) => {
  const beyond = Math.max(0, Math.abs(z) - 4.6);
  return TRAM.halfWidth - 0.13 * beyond;
};

const END = TRAM.halfLength;
const DOOR_FROM = FRONT_DOOR - HALF_DOOR;
const DOOR_TO = FRONT_DOOR + HALF_DOOR;

/** Half of the outline, from the middle of the front along the right side to the middle: [x, z]. */
const NOSE = [
  [0.46, -END, 'windscreen'],
  [0.83, -END + 0.2, 'windscreen'],
  [wide(DOOR_FROM - 0.12), DOOR_FROM - 0.12, 'wall'],
  [wide(DOOR_FROM), DOOR_FROM, 'wall'],
  [wide(DOOR_TO), DOOR_TO, 'door'],
  [TRAM.halfWidth, -4.6, 'wall'],
];

/**
 * All walls, the way round as seen from above from the middle of the front: { from, to, kind },
 * with "from" and "to" as [x, z].
 */
function outline() {
  const side = [];
  let last = NOSE[0];
  for (const next of NOSE.slice(1)) {
    side.push({ from: last, to: next, kind: next[2] });
    last = next;
  }

  const bay = 9.2 / WINDOWS;
  for (let i = 0; i < WINDOWS; i++) {
    const [x] = last;
    side.push({ from: [x, -4.6 + i * bay], to: [x, -4.6 + (i + 1) * bay], kind: 'window' });
  }

  const flip = ([x, z]) => [x, -z];
  const rear = side
    .slice(0, NOSE.length - 1)
    .reverse()
    .map(({ from, kind, to }) => ({ from: flip(to), to: flip(from), kind }));
  const right = [...side, ...rear];
  const mirror = ([x, z]) => [-x, z];
  const left = right.map(({ from, kind, to }) => ({
    from: mirror(to),
    to: mirror(from),
    kind: kind === 'door' ? 'window' : kind, // the doors are only on the right
  }));
  const [halfNose] = NOSE[0];
  const ends = [-END, END].map((z) => ({
    from: [Math.sign(z) * halfNose, z],
    to: [-Math.sign(z) * halfNose, z],
    kind: 'windscreen',
  }));
  return [...right, ...left, ...ends];
}

/** Places on a wall: metres along it, up, and out from it. */
function wallFrame({ from, to }) {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const along = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
  const out = [along[1], -along[0]];
  const isInwards = out[0] * (from[0] + to[0]) + out[1] * (from[1] + to[1]) < 0;
  const side = isInwards ? -1 : 1;
  const turn = Math.atan2(-along[1], along[0]);
  return {
    length,
    /** A box on this wall. "outer" is how far it sticks out. */
    box(shapes, [left, right], [bottom, top], color, { outer = 0, thick = THICK } = {}) {
      const middle = (left + right) / 2;
      const depth = (outer - thick / 2) * side;
      const x = from[0] + along[0] * middle + out[0] * depth;
      const z = from[1] + along[1] * middle + out[1] * depth;
      const size = [right - left, top - bottom, thick];
      shapes.box(x, (bottom + top) / 2, z, ...size, color, turn);
    },
  };
}

function addWall({ cabin, glass, grime, paint }, wall) {
  const frame = wallFrame(wall);
  const { length } = frame;
  const all = [0, length];
  frame.box(paint, all, [HEAD, EAVES], UPPER);
  if (wall.kind === 'door') {
    return; // the leaves are in tram-car.js
  }

  const foot = Math.abs(wall.from[1]) > 4.5 ? 0.42 : SKIRT;
  frame.box(paint, all, [foot, BELT], LOWER);
  frame.box(paint, all, [BELT, BELT + 0.045], LINE, { outer: 0.014, thick: 0.03 });
  frame.box(paint, all, [BELT, SILL], UPPER);
  frame.box(cabin, all, [TRAM.floor, SILL], LINING, { outer: -THICK, thick: 0.02 });
  if (wall.kind === 'wall') {
    frame.box(paint, all, [SILL, HEAD], UPPER);
    return;
  }

  const open = [POST, length - POST];
  frame.box(paint, [0, POST], [SILL, HEAD], UPPER);
  frame.box(paint, [length - POST, length], [SILL, HEAD], UPPER);
  frame.box(glass, open, [SILL, HEAD], CLEAR, { outer: -0.02, thick: 0.008 });
  const edge = { outer: 0.006, thick: 0.045 };
  frame.box(grime, open, [SILL, SILL + 0.03], FRAME, edge);
  frame.box(grime, open, [HEAD - 0.03, HEAD], FRAME, edge);
  frame.box(grime, [POST, POST + 0.025], [SILL, HEAD], FRAME, edge);
  frame.box(grime, [length - POST - 0.025, length - POST], [SILL, HEAD], FRAME, edge);
  if (wall.kind === 'window') {
    // the upper part opens
    frame.box(grime, open, [HEAD - 0.27, HEAD - 0.24], FRAME, edge);
  }
}

/** The gutter, and the roof in rings that get smaller towards the middle. */
function addRoof({ cabin, paint }, walls) {
  for (const wall of walls) {
    const { box, length } = wallFrame(wall);
    box(paint, [-0.01, length + 0.01], [EAVES - 0.015, EAVES + 0.03], ROOF, {
      outer: 0.035,
      thick: 0.06,
    });
  }

  // clockwise from the front, as seen from above
  const corners = walls.map(({ from }) => from);
  corners.sort((a, b) => Math.atan2(a[0], -a[1] / 6) - Math.atan2(b[0], -b[1] / 6));
  const RINGS = [
    [1.01, EAVES + 0.02],
    [0.97, EAVES + 0.13],
    [0.87, EAVES + 0.24],
    [0.68, TOP - 0.09],
    [0.4, TOP - 0.02],
    [0, TOP],
  ];
  const positions = RINGS.flatMap(([size, y]) =>
    corners.flatMap(([x, z]) => [x * size, y, z * (0.86 + 0.14 * size) * (size ? 1 : 0.98)]),
  );
  const triangles = [];
  const count = corners.length;
  for (let ring = 1; ring < RINGS.length; ring++) {
    for (let i = 0; i < count; i++) {
      const next = (i + 1) % count;
      const [a, b] = [(ring - 1) * count + i, (ring - 1) * count + next];
      triangles.push(a, a + count, b, b, a + count, b + count);
    }
  }

  const roof = new T.BufferGeometry();
  roof.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  roof.setIndex(triangles);
  roof.computeVertexNormals();
  paint.add(roof, ROOF);
  cabin.madeOf().box(0, EAVES - 0.02, 0, 2.2, 0.03, 9.2, '#d8cfb4');
  for (const end of [-1, 1]) {
    cabin.box(0, EAVES - 0.02, end * 5.4, 1.85, 0.03, 1.7, '#d8cfb4');
  }
}

function addBody(parts) {
  const walls = outline();
  for (const wall of walls) {
    addWall(parts, wall);
  }

  addRoof(parts, walls);
}

/** The corner where a door begins, and the direction [x, z] along it. Front, then rear. */
function doorways() {
  return outline()
    .filter(({ kind }) => kind === 'door')
    .map(({ from, to }) => ({ from, to }))
    .sort((a, b) => a.from[1] - b.from[1]);
}

export { BELT, EAVES, FRAME, HEAD, LINE, LOWER, SILL, SKIRT, TOP, UPPER, addBody, doorways };
