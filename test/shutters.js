// node test/shutters.js : the woman who opens or closes the shutters keeps her hands on the wood, on
// the side of the room, and no part of her goes through it, not even when they are shut.

import { newPosture, poseAtWindow } from '../js/people/at-window.js';
import { putHand } from '../js/people/hands.js';
import {
  FOLDED_BACK,
  atShutters,
  handsToShutters,
  hingeAt,
  leafOf,
} from '../js/people/shutter-grip.js';
import { LIMB, jointPlaces } from '../js/people/skeleton.js';
import { turnVector } from '../js/people/turns.js';
import { durationOf, progressAt } from '../js/people/window-life.js';
import { pointsOnLimb } from './support/figure-points.js';

const STAND_OFF = 0.097; // as Shutters has it at a window without a frame
const WOMEN = [0, 1, 2, 3];
const SHAPES = WOMEN.map((woman) =>
  Object.values(LIMB).map((limb) => pointsOnLimb(woman, limb, 'window-women')),
);
const FOREARMS = [LIMB.leftForearm, LIMB.rightForearm];
let bad = 0;
const check = (ok, text) => {
  if (!ok) {
    bad++;
  }

  console.log((ok ? 'ok   ' : 'FAIL ') + text);
};

/** How far the woman and her forearms are from the wood; less than 0 is in it or outside. */
function look(kind, time, width, shape) {
  const progress = progressAt(kind, time, durationOf({ kind }));
  const angle = FOLDED_BACK * progress.shutters;
  const hinges = [0, 1].map((i) => hingeAt(i, angle, width / 2, STAND_OFF));
  const leafWidth = width / 2 - 0.006;
  const posture = newPosture(0.06 + progress.lean * 0.8, 0);
  Object.assign(posture, atShutters(kind, time));
  const pose = poseAtWindow(kind, time, progress, posture);
  const [{ joints }] = shape;
  if (progress.atSill > 0.5) {
    posture.hands.forEach((hand, i) => hand && putHand(pose, hand, 1, Math.PI, i ? 1 : -1));
    handsToShutters(pose, posture.onShutters, hinges, leafWidth, joints);
  }

  const places = jointPlaces(pose.root, pose.turns, 1, joints);
  const seen = { least: 1, hands: 1, onShutters: posture.onShutters };
  shape.forEach(({ points }, limb) => {
    for (const point of points) {
      const [x, , z] = turnVector(pose.turns[limb], point).map((v, i) => v + places[limb][i]);
      for (const hinge of hinges) {
        const [along, off] = leafOf(hinge).from(x, z);
        if (along > 0.02 && along < leafWidth) {
          seen.least = Math.min(seen.least, off);
          seen.hands = FOREARMS.includes(limb) ? Math.min(seen.hands, off) : seen.hands;
        }
      }
    }
  });
  return seen;
}

for (const kind of ['close', 'open']) {
  for (const width of [0.8, 0.95, 1.1]) {
    let least = 1;
    let most = 0;
    let when = 0;
    for (const shape of SHAPES) {
      for (let time = 0.05; time < durationOf({ kind }); time += 0.05) {
        const seen = look(kind, time, width, shape);
        if (seen.least < least) {
          least = seen.least;
          when = time;
        }

        const isHolding = seen.onShutters === 1 && time > (kind === 'close' ? 2.1 : 0.4);
        most = isHolding ? Math.max(most, seen.hands) : most;
      }
    }

    const [nearest, farthest] = [least, most].map((value) => Math.round(value * 1000));
    check(
      nearest > -10,
      `${kind}, window of ${width} m: she stays ${nearest} mm from the wood (at ${when.toFixed(1)} s)`,
    );
    check(farthest < 30, `${kind}: her hands are on it, at most ${farthest} mm away`);
  }
}

process.exit(bad ? 1 : 0);
