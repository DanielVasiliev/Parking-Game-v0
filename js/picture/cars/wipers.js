// Two wipers on the slope of the windscreen. They rest flat at its foot and sweep together in rain
// and snow.

import { Shapes } from '../shapes.js';

const T = THREE;
const AT_REST = 0.06;
const SWEEP = 1.75;
const SWEEPS_A_SECOND = { rain: 1.1, snow: 0.75 };
let sweeps = null; // how many since the rain began, null in dry weather

function moveWipers(dt, weather) {
  const pace = SWEEPS_A_SECOND[weather];
  sweeps = pace ? (sweeps ?? 0) + dt * pace : null;
}

const angleAt = (shift) =>
  sweeps === null
    ? AT_REST
    : AT_REST + ((1 - Math.cos((sweeps + shift) * Math.PI * 2)) / 2) * SWEEP;

/** The windscreen as a straight line in the middle of the glass, seen from the side. */
function windscreenOf(glass, reach) {
  const { normal, position } = glass.attributes;
  const points = [...new Set(glass.index.array)]
    .filter(
      (i) => normal.getZ(i) < -0.25 && position.getZ(i) < 0.1 && Math.abs(position.getX(i)) < reach,
    )
    .map((i) => ({ y: position.getY(i), z: position.getZ(i) }));
  if (points.length < 3) {
    return null;
  }

  const heights = points.map(({ y }) => y);
  const sum = (value) => points.reduce((total, point) => total + value(point), 0);
  const y = sum((point) => point.y) / points.length;
  const z = sum((point) => point.z) / points.length;
  const slope =
    sum((point) => (point.y - y) * (point.z - z)) /
    Math.max(
      1e-6,
      sum((point) => (point.y - y) ** 2),
    );
  return { y, z, slope, low: Math.min(...heights), high: Math.max(...heights) };
}

function wiperArm(length) {
  return new Shapes()
    .box(length * 0.45, 0, 0, length * 0.9, 0.009, 0.006, '#8f9294')
    .box(length * 0.62, 0, 0.012, length * 0.72, 0.012, 0.014, '#15130f')
    .disc(0, 0, 0, 0.016, 0.02, '#55585a', 'z', 10)
    .geometry();
}

/**
 * { group, plane, sweep }, or null without a windscreen. The "plane" lies on the glass. sweep(shift)
 * moves the wipers; "shift" keeps two cars from wiping in step.
 */
function makeWipers({ look, width }, glass, material) {
  const windscreen = windscreenOf(glass, width * (look.bars ? 0.1 : 0.3));
  if (!windscreen) {
    return null;
  }

  const { high, slope, y, z } = windscreen;
  const foot = windscreen.low + 0.012;
  const length = Math.min((high - windscreen.low) * Math.hypot(1, slope) * 0.86, width * 0.27);
  const group = new T.Group();
  const plane = new T.Group();
  plane.rotation.x = Math.atan(slope);
  plane.position.set(0, foot, z + (foot - y) * slope - (look.bars ? 0.03 : 0.022));
  group.add(plane);
  const shape = wiperArm(length);
  const arms = (look.bars ? [-0.1] : [-0.25, 0.03]).map((x) => {
    const arm = new T.Mesh(shape, material);
    arm.position.x = x * width;
    plane.add(arm);
    return arm;
  });
  return {
    group,
    plane,
    sweep(shift) {
      for (const arm of arms) {
        arm.rotation.z = angleAt(shift);
      }
    },
  };
}

export { makeWipers, moveWipers };
