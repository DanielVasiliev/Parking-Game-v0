// Someone was honked at: what they do with their arms, on top of how they stand or sit.

import { ease } from '../numbers.js';

const GESTURES = [
  // both hands ask what this is about
  ({ shake }) => ({
    chest: [-0.1 - shake * 0.03, shake * 0.03, 0],
    head: [0.1 + shake * 0.05, 0, shake * 0.05],
    leftArm: [0.76 + shake * 0.15, 0.4, -0.34],
    leftForearm: 1.3 + shake * 0.3,
    rightArm: [0.76 + shake * 0.15, -0.4, 0.34],
    rightForearm: 1.3 + shake * 0.3,
  }),
  // one arm waves the car off
  ({ wave }) => ({
    chest: [0.03 - wave * 0.1, 0.22 - wave * 0.3, 0],
    head: [0.04, 0.05, -0.05],
    leftArm: [-0.3, 0.9, -0.5],
    leftForearm: 1.4,
    rightArm: [0.75 + wave * 1.25, -0.2, 0.25 + wave * 0.15],
    rightForearm: 1.5 - wave * 1.05,
  }),
  // fingers at the temple wonder about the driver
  ({ shake }) => ({
    chest: [-0.08, -0.05, 0],
    head: [-0.02, 0, 0.1 + shake * 0.02],
    leftArm: [0.35, 0.3, -0.25],
    leftForearm: 1.15,
    rightArm: [1.45, 0.15, 0.5],
    rightForearm: 2.12 + shake * 0.12,
  }),
];

const asList = (angles = 0) => (Array.isArray(angles) ? angles : [angles, 0, 0]);

/** The angles of a pose, changed as far as the person is angry (0 to 1). */
function withAnger(person, angles, time) {
  const anger = ease(person.anger);
  const gesture = GESTURES[(person.gestureKind || 0) % 3]({
    shake: Math.sin(time * 2 * Math.PI * 1.9),
    wave: Math.max(0, Math.sin(time * 2 * Math.PI * 0.85)),
  });
  if (person.bag) {
    delete gesture.rightArm;
    delete gesture.rightForearm;
  }

  const mixed = { ...angles };
  for (const limb of Object.keys(gesture)) {
    const calm = asList(angles[limb]);
    const angry = asList(gesture[limb]);
    mixed[limb] = [0, 1, 2].map((i) => {
      const from = calm[i] || 0;
      return from + (angry[i] - from) * anger;
    });
  }

  return mixed;
}

export { withAnger };
