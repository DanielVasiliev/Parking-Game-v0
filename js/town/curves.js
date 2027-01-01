// Tools for drawing streets: soft curves, lines beside them, and ways that join one street to the
// next. A line is a list of points [x, z], a shape is a list of its corners.

import { clamp } from '../numbers.js';

const STRIP = 4; // metres

const distanceBetween = (from, to) => Math.hypot(to[0] - from[0], to[1] - from[1]);

/** Is this place inside the shape? */
function isInside(shape, x, z) {
  let inside = false;
  let before = shape.at(-1);
  for (const corner of shape) {
    const [x1, z1] = corner;
    const [x2, z2] = before;
    const crossesHere = z1 > z !== z2 > z && x < ((x2 - x1) * (z - z1)) / (z2 - z1) + x1;
    if (crossesHere) {
      inside = !inside;
    }

    before = corner;
  }

  return inside;
}

/**
 * The same question about a shape with many corners, asked often: a function (x, z). It looks only
 * at the sides that are as far north as the place.
 */
function insideTest(shape) {
  const zs = shape.map(([, z]) => z);
  const north = Math.min(...zs);
  const strips = Array.from(
    { length: Math.floor((Math.max(...zs) - north) / STRIP) + 1 },
    () => [],
  );
  shape.forEach((corner, i) => {
    const before = shape.at(i - 1);
    const first = Math.floor((Math.min(corner[1], before[1]) - north) / STRIP);
    const last = Math.floor((Math.max(corner[1], before[1]) - north) / STRIP);
    for (let strip = first; strip <= last; strip++) {
      strips[strip].push([...corner, ...before]);
    }
  });
  return (x, z) => {
    let inside = false;
    for (const [x1, z1, x2, z2] of strips[Math.floor((z - north) / STRIP)] ?? []) {
      const crossesHere = z1 > z !== z2 > z && x < ((x2 - x1) * (z - z1)) / (z2 - z1) + x1;
      if (crossesHere) {
        inside = !inside;
      }
    }

    return inside;
  };
}

/** A soft curve through a few points, with a point about every "step" metres. */
function softCurve(points, step = 6) {
  const curve = [];
  const point = (i) => points[clamp(i, 0, points.length - 1)];
  for (let i = 0; i < points.length - 1; i++) {
    const [before, from, to, after] = [point(i - 1), point(i), point(i + 1), point(i + 2)];
    const pieces = Math.max(1, Math.round(distanceBetween(from, to) / step));
    for (let k = 0; k < pieces; k++) {
      const t = k / pieces;
      const t2 = t * t;
      const t3 = t2 * t;
      // a Catmull-Rom curve
      const coordinate = (axis) => {
        const [a, b, c, d] = [before[axis], from[axis], to[axis], after[axis]];
        return (
          0.5 *
          (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t3)
        );
      };

      curve.push([coordinate(0), coordinate(1)]);
    }
  }

  curve.push(points.at(-1).slice());
  return curve;
}

/** The same line moved "offset" metres to the right of the way it runs. */
function beside(line, offset) {
  const rightOf = (from, to) => {
    const length = distanceBetween(from, to) || 1;
    return [-(to[1] - from[1]) / length, (to[0] - from[0]) / length];
  };

  return line.map((point, i) => {
    const before = i ? rightOf(line[i - 1], point) : null;
    const after = i < line.length - 1 ? rightOf(point, line[i + 1]) : null;
    if (!before || !after) {
      const right = before || after;
      return [point[0] + right[0] * offset, point[1] + right[1] * offset];
    }

    // at a bend the point moves further out, so that both pieces keep their distance
    const right = [before[0] + after[0], before[1] + after[1]];
    const far = (offset * 2) / Math.max(0.5, right[0] ** 2 + right[1] ** 2);
    return [point[0] + right[0] * far, point[1] + right[1] * far];
  });
}

/** The same line with a point at least every "step" metres. */
const withPointEvery = (line, step = 4) =>
  line.flatMap((point, i) => {
    if (!i) {
      return [point];
    }

    const before = line[i - 1];
    const pieces = Math.ceil(distanceBetween(before, point) / step);
    return Array.from({ length: pieces }, (_, k) => [
      before[0] + ((point[0] - before[0]) * (k + 1)) / pieces,
      before[1] + ((point[1] - before[1]) * (k + 1)) / pieces,
    ]);
  });

/** How far along the line each of its points is. */
function distancesAlong(line) {
  const distances = [0];
  for (let i = 1; i < line.length; i++) {
    distances.push(distances[i - 1] + distanceBetween(line[i - 1], line[i]));
  }

  return distances;
}

const lengthOf = (line) => distancesAlong(line).at(-1);

/** The part of a line between two distances along it. */
function partOf(line, from, to) {
  const distances = distancesAlong(line);
  const pointAt = (distance) => {
    let i = 1;
    while (i < line.length - 1 && distances[i] < distance) {
      i++;
    }

    const [x1, z1] = line[i - 1];
    const [x2, z2] = line[i];
    const share = (distance - distances[i - 1]) / (distances[i] - distances[i - 1]);
    return [x1 + (x2 - x1) * share, z1 + (z2 - z1) * share];
  };

  const isBetween = (_, i) => distances[i] > from + 0.05 && distances[i] < to - 0.05;
  return [pointAt(from), ...line.filter(isBetween), pointAt(to)];
}

/** How far along the line its nearest place to this point is. */
function howFarAlong(line, [x, z]) {
  const distances = distancesAlong(line);
  let nearest = 1e9;
  let along = 0;
  for (let i = 1; i < line.length; i++) {
    const [x1, z1] = line[i - 1];
    const [x2, z2] = line[i];
    const length = distances[i] - distances[i - 1];
    const share = clamp(((x - x1) * (x2 - x1) + (z - z1) * (z2 - z1)) / length / length, 0, 1);
    const distance = Math.hypot(x1 + (x2 - x1) * share - x, z1 + (z2 - z1) * share - z);
    if (distance < nearest) {
      nearest = distance;
      along = distances[i - 1] + share * length;
    }
  }

  return along;
}

// The points of a soft turn from the end of one line to the start of the next, without its ends.
function turnBetween(line, next) {
  const from = line.at(-1);
  const to = next[0];
  const before = line.at(-2);
  const after = next[1];
  const lengthBefore = distanceBetween(before, from) || 1;
  const lengthAfter = distanceBetween(to, after) || 1;
  const gap = distanceBetween(from, to);
  const angle = Math.acos(
    clamp(
      ((from[0] - before[0]) * (after[0] - to[0]) + (from[1] - before[1]) * (after[1] - to[1])) /
        lengthBefore /
        lengthAfter,
      -1,
      1,
    ),
  );
  // this makes the turn part of a circle
  const pull = gap * (angle > 0.1 ? ((Math.tan(angle / 4) / Math.sin(angle / 2)) * 2) / 3 : 1 / 3);
  const leave = [
    from[0] + ((from[0] - before[0]) / lengthBefore) * pull,
    from[1] + ((from[1] - before[1]) / lengthBefore) * pull,
  ];
  const arrive = [
    to[0] - ((after[0] - to[0]) / lengthAfter) * pull,
    to[1] - ((after[1] - to[1]) / lengthAfter) * pull,
  ];
  const pieces = Math.max(2, Math.ceil(gap / 1.1));
  return Array.from({ length: pieces - 1 }, (_, i) => {
    const t = (i + 1) / pieces;
    const rest = 1 - t;
    // a Bezier curve
    const coordinate = (axis) =>
      rest * rest * rest * from[axis] +
      3 * rest * rest * t * leave[axis] +
      3 * rest * t * t * arrive[axis] +
      t * t * t * to[axis];
    return [coordinate(0), coordinate(1)];
  });
}

/**
 * Joins pieces of road with soft turns. There must be a little room between the end of a piece and
 * the start of the next one: the turn is laid there. A closed line ends where it starts.
 */
function joinLines(lines, isClosed) {
  const joined = [];
  lines.forEach((line, i) => {
    joined.push(...line);
    if (i < lines.length - 1 || isClosed) {
      joined.push(...turnBetween(line, lines[(i + 1) % lines.length]));
    }
  });
  if (isClosed) {
    joined.push(joined[0]);
  }

  return joined;
}

export {
  beside,
  distancesAlong,
  howFarAlong,
  insideTest,
  isInside,
  joinLines,
  lengthOf,
  partOf,
  softCurve,
  withPointEvery,
};
