// How a woman stands at her window. No graphics here; window-life-view.js draws her.

import { poseOf } from './skeleton.js';

/**
 * What the woman does right now: where her hands are ([left, right], each [x, y, z] or null), and
 * how she stands. The "…At" functions of
 * window-life-view.js fill it in.
 */
const newPosture = (lean, down) => ({
  hands: [null, null],
  onShutters: 0, // how much the hands are on them, 0 to 1
  x: 0, // along the sill
  lean, // out of the window
  down, // how far she bends down, 0 to 1
  back: 0, // metres that she has stepped back
  arms: { forward: 0.12, bent: 0.35 }, // radians, while they hang
  yaw: 0, // where she looks
  nod: 0,
});

/** Her pose without what the hands do. "atSill" and "lean" come from progressAt. */
function poseAtWindow(
  kind,
  time,
  { atSill, lean: leansOut },
  { arms, back, down, lean, nod, x, yaw },
) {
  const height = kind === 'water' ? 0.22 : 0.08 - 0.08 * down;
  const root = [
    x,
    height - 0.006 * Math.sin(time * 2),
    -0.17 + 0.1 * down - 0.8 * (1 - atSill) - back - 0.05 * (1 - leansOut),
  ];
  return poseOf(root, Math.PI, {
    tilt: -0.5 * down,
    chest: [-lean * (1 - 0.4 * down), -yaw * 0.25, 0],
    head: [lean * 0.55 + nod, yaw, 0],
    leftArm: [arms.forward, 0, -0.06],
    rightArm: [arms.forward, 0, 0.06],
    leftForearm: arms.bent,
    rightForearm: arms.bent,
  });
}

export { newPosture, poseAtWindow };
