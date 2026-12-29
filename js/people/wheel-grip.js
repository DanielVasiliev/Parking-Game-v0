// How the player's driver holds the steering wheel, the handlebars, the gear stick or the horn:
// the hand closes round a bar, and the arm follows it. Everything is in the space of the car
// (x right, y up, -z ahead), in metres.

import { clamp } from '../numbers.js';

const T = THREE;
const vector = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);

// Where the middle of the bar lies in the closed hand of driver-hands.js: from the wrist along the
// hand, and from the back of the hand into the palm (without the bar's own radius).
const BAR = { along: 0.086, deep: 0.015 };
const LEAST_DISTANCE = 0.02; // that the wrist stays away from a stretched arm's end
const BEND_COUNTS = 0.2; // metres of reach for a radian that the wrist is bent
const DOOR = 0.2; // from the driver's middle: elbows stay inside

/**
 * The hand round a bar. "bar" is { point, thumb, radius }: a place on its axis and the way along
 * it in which the thumb lies. "way" is that of the forearm. Side 1 is the right hand, -1 the left.
 */
function closeHand({ point, radius, thumb }, way, side) {
  const fingers = way.clone().addScaledVector(thumb, -way.dot(thumb)).normalize();
  const palm = vector().crossVectors(thumb, fingers).multiplyScalar(side);
  const wrist = point
    .clone()
    .addScaledVector(fingers, -BAR.along)
    .addScaledVector(palm, -BAR.deep - radius);
  return { wrist, fingers, palm };
}

/** The place of the elbow between shoulder and wrist, on the side of "towards" (a direction). */
function bendElbow(shoulder, wrist, { lower, upper }, towards) {
  const way = wrist.clone().sub(shoulder);
  const distance = Math.min(way.length(), upper + lower - 0.004);
  way.normalize();
  const cos = clamp(
    (upper * upper + distance * distance - lower * lower) / (2 * upper * distance),
    -1,
    1,
  );
  const aside = towards.clone().addScaledVector(way, -towards.dot(way)).normalize();
  return shoulder
    .clone()
    .addScaledVector(way, upper * cos)
    .addScaledVector(aside, upper * Math.sqrt(1 - cos * cos));
}

/** Down and a little out, tucked in when the door is close. "middle" is the driver's x. */
function hangElbow(shoulder, wrist, bones, side, middle) {
  let elbow;
  for (let out = 0.45; out > -2.5; out -= 0.05) {
    elbow = bendElbow(shoulder, wrist, bones, vector(side * out, -1, 0.15));
    if ((elbow.x - middle) * side < DOOR) {
      break;
    }
  }

  return elbow;
}

/**
 * The whole arm for a hand on a bar. "bones" are the lengths { upper, lower } from shoulder to
 * elbow to wrist. "rest" (0 to 1) is how much the elbow lies on the window sill at "sill".
 */
function holdBar(shoulder, bar, bones, side, { middle, rest = 0, sill }) {
  let elbow = hangElbow(shoulder, bar.point, bones, side, middle);
  let hand;
  // The hand turns with the forearm and the forearm follows the hand, so step by step.
  for (let i = 0; i < 4; i++) {
    hand = closeHand(bar, bar.point.clone().sub(elbow), side);
    elbow = hangElbow(shoulder, hand.wrist, bones, side, middle);
    if (rest > 0.001) {
      const towards = elbow.lerp(sill, rest).sub(shoulder);
      elbow = bendElbow(shoulder, hand.wrist, bones, towards);
    }
  }

  return { ...hand, elbow };
}

/** Where the elbow lies on the sill [x, y]: as far ahead as the upper arm allows. */
function elbowOnSill(shoulder, [x, y], upper) {
  const apartX = x - shoulder.x;
  const apartY = y - shoulder.y;
  const flat = Math.min(1, (upper - LEAST_DISTANCE) / Math.hypot(apartX, apartY));
  const ahead = Math.sqrt(upper * upper - (apartX * apartX + apartY * apartY) * flat * flat);
  return vector(apartX * flat, apartY * flat, -ahead).add(shoulder);
}

/**
 * The place on the wheel where the hand lies while the elbow rests: one of "bars" that it reaches
 * without the wrist bending much.
 */
function nearestBar(bars, elbow, lower, side) {
  const errorOf = (bar) => {
    const way = bar.point.clone().sub(elbow).normalize();
    const { wrist } = closeHand(bar, way, side);
    const bend = Math.asin(Math.abs(way.dot(bar.thumb)));
    return Math.abs(wrist.distanceTo(elbow) - lower) + bend * BEND_COUNTS;
  };

  return bars.reduce((best, bar) => (errorOf(bar) < errorOf(best) ? bar : best));
}

export { elbowOnSill, holdBar, nearestBar };
