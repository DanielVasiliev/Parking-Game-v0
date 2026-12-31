// The driver's figure without the skin of its arms, which arm-models.js has in more detail. Sleeves stay.

import { LIMB } from './skeleton.js';

const T = THREE;
const UNDER_CLOTH = 0.007; // metres that the skin of the body sinks in, or it comes through when an arm is up
const KEPT = 0.37; // part of the upper arm; tools/driver-arms.mjs starts a little above that

const done = new Map(); // by shape

/** The limb that a corner of the skin follows most. */
function mainLimb({ skinIndex, skinWeight }, i) {
  let limb = 0;
  let most = 0;
  for (let slot = 0; slot < 4; slot++) {
    const weight = skinWeight.getComponent(i, slot);
    if (weight > most) {
      most = weight;
      limb = skinIndex.getComponent(i, slot);
    }
  }

  return limb;
}

/** "joints" are those of the figure, "shape" one of its levels, see looks.js. */
function withoutArms(shape, joints) {
  if (!done.has(shape)) {
    done.set(shape, cutArms(shape, joints));
  }

  return done.get(shape);
}

function cutArms(shape, joints) {
  const { cloth } = shape.userData;
  const { position } = shape.attributes;
  const [shoulder, elbow] = [joints[LIMB.rightArm][1], joints[LIMB.rightForearm][1]];
  const lowest = shoulder + (elbow - shoulder) * KEPT;
  const isGone = Array.from({ length: position.count }, (_, i) => {
    const limb = mainLimb(shape.attributes, i);
    const isForearm = limb === LIMB.leftForearm || limb === LIMB.rightForearm;
    const isUpperArm = limb === LIMB.leftArm || limb === LIMB.rightArm;
    return !cloth[i] && (isForearm || (isUpperArm && position.getY(i) < lowest));
  });
  const corners = shape.index.array;
  const kept = [];
  for (let i = 0; i < corners.length; i += 3) {
    const triangle = corners.slice(i, i + 3);
    if (!triangle.every((corner) => isGone[corner])) {
      kept.push(...triangle);
    }
  }

  const result = new T.BufferGeometry();
  for (const [name, attribute] of Object.entries(shape.attributes)) {
    result.setAttribute(name, attribute);
  }

  result.setAttribute('position', sunkIn(shape, cloth));
  result.setIndex(kept);
  return result;
}

/** The places of all corners, with the skin of the chest a little deeper. */
function sunkIn({ attributes: { normal, position, skinIndex, skinWeight } }, cloth) {
  const places = position.clone();
  for (let i = 0; i < places.count; i++) {
    let onChest = 0;
    for (let slot = 0; slot < 4; slot++) {
      if (!cloth[i] && skinIndex.getComponent(i, slot) === LIMB.chest) {
        onChest += skinWeight.getComponent(i, slot);
      }
    }

    const deep = UNDER_CLOTH * onChest;
    places.setXYZ(
      i,
      position.getX(i) - normal.getX(i) * deep,
      position.getY(i) - normal.getY(i) * deep,
      position.getZ(i) - normal.getZ(i) * deep,
    );
  }

  return places;
}

export { withoutArms };
