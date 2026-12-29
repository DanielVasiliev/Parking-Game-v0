// Boxes seen from above: where their corners are, and whether and how two of them overlap. The
// town's obstacles are such boxes: { x, z } the middle, { hx, hz } half the width and length, "a"
// the heading (0 is north, -z; it grows to the right).

/** Corners [x, z] of an obstacle, in order around it. */
function boxCorners(box) {
  const cos = Math.cos(box.a || 0);
  const sin = Math.sin(box.a || 0);
  return [
    [1, 1],
    [-1, 1],
    [-1, -1],
    [1, -1],
  ].map(([i, j]) => [
    box.x + i * box.hx * cos - j * box.hz * sin,
    box.z + i * box.hx * sin + j * box.hz * cos,
  ]);
}

/** Whether a point lies inside four corners. */
function isInside([x, z], corners) {
  let side = 0;
  for (let i = 0; i < 4; i++) {
    const [fromX, fromZ] = corners[i];
    const [toX, toZ] = corners[(i + 1) % 4];
    const turn = (toX - fromX) * (z - fromZ) - (toZ - fromZ) * (x - fromX);
    if (Math.abs(turn) < 1e-9) {
      continue;
    }

    if (side && Math.sign(turn) !== side) {
      return false;
    }

    side = Math.sign(turn);
  }

  return true;
}

/** How far some corners reach along an axis. */
function reachAlong(corners, axisX, axisZ) {
  let least = 1e9;
  let most = -1e9;
  for (const [x, z] of corners) {
    const along = x * axisX + z * axisZ;
    if (along < least) {
      least = along;
    }

    if (along > most) {
      most = along;
    }
  }

  return [least, most];
}

/**
 * The overlap of two boxes, each given by its corners and heading: the "normal" [x, z] is the
 * direction that pushes the first one out, "depth" how far, and x, z is where they touch. Null
 * when they are apart.
 */
function overlap(cornersA, headingA, cornersB, headingB) {
  const QUARTER = Math.PI / 2;
  let depth = 1e9;
  let normal = null;
  for (const heading of [headingA, headingA + QUARTER, headingB, headingB + QUARTER]) {
    const axisX = Math.cos(heading);
    const axisZ = Math.sin(heading);
    const [startA, endA] = reachAlong(cornersA, axisX, axisZ);
    const [startB, endB] = reachAlong(cornersB, axisX, axisZ);
    const shared = Math.min(endA - startB, endB - startA);
    if (shared <= 0) {
      return null; // there is a gap between them
    }

    if (shared < depth) {
      const side = startA + endA > startB + endB ? 1 : -1;
      depth = shared;
      normal = [axisX * side, axisZ * side];
    }
  }

  let points = [
    ...cornersA.filter((corner) => isInside(corner, cornersB)),
    ...cornersB.filter((corner) => isInside(corner, cornersA)),
  ];
  if (!points.length) {
    points = [...cornersA, ...cornersB];
  }

  const middle = (axis) => points.reduce((sum, point) => sum + point[axis], 0) / points.length;
  return { normal, depth, x: middle(0), z: middle(1) };
}

/** The same for two obstacles. */
const overlapOf = (a, b) => overlap(boxCorners(a), a.a || 0, boxCorners(b), b.a || 0);

const touches = (a, b) => !!overlapOf(a, b);

export { boxCorners, overlap, overlapOf, touches };
