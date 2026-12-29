// Bent metal: pushes the skin of a mesh in where it was hit, and lights it softly where it is round
// and sharply where it has a crease.

const T = THREE;
const REACH = 0.5; // metres around a hit that move with it

/**
 * Gives the faces normals of their own or the mean of all faces that meet in a point, when those
 * lie closer together than "sharpest" (the cosine of the angle). "faces" are the numbers of the
 * triangles; every three points are one. "precision": points closer than 1 / precision are one.
 */
function shadeFaces({ normal, position }, faces, { precision, sharpest }) {
  const placeOf = (i) =>
    [position.getX(i), position.getY(i), position.getZ(i)]
      .map((value) => Math.round(value * precision))
      .join();
  const sums = new Map();
  const flat = [];
  const corner = new T.Vector3();
  const across = new T.Vector3();
  const along = new T.Vector3();
  for (const face of faces) {
    corner.fromBufferAttribute(position, face * 3);
    across.fromBufferAttribute(position, face * 3 + 1).sub(corner);
    along.fromBufferAttribute(position, face * 3 + 2).sub(corner);
    across.cross(along);
    if (across.lengthSq() < 1e-16) {
      continue; // all points in one line
    }

    flat.push({ face, facing: across.clone().normalize() });
    for (let k = 0; k < 3; k++) {
      const place = placeOf(face * 3 + k);
      if (!sums.has(place)) {
        sums.set(place, new T.Vector3());
      }

      sums.get(place).add(across);
    }
  }

  const mean = new T.Vector3();
  for (const { face, facing } of flat) {
    for (let i = face * 3; i < face * 3 + 3; i++) {
      mean.copy(sums.get(placeOf(i))).normalize();
      const { x, y, z } = mean.dot(facing) > sharpest ? mean : facing;
      normal.setXYZ(i, x, y, z);
    }
  }
}

/**
 * Every dent is { p, d, deep } in the mesh's own space: the place, the direction and how deep. The
 * metal goes in with a few broad folds.
 */
function dent(mesh, dents) {
  if (mesh.geometry.index) {
    const separate = mesh.geometry.toNonIndexed();
    mesh.geometry.dispose();
    mesh.geometry = separate;
  }

  const { attributes } = mesh.geometry;
  const { position } = attributes;
  const bent = new Set();
  for (const { p, d, deep } of dents) {
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i);
      const y = position.getY(i);
      const z = position.getZ(i);
      const distance = (x - p[0]) ** 2 + (y - p[1]) ** 2 + (z - p[2]) ** 2;
      const near = 1 - distance / REACH / REACH;
      if (near <= 0) {
        continue;
      }

      const folds = Math.sin(x * 17 + z * 23 + p[0] * 9) * Math.sin(y * 21 - z * 11 + p[2] * 7);
      const push = near * near * deep * (0.8 + 0.45 * folds);
      position.setXYZ(i, x + d[0] * push, y + d[1] * push, z + d[2] * push);
      if (push > 0.003) {
        bent.add(Math.floor(i / 3));
      }
    }
  }

  const faces = [...bent].sort((a, b) => a - b);
  shadeFaces(attributes, faces, { precision: 2000, sharpest: 0.86 });
  position.needsUpdate = attributes.normal.needsUpdate = true;
  mesh.geometry.computeBoundingSphere();
}

export { dent, shadeFaces };
