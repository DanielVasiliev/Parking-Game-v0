// The shape of one roof. Seen from above it is a strip along the wall that is cut off at both ends:
// straight between two houses in a row, and slanting where the row turns a corner. "along" is
// metres along the wall and "out" towards the street, so what lies behind the wall is below 0.

const OVERHANG = 0.56; // metres in front of the wall
const REAR_OVERHANG = 0.32;
const PITCH = 0.277; // how much it rises for every metre
const BEYOND = 30; // metres: longer than anything that is cut off
const SAME_POINT = 1e-4;

/**
 * What is left of a flat shape, a list of [along, out], after cutting along a line [p, q, r]. All
 * points where p * along + q * out + r is more than 0 go.
 */
function cutOff(shape, [p, q, r]) {
  const points = [];
  shape.forEach((point, i) => {
    const next = shape[(i + 1) % shape.length];
    const here = p * point[0] + q * point[1] + r;
    const there = p * next[0] + q * next[1] + r;
    if (here <= 0) {
      points.push(point);
    }

    if ((here < 0 && there > 0) || (here > 0 && there < 0)) {
      const part = here / (here - there);
      points.push([point[0] + (next[0] - point[0]) * part, point[1] + (next[1] - point[1]) * part]);
    }
  });
  return points.filter((point, i) => {
    const next = points[(i + 1) % points.length];
    return Math.hypot(point[0] - next[0], point[1] - next[1]) > SAME_POINT;
  });
}

/** The part of a line that all cuts leave. "sides" has [factor, rest] for each cut. */
function partLeft(from, to, sides) {
  let start = from;
  let end = to;
  for (const [factor, rest] of sides) {
    if (factor > 1e-6) {
      end = Math.min(end, -rest / factor);
    } else if (factor < -1e-6) {
      start = Math.max(start, -rest / factor);
    } else if (rest > 0) {
      end = start - 1; // nothing
    }
  }

  return [start, end];
}

class RoofShape {
  /** "plan" is from roof-plan.js, "top" is the height of the wall. */
  constructor({ back, cuts, isCourtyard, mitre, ridge }, top, [left, right]) {
    this.back = back; // where it ends, in metres behind the wall
    this.cuts = cuts;
    this.isCourtyard = isCourtyard;
    this.hasHip = mitre[1] > 0; // on the right it goes on round a corner
    this.ridge = ridge;
    this.top = top;
    this.left = left - BEYOND;
    this.right = right + BEYOND;
  }

  /** The outline between two distances from the wall, as a list of [along, out]. */
  outline(outFrom, outTo) {
    const { left, right } = this;
    const strip = [
      [left, outFrom],
      [right, outFrom],
      [right, outTo],
      [left, outTo],
    ];
    return this.cuts.reduce((shape, cut) => (shape.length ? cutOff(shape, cut) : shape), strip);
  }

  /** From where to where it goes along the wall, at this distance from it. */
  rangeAt(out) {
    const sides = this.cuts.map(([p, q, r]) => [p, q * out + r]);
    return partLeft(this.left, this.right, sides);
  }

  /** From where to where it goes towards the street, at this place along the wall. */
  depthAt(along) {
    const sides = this.cuts.map(([p, q, r]) => [q, p * along + r]);
    return partLeft(-1e9, 1e9, sides);
  }

  heightAt(out) {
    const { ridge, top } = this;
    const fromEdge = out >= -ridge ? OVERHANG - out : OVERHANG + 2 * ridge + out;
    return top + (fromEdge * PITCH - 0.03);
  }

  covers(along, out) {
    return this.cuts.every(([p, q, r]) => p * along + q * out + r <= 0);
  }
}

export { OVERHANG, PITCH, REAR_OVERHANG, RoofShape };
