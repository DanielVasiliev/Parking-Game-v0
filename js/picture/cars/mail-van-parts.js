// The shapes of a mail van, one for each material like in car-parts.js, and its sliding door. It is
// built like the small vans of the 1960s: the driver sits over the front wheels, the engine is in
// the back. Heights are from the road, z is from the middle of the van, minus is forwards.

import { Shapes, placeAt } from '../shapes.js';
import { axlesOf } from './axles.js';
import { addSimpleDashboard, seatOf } from './car-inside.js';
import { VanShell } from './van-shell.js';

const T = THREE;
const SIDES = [-1, 1];
const RUBBER = '#1c1a18';
const GAP = '#120f0e';
const CHROME = '#b4b2a8';
const SIGNAL = '#c9651a'; // car-signals.js finds the lenses by this orange
const SACK = '#8d7c5c';
const LEATHER = '#4a3527';
const [LOW, TOP, WAIST] = [0.27, 1.64, 0.92];
const FLOOR = 0.34;

// Rectangles as [z, height] on the sides and [x, height] on the ends.
const CAB_WINDOW = { from: [-1.36, 0.99], to: [-0.72, 1.41], layer: 'glass' };
const CAB_DOOR = { from: [-1.42, 0.62], to: [-0.64, 1.46] };
const SLIDING_DOOR = { from: [-0.52, 0.36], to: [0.2, 1.46], layer: 'door' };
const WINDSCREEN = { from: [-0.54, 0.99], to: [0.54, 1.42], layer: 'glass' };
const REAR_WINDOW = { from: [-0.36, 1.05], to: [0.36, 1.38], layer: 'glass' };
const REAR_DOOR = { from: [-0.46, 0.94], to: [0.46, 1.46] };
const ENGINE_LID = { from: [-0.42, 0.44], to: [0.42, 0.86] };
const DOOR_TRAVEL = 0.74; // metres back
const DOOR_OUT = 0.05; // and out from the side

/** The corners of a letter panel on the side, as places on the bodywork: see mail-van.js. */
const LETTERS = { from: [0.36, 0.99], to: [1.42, 1.29] };

const outlineOf = (spec) => {
  const [half, length] = [spec.width / 2, spec.length];
  return {
    half,
    low: LOW,
    top: TOP,
    waist: WAIST,
    start: -length / 2 + 0.04,
    end: length / 2 - 0.04,
  };
};

function shellOf(spec) {
  const arches = axlesOf(spec).map((z) => ({ z, radius: spec.radius * 1.2, up: spec.radius }));
  return new VanShell(outlineOf(spec), arches);
}

function mailVanParts(spec) {
  const shell = shellOf(spec);
  shell.addSide(-1, [CAB_WINDOW]);
  shell.addSide(1, [CAB_WINDOW, SLIDING_DOOR]);
  shell.addEnd(-1, [WINDSCREEN]);
  shell.addEnd(1, [REAR_WINDOW]);
  shell.addRoof();
  const { end, start } = shell.size;
  const trim = new Shapes();
  const head = new Shapes();
  const tail = new Shapes();
  addSeams(trim, shell);
  addFront(trim, head, shell);
  addBack(trim, tail, shell);
  addUnderside(trim, spec, shell.size);
  addMirrors(trim, shell);
  addSimpleDashboard(trim, spec);
  return {
    paint: shell.geometry('paint'),
    glass: shell.geometry('glass'),
    door: shell.geometry('door'),
    doorTrim: slidingDoorTrim(shell),
    trim: trim.geometry(),
    head: head.geometry(),
    tail: tail.geometry(),
    seats: addLoad(seatsOf(spec)).geometry(),
    start: start - 0.04,
    end: end + 0.04,
    axles: axlesOf(spec),
  };
}

// ---------- lines on the bodywork

/** A thin rod along a line of points. */
function addRod(shapes, points, radius, color) {
  for (let i = 1; i < points.length; i++) {
    const from = new T.Vector3(...points[i - 1]);
    const way = new T.Vector3(...points[i]).sub(from);
    const length = way.length();
    const up = new T.Vector3(0, 1, 0);
    const turn = new T.Quaternion().setFromUnitVectors(up, way.clone().divideScalar(length));
    const middle = from.addScaledVector(way, 0.5);
    const matrix = new T.Matrix4().compose(middle, turn, new T.Vector3(1, 1, 1));
    shapes.add(new T.CylinderGeometry(radius, radius, length * 1.02, 5), color, matrix);
  }
}

/** The outline of a rectangle on the bodywork; place(u, v) gives the points. */
function rimOf({ from, to }, place) {
  const [[left, low], [right, high]] = [from, to];
  const corners = [
    [left, low],
    [right, low],
    [right, high],
    [left, high],
    [left, low],
  ];
  const points = [place(left, low)];
  for (let i = 1; i < corners.length; i++) {
    const [[u, v], [nextU, nextV]] = [corners[i - 1], corners[i]];
    const count = Math.ceil(Math.hypot(nextU - u, nextV - v) / 0.12);
    for (let k = 1; k <= count; k++) {
      points.push(place(u + ((nextU - u) * k) / count, v + ((nextV - v) * k) / count));
    }
  }

  return points;
}

const onSide = (shell, side) => (z, y) =>
  shell.at(side * shell.size.half, Math.max(y, shell.archAt(z)), z).point;
const onEnd = (shell, way) => (x, y) =>
  shell.at(x, y, way < 0 ? shell.size.start : shell.size.end).point;

function addSeams(trim, shell) {
  for (const side of SIDES) {
    const place = onSide(shell, side);
    addRod(trim, rimOf(CAB_WINDOW, place), 0.014, RUBBER);
    addRod(trim, rimOf(CAB_DOOR, place), 0.005, GAP);
    const [x, y, z] = place(CAB_DOOR.to[0] - 0.12, 0.88);
    trim.box(x + side * 0.018, y, z, 0.02, 0.022, 0.12, CHROME);
    // a rail for the sliding door, and its twin on the left
    const rail = [0.24, 0.6, 0.96].map((along) => place(along, 1.44));
    if (side > 0) {
      addRod(trim, rail, 0.012, GAP);
    }

    // the edge of the bodywork over each wheel
    for (const { radius, up, z: axle } of shell.arches) {
      const rim = Array.from({ length: 11 }, (_, i) => {
        const angle = (i / 10) * Math.PI;
        const height = Math.max(up + Math.sin(angle) * radius, LOW);
        return shell.at(side * shell.size.half, height, axle - Math.cos(angle) * radius).point;
      });
      addRod(trim, rim, 0.009, GAP);
    }
  }

  addRod(trim, rimOf(WINDSCREEN, onEnd(shell, -1)), 0.015, RUBBER);
  addRod(trim, rimOf(REAR_WINDOW, onEnd(shell, 1)), 0.014, RUBBER);
  addRod(trim, rimOf(REAR_DOOR, onEnd(shell, 1)), 0.005, GAP);
  addRod(trim, rimOf(ENGINE_LID, onEnd(shell, 1)), 0.005, GAP);
}

function slidingDoorTrim(shell) {
  const trim = new Shapes();
  const place = onSide(shell, 1);
  addRod(trim, rimOf(SLIDING_DOOR, place), 0.007, GAP);
  const [x, y, z] = place(SLIDING_DOOR.from[0] + 0.09, 0.88);
  trim.box(x + 0.02, y, z, 0.022, 0.12, 0.022, CHROME);
  return trim.geometry();
}

// ---------- front and back

function addFront(trim, head, { size: { half, start } }) {
  addBumper(trim, half, start, -1);
  for (const side of SIDES) {
    const x = side * 0.47;
    trim.disc(x, 0.7, start - 0.01, 0.105, 0.08, CHROME, 'z', 20);
    head.ball(x, 0.7, start - 0.035, 0.088, '#fff', [1, 1, 0.4], 2);
    trim.disc(side * 0.5, 0.875, start - 0.004, 0.036, 0.05, SIGNAL, 'z', 14);
  }

  // a chrome moustache below the windscreen
  for (const side of SIDES) {
    const line = [
      [0, 0.8, start - 0.012],
      [side * 0.2, 0.83, start - 0.012],
      [side * 0.4, 0.885, start - 0.004],
    ];
    addRod(trim, line, 0.009, CHROME);
  }

  trim.disc(0, 0.8, start - 0.012, 0.045, 0.02, CHROME, 'z', 16);
}

function addBack(trim, tail, { size: { half, end } }) {
  addBumper(trim, half, end, 1);
  for (const side of SIDES) {
    tail.disc(side * 0.55, 0.66, end - 0.012, 0.045, 0.05, '#fff', 'z', 14);
    trim.disc(side * 0.55, 0.77, end - 0.012, 0.036, 0.05, SIGNAL, 'z', 14);
  }

  // slots for the engine's air
  for (let i = 0; i < 6; i++) {
    for (const side of SIDES) {
      trim.box(side * 0.2, 0.6 + i * 0.035, end + 0.002, 0.3, 0.012, 0.012, GAP);
    }
  }

  trim.box(0, 0.98, end + 0.012, 0.12, 0.022, 0.02, CHROME);
  trim.box(0, 0.58, end + 0.02, 0.2, 0.022, 0.03, CHROME); // the lamp over the plate
}

function addBumper(trim, half, z, way) {
  trim.box(0, 0.37, z + way * 0.035, half * 1.78, 0.085, 0.045, CHROME);
  for (const side of SIDES) {
    trim.box(
      side * half * 0.93,
      0.37,
      z - way * 0.04,
      0.045,
      0.085,
      0.15,
      CHROME,
      side * way * 0.5,
    );
  }
}

/** Dark panels, because the road would show through the wheel arches. */
function addUnderside(trim, { radius }, { end, start }) {
  trim.box(0, FLOOR - 0.04, 0, 1.2, 0.08, end - start - 0.2, GAP);
  for (const z of [-1, 1]) {
    trim.box(0, radius + 0.14, z, 0.94, 0.4, radius * 2.3, GAP);
  }
}

function addMirrors(trim, shell) {
  for (const side of SIDES) {
    const [x, y, z] = onSide(shell, side)(-1.38, 1.02);
    const end = [x + side * 0.13, y + 0.1, z - 0.03];
    addRod(trim, [[x, y, z], end], 0.007, CHROME);
    trim.disc(end[0], end[1] + 0.03, end[2], 0.055, 0.02, CHROME, 'z', 14);
  }
}

// ---------- inside

/** All of it is dull, so it goes with the seats. */
function addLoad(trim) {
  // the floor, the wall behind the driver, and shelves on the left
  trim.box(0, FLOOR + 0.005, 0.38, 1.26, 0.02, 1.96, '#4c463d');
  trim.box(-0.3, 0.72, -0.6, 0.62, 0.76, 0.02, '#5b564c');
  for (const up of [0.78, 1.12]) {
    trim.box(-0.47, up, 0.3, 0.3, 0.02, 1.5, '#7a6547');
  }

  trim.madeOf('cloth');
  const sacks = [
    [-0.42, 0.5, -0.3],
    [-0.4, 0.5, 0.12],
    [0.1, 0.5, 0.62],
    [-0.36, 0.52, 0.6],
    [0.36, 0.48, 0.7],
  ];
  sacks.forEach(([x, y, z], i) => {
    trim.ball(x, y - 0.03, z, 0.2, SACK, [0.95 + (i % 2) * 0.15, 0.78, 1], 2);
    const neck = new T.ConeGeometry(0.1, 0.22, 9);
    trim.add(neck, SACK, placeAt(x, y + 0.13, z, 0.3 - i * 0.2, 0, 0.35 - (i % 3) * 0.3));
  });
  trim.madeOf();
  for (let i = 0; i < 6; i++) {
    const tone = ['#d9cfb4', '#b58f5c', '#c9b489'][i % 3];
    trim.box(-0.45, 0.85 + (i % 2) * 0.34, -0.3 + i * 0.2, 0.2, 0.1 + (i % 3) * 0.02, 0.14, tone);
  }

  return trim;
}

function seatsOf(spec) {
  const { height, hip, side, wheel, wheelHeight } = seatOf(spec);
  const seats = new Shapes();
  for (const x of [-side, side]) {
    const back = new T.BoxGeometry(0.42, 0.46, 0.07);
    seats.box(x, height - 0.1, hip - 0.08, 0.44, 0.11, 0.42, LEATHER);
    seats.box(x, height - 0.26, hip - 0.08, 0.36, 0.24, 0.34, '#2a2521');
    const place = new T.Matrix4().makeRotationX(0.16).setPosition(x, height + 0.16, hip + 0.17);
    seats.add(back, LEATHER, place);
  }

  // flatter than in a car, as in every small van
  const rim = new T.TorusGeometry(0.2, 0.012, 6, 22);
  const place = new T.Matrix4().makeRotationX(-0.75).setPosition(-side, wheelHeight, wheel);
  return seats.add(rim, '#1b1714', place);
}

export { DOOR_OUT, DOOR_TRAVEL, LETTERS, mailVanParts, onSide, shellOf };
