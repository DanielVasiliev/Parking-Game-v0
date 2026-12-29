// Turns the way the Rapier library writes them: quaternions { x, y, z, w }, vectors { x, y, z }.

/** Turned to a heading, like car.heading. */
const headingTurn = (heading) => ({
  x: 0,
  y: Math.sin(-heading / 2),
  z: 0,
  w: Math.cos(heading / 2),
});

const headingOf = (turn) =>
  Math.atan2(-2 * (turn.x * turn.z + turn.w * turn.y), 1 - 2 * (turn.x * turn.x + turn.y * turn.y));

/** 1 when it stands upright, 0 when it lies on its side, -1 upside down. */
const uprightness = (turn) => 1 - 2 * (turn.x * turn.x + turn.z * turn.z);

/** First "second", then "first". */
const combine = (first, second) => ({
  x: first.w * second.x + first.x * second.w + first.y * second.z - first.z * second.y,
  y: first.w * second.y - first.x * second.z + first.y * second.w + first.z * second.x,
  z: first.w * second.z + first.x * second.y - first.y * second.x + first.z * second.w,
  w: first.w * second.w - first.x * second.x - first.y * second.y - first.z * second.z,
});

const inverse = (turn) => ({ x: -turn.x, y: -turn.y, z: -turn.z, w: turn.w });

const turnVector = (turn, [x, y, z]) => {
  const turned = combine(combine(turn, { x, y, z, w: 0 }), inverse(turn));
  return [turned.x, turned.y, turned.z];
};

export { combine, headingOf, headingTurn, inverse, turnVector, uprightness };
