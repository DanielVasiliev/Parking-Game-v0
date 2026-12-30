// The shapes of a car, one for each material: paint, glass, chrome, trim, lamps, tail lights and
// seats, and "cabin": the back of the inside, for the player (tools/cabins.py).

import { Shapes } from '../shapes.js';
import { FRONT, REAR, axlesOf } from './axles.js';
import { modelParts } from './car-files.js';
import { addSeats, addSimpleDashboard, seatOf } from './car-inside.js';
import { drawnBody, drawnWheel } from './drawn-body.js';

const PARTS = ['paint', 'glass', 'chrome', 'trim', 'head', 'tail', 'seats', 'cabin'];

/**
 * { paint, glass, … }, with "start" and "end" of the bodywork and the places of both "axles". Level
 * 0 is the detailed one for the player, 1 the simple one for everybody else.
 */
function carParts(spec, level = 0) {
  const model = modelParts(spec.look.model, level);
  return model ? partsOfModel(spec, model, level) : drawnBody(spec, level);
}

function partsOfModel(spec, model, level) {
  const axles = axlesOf(spec);
  const parts = {};
  for (const [name, shape] of Object.entries(model)) {
    if (name !== 'wheel') {
      parts[name] = shape.clone().translate(0, 0, axles[FRONT]);
    }
  }

  parts.paint.computeBoundingBox();
  const { max, min } = parts.paint.boundingBox;
  const trim = new Shapes();
  if (spec.look.bars) {
    parts.seats = new Shapes().join(parts.seats).geometry(); // complete as it is
  } else {
    hideRoad(trim, spec, axles);
    if (level) {
      addSimpleDashboard(trim, spec);
    }

    if (parts.seats) {
      // The model's own seats go under the driver, far enough back that a crash or hard
      // acceleration does not press the driver through the backrest.
      parts.seats.translate(0, 0, seatOf(spec).hip + 0.15);
    } else {
      parts.seats = addSeats(new Shapes(), spec, level > 0).geometry();
    }
  }

  parts.trim = trim.join(parts.trim).geometry();
  return { ...parts, start: min.z, end: max.z, axles };
}

/** Dark panels, because the road would show through the wheel arches. */
function hideRoad(shapes, { length, radius, width }, axles) {
  const middle = (axles[FRONT] + axles[REAR]) / 2;
  shapes.box(0, radius * 0.72 + 0.17, middle, width * 0.8, 0.2, length * 0.8, '#141311');
  for (const z of axles) {
    shapes.box(0, radius + 0.12, z, width * 0.66, radius * 1.2, radius * 2.2, '#0e0d0c');
  }
}

/** Side is -1 for a wheel on the left and 1 on the right. The hub cap always faces out. */
function wheelShape(spec, level = 0, side = -1) {
  const model = modelParts(spec.look.model, level);
  if (!model) {
    return drawnWheel(spec);
  }

  const wheel = model.wheel.clone();
  return side > 0 ? wheel.rotateY(Math.PI) : wheel;
}

/** Where the exhaust pipe ends, in the car's own space on the ground. */
function exhaustPipe(spec) {
  const overhang = (spec.length - spec.wheelbase) / 2;
  const behind = spec.wheelbase * spec.frontWeight + overhang + 0.03;
  return spec.look.pipe || [-spec.width * 0.2, spec.radius * 0.72 + 0.02, behind];
}

export { PARTS, carParts, exhaustPipe, wheelShape };
