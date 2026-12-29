// A car without a model: the bodywork with bumpers, lamps, chrome strips and mirrors, all from the
// numbers in driving/cars.js. Also used when a model could not be loaded.

import { between } from '../../numbers.js';
import { Shapes } from '../shapes.js';
import { bodywork } from './bodywork.js';
import { addSeats, addSimpleDashboard } from './car-inside.js';

const SIDES = [-1, 1];
const PLATE_FRONT = '#15161a';
const PLATE_REAR = '#e9e6da';

function drawnBody(spec, level) {
  const { glass, outline, paint } = bodywork(spec);
  const { axles, end, start } = outline;
  const metal = spec.look.chrome ? '#c9ccd0' : '#24262a';
  const trim = new Shapes();
  const head = new Shapes();
  const tail = new Shapes();
  const bumper = outline.sill + 0.14;
  hideRoad(trim, spec, outline);
  addBumper(trim, outline.halfWidthAt(start) * 2, bumper, start, -1, metal);
  addBumper(trim, outline.halfWidthAt(end) * 2, bumper, end, 1, metal);
  const lamps = {
    x: outline.halfWidthAt(start + 0.05) * 0.74,
    y: (outline.deckAt(start + 0.12) + bumper) / 2 + 0.1,
  };
  addLamps({ trim, head, tail }, spec, outline, lamps, metal);
  addGrille(trim, spec.look, lamps, start, metal);
  addBootLid(trim, spec, lamps, bumper, end, metal);
  addSideTrim(trim, spec, metal);
  if (level) {
    addSimpleDashboard(trim, spec);
  }

  return {
    paint,
    glass,
    trim: trim.geometry(),
    head: head.geometry(),
    tail: tail.geometry(),
    seats: addSeats(new Shapes(), spec, level > 0).geometry(),
    start,
    end,
    axles,
  };
}

/** Dark panels, so that nobody sees through the wheel arches. */
function hideRoad(trim, { length, radius, width }, { axles, end, sill, start }) {
  trim.box(0, sill + 0.22, (start + end) / 2, width * 0.66, 0.34, length * 0.9, '#141416');
  for (const z of axles) {
    trim.box(0, radius + 0.12, z, width * 0.8, radius * 1.2, radius * 1.5, '#0d0d0f');
  }
}

/** The bumper with its two horns and the number plate. "out" is -1 at the front, 1 at the rear. */
function addBumper(trim, width, y, z, out, metal) {
  const isFront = out < 0;
  trim.box(0, y, z + out * 0.045, width * 1.02, 0.075, 0.07, metal);
  for (const side of SIDES) {
    trim.box(side * width * 0.28, y + 0.02, z + out * 0.075, 0.05, 0.16, 0.05, metal);
  }

  const plate = isFront ? PLATE_FRONT : PLATE_REAR;
  trim.box(0, y + (isFront ? 0.13 : 0.16), z + out * 0.03, 0.36, 0.1, 0.02, plate);
}

function addLamps({ trim, head, tail }, { look, width }, { end, start }, lamps, metal) {
  const isRound = look.lamps === 'round';
  const radius = Math.min(0.1, width * 0.062);
  for (const x of [-lamps.x, lamps.x]) {
    if (isRound) {
      trim.disc(x, lamps.y, start + 0.03, radius * 1.2, 0.12, metal);
      head.disc(x, lamps.y, start - 0.035, radius, 0.03, '#fff');
    } else {
      head.box(x, lamps.y, start, 0.26, look.lamps === 'slim' ? 0.06 : 0.13, 0.06, '#fff');
    }

    tail.box(x * 1.08, lamps.y + 0.02, end - 0.005, isRound ? 0.08 : 0.2, 0.13, 0.05, '#fff');
  }
}

function addGrille(trim, { square }, lamps, start, metal) {
  if (!square) {
    trim.box(0, lamps.y - 0.02, start - 0.002, 0.2, 0.022, 0.03, metal);
    return;
  }

  trim.box(0, lamps.y, start - 0.004, lamps.x * 1.35, 0.13, 0.03, '#17181b');
  for (let i = -4; i < 5; i++) {
    trim.box(i * lamps.x * 0.15, lamps.y, start - 0.022, 0.012, 0.13, 0.012, metal);
  }
}

/** Slots over an engine in the back, otherwise a chrome strip, and the handle. */
function addBootLid(trim, { engine }, lamps, bumper, end, metal) {
  if (engine.cylinders === 2) {
    const lid = end - 0.012;
    for (let i = 0; i < 5; i++) {
      const y = bumper + 0.36 + i * 0.028;
      trim.box(0, y, lid - 0.012 * i, lamps.x * 0.95, 0.01, 0.02, '#3a3a38');
    }

    trim.box(0, bumper + 0.27, lid + 0.012, 0.16, 0.035, 0.03, metal);
  } else {
    trim.box(0, bumper + 0.36, end - 0.03, lamps.x * 1.5, 0.012, 0.02, metal);
    trim.box(0, bumper + 0.27, end + 0.004, 0.13, 0.03, 0.02, metal);
  }
}

/** Chrome strips, door handles, mirrors and the gaps round the doors. */
function addSideTrim(trim, { length, look, width }, metal) {
  const { chrome, deck, hood, rearWindow, windscreen } = look;
  const half = width / 2;
  const waist = (hood + deck) / 2 - 0.13;
  const middle = (windscreen[0] + rearWindow[0]) / 2;
  const handle = between(windscreen[1], rearWindow[0], 0.5);
  const gaps = [windscreen[0] + 0.12, between(windscreen[1], rearWindow[0], 0.62)];
  for (const side of SIDES) {
    trim.box(side * (half + 0.002), waist, middle, 0.012, 0.014, length * 0.42, metal);
    trim.box(side * half * 1.005, waist + 0.045, handle, 0.02, 0.02, 0.13, metal);
    if (side < 0 || !chrome) {
      const mirror = windscreen[0] + 0.25;
      trim.box(side * (half + 0.06), waist + 0.17, mirror, 0.12, 0.075, 0.03, metal);
    }

    for (const z of gaps) {
      trim.box(side * (half + 0.0005), waist - 0.12, z, 0.004, 0.42, 0.009, '#1a1a1c');
    }
  }
}

function drawnWheel({ look, radius, width }) {
  const wheel = new Shapes();
  const thickness = width * 0.095;
  const rim = look.chrome ? '#d8d6cc' : '#8d9196';
  const cap = look.chrome ? '#d5d8dc' : '#5c6066';
  wheel.disc(0, 0, 0, radius, thickness, '#151517', 'x', 26);
  wheel.disc(0, 0, 0, radius * 0.66, thickness * 1.05, rim, 'x', 22);
  wheel.disc(0, 0, 0, radius * 0.36, thickness * 1.2, cap, 'x', 16);
  for (let i = 0; i < 6; i++) {
    const angle = (i * Math.PI) / 3;
    const y = Math.cos(angle) * radius * 0.5;
    const z = Math.sin(angle) * radius * 0.5;
    for (const side of SIDES) {
      wheel.box(side * thickness * 0.53, y, z, 0.008, 0.035, 0.035, '#26272a');
    }
  }

  return wheel.geometry();
}

export { drawnBody, drawnWheel };
