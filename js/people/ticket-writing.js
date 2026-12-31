// The parking officer writes a ticket: the pad lies on the left hand, and the tip of the pen in the
// right one runs along the lines of it. Only the picture; doing.js decides when.

import { ease } from '../numbers.js';
import { putHand } from './hands.js';
import { LIMB, jointPlaces } from './skeleton.js';
import { combine, turnBy, turnVector } from './turns.js';

// Places from the joint of the forearm, which hangs down along -y. The sheet looks towards -z, a
// little tilted: under the thumb at its lower end and on the forefinger at its upper one.
const SHEET = { middle: [0.022, -0.378, -0.082], tilt: 0.52, width: 0.11, length: 0.16 };
// Between thumb and forefinger, on the side of the palm.
const PEN = { tip: [-0.108, -0.383, -0.058], end: [0.022, -0.311, -0.082] };
const LEFT_ARM = [0.68, -0.345, -0.02]; // forward, twist and sideways
const LEFT_ELBOW = 0.854;
const PALM_IN = 1.08; // radians that the right forearm turns around itself
const ELBOW = [0.31, -0.85, 0]; // out and down, see putHand in hands.js

const LINES = 5;
const FIRST_LINE = 0.036; // metres up from the middle of the sheet
const LINE_APART = 0.013; // metres
const LINE_LENGTH = 0.066;
const LINE_LASTS = 1.5; // seconds
const NEXT_LINE = 0.3; // seconds, of those, to get to the start of the next one
const LETTER = 0.0025; // metres, half as high as a letter
const LETTERS_PER_SECOND = 4.5;

/** Where the tip is on the sheet: to the right, up the sheet, and how far above the paper. */
function tipOnSheet(time) {
  const round = time / LINE_LASTS;
  const line = Math.floor(round) % LINES;
  const seconds = (round % 1) * LINE_LASTS;
  const writes = LINE_LASTS - NEXT_LINE;
  const back = seconds > writes ? (seconds - writes) / NEXT_LINE : 0;
  const along = back ? 1 - ease(back) : seconds / writes;
  const next = line === LINES - 1 ? -line : 1;
  const row = line + ease(back) * next;
  const letter = back ? 0 : Math.sin(time * 2 * Math.PI * LETTERS_PER_SECOND) * LETTER;
  return [
    (along - 0.55) * LINE_LENGTH,
    FIRST_LINE - row * LINE_APART + letter,
    Math.sin(back * Math.PI) * 0.01,
  ];
}

/** A place on a limb, in the world. */
function placeOn(limb, spot, { root, turns }, joints) {
  const joint = jointPlaces(root, turns, 1, joints)[limb];
  return turnVector(turns[limb], spot).map((value, i) => value + joint[i]);
}

const penTip = (pose, joints) => placeOn(LIMB.rightForearm, PEN.tip, pose, joints);

/** The place in the world where the tip should be now. */
function writingPlace(time, pose, joints) {
  const [right, up, above] = tipOnSheet(time);
  const [x, y, z] = SHEET.middle;
  const cos = Math.cos(SHEET.tilt);
  const sin = Math.sin(SHEET.tilt);
  const spot = [x + right, y - up * cos + above * sin, z - up * sin - above * cos];
  return placeOn(LIMB.leftForearm, spot, pose, joints);
}

/**
 * Changes the pose of the officer so that the pen touches the pad. "joints" are the figure's. The
 * pose that everything else goes by, "write" in waiting.js, stays, and so do old replays.
 */
function writeOnPad({ clock = 0, face }, pose, joints) {
  const { turns } = pose;
  const forearm = LIMB.rightForearm;
  turns[LIMB.leftArm] = combine(turns[LIMB.chest], turnBy(...LEFT_ARM));
  turns[LIMB.leftForearm] = combine(turns[LIMB.leftArm], turnBy(LEFT_ELBOW));
  const target = writingPlace(clock, pose, joints);
  const palm = placeOn(LIMB.rightForearm, [0, -0.3, 0], pose, joints);
  const aim = target.map((value, i) => value + palm[i] - penTip(pose, joints)[i]);
  // Moving the arm turns the pen, so it takes a few steps to get there.
  for (let step = 0; step < 8; step++) {
    putHand(pose, aim, 1, face, 1, ELBOW);
    turns[forearm] = combine(turns[forearm], turnBy(0, PALM_IN));
    const tip = penTip(pose, joints);
    target.forEach((value, i) => (aim[i] += value - tip[i]));
  }
}

export { PEN, SHEET, penTip, writeOnPad, writingPlace };
