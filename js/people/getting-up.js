// How somebody gets back on their feet after a fall: a row of poses, one after the other. Lying on
// the back goes over sitting, lying on the front over hands and knees.

import { ease } from '../numbers.js';
import {
  HANGS_ON,
  LIMB,
  jointPlaces,
  jointTurns,
  limbTurns,
  poseOf,
  restingHeight,
} from './skeleton.js';
import { between, combine, inverse, turnVector } from './turns.js';

// "tilt" is how far the pelvis leans, the rest are the angles at the joints, see skeleton.js.
const SITTING = {
  tilt: 0.2,
  chest: -0.35,
  head: -0.1,
  leftArm: [-0.75, 0, -0.3],
  rightArm: [-0.65, 0, 0.3],
  leftForearm: 0.25,
  rightForearm: 0.25,
  leftThigh: 1.9,
  leftCalf: -0.98,
  rightThigh: 1.55,
  rightCalf: -0.35,
  rightFoot: -0.2,
};
const ON_ALL_FOURS = {
  tilt: -1.3,
  chest: 0.1,
  head: 0.45,
  leftArm: 1.25,
  rightArm: 1.35,
  leftForearm: 0.2,
  rightForearm: 0.1,
  leftThigh: 1.35,
  rightThigh: 1.2,
  leftCalf: -1.55,
  rightCalf: -1.5,
  leftFoot: -0.6,
  rightFoot: -0.6,
};
const SQUATTING = {
  tilt: -0.55,
  chest: -0.25,
  head: 0.35,
  leftArm: [0.7, 0, -0.1],
  rightArm: [1.1, 0, 0.1],
  leftForearm: 0.7,
  rightForearm: 0.3,
  leftThigh: 1.95,
  leftCalf: -2,
  leftFoot: 0.6,
  rightThigh: 0.75,
  rightCalf: -1.9,
  rightFoot: -0.3,
};
const HANDS_ON_KNEES = {
  tilt: -0.6,
  chest: -0.3,
  head: 0.3,
  leftArm: [0.85, 0, -0.12],
  rightArm: [0.85, 0, 0.12],
  leftForearm: 0.35,
  rightForearm: 0.35,
  leftThigh: 1,
  leftCalf: -0.75,
  leftFoot: 0.35,
  rightThigh: 0.95,
  rightCalf: -0.7,
  rightFoot: 0.35,
};
const RUBBING_HEAD = {
  tilt: -0.04,
  chest: -0.12,
  head: [-0.15, 0.2],
  leftArm: 0.08,
  leftForearm: 0.25,
  rightArm: [1.7, 0, 0.45],
  rightForearm: 2.25,
  leftThigh: 0.06,
  leftCalf: -0.1,
  rightThigh: 0.1,
  rightCalf: -0.16,
  leftFoot: 0.08,
  rightFoot: 0.1,
};
const STANDING = {
  tilt: 0,
  leftForearm: 0.16,
  rightForearm: 0.16,
  leftArm: [0.03, 0, -0.05],
  rightArm: [0.03, 0, 0.05],
  leftCalf: -0.06,
  rightCalf: -0.06,
  leftThigh: 0.04,
  rightThigh: 0.04,
};

const CRAWLING = 1.8; // seconds for the first pose when they come out from under the car
const ON_FEET = 3; // from this step on they can be hit again

/** Seconds to get to each pose. The same pose twice: they rest for a moment. */
const stepsFrom = (first) => [
  [0.9, first],
  [0.1, first],
  [0.8, SQUATTING],
  [0.6, HANDS_ON_KNEES],
  [0.15, HANDS_ON_KNEES],
  [0.5, RUBBING_HEAD],
  [0.2, RUBBING_HEAD],
  [0.4, STANDING],
];

/** The direction they lie in, and whether on the back. */
function lyingWay(pelvis) {
  const front = turnVector(pelvis, [0, 0, -1]);
  const up = turnVector(pelvis, [0, 1, 0]);
  const isOnBack = front[1] > -0.1;
  const sign = isOnBack ? -1 : 1;
  const x = up[0] * sign;
  const z = up[2] * sign;
  const isFlat = Math.hypot(x, z) >= 0.3;
  return { isOnBack, face: isFlat ? Math.atan2(x, -z) : Math.atan2(front[0], -front[2]) };
}

/**
 * How far to move to a free spot, [0, 0] if this one will do. Somebody who ended up against a wall
 * or under the car gets up beside it.
 */
function wayToFreeSpot(x, z, isFree) {
  if (isFree(x, z)) {
    return [0, 0];
  }

  for (let distance = 0.2; distance < 5; distance += 0.2) {
    for (let angle = 0; angle < 6.28; angle += 0.5) {
      const awayX = Math.cos(angle) * distance;
      const awayZ = Math.sin(angle) * distance;
      if (isFree(x + awayX, z + awayZ)) {
        return [awayX, awayZ];
      }
    }
  }

  return [0, 0];
}

class GettingUp {
  /** "isUnderCar": they crawl out first. "touchesCar" tells whether a spot is too near the car. */
  constructor(pose, size, city, isUnderCar, touchesCar) {
    const [x, y, z] = pose.root;
    const { face, isOnBack } = lyingWay(pose.turns[LIMB.pelvis]);
    this.pose = pose;
    this.size = size;
    this.city = city;
    this.face = face;
    this.steps = stepsFrom(isOnBack ? SITTING : ON_ALL_FOURS).map(([seconds, angles]) => ({
      seconds,
      pelvis: poseOf(null, face, angles).turns[LIMB.pelvis],
      joints: jointTurns(angles),
    }));
    if (isUnderCar) {
      this.steps[0].seconds = CRAWLING;
    }

    this.from = {
      pelvis: pose.turns[LIMB.pelvis],
      joints: pose.turns.map((turn, limb) =>
        limb ? combine(inverse(pose.turns[HANGS_ON[limb]]), turn) : undefined,
      ),
    };
    this.current = 0; // which step
    this.time = 0; // seconds in this step
    this.startHeight = y;
    this.feet = null; // [x, z], where the feet stay once they are on the ground
    this.moved = 0; // the part of "away" that is done
    this.away = wayToFreeSpot(x, z, (spotX, spotZ) => {
      const isInWall =
        city.inside(spotX, spotZ) ||
        city.inside(spotX + 0.3, spotZ) ||
        city.inside(spotX - 0.3, spotZ) ||
        city.inside(spotX, spotZ + 0.3) ||
        city.inside(spotX, spotZ - 0.3);
      return !isInWall && !(isUnderCar && touchesCar([spotX, 0, spotZ]));
    });
  }

  get isOnFeet() {
    return this.current >= ON_FEET;
  }

  get isDone() {
    return this.current >= this.steps.length;
  }

  step(dt) {
    this.time += dt;
    if (this.time > this.steps[this.current].seconds) {
      this.startNext();
      if (this.isDone) {
        return;
      }
    }

    const { seconds, pelvis, joints } = this.steps[this.current];
    const part = ease(this.time / seconds);
    const turns = limbTurns(
      between(this.from.pelvis, pelvis, part),
      joints.map((turn, limb) => limb && between(this.from.joints[limb], turn, part)),
    );
    const [x, z] = this.placeFor(turns, part);
    let y = restingHeight(x, z, turns, this.size, (atX, atZ) => this.city.ground(atX, atZ));
    if (this.current === 0) {
      y = this.startHeight + (y - this.startHeight) * ease((this.time / seconds) * 2);
    }

    this.pose = { root: [x, y, z], turns };
  }

  shift(x, z) {
    const { root } = this.pose;
    this.pose = { ...this.pose, root: [root[0] + x, root[1], root[2] + z] };
    if (this.feet) {
      this.feet = [this.feet[0] + x, this.feet[1] + z];
    }
  }

  startNext() {
    const last = this.steps[this.current];
    this.time -= last.seconds;
    this.from = last;
    this.current++;
    if (this.current === 1) {
      const { root, turns } = this.pose;
      this.feet = middleOfFeet(jointPlaces(root, turns, this.size));
    }
  }

  /** The pelvis moves over the feet; before they are down, it moves to the free spot. */
  placeFor(turns, part) {
    const [x, , z] = this.pose.root;
    if (this.feet) {
      const [fromX, fromZ] = middleOfFeet(jointPlaces([0, 0, 0], turns, this.size));
      return [this.feet[0] - fromX, this.feet[1] - fromZ];
    }

    const step = part - this.moved;
    this.moved = part;
    return [x + this.away[0] * step, z + this.away[1] * step];
  }
}

function middleOfFeet(places) {
  const left = places[LIMB.leftFoot];
  const right = places[LIMB.rightFoot];
  return [(left[0] + right[0]) / 2, (left[2] + right[2]) / 2];
}

export { GettingUp };
