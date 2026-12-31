// The parking officer writes a ticket: the left hand holds the pad, and the tip of the pen in the
// right one runs along the lines of it. Only the picture; doing.js decides when. The shapes of the
// hands are in ticket-hands.js.

import { ease } from '../numbers.js';
import { putHand } from './hands.js';
import { LIMB, jointPlaces } from './skeleton.js';
import { combine, turnBy, turnVector } from './turns.js';

// Places from the joint of the forearm, which hangs down along -y. The palm of the left hand looks
// towards +x and its thumb is on the side of -z. The pad lies in front of the palm, on the fingers.
const SHEET = { middle: [0.054, -0.385, -0.022], width: 0.11, length: 0.16, thick: 0.014 };
const PAD_TURN = 0.4; // radians that its upper end leans to the side of the thumb
// Between thumb and forefinger of the right hand.
const PEN = { tip: [-0.116, -0.381, -0.058], end: [-0.012, -0.362, -0.09] };
const LEFT_ARM = [0.452, -0.347, -0.09]; // forward, twist and sideways
const LEFT_FOREARM = { bent: 1.199, twist: 1.44 }; // radians; the twist turns the palm up
const ELBOW = [0.53, -0.82, 0.47]; // out, down and ahead, see putHand in hands.js

// The directions of the sheet, in the space of the forearm: it looks to where the palm looks.
const TO_RIGHT = [0, -Math.sin(PAD_TURN), Math.cos(PAD_TURN)];
const TO_TOP = [0, -Math.cos(PAD_TURN), -Math.sin(PAD_TURN)];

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

/** A place on the sheet or "above" it, in the space of the forearm. */
const onSheet = (right, up, above) =>
  SHEET.middle.map((value, i) => value + right * TO_RIGHT[i] + up * TO_TOP[i] + (i ? 0 : above));

/** A place on a limb, in the world. */
function placeOn(limb, spot, { root, turns }, joints) {
  const joint = jointPlaces(root, turns, 1, joints)[limb];
  return turnVector(turns[limb], spot).map((value, i) => value + joint[i]);
}

const penTip = (pose, joints) => placeOn(LIMB.rightForearm, PEN.tip, pose, joints);

/** The place in the world where the tip should be now. */
function writingPlace(time, pose, joints) {
  const [right, up, above] = tipOnSheet(time);
  const spot = onSheet(right, up, above);
  return placeOn(LIMB.leftForearm, spot, pose, joints);
}

/**
 * Changes the pose of the officer so that the pen touches the pad. "joints" are the figure's. The
 * pose that everything else goes by, "write" in waiting.js, stays, and so do old replays.
 */
function writeOnPad({ clock = 0, face }, pose, joints) {
  const { turns } = pose;
  turns[LIMB.leftArm] = combine(turns[LIMB.chest], turnBy(...LEFT_ARM));
  turns[LIMB.leftForearm] = combine(
    turns[LIMB.leftArm],
    combine(turnBy(LEFT_FOREARM.bent), turnBy(0, LEFT_FOREARM.twist)),
  );
  const target = writingPlace(clock, pose, joints);
  const palm = placeOn(LIMB.rightForearm, [0, -0.3, 0], pose, joints);
  const aim = target.map((value, i) => value + palm[i] - penTip(pose, joints)[i]);
  // Moving the arm turns the pen, so it takes a few steps to get there.
  for (let step = 0; step < 8; step++) {
    putHand(pose, aim, 1, face, 1, ELBOW);
    const tip = penTip(pose, joints);
    target.forEach((value, i) => (aim[i] += value - tip[i]));
  }
}

export { LEFT_FOREARM, PAD_TURN, PEN, SHEET, penTip, writeOnPad, writingPlace };
