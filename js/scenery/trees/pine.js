// The umbrella pine: a tall bare trunk that forks high up and carries one wide, flat crown.

import { anyOf, clamp } from '../../numbers.js';
import { growCrown, limbsOf } from './branching.js';

const T = THREE;
const FULL_TURN = Math.PI * 2;
const BARK = ['#7d5a45', '#8c674f', '#6c4d3c'].map((tone) => new T.Color(tone));
const GREENS = ['#5b783f', '#678449', '#4f6b38', '#748f50'].map((green) => new T.Color(green));
const LEAF_BEARING = 0.045; // metres; thicker wood has no needles
const TRUNK_STEPS = 16;
const CLOUDS = 11;

/** Flat clouds of needles, one in the middle and the others round it. */
function cloudsOf(foot, height, radius, random) {
  return Array.from({ length: CLOUDS }, (_, i) => {
    const angle = i * 2.4 + random() * 0.4;
    const out = i === 0 ? 0 : radius * (0.4 + 0.3 * ((i % 3) / 2) + random() * 0.06);
    const size = radius * (0.3 + random() * 0.08);
    const up = height - size * 0.5 - (out / radius) ** 2 * radius * 0.42;
    return [
      foot.x + Math.cos(angle) * out,
      foot.y + up,
      foot.z + Math.sin(angle) * out,
      size,
      0.46,
    ];
  });
}

function growPine({ foot, height, radius }, { leaves, random, wood }) {
  const angle = random() * FULL_TURN;
  const lean = height * (0.02 + random() * 0.05);
  const fork = height - radius * 1.05;
  const trunk = Array.from({ length: TRUNK_STEPS + 1 }, (_, i) => {
    const part = i / TRUNK_STEPS;
    const out = lean * Math.sin(part * 2.2);
    const up = foot.y - 0.3 + (fork + 0.3) * part;
    return new T.Vector3(foot.x + Math.cos(angle) * out, up, foot.z + Math.sin(angle) * out);
  });
  const clouds = cloudsOf(foot, height, radius, random);
  const nodes = growCrown({ base: height * 0.019, budCount: 260, lobes: clouds, random, trunk });
  const plates = (around, _, { y }) =>
    BARK[Math.abs(Math.floor(Math.sin(around * 4 + y * 3.1) * 1.4 + Math.sin(y * 5.3))) % 3];
  for (const limb of limbsOf(nodes)) {
    const radii = limb.map((node) => node.radius);
    radii[0] = limb[0].parent ? limb[1].radius : radii[0];
    const sides = !limb[0].parent ? 12 : radii[0] > 0.05 ? 6 : 3;
    wood.addLimb(
      limb.map(({ place }) => place),
      radii,
      sides,
      plates,
    );
  }

  addNeedles(nodes, { clouds, foot, height }, leaves, random);
}

function addNeedles(nodes, { clouds, foot, height }, leaves, random) {
  const middle = new T.Vector3(foot.x, foot.y + height * 0.72, foot.z);
  for (const { children, parent, place, radius } of nodes) {
    if (radius > LEAF_BEARING || !parent || !clouds.some((cloud) => isNear(cloud, place))) {
      continue;
    }

    const normal = place.clone().sub(middle).normalize();
    for (let i = children.length ? 1 : 0; i < 3; i++) {
      const along = new T.Vector3(random() - 0.5, 0.25 + random() * 0.7, random() - 0.5);
      leaves.addSpray(place, {
        along: along.addScaledVector(normal, 0.4).normalize(),
        color: anyOf(GREENS, random),
        kind: 'needles',
        light: 0.75 + 0.3 * clamp(normal.y, 0, 1) + random() * 0.2,
        normal,
        size: 0.55 + random() * 0.2,
      });
    }
  }
}

const isNear = ([x, y, z, radius, flatness], place) =>
  Math.hypot(place.x - x, (place.y - y) / flatness, place.z - z) < radius * 1.25;

export { growPine };
