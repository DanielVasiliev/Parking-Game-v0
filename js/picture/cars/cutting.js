// Cuts the triangles of a car's bodywork: small enough to bend, and along the edge of a door so that
// it can open.

const T = THREE;
const ROUNDS = 6; // of cutting long edges in half

/** The numbers of a shape in lists that can grow: points, and what each of them has. */
class GrowingShape {
  constructor({ attributes, index }) {
    this.names = Object.keys(attributes);
    this.lists = this.names.map((name) => Array.from(attributes[name].array));
    this.sizes = this.names.map((name) => attributes[name].itemSize);
    this.positions = this.lists[this.names.indexOf('position')];
    this.triangles = Array.from(index.array);
    this.between = new Map(); // points that were added, by the edge they are on
  }

  /** A new point on the edge from a to b, "part" of the way. The same edge gives the same point. */
  pointBetween(a, b, part = 0.5) {
    const key = Math.min(a, b) * 1e7 + Math.max(a, b);
    let point = this.between.get(key);
    if (point === undefined) {
      point = this.positions.length / 3;
      this.between.set(key, point);
      this.lists.forEach((list, i) => {
        const size = this.sizes[i];
        for (let k = 0; k < size; k++) {
          list.push(list[a * size + k] * (1 - part) + list[b * size + k] * part);
        }
      });
    }

    return point;
  }

  geometry() {
    const shape = new T.BufferGeometry();
    this.names.forEach((name, i) => {
      shape.setAttribute(name, new T.Float32BufferAttribute(this.lists[i], this.sizes[i]));
    });
    return shape.setIndex(this.triangles);
  }
}

/**
 * Cuts long edges in half until none is longer than "longest" metres: a large flat triangle can't
 * bend. Two triangles that meet cut their edge in the same place, so no holes appear.
 */
function refine(shape, longest) {
  const growing = new GrowingShape(shape);
  const { positions } = growing;
  const isLong = (a, b) => {
    const x = positions[a * 3] - positions[b * 3];
    const y = positions[a * 3 + 1] - positions[b * 3 + 1];
    const z = positions[a * 3 + 2] - positions[b * 3 + 2];
    return x * x + y * y + z * z > longest * longest;
  };

  const middleOf = (a, b) => growing.pointBetween(a, b);
  for (let round = 0; round < ROUNDS; round++) {
    const { triangles } = growing;
    const next = [];
    growing.between.clear();
    for (let i = 0; i < triangles.length; i += 3) {
      cutTriangle(next, triangles.slice(i, i + 3), isLong, middleOf);
    }

    growing.triangles = next;
    if (!growing.between.size) {
      break;
    }
  }

  return growing.geometry();
}

function cutTriangle(triangles, [a, b, c], isLong, middleOf) {
  const cuts = [isLong(a, b), isLong(b, c), isLong(c, a)];
  const count = cuts.filter(Boolean).length;
  if (!count) {
    triangles.push(a, b, c);
  } else if (count === 3) {
    const [ab, bc, ca] = [middleOf(a, b), middleOf(b, c), middleOf(c, a)];
    triangles.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
  } else {
    // turned so that the first edge is cut, and with two cuts the second one too
    const first = count === 1 ? cuts.indexOf(true) : (cuts.indexOf(false) + 1) % 3;
    const [p, q, r] = [a, b, c, a, b].slice(first, first + 3);
    const pq = middleOf(p, q);
    if (count === 1) {
      triangles.push(p, pq, r, pq, q, r);
    } else {
      const qr = middleOf(q, r);
      triangles.push(pq, q, qr, p, pq, qr, p, qr, r);
    }
  }
}

/**
 * Cuts both sides of a car along an outline: a list of [z, y] around it, bulging outwards
 * everywhere. Afterwards every triangle there lies wholly inside or outside.
 */
function cutAlong(shape, outline, halfWidth) {
  const growing = new GrowingShape(shape);
  const { positions } = growing;
  const zs = outline.map(([z]) => z);
  const ys = outline.map(([, y]) => y);
  const [z0, z1, y0, y1] = [Math.min(...zs), Math.max(...zs), Math.min(...ys), Math.max(...ys)];
  const isNear = (points) => {
    const reaches = (axis, low, high) => {
      const values = points.map((point) => positions[point * 3 + axis]);
      return Math.max(...values) > low && Math.min(...values) < high;
    };

    return (
      points.every((point) => Math.abs(positions[point * 3]) > halfWidth * 0.55) &&
      reaches(2, z0, z1) &&
      reaches(1, y0, y1)
    );
  };

  outline.forEach(([fromZ, fromY], i) => {
    const [toZ, toY] = outline[(i + 1) % outline.length];
    const side = (point) => {
      const z = positions[point * 3 + 2] - fromZ;
      const y = positions[point * 3 + 1] - fromY;
      const distance = (toZ - fromZ) * y - (toY - fromY) * z;
      return Math.abs(distance) < 1e-5 ? 0 : distance;
    };

    const { triangles } = growing;
    const next = [];
    growing.between.clear();
    for (let k = 0; k < triangles.length; k += 3) {
      const corners = triangles.slice(k, k + 3);
      if (isNear(corners)) {
        splitByLine(next, corners, corners.map(side), growing);
      } else {
        next.push(...corners);
      }
    }

    growing.triangles = next;
  });
  return growing.geometry();
}

/** "sides" says for each corner how far it is on one side of the line, or minus on the other. */
function splitByLine(triangles, corners, sides, growing) {
  if (Math.min(...sides) >= 0 || Math.max(...sides) <= 0) {
    triangles.push(...corners);
    return;
  }

  for (const sign of [1, -1]) {
    const part = []; // the corners on this side and the points on the line, in order
    for (let i = 0; i < 3; i++) {
      const j = (i + 1) % 3;
      if (sides[i] * sign >= 0) {
        part.push(corners[i]);
      }

      if (sides[i] * sides[j] < 0) {
        const [a, b] = corners[i] < corners[j] ? [i, j] : [j, i];
        const along = sides[a] / (sides[a] - sides[b]);
        part.push(growing.pointBetween(corners[a], corners[b], along));
      }
    }

    for (let i = 2; i < part.length; i++) {
      triangles.push(part[0], part[i - 1], part[i]);
    }
  }
}

/** The points of all triangles whose middle lies inside an outline, on one side of the car. */
function trianglesInside({ attributes: { position }, index }, outline, side, halfWidth) {
  const inside = [];
  const { array } = index;
  for (let i = 0; i < array.length; i += 3) {
    const corners = [array[i], array[i + 1], array[i + 2]];
    const mean = (axis) =>
      corners.reduce((sum, point) => sum + position.array[point * 3 + axis], 0) / 3;
    if (mean(0) * side > halfWidth * 0.55 && isInside(outline, mean(2), mean(1))) {
      inside.push(...corners);
    }
  }

  return inside;
}

/** Whether a point is inside an outline that bulges outwards everywhere, or this close to it. */
function isInside(outline, z, y, margin = 0) {
  const turns = outline.map(([fromZ, fromY], i) => {
    const [toZ, toY] = outline[(i + 1) % outline.length];
    const across = (toZ - fromZ) * (y - fromY) - (toY - fromY) * (z - fromZ);
    return across / Math.hypot(toZ - fromZ, toY - fromY);
  });
  return turns.every((turn) => turn > -margin) || turns.every((turn) => turn < margin);
}

export { cutAlong, isInside, refine, trianglesInside };
