// Bends the arm of whoever drives a car that you can look into, from the shoulder to the
// fingertips. arm-models.js has the skin, finger-poses.js the poses of the fingers, wheel-grip.js says
// where the hand goes. Everything outside of the hand is in the space of the car, in metres.

import { between, gripPose, loosePose, openPose, pursedPose } from './finger-poses.js';

const T = THREE;
const TWISTS = 3; // pieces of the forearm after the first, as in tools/driver-arms.mjs
const FINGER_JOINTS = 15;
const MIRROR = new T.Matrix4().makeScale(-1, 1, 1);
const HINGE = new T.Vector3(1, 0, 0); // of the elbow of a hanging arm
const LETS_GO = 0.6; // how loose the fingers are that move along the wheel

/** The turn that brings "way" and, as far as that allows, "aside" to where they should point. */
function turnBetween(way, aside, wantedWay, wantedAside) {
  const basis = (first, second) => {
    const x = first.clone().normalize();
    const z = new T.Vector3().crossVectors(x, second).normalize();
    return new T.Matrix4().makeBasis(x, new T.Vector3().crossVectors(z, x), z);
  };

  return new T.Quaternion().setFromRotationMatrix(
    basis(wantedWay, wantedAside).multiply(basis(way, aside).transpose()),
  );
}

/** Turns round "joint" and brings it to "place". */
const turnRound = (matrix, turn, joint, place) =>
  matrix
    .makeRotationFromQuaternion(turn)
    .setPosition(place.clone().sub(joint.clone().applyQuaternion(turn)));

/** Only the part of a turn that goes round "axis". */
function twistOf(turn, axis) {
  const along = turn.x * axis.x + turn.y * axis.y + turn.z * axis.z;
  const twist = new T.Quaternion(axis.x * along, axis.y * along, axis.z * along, turn.w);
  if (twist.w < 0) {
    twist.set(-twist.x, -twist.y, -twist.z, -twist.w); // the short way round
  }

  return twist.normalize();
}

class DriverHand {
  /** The arm on one side (-1: left, 1: right). "model" comes from arm-models.js. */
  constructor(side, model, material = model.material) {
    this.side = side;
    this.model = model;
    this.group = new T.Group();
    const count = 4 + TWISTS + 1 + FINGER_JOINTS + 1; // the last one is the chest
    this.bones = Array.from({ length: count }, () => {
      const bone = new T.Bone();
      bone.matrixAutoUpdate = false;
      this.group.add(bone);
      return bone;
    });
    // The bones hold the whole way from the hanging arm to the bent one.
    const inverses = this.bones.map(() => new T.Matrix4());
    this.skin = new T.SkinnedMesh(model.shapes[side < 0 ? 'left' : 'right'], material);
    this.skin.userData.shared = true;
    this.skin.castShadow = true;
    this.skin.frustumCulled = false;
    this.skin.bind(new T.Skeleton(this.bones, inverses), new T.Matrix4());
    this.group.add(this.skin);
    this.poses = {
      rest: loosePose(model.fingers),
      wave: openPose(model.fingers),
      purse: pursedPose(model.fingers),
    };
  }

  /** The left arm is bent like a right one and mirrored at the end. */
  mirrored(vector) {
    return new T.Vector3(vector.x * this.side, vector.y, vector.z);
  }

  /** Where the hand's space goes for a wrist, a way of the fingers and a way that the palm looks. */
  spaceOf({ fingers, palm, wrist }) {
    const up = this.mirrored(fingers).normalize();
    const back = this.mirrored(palm).negate();
    back.addScaledVector(up, -back.dot(up)).normalize();
    const right = new T.Vector3().crossVectors(up, back);
    return new T.Matrix4().makeBasis(right, up, back).setPosition(this.mirrored(wrist));
  }

  /** The fingers closed round "bar", see wheel-grip.js, with the hand where "grip" says. */
  closeRound(bar, grip) {
    const intoHand = this.spaceOf(grip).invert();
    const way = (vector) => this.mirrored(vector).transformDirection(intoHand);
    const pose = gripPose(this.model.fingers, {
      point: this.mirrored(bar.point).applyMatrix4(intoHand),
      thumb: way(bar.thumb),
      centre: bar.centre && way(bar.centre).multiplyScalar(bar.centre.length()),
      radius: bar.radius,
      isWheel: bar.isWheel,
    });
    return bar.lift ? between(pose, this.poses.rest, bar.lift * LETS_GO) : pose;
  }

  /**
   * Shows the arm. "wrist" is as far from the elbow as the forearm is long, "fingers" is the way the hand
   * points, "palm" where the palm looks, and "pose" that of the fingers. "chest" is the movement of the
   * chest since it was upright, seen from the shoulder; without it the skin there follows the arm.
   */
  show({ chest, elbow, fingers, palm, pose, shoulder, wrist }) {
    const { model } = this;
    const places = [shoulder, elbow, wrist].map((place) => this.mirrored(place));
    const upperWay = places[1].clone().sub(places[0]);
    const lowerWay = places[2].clone().sub(places[1]);
    const hinge = new T.Vector3().crossVectors(upperWay, lowerWay);
    const restLower = model.wrist.clone().sub(model.elbow);
    const upper = turnBetween(model.elbow, HINGE, upperWay, hinge);
    const fore = turnBetween(restLower, HINGE, lowerWay, hinge);
    const space = this.spaceOf({ fingers, palm, wrist });
    const hand = space.clone().multiply(model.hand.clone().invert());
    const handTurn = new T.Quaternion().setFromRotationMatrix(hand);

    const matrices = this.bones.map(({ matrix }) => matrix);
    const [upperArm, elbowHalf, ...rest] = matrices;
    turnRound(upperArm, upper, new T.Vector3(), places[0]);
    turnRound(elbowHalf, upper.clone().slerp(fore, 0.5), model.elbow, places[1]);
    const axis = restLower.normalize();
    const twist = twistOf(fore.clone().invert().multiply(handTurn), axis);
    let turn;
    for (let piece = 0; piece <= TWISTS; piece++) {
      turn = fore.clone().multiply(new T.Quaternion().slerp(twist, piece / TWISTS));
      turnRound(rest[piece], turn, model.elbow, places[1]);
    }

    const [wristHalf, handBone, ...fingerBones] = rest.slice(TWISTS + 1);
    turnRound(wristHalf, turn.slerp(handTurn, 0.5), model.wrist, places[2]);
    handBone.copy(hand);
    this.bendFingers(fingerBones, pose, space);
    const chestBone = matrices.at(-1);
    if (chest) {
      chestBone.copy(chest);
      if (this.side < 0) {
        chestBone.premultiply(MIRROR).multiply(MIRROR);
      }
    } else {
      chestBone.copy(upperArm);
    }

    for (const matrix of matrices) {
      matrix.premultiply(this.side < 0 ? MIRROR : new T.Matrix4());
    }

    this.bones.forEach((bone) => (bone.matrixWorldNeedsUpdate = true));
  }

  bendFingers(matrices, pose, space) {
    const intoHand = this.model.hand.clone().invert();
    this.model.fingers.forEach(({ joints }, finger) => {
      const all = new T.Quaternion();
      const place = joints[0].clone();
      for (let i = 0; i < 3; i++) {
        const matrix = matrices[finger * 3 + i];
        all.multiply(pose[finger * 3 + i]);
        turnRound(matrix, all, joints[i], place);
        matrix.premultiply(space).multiply(intoHand);
        place.add(joints[i + 1].clone().sub(joints[i]).applyQuaternion(all));
      }
    });
  }
}

export { DriverHand, turnBetween };
