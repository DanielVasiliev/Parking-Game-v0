// Values that all surfaces share. The game changes them while it runs; the shaders in
// shader-code.js read them.

import { plainTexture } from './photo-textures.js';
import { softPatches } from './soft-patches.js';

const T = THREE;
const list = (length, make) => ({ value: Array.from({ length }, make) });

export const shaderValues = {
  uNoise: { value: softPatches },
  // how open the sky is above each place, and which part of the town that covers: sky-view.js
  uSky: { value: plainTexture([255, 255, 255]) },
  uArea: { value: new T.Vector4(0, 0, 1, 1) },
  uBounce: { value: new T.Color(1, 1, 1) }, // light off the walls, where the sky is out of view
  uMirrorSky: { value: new T.Color(0.7, 0.75, 0.8) }, // what glass, water and paint mirror
  uMirrorWall: { value: new T.Color(0.4, 0.3, 0.2) },
  uDetailA: { value: null },
  uDetailB: { value: null },
  // the nearest potholes: x, z, radius (below 0: none), 1 with water in it
  uHoles: list(6, () => new T.Vector4(0, 0, -1, 0)),
  uTrench: { value: new T.Vector4(0, 0, -1, -1) },
  uSnowy: { value: 0 },
  uClock: { value: 0 },
  uRain: { value: 0 },
  uStir: list(4, () => new T.Vector4(0, 0, -99, 0)), // where wheels went into water
  uLamps: list(8, () => new T.Vector4()), // lights nearby: place and brightness
  uTint: list(8, () => new T.Color(1, 0.62, 0.3)), // and their colour
  uSun: { value: new T.Vector4() },
};

/**
 * The ragged outline of a pothole in one direction, as a share of its radius. The shader uses the
 * same formula.
 */
export const raggedEdge = (angle, holeX) =>
  1 +
  0.13 * Math.sin(angle * 3 + holeX) +
  0.08 * Math.sin(angle * 5 + holeX * 1.7) +
  0.05 * Math.sin(angle * 9 + holeX * 3);
