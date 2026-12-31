// The cypress: a tall dark spindle. Its boughs stand upright and close together, so one sees feathery
// sprays with furrows between them, and hardly any wood.

import { anyOf, clamp } from '../../numbers.js';

const T = THREE;
const GOLDEN_ANGLE = 2.39996; // spreads the sprays evenly
const BARK = new T.Color('#6b5a4a');
const INSIDE = ['#1f2b18', '#2a3a20', '#34462a'].map((green) => new T.Color(green)); // between the sprays
const GREENS = ['#4f6a3e', '#577243', '#466038', '#647c4a'].map((green) => new T.Color(green));
const FOOT = 0.75; // metres of bare trunk
const RINGS = 36;

/** How wide it is for its widest place, from the lowest boughs (0) to the tip (1). */
const outline = (part) => Math.pow(clamp(part * 5 + 0.35, 0, 1), 0.7) * Math.pow(1 - part, 0.62);

/** Upright boughs side by side make furrows, and they end at different heights. */
function furrows(angle, up, shift) {
  return (
    1 +
    0.13 * Math.sin(angle * 5 + up * 0.5 + shift) +
    0.09 * Math.sin(angle * 3 - up * 1.3 + shift * 2) +
    0.07 * Math.sin(up * 2.4 + angle * 2 + shift)
  );
}

/**
 * Grows one with its foot at x, y, z. The coarser it is (1 for one that is seen from close by), the
 * fewer and the larger are its sprays.
 */
function growCypress({ coarseness = 1, foot, height, radius }, { inside, leaves, random, wood }) {
  const shift = random() * 10;
  const lean = (random() - 0.5) * 0.02 * height;
  const crown = height - FOOT;
  const axisAt = (part) =>
    new T.Vector3(foot.x + lean * part * part, foot.y + FOOT + crown * part, foot.z);
  const trunk = [foot.clone().setY(foot.y - 0.3), axisAt(0.02), axisAt(0.2)];
  wood.addLimb(
    trunk,
    [0.21, 0.15, 0.1].map((thick) => thick * (0.6 + radius * 0.5)),
    9,
    () => BARK,
    (angle) => 1 + 0.12 * Math.sin(angle * 4 + shift),
  );
  const rings = Array.from({ length: RINGS + 1 }, (_, i) => i / RINGS);
  inside.addLimb(
    rings.map((part) => axisAt(part * 0.94)),
    rings.map((part) => (part === 0 ? 0.05 : radius * outline(part) * 0.78)),
    14,
    () => anyOf(INSIDE, random),
    (angle, part) => furrows(angle, part * crown, shift),
  );
  addSprays({ axisAt, coarseness, crown, radius, shift }, leaves, random);
}

function addSprays({ axisAt, coarseness, crown, radius, shift }, leaves, random) {
  const size = 0.27 * coarseness;
  const count = Math.round((crown * radius * 75) / coarseness ** 2);
  for (let i = 0; i < count; i++) {
    // More of them where it is wide.
    const part = 1 - Math.pow(1 - (i + random()) / count, 0.72);
    const angle = i * GOLDEN_ANGLE + random() * 0.5;
    const deep = random();
    const bulge = furrows(angle, part * crown, shift);
    const wide = radius * outline(part) * bulge * (0.98 - deep * 0.24);
    const out = new T.Vector3(Math.cos(angle), 0, Math.sin(angle));
    const place = axisAt(part * 0.97).addScaledVector(out, wide);
    place.y -= size * 0.7;
    const along = new T.Vector3((random() - 0.5) * 0.45, 1, (random() - 0.5) * 0.45);
    along.addScaledVector(out, 0.12 + random() * 0.24 * (1 - part)).normalize();
    leaves.addSpray(place, {
      along,
      color: anyOf(GREENS, random),
      facing: out,
      kind: 'cypress',
      light: clamp(1.2 - deep * 0.5 + (bulge - 1) * 1.6, 0.42, 1.35),
      normal: out.clone().setY(0.28).normalize(),
      size: size * (0.85 + random() * 0.5),
    });
  }
}

export { growCypress };
