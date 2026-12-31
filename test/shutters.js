// node test/shutters.js : the woman who opens or closes the shutters keeps her hands on the wood, on
// the side of the room, and neither her hands nor her elbows go through it.

import { holdShutter, leafOf } from '../js/people/shutter-grip.js';
import { LIMB, jointPlaces, poseOf } from '../js/people/skeleton.js';
import { turnVector } from '../js/people/turns.js';
import { progressAt } from '../js/people/window-life.js';
import { pointsOnLimb } from './support/figure-points.js';

const HEIGHT = 0.42;
const OPEN = Math.PI - 0.09;
const LASTS = { close: 5.4, open: 8.6 };
const WOMAN = 4; // the figure
let bad = 0;
const check = (ok, text) => {
  if (!ok) {
    bad++;
  }

  console.log((ok ? 'ok   ' : 'FAIL ') + text);
};

const arm = pointsOnLimb(WOMAN, LIMB.leftForearm);

/** The woman holds the shutter to her left; "seen" takes what was found. */
function look(kind, time, width, seen) {
  const { atSill, lean, shutters } = progressAt(kind, time, LASTS[kind]);
  const angle = OPEN * shutters;
  const root = [0, 0.074, -0.17 - 0.8 * (1 - atSill) - 0.05 * (1 - lean)];
  const pose = poseOf(root, Math.PI, { chest: [-0.06 - lean * 0.8, 0, 0], leftForearm: 0.35 });
  const z = -0.045 + (0.097 * (1 - Math.cos(angle))) / 2;
  const hinge = { side: 1, x: width / 2 - 0.004, z, angle };
  const leaf = leafOf(hinge);
  const leafWidth = width / 2 - 0.006;
  holdShutter(pose, hinge, leafWidth, HEIGHT, arm.joints);
  const joint = jointPlaces(pose.root, pose.turns, 1, arm.joints)[LIMB.leftForearm];
  let nearest = 1;
  for (const point of arm.points) {
    const [px, , pz] = turnVector(pose.turns[LIMB.leftForearm], point);
    const [along, off] = leaf.from(joint[0] + px, joint[2] + pz);
    if (along > 0.02 && along < leafWidth) {
      nearest = Math.min(nearest, Math.abs(off) < 0.6 ? off : 1);
    }
  }

  seen.least = Math.min(seen.least, nearest);
  seen.most = Math.max(seen.most, nearest);
}

for (const kind of ['close', 'open']) {
  for (const width of [0.8, 0.95, 1.1]) {
    const seen = { least: 1, most: -1 };
    const [from, to] = kind === 'close' ? [2, 4.2] : [0.7, 1.4];
    for (let time = from; time < to; time += 0.05) {
      look(kind, time, width, seen);
    }

    const least = Math.round(seen.least * 1000);
    const most = Math.round(seen.most * 1000);
    check(
      least > -6 && most < 25,
      `${kind}, window of ${width} m: hand and arm stay ${least} to ${most} mm from the wood`,
    );
  }
}

process.exit(bad ? 1 : 0);
