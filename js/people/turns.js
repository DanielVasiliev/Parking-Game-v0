// Turns in space for the figures. A turn is a quaternion written as a list [x, y, z, w], a point
// or a direction is [x, y, z]. Angles are in radians.

/** First the turn "second", then the turn "first". */
const combine = (first, second) => [
  first[3] * second[0] + first[0] * second[3] + first[1] * second[2] - first[2] * second[1],
  first[3] * second[1] - first[0] * second[2] + first[1] * second[3] + first[2] * second[0],
  first[3] * second[2] + first[0] * second[1] - first[1] * second[0] + first[2] * second[3],
  first[3] * second[3] - first[0] * second[0] - first[1] * second[1] - first[2] * second[2],
];

const inverse = ([x, y, z, w]) => [-x, -y, -z, w];

/** The vector after the turn. */
function turnVector([x, y, z, w], vector) {
  const a = 2 * (y * vector[2] - z * vector[1]);
  const b = 2 * (z * vector[0] - x * vector[2]);
  const c = 2 * (x * vector[1] - y * vector[0]);
  return [
    vector[0] + w * a + y * c - z * b,
    vector[1] + w * b + z * a - x * c,
    vector[2] + w * c + x * b - y * a,
  ];
}

/** Bends forward (x), twists to the left (y) and leans to the side (z), in this order. */
function turnBy(x, y = 0, z = 0) {
  const forward = [Math.sin(x / 2), 0, 0, Math.cos(x / 2)];
  if (!y && !z) {
    return forward;
  }

  const twist = [0, Math.sin(y / 2), 0, Math.cos(y / 2)];
  const side = [0, 0, Math.sin(z / 2), Math.cos(z / 2)];
  return combine(combine(twist, side), forward);
}

/** The turn of somebody who stands upright and faces this way: 0 is -z, like car.heading. */
const facing = (face) => turnBy(0, -face);

/** The turn that is "part" (0 to 1) of the way from one to the other. */
function between(from, to, part) {
  let cos = from[0] * to[0] + from[1] * to[1] + from[2] * to[2] + from[3] * to[3];
  let sign = 1; // the short way round
  if (cos < 0) {
    cos = -cos;
    sign = -1;
  }

  let ofFrom = 1 - part;
  let ofTo = part;
  if (cos < 0.9995) {
    const angle = Math.acos(cos);
    const sin = Math.sin(angle);
    ofFrom = Math.sin(ofFrom * angle) / sin;
    ofTo = Math.sin(ofTo * angle) / sin;
  }

  const turn = from.map((value, i) => value * ofFrom + to[i] * ofTo * sign);
  const length = Math.hypot(...turn);
  return turn.map((value) => value / length);
}

/** "between" for a whole list of turns. */
const allBetween = (from, to, part) => from.map((turn, i) => between(turn, to[i], part));

export { allBetween, between, combine, facing, inverse, turnBy, turnVector };
