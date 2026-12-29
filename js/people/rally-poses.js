// What the hands do at a rally: a pole in both, or a megaphone. The pose gets "held": the place of
// the right hand and the direction in which the thing points.

import { putHand } from './hands.js';

const scaledToOne = (vector) => {
  const length = Math.hypot(...vector);
  return vector.map((value) => value / length);
};

/** Adds what they hold to the pose. person.raised goes from 0 to 1 and back with every shout. */
function withHeldThing(person, pose) {
  const size = person.size || 1;
  const sin = Math.sin(person.face);
  const cos = Math.cos(person.face);
  const [x, y, z] = pose.root;
  /** A point near the body, from the pelvis. */
  const near = (right, ahead, up) => [
    x + cos * right + sin * ahead,
    y + up * size,
    z + sin * right - cos * ahead,
  ];
  return person.holds.kind === 'horn'
    ? withMegaphone(person, pose, size, near)
    : withPole(person, pose, size, near);
}

/** Speaks through a tin megaphone, the other arm beats time. */
function withMegaphone(person, pose, size, near) {
  const { face } = person;
  const raised = person.raised || 0;
  const atMouth = person.atMouth || 0;
  const low = near(0.24, 0.16, -0.02);
  const high = near(0.02, 0.21, 0.55);
  const hand = low.map((value, i) => value + (high[i] - value) * atMouth);
  putHand(pose, hand, size, face);
  if (atMouth > 0.02) {
    const beat = near(-0.3 - 0.05 * raised, 0.3, 0.3 + 0.34 * raised);
    const hanging = near(-0.24, 0.06, -0.1);
    const other = beat.map((value, i) => value * atMouth + hanging[i] * (1 - atMouth));
    putHand(pose, other, size, face, -1);
  }

  const forward = 0.35 + 0.65 * atMouth;
  pose.held = {
    place: hand,
    direction: scaledToOne([
      Math.sin(face) * forward,
      -0.9 * (1 - atMouth) + 0.1 * atMouth,
      -Math.cos(face) * forward,
    ]),
  };
  return pose;
}

function withPole(person, pose, size, near) {
  const { face, holds } = person;
  const time = person.clock || 0;
  const raised = person.raised || 0;
  const isFlag = holds.kind === 'flag';
  const isBanner = holds.kind === 'banner';
  const sin = Math.sin(face);
  const cos = Math.cos(face);
  const own = Math.sin((person.look || 0) * 2.4 + person.x * 3.1); // no two poles move alike
  const sway = isFlag ? Math.sin(time * 1.15 + own) * 0.2 : Math.sin(time * 0.8 + own * 3) * 0.035;
  const forward = isFlag ? 0.2 + Math.sin(time * 2.3 + own) * 0.05 : 0.05 + 0.03 * own;
  const direction = scaledToOne([cos * sway + sin * forward, 1, sin * sway - cos * forward]);
  const place = near(0.05, 0.25, (isBanner ? 0.06 : 0.02) + raised * (isBanner ? 0.07 : 0.15));
  const between = 0.29 * size; // metres from hand to hand
  putHand(pose, place, size, face);
  const upper = place.map((value, i) => value + direction[i] * between);
  putHand(pose, upper, size, face, -1);
  pose.held = { place, direction };
  return pose;
}

export { withHeldThing };
