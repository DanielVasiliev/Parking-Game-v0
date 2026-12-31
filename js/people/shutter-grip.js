// How the woman at the window moves the shutters: she has her hands on the side that faces the
// room, so neither hand nor arm crosses the wood. In the space of the window, see
// window-life-view.js.

import { putHand } from './hands.js';
import { LIMB, jointPlaces } from './skeleton.js';
import { between, turnVector } from './turns.js';
import { during } from './window-life.js';

const FOLDED_BACK = Math.PI - 0.09; // radians: the shutters lie against the wall
const GRIP = 0.42; // metres above the sill: where she holds them
const ARMS = [LIMB.leftArm, LIMB.leftForearm, LIMB.rightArm, LIMB.rightForearm];
const HANDS_ON_SILL = [
  [0.27, 0.035, 0.05],
  [-0.27, 0.035, 0.05],
];
// Arms that hold nothing, see at-window.js:
const LOOSE = { forward: 0.12, bent: 0.35 };
const HANGING_BACK = { forward: -0.45, bent: 0.5 };
const FROM_HINGE = 0.3; // metres along the leaf to the middle of the hand
const LEAST_FROM_HINGE = 0.05; // where the arm doesn't reach that far
const LEAF_BACK = -0.004; // metres from the hinge to the side of the leaf that faces the room
const TOUCH = 0.006; // metres between skin and wood
const STEPS = 8;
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

/** Where the hinge of a leaf is, i = 1 for the one to her left. "standOff": see Shutters. */
function hingeAt(i, angle, halfWidth, standOff) {
  const side = i ? 1 : -1;
  const out = (standOff * (1 - Math.cos(angle))) / 2;
  return { side, x: side * (halfWidth - 0.004), z: -0.045 + out, angle };
}

/** What she does with the shutters at this time: parts of the posture in at-window.js. */
function atShutters(kind, time) {
  if (kind === 'open') {
    return { onShutters: 1 - during(time, 1.35, 1.75), hands: HANDS_ON_SILL }; // the wall has them
  }

  // Once they are nearly shut she takes her hands off and steps back.
  return {
    onShutters: during(time, 1.4, 1.95) * (1 - during(time, 3.95, 4.35)),
    back: 0.4 * during(time, 3.75, 4.35),
    arms: time > 2 ? HANGING_BACK : LOOSE,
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
  const elbowWay = [0.12, -1, Math.max(0, -Math.cos(angle)) * 1.4];
  /** The hand so far from the hinge. Returns whether it touches the wood there. */
  const tryAt = (far) => {
    let off = 0.05;
    let nearest;
    for (let step = 0; step < STEPS; step++) {
      const [x, z] = leaf.at(far, off);
      putHand(pose, [x, height, z], 1, Math.PI, -side, elbowWay);
      const elbow = jointPlaces(pose.root, pose.turns, 1, joints)[forearm];
      nearest = 1;
      for (const [px, py, pz] of OUTLINE) {
        const way = turnVector(pose.turns[forearm], [px * side, py, pz]);
        const [along, away] = leaf.from(elbow[0] + way[0], elbow[2] + way[2]);
        if (along > 0 && along < width) {
          nearest = Math.min(nearest, away);
        }
      }

      off += nearest < 1 ? TOUCH - nearest : 0;
    }

    return Math.abs(nearest - TOUCH) < 0.004;
  };

  if (tryAt(FROM_HINGE)) {
    return;
  }

  // The arm is too short for that, so she holds it nearer to the hinge.
  let [near, far] = [LEAST_FROM_HINGE, FROM_HINGE];
  for (let i = 0; i < 6; i++) {
    const middle = (near + far) / 2;
    [near, far] = tryAt(middle) ? [middle, far] : [near, middle];
  }

  tryAt(near);
}

/** Moves both arms "part" of the way to where they hold the shutters. */
function handsToShutters(pose, part, hinges, width, joints) {
  const turns = [...pose.turns];
  const holding = { ...pose, turns };
  for (const hinge of hinges) {
    holdShutter(holding, hinge, width, GRIP, joints);
  }

  for (const limb of ARMS) {
    pose.turns[limb] = between(pose.turns[limb], turns[limb], part);
  }
}

export { FOLDED_BACK, atShutters, handsToShutters, hingeAt, leafOf };
