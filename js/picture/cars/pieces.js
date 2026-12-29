// The parts of a car model are made of many pieces that don't touch: a bumper, a door handle, the
// ring of a lamp. This finds them, so that one of them can come loose.

const T = THREE;
const PRECISION = 5000; // points closer than 1 / PRECISION metres are one
const DEEPEST_PANE = 0.6; // metres: longer glass goes round the car in one piece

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

/**
 * For each point of the glass of a car, whether it belongs to a pane at the front or back: their
 * corners look sideways too, but they are no side windows.
 */
function pointsOfEndPanes(glass) {
  const isInEnd = new Uint8Array(glass.attributes.position.count);
  for (const { max, min, triangles } of piecesOf(glass)) {
    if (min[0] < 0 && max[0] > 0 && max[2] - min[2] < DEEPEST_PANE) {
      triangles.forEach((point) => (isInEnd[point] = 1));
    }
  }

  return isInEnd;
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

/** The box around the triangles of a shape, moved by a matrix; its other points don't count. */
function boxOf({ attributes: { position }, index }, matrix = new T.Matrix4()) {
  const box = new T.Box3();
  const point = new T.Vector3();
  for (const i of index.array) {
    box.expandByPoint(point.fromBufferAttribute(position, i).applyMatrix4(matrix));
  }

  return box;
}

/**
 * Takes triangles, three points each, out of a mesh and returns them as a mesh of their own. Those
 * that the mesh has lost already are left out.
 */
function takeOut(mesh, triangles) {
  // one number for the three points of a triangle, and which points are the first of one
  const nameOf = (list, i) => (list[i] * 2 ** 17 + list[i + 1]) * 2 ** 17 + list[i + 2];
  const isFirst = new Uint8Array(mesh.geometry.attributes.position.count);
  const taken = new Set();
  for (let i = 0; i < triangles.length; i += 3) {
    isFirst[triangles[i]] = 1;
    taken.add(nameOf(triangles, i));
  }

  const { array } = mesh.geometry.index;
  const rest = [];
  const found = [];
  for (let i = 0; i < array.length; i += 3) {
    const isTaken = isFirst[array[i]] && taken.has(nameOf(array, i));
    (isTaken ? found : rest).push(array[i], array[i + 1], array[i + 2]);
  }

  const part = new T.Mesh(shapeOf(mesh.geometry, found), mesh.material);
  part.name = mesh.name;
  part.castShadow = mesh.castShadow;
  part.receiveShadow = mesh.receiveShadow;
  mesh.geometry = shapeOf(mesh.geometry, rest);
  return part;
}

export { boxOf, piecesOf, pointsOfEndPanes, shapeOf, takeOut };
