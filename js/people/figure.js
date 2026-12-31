// Draws one person: a skin over the limbs of skeleton.js. How the limbs are turned comes from a
// pose, see standing.js and falling.js.

import { contactShadow, contactShadows } from '../picture/contact-shadows.js';
import { areLoaded, peopleMaterial, lookOf } from './looks.js';
import { LIMB, jointPlaces } from './skeleton.js';
import { standing } from './standing.js';
import { turnVector } from './turns.js';

const T = THREE;
const HAND = -0.3; // metres from the elbow to the middle of the hand, along the forearm

const FEET = [LIMB.leftFoot, LIMB.rightFoot];
const HEEL_AND_TOES = [0.06, -0.14];
const SOLE = { halfWidth: 0.095, halfLength: 0.18 }; // of the shadow under a foot
const CORNERS = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
];

const turned = new T.Quaternion();

/**
 * How far to move everything up. A figure's legs differ a little from those in skeleton.js, so
 * this puts the lower sole on the ground.
 */
function liftToGround(places, turns, joints, ground) {
  let lift = -1e9;
  for (const foot of FEET) {
    const [x, y, z] = places[foot];
    for (const end of HEEL_AND_TOES) {
      const sole = turnVector(turns[foot], [0, -joints[foot][1], end]);
      lift = Math.max(lift, ground(x + sole[0], z + sole[2]) - y - sole[1]);
    }
  }

  return lift;
}

/** The skeleton that three.js moves a skin with. */
const makeRig = (bones, joints) =>
  new T.Skeleton(
    bones,
    joints.map(([x, y, z]) => new T.Matrix4().makeTranslation(-x, -y, -z)),
  );

class Figure {
  /**
   * "look" is a number, see looks.js, or { joints, levels, material } of somebody in other clothes.
   * "isIndoors": without the shadows on the ground.
   */
  constructor(root, look, { isIndoors = false } = {}) {
    const {
      joints,
      levels,
      material = peopleMaterial(),
    } = typeof look === 'object' ? look : lookOf(look);
    this.root = root;
    this.joints = joints;
    this.pose = null; // the last one it was shown in
    this.places = null; // where the joints are in that pose
    this.lift = 0; // metres, see liftToGround
    this.belongings = {}; // by name, see carry
    this.view = null; // see seeThrough
    this.shapes = levels; // with the hands as they hang down
    this.handShapes = new Map(); // see shapeHands
    this.bones = joints.map(() => {
      const bone = new T.Bone();
      bone.matrixAutoUpdate = false;
      root.add(bone);
      return bone;
    });
    this.rig = makeRig(this.bones, joints);
    this.levels = levels.map((shape) => {
      const skin = new T.SkinnedMesh(shape, material);
      skin.userData.shared = true;
      skin.bind(this.rig, new T.Matrix4());
      skin.castShadow = true;
      skin.boundingSphere = new T.Sphere(new T.Vector3(), 1.5);
      skin.visible = false;
      root.add(skin);
      return skin;
    });
    if (!isIndoors) {
      this.addGroundShadows();
    }
  }

  addGroundShadows() {
    const under = contactShadow(0.95, 0.8, 0.03, 0.42);
    this.under = new T.Mesh(under.geo, under.mat);
    this.root.add(this.under);
    const sole = [0, 0, 0, 0.19, 0.36];
    this.soles = contactShadows([sole, sole], 0.85);
    this.soles.frustumCulled = false;
    this.root.add(this.soles);
  }

  /**
   * Shows what somebody carries or wears, tied to a limb, and hides the rest. "things" is a list
   * of { name, limb, make }.
   */
  carry(things) {
    for (const { name, limb, make } of things) {
      if (!this.belongings[name]) {
        this.belongings[name] = make();
        this.belongings[name].castShadow = true;
        this.bones[limb].add(this.belongings[name]);
      }
    }

    const names = things.map(({ name }) => name);
    for (const [name, mesh] of Object.entries(this.belongings)) {
      mesh.visible = names.includes(name);
    }
  }

  /** "bend" gives the hands another shape, (shape, joints) => shape; without it they hang down. */
  shapeHands(bend) {
    if (bend && !this.handShapes.has(bend)) {
      this.handShapes.set(
        bend,
        this.shapes.map((shape) => bend(shape, this.joints)),
      );
    }

    const shapes = bend ? this.handShapes.get(bend) : this.shapes;
    this.levels.forEach((skin, i) => (skin.geometry = shapes[i]));
  }

  /** Seen through a doorway or not: "view" gives the material to use instead, or is null. */
  seeThrough(view) {
    if (!view && !this.view) {
      return;
    }

    this.view = view;
    for (const mesh of [...this.levels, ...Object.values(this.belongings)]) {
      mesh.userData.ownMaterial ??= mesh.material;
      const { ownMaterial } = mesh.userData;
      mesh.material = view ? view(ownMaterial) : ownMaterial;
    }
  }

  /** The middle of a hand in the world. "back" is how far behind it, towards the wrist's back. */
  handPlace(forearm, along = HAND, back = -0.02) {
    const [x, y, z] = this.places[forearm];
    const hand = turnVector(this.pose.turns[forearm], [0, along, back]);
    return [x + hand[0], y + hand[1] + this.lift, z + hand[2]];
  }

  hide() {
    this.levels.forEach((skin) => (skin.visible = false));
    Object.values(this.belongings).forEach((mesh) => (mesh.visible = false));
    this.showShadows(false);
  }

  showShadows(isVisible) {
    if (this.under) {
      this.under.visible = isVisible;
      this.soles.visible = isVisible;
    }
  }

  /** "level" is 0 near by and 1 far away. Without "ground" they are not put on their feet. */
  show(pose, level, ground = null) {
    const { root, turns } = pose;
    this.pose = pose;
    this.places = jointPlaces(root, turns, 1, this.joints);
    this.lift = ground ? liftToGround(this.places, turns, this.joints, ground) : 0;
    this.bones.forEach(({ matrix }, limb) => {
      const [x, y, z] = this.places[limb];
      matrix
        .makeRotationFromQuaternion(turned.set(...turns[limb]))
        .setPosition(x, y + this.lift, z);
    });
    this.levels.forEach((skin, i) => {
      skin.visible = i === level;
      skin.boundingSphere.center.set(...root);
    });
  }

  /** The soft shadow under the body, and unless somebody sits, a darker one under each foot. */
  castOnGround(face, ground, isSeated) {
    const [x, , z] = this.pose.root;
    this.showShadows(!isSeated);
    if (!isSeated) {
      FEET.forEach((foot, i) => this.placeSole(this.places[foot], i, face, ground));
      this.soles.geometry.attributes.position.needsUpdate = true;
    }

    this.under.position.set(x, ground(x, z), z);
    this.under.rotation.y = -face;
  }

  placeSole(foot, index, face, ground) {
    const cos = Math.cos(face);
    const sin = Math.sin(face);
    const x = foot[0] + sin * 0.07;
    const z = foot[2] - cos * 0.07;
    const y = ground(x, z);
    const above = Math.max(0, foot[1] - y - 0.1);
    const size = above > 0.16 ? 0 : 1 - above * 4; // it shrinks when the foot is lifted
    CORNERS.forEach(([right, back], corner) => {
      const side = right * SOLE.halfWidth;
      const length = back * SOLE.halfLength;
      this.soles.geometry.attributes.position.setXYZ(
        index * 4 + corner,
        x + (side * cos - length * sin) * size,
        y + 0.014,
        z + (side * sin + length * cos) * size,
      );
    });
  }

  dispose() {
    for (const shapes of this.handShapes.values()) {
      shapes.forEach((shape) => shape.dispose());
    }

    this.rig.dispose();
  }
}

// ---------- people who never move

const frozen = new Map();

/** A figure frozen in one pose, as an ordinary shape without bones: shopkeepers, passengers. */
function frozenShape(look, level, pose) {
  if (!areLoaded()) {
    return null;
  }

  const key = [look, level, ...pose.root, ...pose.turns.flat()].join();
  if (!frozen.has(key)) {
    frozen.set(key, freeze(lookOf(look), level, pose));
  }

  return frozen.get(key);
}

function freeze({ joints, levels }, level, pose) {
  const { attributes, index } = levels[level];
  const { color, normal, position, skinIndex, skinWeight, uv } = attributes;
  const places = jointPlaces(pose.root, pose.turns, 1, joints);
  const count = position.count;
  const newPositions = new Float32Array(count * 3);
  const newNormals = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    for (let slot = 0; slot < 4; slot++) {
      const weight = skinWeight.getComponent(i, slot);
      if (!weight) {
        continue;
      }

      const limb = skinIndex.getComponent(i, slot);
      const [x, y, z] = joints[limb];
      const fromJoint = [position.getX(i) - x, position.getY(i) - y, position.getZ(i) - z];
      const place = turnVector(pose.turns[limb], fromJoint);
      const way = turnVector(pose.turns[limb], [normal.getX(i), normal.getY(i), normal.getZ(i)]);
      for (let axis = 0; axis < 3; axis++) {
        newPositions[i * 3 + axis] += (place[axis] + places[limb][axis]) * weight;
        newNormals[i * 3 + axis] += way[axis] * weight;
      }
    }
  }

  const shape = new T.BufferGeometry();
  shape.setAttribute('position', new T.BufferAttribute(newPositions, 3));
  shape.setAttribute('normal', new T.BufferAttribute(newNormals, 3));
  shape.setAttribute('uv', uv);
  shape.setAttribute('color', color);
  shape.setIndex(index);
  return shape;
}

/** Somebody who sits on a bench in a train for good: facing -z, feet on the floor at 0. */
function sittingPassenger(look) {
  const person = {
    x: 0,
    z: 0,
    face: 0,
    state: 'stay',
    pose: 'sit',
    look,
    phase: look,
    clock: look,
  };
  const shape = frozenShape(look, 1, standing(person, { ground: () => 0 }));
  if (!shape) {
    return null;
  }

  const mesh = new T.Mesh(shape, peopleMaterial());
  mesh.userData.shared = 'geometry';
  return mesh;
}

export { Figure, HAND, frozenShape, makeRig, sittingPassenger };
