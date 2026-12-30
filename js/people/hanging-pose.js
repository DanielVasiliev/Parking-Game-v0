// How somebody looks who hangs on to the bars of a window, see hanging-on.js: facing the wall, both
// hands round the bars, squatting on the sill with the knees apart and looking back at the car.

import { ease } from '../numbers.js';
import { putFoot, putHand } from './hands.js';
import { LIMB, turnsOf } from './skeleton.js';
import { allBetween, between, combine, facing, turnBy } from './turns.js';

// Metres [up from the street, out from the wall]. What they are built like is in
// js/scenery/houses/ground-floor.js.
const BARS_OUT = 0.095; // the middle of a hand that holds one
const FIRST_GRIP = 1.72; // height, still standing
const LAST_GRIP = 2.24;
const SILL = [1.25, 0.2]; // where the ankles are over it
const PELVIS = [1.63, 0.47];
const HANDS_APART = 0.186; // from the middle: there is a bar
const FEET_APART = 0.14;

const BODY = { chest: [-0.42, 0, 0] };
const TREMBLING = 0.012; // radians
const ANKLE = 0.09; // above the sole
const TOES_OUT = 0.6; // radians

/** "pose" is how they would stand there. */
function hangingOnBars(person, pose) {
  const { clock = 0, face, size = 1, wary } = person;
  const { hang } = wary;
  const { n, u, x, y, z } = hang.window;
  const place = (along, up, out) => [
    x + u[0] * along + n[0] * out,
    y + up,
    z + u[1] * along + n[1] * out,
  ];
  // Hands first, then the body follows.
  const grip = ease(Math.min(1, hang.up / 0.3));
  const lift = ease(Math.max(0, (hang.up - 0.12) / 0.88));
  const tremble = Math.sin(clock * 41) * TREMBLING * lift;
  const drawnUp = turnsOf(facing(face), {
    chest: [BODY.chest[0] + tremble, 0, 0],
    head: [0.3, hang.glance ?? 0, 0],
  });
  const top = place(0, PELVIS[0] + (size - 1) * 0.3, PELVIS[1]);
  const root = pose.root.map((value, axis) => value + (top[axis] - value) * lift);
  const turns = allBetween(pose.turns, drawnUp, lift);
  const hanging = { root, turns: [...turns] };
  const right = u[0] * Math.cos(face) + u[1] * Math.sin(face) > 0 ? 1 : -1;
  for (const side of [1, -1]) {
    const height = FIRST_GRIP + (LAST_GRIP - FIRST_GRIP) * lift;
    // One hand a little higher, as in climbing.
    const hand = place(side * right * HANDS_APART, height + side * 0.05, BARS_OUT);
    putHand(hanging, hand, size, face, side, [0.7, -1, 0]);
    const foot = place(side * right * FEET_APART, SILL[0] + ANKLE * size, SILL[1]);
    putFoot(hanging, foot, size, face, side, [0.7, 0.75, 0.5]);
    const sole = side > 0 ? LIMB.rightFoot : LIMB.leftFoot;
    hanging.turns[sole] = combine(facing(face), turnBy(0, -side * TOES_OUT, 0));
  }

  const isArm = (limb) => limb >= LIMB.leftArm && limb <= LIMB.rightForearm;
  const isLeg = (limb) => limb >= LIMB.leftThigh;
  return {
    ...pose,
    root,
    turns: turns.map((turn, limb) =>
      isArm(limb) || isLeg(limb)
        ? between(turn, hanging.turns[limb], isArm(limb) ? grip : lift)
        : turn,
    ),
  };
}

export { hangingOnBars };
