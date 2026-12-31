// How the player's driver holds the steering wheel, the handlebars, the gear stick or the horn:
// the hand closes round a bar, and the arm follows it. Everything is in the space of the car
// (x right, y up, -z ahead), in metres.

import { clamp } from '../numbers.js';

const T = THREE;
const vector = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);

// Where the middle of the bar lies in the closed hand of driver-hands.js: from the wrist along the
// hand, and from the back of the hand into the palm (without the bar's own radius).
const BAR = { along: 0.076, deep: 0.013 };
const BENT_BACK = 0.35; // radians: the hand hangs on the bar, the wrist below it
const LEAST_DISTANCE = 0.02; // that the wrist stays away from a stretched arm's end
const DOOR = 0.2; // from the driver's middle: elbows stay inside
const ON_SILL = { out: 0.075, up: 0.045 }; // the middle of the elbow from the edge that it lies on
const MOST_SLANT = 0.45; // radians: the bar may lie aslant in the hand, which spares the wrist

// The left arm in the window:
const BACK_INSIDE = vector(0.93, -0.25, -0.25).normalize(); // the forearm
const LOOSE = { fingers: vector(0.88, -0.42, -0.2).normalize(), palm: vector(-0.42, -0.88, 0.1) };
const OVER_THE_EDGE = 0.06; // metres that the hand is lifted between window and wheel

/**
 * The hand round a bar. "bar" is { point, thumb, radius }: a place on its axis and the way along
 * it in which the thumb lies. "way" is that of the forearm. Side 1 is the right hand, -1 the left.
 * "centre" is the way to the middle of a round bar, 1 / its radius long. "fit" says how the bar lies in
 * the hand, for closeRound in driver-hands.js.
 */
function closeHand({ centre, point, radius, thumb }, way, side) {
  const fingers = way.clone().addScaledVector(thumb, -way.dot(thumb)).normalize();
  fingers.applyAxisAngle(thumb, side * -BENT_BACK);
  const palm = vector().crossVectors(thumb, fingers).multiplyScalar(side);
  const aside = Math.asin(clamp(way.clone().normalize().dot(thumb), -1, 1));
  const slant = clamp(aside / 2, -MOST_SLANT, MOST_SLANT);
  fingers.multiplyScalar(Math.cos(slant)).addScaledVector(thumb, Math.sin(slant));
  const wrist = point
    .clone()
    .addScaledVector(fingers, -BAR.along)
    .addScaledVector(palm, -BAR.deep - radius);
  const bend = centre ? [centre.dot(fingers), -centre.dot(palm)] : [0, 0];
  return { wrist, fingers, palm, fit: { slant, bend } };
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
 * elbow to wrist, "middle" is the driver's x.
 */
function holdBar(shoulder, bar, bones, side, middle) {
  let elbow = hangElbow(shoulder, bar.point, bones, side, middle);
  let hand;
  // The hand turns with the forearm and the forearm follows the hand, so step by step.
  for (let i = 0; i < 5; i++) {
    hand = closeHand(bar, bar.point.clone().sub(elbow), side);
    elbow = hangElbow(shoulder, hand.wrist, bones, side, middle);
  }

  return { ...hand, elbow };
}

/** Where the elbow lies on the sill [x, y]: as far ahead as the upper arm allows. */
function elbowOnSill(shoulder, [x, y], upper) {
  const apartX = x - ON_SILL.out - shoulder.x;
  const apartY = y + ON_SILL.up - shoulder.y;
  const flat = Math.min(1, (upper - LEAST_DISTANCE) / Math.hypot(apartX, apartY));
  const ahead = Math.sqrt(upper * upper - (apartX * apartX + apartY * apartY) * flat * flat);
  return vector(apartX * flat, apartY * flat, -ahead).add(shoulder);
}

/**
 * The left arm at rest: the elbow lies on the door, the forearm comes back into the car, and the hand
 * is loose at the end of it, between the driver and the wheel.
 */
function restInWindow(shoulder, sill, { lower, upper }) {
  const elbow = elbowOnSill(shoulder, sill, upper);
  return {
    elbow,
    wrist: elbow.clone().addScaledVector(BACK_INSIDE, lower),
    fingers: LOOSE.fingers,
    palm: LOOSE.palm,
  };
}

/** An arm that has gone the given part of the way (0 to 1) from one hold to another. */
function onTheWay(shoulder, from, to, bones, part) {
  const wrist = from.wrist.clone().lerp(to.wrist, part);
  wrist.y += Math.sin(part * Math.PI) * OVER_THE_EDGE;
  const towards = from.elbow.clone().lerp(to.elbow, part).sub(shoulder);
  return {
    wrist,
    elbow: bendElbow(shoulder, wrist, bones, towards),
    fingers: from.fingers.clone().lerp(to.fingers, part).normalize(),
    palm: from.palm.clone().lerp(to.palm, part).normalize(),
    fit: from.fit,
  };
}

export { BAR, MOST_SLANT, holdBar, onTheWay, restInWindow };
