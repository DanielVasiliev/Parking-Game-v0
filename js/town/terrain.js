// The lie of the land: hills, sunken patches, potholes and drains.

import { easeBetween } from '../numbers.js';
import { boxAround } from './place-grid.js';
import { tar } from './road-surface.js';
import { placeOn } from './street-plan.js';

/**
 * How high the land is, without any unevenness: the church stands on a hill, the homes in the
 * north-east on a lower one, the tax office on a level square.
 */
function base(x, z) {
  const churchHill = 4.7 * (1 - easeBetween(Math.hypot(x - 100, z - 80), 18, 100));
  const homesHill = 3 * (1 - easeBetween(Math.hypot(x - 305, z - 58), 20, 112));
  const square = easeBetween(x, 42, 57) * easeBetween(-x, -112, -98) * easeBetween(z, 130, 146);
  return (
    churchHill +
    (Math.min(churchHill, 0.8) - churchHill) * square +
    homesHill -
    0.8 * easeBetween(z, 210, 300)
  );
}

/** How uneven the whole town is: 0 is a billiard table, 1.5 is punishing. */
const rough = 1;

const evenPart = boxAround(tar.even);

/** Part of that unevenness, for each place: the tarred main street is flatter. */
const calm = (x, z) =>
  x > evenPart.minX && x < evenPart.maxX && z > evenPart.minZ - 5 && z < evenPart.maxZ + 5
    ? 0.7
    : 1;

const sunkenPatch = (way, part, offset, halfWidth, halfLength, depth) => {
  const { x, z } = placeOn(way, part, offset);
  return [x, z, halfWidth, halfLength, depth];
};

/** Patches of road that have sunk: [x, z, half the width, half the length, depth]. */
const sunk = [
  sunkenPatch('sarti', 0.16, 2, 1.8, 1, 0.035),
  sunkenPatch('campana', 0.2, 0, 1.6, 1.3, 0.05),
  sunkenPatch('campana', 0.4, 0.6, 1.2, 1.8, 0.055),
  sunkenPatch('campana', 0.66, -0.4, 1.3, 1.2, 0.05),
  [108, 84, 2, 1.6, 0.05],
  [117, 64, 1.7, 1.2, 0.05],
  sunkenPatch('nord', 0.2, 1, 1.5, 1.6, 0.05),
  sunkenPatch('nord', 0.45, 1.4, 1.8, 1.3, 0.055),
  sunkenPatch('nord', 0.62, -1, 1.6, 1.4, 0.05),
  sunkenPatch('casa', 0.8, 1, 1.3, 1.6, 0.05),
  sunkenPatch('casa', 0.5, 0, 1.5, 1.8, 0.05),
  sunkenPatch('vino', 0.3, 0, 1.8, 1.4, 0.05),
  sunkenPatch('libri', 0.5, 0, 1.6, 2, 0.05),
  sunkenPatch('mura', 0.4, 0, 1.6, 2, 0.05),
  sunkenPatch('mura', 0.75, 1, 1.5, 1.6, 0.05),
  sunkenPatch('officine', 0.5, 0, 2, 1.4, 0.05),
  sunkenPatch('fabbri', 0.6, 0, 1.6, 1.8, 0.05),
  sunkenPatch('ponte', 0.5, 0, 1.6, 2, 0.055),
  sunkenPatch('scalo', 0.5, 0, 2, 1.6, 0.05),
  sunkenPatch('ferrovia', 0.5, 0, 1.6, 2, 0.05),
  sunkenPatch('tintori', 0.5, 0, 1.6, 1.6, 0.05),
  [106, 255, 2, 2, 0.06],
  [122, 260, 1.6, 1.4, 0.06],
  [282, 205, 1.6, 1.6, 0.05],
  [184, 126, 1.8, 1.3, 0.055],
];

const pothole = (way, part, offset, radius, depth, ...water) => {
  const { x, z } = placeOn(way, part, offset);
  return [+x.toFixed(2), +z.toFixed(2), radius, depth, ...water];
};

/** Potholes: [x, z, radius, depth, 1 if it holds water in dry weather too]. */
const holes = [
  pothole('sarti', 0.13, 1.2, 0.5, 0.07),
  pothole('campana', 0.3, -1.3, 0.48, 0.08, 1),
  pothole('campana', 0.8, 1.4, 0.46, 0.075),
  pothole('nord', 0.33, 2.3, 0.5, 0.08, 1),
  pothole('nord', 0.58, 0.1, 0.48, 0.075),
  pothole('officine', 0.45, -1.5, 0.5, 0.075),
  pothole('scalo', 0.4, 1.4, 0.5, 0.08, 1),
  pothole('vino', 0.55, -0.6, 0.5, 0.075),
  pothole('forno', 0.75, 1.2, 0.48, 0.08, 1),
  pothole('fontana', 0.5, 0.2, 0.48, 0.075),
  [97.6, 252, 0.55, 0.085, 1],
  [119, 255, 0.5, 0.08, 1],
  pothole('cardatori', 0.5, 1.6, 0.5, 0.075),
  pothole('porta', 0.45, 0.2, 0.5, 0.08, 1),
  pothole('ponte', 0.7, 1.8, 0.5, 0.08),
  pothole('scalo', 0.6, 0.2, 0.5, 0.08, 1),
  pothole('ferrovia', 0.35, 0.2, 0.5, 0.08, 1),
  pothole('tintori', 0.6, 0.1, 0.48, 0.075),
  [308.6, 186, 0.5, 0.075],
];

const drain = (way, part, offset = 0) => {
  const { x, z } = placeOn(way, part, offset);
  return [x, z];
};

/** The iron caps of the sewers: [x, z]. */
const drains = [
  drain('corso', 0.5, -0.4),
  drain('corso', 0.2, 0.4),
  drain('corso', 0.8, 0.4),
  drain('campana', 0.12, 0.2),
  drain('campana', 0.55, -0.2),
  drain('nord', 0.1),
  drain('nord', 0.5, -0.3),
  drain('nord', 0.9),
  drain('casa', 0.3),
  drain('vino', 0.2),
  drain('vino', 0.75),
  drain('libri', 0.4),
  drain('mura', 0.2),
  drain('mura', 0.6),
  drain('sarti', 0.3, -0.4),
  drain('sarti', 0.7, 0.4),
  drain('ponte', 0.25),
  drain('officine', 0.35),
  drain('fabbri', 0.4),
  drain('stazione', 0.5),
  drain('ferrovia', 0.7),
  drain('scalo', 0.25),
  drain('colle', 0.7),
  drain('tintori', 0.3),
  [104, 75],
  [184, 122],
];

/** Road works: the paving is up. */
const trench = { x0: 177.35, z0: 87.5, x1: 178.35, z1: 92.5, deep: 0.62 };

export { base, calm, drains, holes, rough, sunk, trench };
