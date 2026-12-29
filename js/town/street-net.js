// The streets as a net of points two metres apart, tied together where the streets cross or open
// onto the same square. Used to look up the shortest way to a place.

import { clamp } from '../numbers.js';
import { distancesAlong } from './curves.js';
import { path, squares, ways } from './street-plan.js';

const SPACING = 2; // metres between points
const CROSSING = 7; // an end of a street this close to another street opens onto it
const AT_SQUARE = 9; // an end of a street this close to the outline of a square opens onto it
const AT_GOAL = 26; // points this close to a goal count as there

// Every point is { x, z, way: the name of its street, links: [[neighbour, metres]] }.
function link(a, b) {
  const distance = Math.hypot(a.x - b.x, a.z - b.z);
  a.links.push([b, distance]);
  b.links.push([a, distance]);
}

/** The one of these points that is nearest to a place { x, z }. */
export const nearestPoint = (points, place) =>
  points.reduce((best, point) =>
    Math.hypot(point.x - place.x, point.z - place.z) <
    Math.hypot(best.x - place.x, best.z - place.z)
      ? point
      : best,
  );

function pointsAlong(way, line) {
  const distances = distancesAlong(line);
  const points = [];
  let i = 1;
  for (let along = 0; along <= distances.at(-1); along += SPACING) {
    while (i < line.length - 1 && distances[i] < along) {
      i++;
    }

    const [x1, z1] = line[i - 1];
    const [x2, z2] = line[i];
    const part = (along - distances[i - 1]) / (distances[i] - distances[i - 1]);
    const point = { x: x1 + (x2 - x1) * part, z: z1 + (z2 - z1) * part, way, links: [] };
    if (points.length) {
      link(points.at(-1), point);
    }

    points.push(point);
  }

  return points;
}

function distanceToOutline(outline, { x, z }) {
  const distances = outline.map(([x1, z1], i) => {
    const [x2, z2] = outline[(i + 1) % outline.length];
    const lengthSquared = (x2 - x1) ** 2 + (z2 - z1) ** 2;
    const part = clamp(((x - x1) * (x2 - x1) + (z - z1) * (z2 - z1)) / lengthSquared, 0, 1);
    return Math.hypot(x - x1 - (x2 - x1) * part, z - z1 - (z2 - z1) * part);
  });
  return Math.min(...distances);
}

function linkCrossings(streets) {
  const lists = Object.values(streets);
  for (const street of lists) {
    for (const other of lists) {
      if (other === street) {
        continue;
      }

      for (const end of [street[0], street.at(-1)]) {
        const nearest = nearestPoint(other, end);
        if (Math.hypot(nearest.x - end.x, nearest.z - end.z) < CROSSING) {
          link(end, nearest);
        }
      }
    }
  }
}

function linkSquares(streets) {
  const allEnds = Object.values(streets).flatMap((points) => [points[0], points.at(-1)]);
  for (const outline of Object.values(squares)) {
    const ends = allEnds.filter((end) => distanceToOutline(outline, end) < AT_SQUARE);
    ends.forEach((end, i) => {
      for (const other of ends.slice(i + 1)) {
        if (end.way !== other.way) {
          link(end, other);
        }
      }
    });
  }
}

let net = null;

/** "points" are all points of the net, "streets" the same by the name of their street. */
export function streetNet() {
  if (!net) {
    const streets = {};
    for (const way in path) {
      if (!ways[way].foot) {
        streets[way] = pointsAlong(way, path[way]);
      }
    }

    linkCrossings(streets);
    linkSquares(streets);
    net = { points: Object.values(streets).flat(), streets };
  }

  return net;
}

/**
 * The shortest way from everywhere to a place [x, z]. Two maps from the points of the net:
 * "distance" in metres, and "next", the neighbour on the way there.
 */
export function waysTo([x, z]) {
  const { points } = streetNet();
  const distance = new Map(points.map((point) => [point, 1e9]));
  const next = new Map();
  const open = new Set();
  for (const point of points) {
    const direct = Math.hypot(point.x - x, point.z - z);
    if (direct < AT_GOAL) {
      distance.set(point, direct);
      open.add(point);
    }
  }

  if (!open.size) {
    const point = nearestPoint(points, { x, z });
    distance.set(point, 0);
    open.add(point);
  }

  // Dijkstra's algorithm
  while (open.size) {
    const nearest = [...open].reduce((a, b) => (distance.get(b) < distance.get(a) ? b : a));
    open.delete(nearest);
    for (const [neighbour, step] of nearest.links) {
      const through = distance.get(nearest) + step;
      if (through < distance.get(neighbour) - 1e-6) {
        distance.set(neighbour, through);
        next.set(neighbour, nearest);
        open.add(neighbour);
      }
    }
  }

  return { distance, next };
}
