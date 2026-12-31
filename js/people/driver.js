// Whoever is at the wheel. steering-hands.js says where the hands hold it; the player's right one
// also goes to the gear stick for each gear, and the left arm lies in the open window. Back and head follow driving/driver-jolt.js. Everything is in the
// space of the car, see driver-arms.js.

import { ease } from '../numbers.js';
import {
  Arm,
  HANDLEBAR_RADIUS,
  PlayersArm,
  WHEEL_RADIUS,
  gesturePose,
  gripPlace,
  handlebar,
  handlebarPlace,
  wheelBar,
} from './driver-arms.js';
import { DriverHand } from './driver-hands.js';
import { makeRig } from './figure.js';
import { driving } from './in-vehicles.js';
import { areLoaded, behindDoor, lookOf, peopleMaterial } from './looks.js';
import { LIMB, jointPlaces } from './skeleton.js';
import { SteeringHands } from './steering-hands.js';
import { combine, turnBy } from './turns.js';
import { withWrists } from './wrists.js';

const T = THREE;
const SITS = 0.085; // metres from the height of the seat to the hip
const FULL_LOCK = 0.56; // radians that handlebars turn
const NO_GESTURE = { strength: 0, horn: 0, gaze: 0, isDry: false };
const HORN_BUTTON = [0.03, -0.02, 0.05]; // from the middle of the wheel
// With the elbow in the window, which is as high as the shoulder in a small car:
const LEAN_OUT = 0.06; // radians that the back leans towards it
const SHRUG = [0, 0.045, -0.035]; // metres that the shoulder goes up and ahead
const THUMB_INWARDS = new T.Vector3(-1, 0, 0); // when the palm lies on something

// Where the stick goes for a gear: to the side and along, in radians.
const GATES = { R: [0.16, -0.2], N: [0, 0] };
const gateOf = (gear) => GATES[gear] || [gear < 2 ? -0.12 : 0.1, gear % 2 ? 0.2 : -0.2];

/** The gear stick, and how far the right hand has gone over to it. */
class GearStick {
  /** "mesh" has its knob on top. */
  constructor(mesh) {
    this.mesh = mesh;
    this.gear = 'N';
    this.from = [0, 0];
    this.to = [0, 0];
    this.time = 9; // seconds since the gear was changed
    this.handOver = 0; // 0 to 1
  }

  step(dt, gear) {
    if (gear !== this.gear) {
      const [side, along] = gateOf(gear);
      this.gear = gear;
      this.from = [this.mesh.rotation.z, this.mesh.rotation.x];
      this.to = [-side, along];
      this.time = 0;
    }

    this.time += dt;
    const go = ease(this.time / 0.17);
    const move = ease((this.time - 0.17) / 0.26);
    const back = ease((this.time - 0.45) / 0.22);
    this.handOver = go * (1 - back);
    this.mesh.rotation.z = this.from[0] + (this.to[0] - this.from[0]) * move;
    this.mesh.rotation.x = this.from[1] + (this.to[1] - this.from[1]) * move;
  }

  /** Where the knob is. */
  get knob() {
    this.mesh.updateMatrix();
    return new T.Vector3(0, 0.3, 0).applyMatrix4(this.mesh.matrix);
  }
}

class Driver {
  /** "stick" is the mesh of the gear stick; only the player's car has one. */
  constructor(look, seat, stick, level) {
    const { joints, levels } = lookOf(look);
    const cut = stick ? withWrists(levels[level]) : null;
    this.isPlayer = !!cut;
    this.seat = seat;
    this.joints = cut ? [...joints, ...cut.wrists] : joints;
    this.group = new T.Group();
    this.bones = this.joints.map(() => {
      const bone = new T.Bone();
      bone.matrixAutoUpdate = false;
      this.group.add(bone);
      return bone;
    });
    const skin = new T.SkinnedMesh(
      cut ? cut.shape : levels[level],
      cut && !seat.handlebars
        ? behindDoor([seat.sill[0] - 0.035, seat.sill[1] - 0.01])
        : peopleMaterial(),
    );
    this.arms = [-1, 1].map((side) => {
      if (!cut) {
        return new Arm(side, seat, this.joints, this.bones);
      }

      const hand = new DriverHand(side, cut.skin, {
        radius: seat.handlebars ? HANDLEBAR_RADIUS : WHEEL_RADIUS,
        isWheel: !seat.handlebars,
      });
      this.group.add(hand.group);
      return new PlayersArm(side, seat, this.joints, this.bones, hand);
    });
    skin.userData.shared = true;
    skin.boundingSphere = new T.Sphere(
      new T.Vector3(-seat.side, seat.height + 0.4, seat.hip - 0.2),
      1.1,
    );
    skin.castShadow = true;
    skin.bind(makeRig(this.bones, this.joints), new T.Matrix4());
    this.group.add(skin);

    this.pose = driving(
      [-seat.side, seat.height + SITS, seat.hip],
      [seat.wheelHeight, seat.wheel],
      seat.isUpright,
    );
    this.headAtRest = this.placesOf(this.pose)[LIMB.head];
    this.headShift = new T.Vector3(); // how far a jolt has thrown the head, for the camera
    this.stick = stick && !seat.handlebars ? new GearStick(stick) : null;
    this.hands = new SteeringHands();
    this.gaze = 0; // radians to the left
  }

  placesOf({ root, turns }) {
    return jointPlaces(root, turns, 1, this.joints);
  }

  /**
   * "wheel" is how far the steering wheel is turned, "steer" the front wheels, "gear" a number, N
   * or R. "isInside": seen from the driver's eyes. "jolt" is in driving/driver-jolt.js, "temper"
   * in driver-gestures.js.
   */
  update(dt, { wheel, gear, steer, isInside, jolt, temper }) {
    const mood = temper ?? NO_GESTURE;
    this.stick?.step(dt, gear);
    this.moveHands(dt, wheel, mood, isInside);
    this.lookAround(dt, gear, steer, mood);
    const places = this.placeBody(jolt, isInside);
    for (const [i, arm] of this.arms.entries()) {
      const hand = this.hands.both[i];
      if (!this.isPlayer) {
        arm.reach(places, this.handPlace(hand, steer));
        continue;
      }

      const isTalking = mood.strength > 0.001 && arm.side < 0 === !isInside;
      arm.hold(
        places,
        this.heldBar(hand, steer, mood),
        ease(hand.away),
        isTalking ? gesturePose(mood, arm.side, isInside, this.seat) : null,
      );
    }
  }

  /** The left arm lies in the window when it is open and the right hand can steer alone. */
  moveHands(dt, wheel, { isDry, strength }, isInside) {
    if (this.seat.handlebars) {
      return;
    }

    this.hands.step(dt, wheel, {
      canRest: this.isPlayer && isDry,
      isRightBusy: this.stick?.handOver > 0.3,
      isLeftNeeded: isInside && strength > 0.05, // the right hand makes the gesture
    });
  }

  /** Into the bend, back over the shoulder in reverse, or at whoever a gesture is meant for. */
  lookAround(dt, gear, steer, { gaze, strength }) {
    const isTalking = strength > 0.3;
    const onRoad = gear === 'R' ? -0.9 : -steer * 0.55;
    const wanted = isTalking ? gaze : onRoad;
    this.gaze += (wanted - this.gaze) * Math.min(1, dt * (isTalking ? 8 : 5));
  }

  /** Puts all bones but the arms in place and returns the places of the joints. */
  placeBody(jolt, isInside) {
    const { bones, headAtRest, headShift, pose } = this;
    const elbowOut = ease(this.hands.left.away);
    const { pelvis, chest, head } = LIMB;
    const turns = [...pose.turns];
    const turnedHead = turnBy(0, this.gaze);
    let { root } = pose;
    turns[head] = turnedHead;
    if (elbowOut > 0.001) {
      turns[chest] = combine(turnBy(0, 0, LEAN_OUT * elbowOut), turns[chest]);
    }

    if (jolt) {
      const ahead = jolt.ahead.x;
      const side = jolt.side.x;
      const nod = -ahead * 0.55 - jolt.nod.x;
      const tilt = -side * 0.35 - jolt.tilt.x;
      root = [root[0], root[1], root[2] - jolt.slide.x];
      turns[pelvis] = combine(turnBy(-ahead * 0.3, 0, -side * 0.3), turns[pelvis]);
      turns[chest] = combine(turnBy(-ahead, -side * 0.25, -side), turns[chest]);
      turns[head] = combine(turnBy(nod, -jolt.look.x, tilt), turnedHead);
    }

    const places = this.placesOf({ root, turns });
    places[LIMB.leftArm] = places[LIMB.leftArm].map((value, i) => value + SHRUG[i] * elbowOut);
    headShift.set(...places[head].map((value, i) => value - headAtRest[i]));
    const quaternion = new T.Quaternion();
    turns.forEach((turn, limb) => {
      const { matrix } = bones[limb];
      matrix.makeRotationFromQuaternion(quaternion.set(...turn)).setPosition(...places[limb]);
    });
    if (isInside) {
      bones[head].matrix.makeScale(1e-4, 1e-4, 1e-4).setPosition(...places[head]);
    }

    return places;
  }

  /** Where a hand of any other driver is. */
  handPlace({ angle, lift, side }, steer) {
    const { seat } = this;
    return seat.handlebars
      ? handlebarPlace(seat, side, steer * FULL_LOCK)
      : gripPlace(seat, angle, lift);
  }

  /**
   * What a hand of the player's driver holds: the wheel, the gear stick or the horn, or it is on the
   * way from one to the other.
   */
  heldBar({ angle, lift, side }, steer, { horn }) {
    const { seat, stick } = this;
    const bar = seat.handlebars
      ? handlebar(seat, side, steer * FULL_LOCK)
      : wheelBar(seat, side, angle, lift);
    const moveTo = (point, part) => {
      bar.point.lerp(point, part);
      bar.thumb.lerp(THUMB_INWARDS, part).normalize();
      bar.centre?.multiplyScalar(1 - part);
    };

    if (side > 0 && stick?.handOver > 0) {
      moveTo(stick.knob, stick.handOver);
      bar.point.y += Math.sin(Math.min(1, stick.handOver) * Math.PI) * 0.04;
    }

    if (side > 0 && horn > 0.001) {
      const [x, y, z] = HORN_BUTTON;
      moveTo(new T.Vector3(-seat.side + x, seat.wheelHeight + y, seat.wheel + z), horn);
    }

    return bar;
  }
}

/** Nobody when the figures could not be loaded. */
const makeDriver = (look, seat, stick = null, level = 0) =>
  areLoaded() ? new Driver(look, seat, stick, level) : null;

export { makeDriver };
