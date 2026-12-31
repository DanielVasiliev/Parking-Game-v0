// The hands of the parking officer with the pad: in the left one the thumb lies on the sheet and
// the fingers hold it from below, in the right one the pen is between thumb and forefinger. What
// the hands do with them is in ticket-writing.js.

import { makeFinger, withBentHand } from './bent-hand.js';
import { LIMB } from './skeleton.js';
import { LEFT_FOREARM } from './ticket-writing.js';
import { withTwistedForearm } from './twisted-forearm.js';

// The joints and the tip of each finger of the left hand, from the joint of the forearm. The palm
// looks towards +x. The right hand is its mirror image.
const JOINTS = {
  forefinger: [
    [0.003, -0.36, -0.065],
    [0.033, -0.382, -0.069],
    [0.061, -0.379, -0.062],
    [0.08, -0.37, -0.053],
  ],
  middleFinger: [
    [-0.003, -0.36, -0.043],
    [0.028, -0.39, -0.038],
    [0.059, -0.388, -0.031],
    [0.079, -0.374, -0.023],
  ],
  ringFinger: [
    [-0.007, -0.36, -0.019],
    [0.019, -0.382, -0.014],
    [0.046, -0.379, -0.007],
    [0.066, -0.369, 0.001],
  ],
  littleFinger: [
    [-0.008, -0.354, 0.004],
    [0.01, -0.367, 0.01],
    [0.026, -0.364, 0.011],
    [0.04, -0.355, 0.012],
  ],
  thumb: [
    [0.022, -0.292, -0.056],
    [0.05, -0.312, -0.07],
    [0.076, -0.322, -0.07],
    [0.1, -0.328, -0.07],
  ],
};

// Where the bones of each finger point, from the knuckle to the tip.
const HOLDS_PAD = {
  forefinger: [
    [0.089, -0.996, -0.02],
    [0.441, -0.898, 0],
    [0.741, -0.672, 0.03],
  ],
  middleFinger: [
    [0.158, -0.987, 0],
    [0.532, -0.847, 0],
    [0.811, -0.585, 0],
  ],
  ringFinger: [
    [0.213, -0.977, 0.02],
    [0.567, -0.824, 0.02],
    [0.804, -0.595, 0],
  ],
  littleFinger: [
    [0.553, -0.833, 0.06],
    [0.876, -0.483, 0.04],
    [0.981, -0.192, 0],
  ],
  thumb: [
    [0.8, -0.55, -0.35],
    [0.7, -0.6, 0.3],
    [-0.444, -0.55, 0.83],
  ],
};
const HOLDS_PEN = {
  forefinger: [
    [0.625, -0.781, -0.05],
    [0.995, -0.102, -0.05],
    [0.945, 0.328, -0.12],
  ],
  middleFinger: [
    [0.695, -0.719, 0],
    [0.97, 0.242, -0.1],
    [0.788, 0.616, -0.25],
  ],
  ringFinger: [
    [0.707, -0.707, 0],
    [0.985, 0.174, 0],
    [0.819, 0.574, 0],
  ],
  littleFinger: [
    [0.743, -0.669, 0.02],
    [0.97, 0.242, 0],
    [0.766, 0.643, 0],
  ],
  thumb: [
    [0.8, -0.55, -0.35],
    [0.3, -0.95, -0.15],
    [0.4, -0.9, -0.02],
  ],
};

const mirrored = ([x, y, z]) => [-x, y, z];
const same = (place) => place;

const fingersOf = (ways, side = same) =>
  Object.entries(ways).map(([name, bones]) =>
    makeFinger({ joints: JOINTS[name].map(side), ways: bones.map(side) }),
  );

const ON_PAD = fingersOf(HOLDS_PAD);
const ON_PEN = fingersOf(HOLDS_PEN, mirrored);

const holdPad = (shape, joints) =>
  withBentHand(shape, ON_PAD, LIMB.leftForearm, joints[LIMB.leftForearm]);
const holdPen = (shape, joints) =>
  withBentHand(shape, ON_PEN, LIMB.rightForearm, joints[LIMB.rightForearm]);

const turnPalmUp = (shape, joints) =>
  withTwistedForearm(shape, LEFT_FOREARM, LIMB.leftForearm, joints[LIMB.leftForearm]);

// For Figure.shapeHands: (shape, joints) => shape.
const TICKET_HANDS = {
  write: (shape, joints) => holdPen(turnPalmUp(holdPad(shape, joints), joints), joints),
  place: holdPad,
};

export { ON_PAD, ON_PEN, TICKET_HANDS };
