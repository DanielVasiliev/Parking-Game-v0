// The parts of a car model are made of many pieces that don't touch: a bumper, a door handle, the
// ring of a lamp. This finds them, so that one of them can come loose.

const T = THREE;
const PRECISION = 5000; // points closer than 1 / PRECISION metres are one

/** Every piece as { triangles, min, max }: numbers of points, and the box around them as [x, y, z]. */
function piecesOf({ attributes: { position }, index }) {
  const parents = findSamePoints(position);
  const rootOf = (point) => {
    let root = point;
    while (parents[root] !== root) {
      parents[root] = parents[parents[root]];
      root = parents[root];
    }

    return root;
  };

  const { array } = index;
  for (let i = 0; i < array.length; i += 3) {
    const root = rootOf(array[i]);
    parents[rootOf(array[i + 1])] = root;
    parents[rootOf(array[i + 2])] = root;
  }

  const pieces = new Map();
  for (const point of array) {
    const root = rootOf(point);
    if (!pieces.has(root)) {
      pieces.set(root, { triangles: [], min: [9, 9, 9], max: [-9, -9, -9] });
    }

    const { max, min, triangles } = pieces.get(root);
    triangles.push(point);
    for (let axis = 0; axis < 3; axis++) {
      const value = position.array[point * 3 + axis];
      min[axis] = Math.min(min[axis], value);
      max[axis] = Math.max(max[axis], value);
    }
  }

  return [...pieces.values()];
}

/** For each point the first one in the same place. */
function findSamePoints({ array, count }) {
  const first = new Map();
  const same = new Uint32Array(count);
  const whole = (value) => Math.round(value * PRECISION) + 50000;
  for (let i = 0; i < count; i++) {
    const place =
      (whole(array[i * 3]) * 1e5 + whole(array[i * 3 + 1])) * 1e5 + whole(array[i * 3 + 2]);
    if (!first.has(place)) {
      first.set(place, i);
    }

    same[i] = first.get(place);
  }

  return same;
}

/** A shape made of some triangles of another one. Both share their points, so they bend together. */
function shapeOf({ attributes }, triangles) {
  const shape = new T.BufferGeometry();
  for (const [name, attribute] of Object.entries(attributes)) {
    shape.setAttribute(name, attribute);
  }

  return shape.setIndex(triangles);
}

/** Takes pieces out of a mesh and returns them as a mesh of their own. */
function takeOut(mesh, pieces) {
  const triangles = pieces.flatMap((piece) => piece.triangles);
  const taken = new Set(triangles);
  const rest = Array.from(mesh.geometry.index.array).filter((point) => !taken.has(point));
  const part = new T.Mesh(shapeOf(mesh.geometry, triangles), mesh.material);
  part.castShadow = mesh.castShadow;
  part.receiveShadow = mesh.receiveShadow;
  mesh.geometry = shapeOf(mesh.geometry, rest);
  return part;
}

export { piecesOf, shapeOf, takeOut };
