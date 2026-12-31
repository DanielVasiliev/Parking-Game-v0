// The arms of whoever is at the wheel: where the hands hold it, how shoulder, elbow and hand
// follow, the elbow on the window sill, and the arm of a gesture. Everything is in the space of the
// car (x right, y up, -z ahead); "seat" is the driver's place, see seatOf in
// picture/cars/car-inside.js.

import { ease } from '../numbers.js';
import { LIMB } from './skeleton.js';
import { turnBetween } from './driver-hands.js';
import { between } from './finger-poses.js';
import { holdBar, onTheWay, restInWindow } from './wheel-grip.js';

const T = THREE;
const vector = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);

const RIM = 0.19; // metres: the radius of the steering wheel
const WHEEL_RADIUS = 0.0115; // how thick the bars are that the hands hold
const HANDLEBAR_RADIUS = 0.0185;
const COLUMN_LEAN = 0.45; // radians
const FOREARM_LENGTH = 1.4; // to the middle of the hand, compared with the upper arm
const DOOR = 0.2; // metres from the driver's middle: elbows stay inside
// The gesture with the fingertips together, angles in radians:
const FOREARM_SLOPE = 0.76;
const HAND_SLOPE = 0.7; // of the palm; the fingers are bent and point straight up then
const WRIST_ROCKS = 0.3; // to each side
const FOREARM_FOLLOWS = 0.03;
const SHAKES_PER_SECOND = 3.8;
const SHARPNESS = 1.8; // how suddenly the hand turns round: 0 is a soft swing
const SHAKES_LAST = 1.35; // seconds, with the short rest
const UPWARDS = vector(0, 1, 0);
const TO_THE_RIGHT = vector(1, 0, 0);

/**
 * Where a hand holds the wheel. "angle" is in radians, clockwise from the top, "lift" (0 to 1) how
 * far it has let go.
 */
function gripPlace(seat, angle, lift) {
  const radius = RIM + 0.048 + lift * 0.02;
  const y = Math.cos(angle) * radius;
  const z = 0.012 + lift * 0.06;
  return vector(
    -seat.side + Math.sin(angle) * radius,
    seat.wheelHeight + y * Math.cos(COLUMN_LEAN) + z * Math.sin(COLUMN_LEAN),
    seat.wheel - y * Math.sin(COLUMN_LEAN) + z * Math.cos(COLUMN_LEAN),
  );
}

/** The same for handlebars that are turned by "turn" radians. */
function handlebarPlace(seat, side, turn) {
  const [halfWidth, up, back] = seat.handlebars;
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  const x = side * halfWidth;
  const turnedX = x * cos - back * sin;
  const turnedZ = back * cos + x * sin;
  const y = up + 0.028;
  return vector(
    -seat.side + turnedX,
    seat.wheelHeight + y * Math.cos(seat.columnLean) - turnedZ * Math.sin(seat.columnLean),
    seat.wheel + y * Math.sin(seat.columnLean) + turnedZ * Math.cos(seat.columnLean) + 0.02,
  );
}

/**
 * The part of the wheel that a hand of the player's driver holds, for wheel-grip.js: a place on the
 * bar, the way along it in which the thumb lies, the way to the middle of the wheel (1 / its radius
 * long), and how thick the bar is. Side 1 is the right hand, -1 the left,
 * the rest as in gripPlace.
 */
function wheelBar(seat, side, angle, lift) {
  const radius = RIM + lift * 0.02;
  const middle = vector(-seat.side, seat.wheelHeight, seat.wheel);
  const point = vector(Math.sin(angle) * radius, Math.cos(angle) * radius, lift * 0.06);
  const thumb = vector(-side * Math.cos(angle), side * Math.sin(angle), 0);
  const centre = vector(-Math.sin(angle), -Math.cos(angle), 0).divideScalar(RIM);
  return {
    point: point.applyAxisAngle(TO_THE_RIGHT, -COLUMN_LEAN).add(middle),
    thumb: thumb.applyAxisAngle(TO_THE_RIGHT, -COLUMN_LEAN),
    centre: centre.applyAxisAngle(TO_THE_RIGHT, -COLUMN_LEAN),
    radius: WHEEL_RADIUS,
    isWheel: true,
    lift,
  };
}

/** The same for handlebars that are turned by "turn" radians. */
function handlebar(seat, side, turn) {
  const [halfWidth, up, back] = seat.handlebars;
  const middle = vector(-seat.side, seat.wheelHeight, seat.wheel);
  const point = vector(side * halfWidth, 0, back).applyAxisAngle(UPWARDS, -turn);
  const thumb = vector(-side * 0.075, 0, -0.024)
    .applyAxisAngle(UPWARDS, -turn)
    .normalize();
  return {
    point: vector(0, up, 0).add(point).applyAxisAngle(TO_THE_RIGHT, seat.columnLean).add(middle),
    thumb: thumb.applyAxisAngle(TO_THE_RIGHT, seat.columnLean),
    radius: HANDLEBAR_RADIUS,
  };
}

const boneLength = (joints, from, to) =>
  Math.hypot(...joints[to].map((value, i) => value - joints[from][i]));

/** Turns a direction towards another, as far as "part" (0 to 1) says. */
const turnTo = (direction, other, part) => direction.lerp(other, part).normalize();

/** The arm of any other driver, whose hands are never seen close by. */
class Arm {
  constructor(side, seat, joints, bones) {
    this.side = side;
    this.seat = seat;
    this.shoulder = side < 0 ? LIMB.leftArm : LIMB.rightArm;
    this.elbow = side < 0 ? LIMB.leftForearm : LIMB.rightForearm;
    this.upperBone = bones[this.shoulder];
    this.lowerBone = bones[this.elbow];
    this.upper = boneLength(joints, this.shoulder, this.elbow);
    this.lower = this.upper * FOREARM_LENGTH;
  }

  /** "places" are those of the joints, "hand" is where it should be. */
  reach(places, hand) {
    const shoulder = vector(...places[this.shoulder]);
    const direction = hand.clone().sub(shoulder);
    const distance = Math.min(direction.length(), this.upper + this.lower - 0.004);
    direction.normalize();
    const elbow = this.findElbow(shoulder, direction, distance);
    const upperWay = elbow.clone().sub(shoulder).normalize();
    const lowerWay = shoulder.clone().addScaledVector(direction, distance).sub(elbow).normalize();
    this.placeBones(shoulder, upperWay, lowerWay);
  }

  /** It hangs down and a little out, and is tucked in when the door is close. */
  findElbow(shoulder, direction, distance) {
    const { lower, seat, side, upper } = this;
    const cos = (upper * upper + distance * distance - lower * lower) / (2 * upper * distance);
    const beside = upper * Math.sqrt(Math.max(0, 1 - cos * cos));
    const way = vector();
    const elbow = vector();
    for (let out = 0.45; out > -2.5; out -= 0.05) {
      way.set(side * out, -1, 0.15);
      way.addScaledVector(direction, -way.dot(direction)).normalize();
      elbow
        .copy(shoulder)
        .addScaledVector(direction, upper * cos)
        .addScaledVector(way, beside);
      if ((elbow.x + seat.side) * side < DOOR) {
        break;
      }
    }

    return elbow;
  }

  /** Returns the place of the elbow. */
  placeBones(shoulder, upperWay, lowerWay) {
    const elbow = shoulder.clone().addScaledVector(upperWay, this.upper);
    const hinge = vector().crossVectors(upperWay, lowerWay).normalize();
    const place = (bone, way, joint) => {
      const up = way.clone().negate(); // limbs hang along -y
      const back = vector().crossVectors(hinge, up);
      bone.matrix.makeBasis(hinge, up, back).setPosition(joint);
    };

    place(this.upperBone, upperWay, shoulder);
    place(this.lowerBone, lowerWay, elbow);
    return elbow;
  }
}

/** The arm of a driver whom you see from close by, with an arm and a hand of driver-hands.js. */
class PlayersArm extends Arm {
  constructor(side, seat, joints, bones, hand) {
    super(side, seat, joints, bones);
    this.lower = hand.model.wrist.distanceTo(hand.model.elbow);
    this.chestBone = bones[LIMB.chest];
    const fromChest = joints[this.shoulder].map((value, i) => value - joints[LIMB.chest][i]);
    this.fromChest = new T.Matrix4().makeTranslation(...fromChest);
    this.hand = hand;
  }

  /**
   * "bar" is what the hand holds, see wheelBar. "away" (0 to 1) is how far the arm has gone from
   * there to the open window, "gesture" comes from gesturePose.
   */
  hold(places, bar, away, gesture) {
    const { hand, lower, seat, side, upper } = this;
    const bones = { upper, lower, palm: hand.model.palm };
    const shoulder = vector(...places[this.shoulder]);
    let grip = holdBar(shoulder, bar, bones, side, -seat.side);
    let pose = away < 1 ? hand.closeRound(bar, grip) : hand.poses.rest;
    if (away > 0) {
      const rest = restInWindow(shoulder, [-seat.sill[0], seat.sill[1]], bones);
      grip = onTheWay(shoulder, grip, rest, bones, away);
      pose = between(pose, hand.poses.rest, away);
    }

    const { fingers, palm } = grip;
    const upperWay = grip.elbow.clone().sub(shoulder).normalize();
    const lowerWay = grip.wrist.clone().sub(grip.elbow).normalize();
    if (gesture) {
      const { strength } = gesture;
      turnTo(upperWay, gesture.elbow.clone().sub(shoulder).normalize(), strength);
      turnTo(lowerWay, gesture.forearm, strength);
      const turn = turnBetween(fingers, palm, gesture.fingers, gesture.palm);
      turn.slerp(new T.Quaternion(), 1 - strength);
      fingers.applyQuaternion(turn);
      palm.applyQuaternion(turn);
      pose = between(pose, hand.poses[gesture.kind], strength);
    }

    const elbow = this.placeBones(shoulder, upperWay, lowerWay);
    const wrist = elbow.clone().addScaledVector(lowerWay, lower);
    const chest = this.chestBone.matrix.clone().multiply(this.fromChest);
    hand.show({ chest, shoulder, elbow, wrist, fingers, palm, pose });
  }

  /** The sleeves follow the detailed arm, whose joints do not hang quite straight. */
  placeBones(shoulder, upperWay, lowerWay) {
    const { elbow: restUpper, wrist } = this.hand.model;
    const elbow = shoulder.clone().addScaledVector(upperWay, this.upper);
    const hinge = vector().crossVectors(upperWay, lowerWay);
    const place = (bone, rest, way, joint) =>
      bone.matrix
        .makeRotationFromQuaternion(turnBetween(rest, TO_THE_RIGHT, way, hinge))
        .setPosition(joint);
    const mirrored = (rest) => vector(rest.x * this.side, rest.y, rest.z);
    place(this.upperBone, mirrored(restUpper), upperWay, shoulder);
    place(this.lowerBone, mirrored(wrist.clone().sub(restUpper)), lowerWay, elbow);
    return elbow;
  }
}

// ---------- gestures

/**
 * An arm that talks, out of the window on the left or in front of the windscreen on the right:
 * where the elbow goes and where forearm, fingers and palm point. "isInside": seen from the
 * driver's eyes. "temper" is in driver-gestures.js.
 */
function gesturePose(temper, side, isInside, seat) {
  const { beat, kind, strength } = temper;
  const isOutside = side < 0;
  const elbow = isOutside
    ? vector(-seat.sill[0] - 0.06, seat.sill[1] + 0.06, seat.wheel + 0.2)
    : vector(-seat.side + (isInside ? 0.235 : 0.34), seat.sill[1] - 0.1, seat.wheel + 0.15);
  const arm =
    kind === 'purse'
      ? fingersTogether(beat, elbow, isOutside, isInside)
      : palmUp(beat, elbow, isOutside, isInside);
  return { kind, strength, ...arm };
}

/** How low the open hand is: it chops down hard, stops dead with a small bounce, is lifted. */
function chop(beat) {
  const round = (beat * 1.9 + 0.25) % 1;
  if (round < 0.5) {
    return 1 - ease(round / 0.5);
  }

  if (round < 0.62) {
    return ((round - 0.5) / 0.12) ** 2;
  }

  const after = (round - 0.62) / 0.38;
  return 1 - 0.13 * Math.sin(after * Math.PI) * (1 - after);
}

function palmUp(beat, elbow, isOutside, isInside) {
  const down = chop(beat);
  const angle = (isOutside ? 1.2 : 1.14) - down * (isOutside ? 1.25 : 0.52);
  const inFront = isInside ? -0.6 : -0.1;
  const across = isOutside ? -0.5 : inFront;
  const length = Math.hypot(across, 0.85);
  const pointing = (up) =>
    vector((across / length) * Math.cos(up), Math.sin(up), (-0.85 / length) * Math.cos(up));
  const rise = Math.sin(angle);
  return {
    elbow: elbow.add(vector(0, 0.05 * (1 - down), 0)),
    forearm: pointing(angle).normalize(),
    fingers: pointing(angle - 0.12 + 0.3 * (1 - down)).normalize(),
    palm: vector(
      (-across / length) * rise,
      Math.max(0.05, Math.cos(angle)),
      (0.85 / length) * rise,
    ),
  };
}

/**
 * All fingertips together and up. The forearm slopes up and keeps almost still, and the hand rocks
 * at the wrist: the tips go towards the driver and away again. The palm looks up and at the driver.
 */
function fingersTogether(beat, elbow, isOutside, isInside) {
  const rock = shake(beat);
  const inFront = isInside ? -0.75 : -0.2;
  const across = isOutside ? -0.45 : inFront;
  const away = vector(across, 0, -1).normalize();
  const pointing = (up) => away.clone().multiplyScalar(Math.cos(up)).setY(Math.sin(up));
  const hand = HAND_SLOPE + rock * WRIST_ROCKS;
  return {
    elbow,
    forearm: pointing(FOREARM_SLOPE + rock * FOREARM_FOLLOWS),
    fingers: pointing(hand),
    palm: pointing(hand + Math.PI / 2),
  };
}

/** From -1 to 1 and back: a few quick ones, a short rest, and again. */
function shake(beat) {
  const round = beat % SHAKES_LAST;
  const isOver =
    ease((round - SHAKES_LAST + 0.3) / 0.12) * (1 - ease((round - SHAKES_LAST + 0.1) / 0.1));
  const swing = Math.sin(beat * 2 * Math.PI * SHAKES_PER_SECOND);
  return (Math.tanh(swing * SHARPNESS) / Math.tanh(SHARPNESS)) * (1 - 0.85 * isOver);
}

export {
  Arm,
  HANDLEBAR_RADIUS,
  PlayersArm,
  WHEEL_RADIUS,
  gesturePose,
  gripPlace,
  handlebar,
  handlebarPlace,
  wheelBar,
};
