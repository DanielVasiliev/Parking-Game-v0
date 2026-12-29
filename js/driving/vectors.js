// Small helpers for vectors, which are arrays [x, y, z], and for turns, which are quaternions
// [x, y, z, w].

const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** The same direction, one long. */
function unit(vector) {
  const [x, y, z] = vector;
  const length = Math.hypot(x, y, z) || 1;
  return [x / length, y / length, z / length];
}

function rotate(x, y, z, w, vector) {
  const [vx, vy, vz] = vector;
  const tx = 2 * (y * vz - z * vy);
  const ty = 2 * (z * vx - x * vz);
  const tz = 2 * (x * vy - y * vx);
  return [
    vx + w * tx + y * tz - z * ty,
    vy + w * ty + z * tx - x * tz,
    vz + w * tz + x * ty - y * tx,
  ];
}

/** From the space of something that is turned (x its right, y its up, -z ahead) into the world. */
const toWorld = ([x, y, z, w], vector) => rotate(x, y, z, w, vector);

/** From the world into the space of something that is turned. */
const toLocal = ([x, y, z, w], vector) => rotate(-x, -y, -z, w, vector);

/** The rotation after a small further turn: "turn" is an axis times half the angle. */
function turnBy(rotation, turn, half = 1) {
  const [x, y, z, w] = rotation;
  const [a, b, c] = turn;
  const turned = [
    x + half * (a * w + b * z - c * y),
    y + half * (b * w + c * x - a * z),
    z + half * (c * w + a * y - b * x),
    w - half * (a * x + b * y + c * z),
  ];
  const length = Math.hypot(...turned);
  return turned.map((part) => part / length);
}

export { cross, dot, unit, toWorld, toLocal, turnBy };
