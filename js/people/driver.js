// Whoever is at the wheel. The hands hold the rim and take a new grip on long turns; the player's
// right one goes to the gear stick for each gear, and the left elbow lies in the open window when
// there is little to steer. Back and head follow driving/driver-jolt.js. Everything is in the
// space of the car, see driver-arms.js.

import { clamp, ease } from '../numbers.js';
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
import { combine, turnBy } from './turns.js';
import { withWrists } from './wrists.js';

const T = THREE;
const DEGREE = Math.PI / 180;
const SITS = 0.085; // metres from the height of the seat to the hip
const NEW_GRIP = 0.24; // seconds
const FULL_LOCK = 0.56; // radians that handlebars turn
const NO_GESTURE = { strength: 0, horn: 0, gaze: 0, isDry: false };
const HORN_BUTTON = [0.03, -0.02, 0.05]; // from the middle of the wheel
// With the elbow in the window, which is as high as the shoulder in a small car:
const LEAN_OUT = 0.06; // radians that the back leans towards it
const SHRUG = [0, 0.045, -0.035]; // metres that the shoulder goes up and ahead
const HIGHER_HOLD = 0.1; // radians round the wheel that the hand goes up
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

/** One hand on the wheel: side -1 is left, 1 right. */
class Grip {
  constructor(side) {
    this.side = side;
    this.off = 0; // how far the wheel has carried it from its usual place, radians
    this.from = 0; // these two while it takes a new grip
    this.to = 0;
    this.part = 1; // of the way there, 1 when it holds the wheel
  }

  get isHolding() {
    return this.part >= 1;
  }

  /** How far it is off the rim, 0 to 1. */
  get lift() {
    return this.isHolding ? 0 : Math.sin(this.part * Math.PI);
  }

  takeNewGrip(dt) {
    this.part = Math.min(1, this.part + dt / NEW_GRIP);
    this.off = this.from + (this.to - this.from) * ease(this.part);
  }

  /** The wheel turned by "turned" radians. "canLetGo": the other hand holds it. */
  follow(turned, canLetGo) {
    this.off += turned;
    const isFar = Math.abs(this.off) > 55 * DEGREE;
    const isIdle = Math.abs(turned) < 0.002 && Math.abs(this.off) > 14 * DEGREE;
    if ((isFar || isIdle) && canLetGo) {
      this.from = this.off;
      this.to = isFar ? -Math.sign(this.off) * 30 * DEGREE : 0;
      this.part = 0;
    }

    this.off = clamp(this.off, -2, 2);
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

      const hand = new DriverHand(
        side,
        cut.skin,
        seat.handlebars ? HANDLEBAR_RADIUS : WHEEL_RADIUS,
      );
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
    this.grips = [new Grip(-1), new Grip(1)];
    this.lastWheel = null;
    this.gaze = 0; // radians to the left
    this.elbowOut = 0; // 0 to 1
    this.calmFor = 0; // seconds with little to steer
    this.isNew = true;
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
    const turned = this.lastWheel === null || this.seat.handlebars ? 0 : wheel - this.lastWheel;
    this.lastWheel = wheel;
    this.stick?.step(dt, gear);
    this.moveGrips(dt, turned);
    this.restElbow(dt, gear, steer, mood);
    this.lookAround(dt, gear, steer, mood);
    const places = this.placeBody(jolt, isInside);
    for (const [i, arm] of this.arms.entries()) {
      const grip = this.grips[i];
      if (!this.isPlayer) {
        arm.reach(places, this.handPlace(grip, steer));
        continue;
      }

      const isTalking = mood.strength > 0.001 && arm.side < 0 === !isInside;
      arm.hold(
        places,
        this.heldBar(grip, steer, mood),
        arm.side < 0 ? this.elbowOut : 0,
        isTalking ? gesturePose(mood, arm.side, isInside, this.seat) : null,
      );
    }
  }

  moveGrips(dt, turned) {
    const sinceGear = this.stick ? this.stick.time : 9;
    for (const [i, grip] of this.grips.entries()) {
      const other = this.grips[1 - i];
      if (!grip.isHolding) {
        grip.takeNewGrip(dt);
      } else if (grip.side > 0 && sinceGear < 0.5) {
        grip.off = sinceGear > 0.2 ? 0 : grip.off; // it is at the gear stick
      } else {
        const isOtherAway = other.side > 0 && sinceGear < 0.7;
        grip.follow(turned, other.isHolding && !isOtherAway);
      }
    }
  }

  /** Small corrections with the elbow out, real turns with both hands. */
  restElbow(dt, gear, steer, { isDry }) {
    const [left] = this.grips;
    const isCalm =
      isDry &&
      !this.seat.handlebars &&
      gear !== 'R' &&
      Math.abs(left.off) < 0.3 &&
      left.isHolding &&
      Math.abs(steer) < 0.22;
    this.calmFor = isCalm ? this.calmFor + dt : 0;
    const wanted = isCalm && (this.calmFor > 0.6 || this.isNew) ? 1 : 0;
    this.elbowOut += (wanted - this.elbowOut) * Math.min(1, dt * (isCalm ? 3.5 : 9));
    this.isNew = false;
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
    const { bones, elbowOut, headAtRest, headShift, pose } = this;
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
  handPlace({ lift, off, side }, steer) {
    const { seat } = this;
    return seat.handlebars
      ? handlebarPlace(seat, side, steer * FULL_LOCK)
      : gripPlace(seat, side, off, lift);
  }

  /**
   * What a hand of the player's driver holds: the wheel, the gear stick or the horn, or it is on the
   * way from one to the other.
   */
  heldBar({ lift, off, side }, steer, { horn }) {
    const { seat, stick } = this;
    const bar = seat.handlebars
      ? handlebar(seat, side, steer * FULL_LOCK)
      : wheelBar(seat, side, off + (side < 0 ? HIGHER_HOLD * this.elbowOut : 0), lift);
    const moveTo = (point, part) => {
      bar.point.lerp(point, part);
      bar.thumb.lerp(THUMB_INWARDS, part).normalize();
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
