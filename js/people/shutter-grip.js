// How the woman at the window moves the shutters: she has her hands on the side that faces the
// room, so neither hand nor arm crosses the wood. In the space of the window, see
// window-life-view.js.

import { clamp } from '../numbers.js';
import { TO_PALM, putHand } from './hands.js';
import { LIMB, jointPlaces } from './skeleton.js';
import { turnVector } from './turns.js';

const FROM_HINGE = 0.3; // metres along the leaf to the middle of the hand
const LEAST_FROM_HINGE = 0.05; // where the arm doesn't reach that far
const LEAF_BACK = -0.004; // metres from the hinge to the side of the leaf that faces the room
const TOUCH = 0.004; // metres between skin and wood
const STEPS = 10;
// The outline of a woman's left hand and forearm, from the elbow, in metres. It hangs along -y and
// the palm looks to -z.
const OUTLINE = [
  [0.07, -0.31, -0.02],
  [0.09, -0.27, -0.06],
  [0.05, -0.3, 0],
  [0.01, -0.31, 0.01],
  [-0.01, -0.3, -0.02],
  [0.03, -0.32, -0.07],
  [0.05, -0.32, -0.06],
  [0.06, -0.26, -0.07],
  [0.01, -0.29, -0.07],
  [0, -0.3, -0.04],
  [-0.03, -0.13, -0.02],
  [0.03, -0.15, 0],
  [-0.03, -0.04, 0],
  [0.03, -0.02, 0],
  [0.01, 0.01, 0.03],
  [0.01, -0.02, -0.035],
];

/** "hinge" is { side, x, z, angle }, side 1 for the one to her left; angle 0 is shut. */
function leafOf({ angle, side, x, z }) {
  const along = [-side * Math.cos(angle), Math.sin(angle)]; // [x, z] from the hinge
  const inwards = [-side * Math.sin(angle), -Math.cos(angle)]; // to the room
  return {
    /** The place in the window that is so far along the leaf and in front of it. */
    at: (far, off) => [
      x + along[0] * far + inwards[0] * (off - LEAF_BACK),
      z + along[1] * far + inwards[1] * (off - LEAF_BACK),
    ],
    /** The same two numbers of a place in the window. */
    from: (placeX, placeZ) => {
      const [toX, toZ] = [placeX - x, placeZ - z];
      return [toX * along[0] + toZ * along[1], toX * inwards[0] + toZ * inwards[1] + LEAF_BACK];
    },
  };
}

/**
 * Puts one hand on a leaf, "height" metres above the sill. "width" is that of the leaf, "joints"
 * are the figure's.
 */
function holdShutter(pose, hinge, width, height, joints) {
  const { angle, side } = hinge;
  const leaf = leafOf(hinge);
  const forearm = side > 0 ? LIMB.leftForearm : LIMB.rightForearm;
  // The elbow hangs, and stays in front of a leaf that lies on the wall.
  const elbowWay = [0.12, -1, Math.max(0, -Math.cos(angle)) * 0.5];
  let far = FROM_HINGE;
  let off = 0.05;
  for (let step = 0; step < STEPS; step++) {
    const [x, z] = leaf.at(far, off);
    putHand(pose, [x, height, z], 1, Math.PI, -side, elbowWay);
    const elbow = jointPlaces(pose.root, pose.turns, 1, joints)[forearm];
    const placeOf = (point) => {
      const way = turnVector(pose.turns[forearm], point);
      return leaf.from(elbow[0] + way[0], elbow[2] + way[2]);
    };
    const inFront = OUTLINE.map(([px, py, pz]) => placeOf([px * side, py, pz]))
      .filter(([along]) => along > 0 && along < width)
      .map(([, away]) => away);
    off += TOUCH - Math.min(...inFront, off + TOUCH);
    // Where the arm is too short, she holds it nearer to the hinge.
    far = clamp(placeOf([0, -TO_PALM, 0])[0] + 0.01, LEAST_FROM_HINGE, far);
  }
}

export { holdShutter, leafOf };
