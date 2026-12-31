// The trees of the squares: planes with patches of pale bark and large lobed leaves, and holm oaks,
// dark and dense with small leaves.

import { anyOf, clamp } from '../../numbers.js';
import { growCrown, limbsOf } from './branching.js';

const T = THREE;
const FULL_TURN = Math.PI * 2;
const LEAF_BEARING = 0.03; // metres; thicker wood has no leaves
const TRUNK_STEP = 0.24;

// Sizes in metres. "fork" is where the trunk ends and "crown" the height of its middle.
const KINDS = {
  plane: {
    bark: ['#8d8468', '#b9b092', '#6f6a50', '#a39a78'],
    base: 0.21,
    buds: 520,
    crown: 5,
    fork: 2.7,
    greens: ['#7f9a4a', '#8ca655', '#738f45', '#99b061'],
    leaf: 'plane',
    lobes: 7,
    size: 0.32,
    spread: 1.55,
  },
  oak: {
    bark: ['#5e5348', '#6a5d50', '#50473e', '#63574b'],
    base: 0.23,
    buds: 680,
    crown: 4.5,
    fork: 2.1,
    greens: ['#5c7c39', '#688740', '#527034', '#78914a'],
    leaf: 'oak',
    lobes: 8,
    size: 0.27,
    spread: 1.75,
  },
};

/** Round parts of the crown, a ring of them and one or two on top. */
function lobesOf({ crown, lobes: count, spread }, random) {
  const lobes = [[0, crown + 0.45, 0, 1.4, 0.95]];
  const around = count - 2;
  for (let i = 0; i < around; i++) {
    const angle = ((i + random() * 0.6) / around) * FULL_TURN;
    const out = spread * (0.8 + random() * 0.4);
    const up = crown - 0.35 + (random() - 0.4) * 0.9;
    lobes.push([Math.cos(angle) * out, up, Math.sin(angle) * out, 1 + random() * 0.35, 0.8]);
  }

  const aside = random() * FULL_TURN;
  lobes.push([Math.cos(aside) * 0.5, crown + 0.95, Math.sin(aside) * 0.5, 1.15, 0.85]);
  return lobes;
}

/** It leans a little and is not quite straight. */
function trunkOf(fork, random) {
  const lean = random() * FULL_TURN;
  const bend = 0.1 + random() * 0.12;
  const steps = Math.round((fork + 0.2) / TRUNK_STEP);
  return Array.from({ length: steps + 1 }, (_, i) => {
    const up = -0.2 + i * TRUNK_STEP;
    const part = i / steps;
    const out = bend * Math.sin(part * 3.4);
    return new T.Vector3(Math.cos(lean) * out, up, Math.sin(lean) * out + part * part * 0.1);
  });
}

/** Large patches: bark comes off a plane in flakes and is pale below. */
function patchyBark(tones, random) {
  const colors = tones.map((tone) => new T.Color(tone));
  const shift = random() * 10;
  return (angle, part, { x, y, z }) => {
    const patch =
      Math.sin(angle * 2 + y * 2.3 + shift) +
      Math.sin(angle * 3 - y * 4.1 + shift * 2) * 0.8 +
      Math.sin(y * 7.3 + x * 5 + z * 4 + shift) * 0.6;
    return colors[clamp(Math.floor((patch + 1.9) * 1.05), 0, colors.length - 1)];
  };
}

/** Wider at the foot, where the roots begin, and knotty higher up. */
function trunkSwell(angle, height) {
  const foot = Math.exp(-Math.max(0, height) * 3.4);
  const roots = 1 + 0.35 * Math.sin(angle * 5 + 0.7) + 0.15 * Math.sin(angle * 3);
  return 1 + foot * 0.95 * roots + 0.07 * Math.sin(angle * 3 + height * 4);
}

function addWood(wood, nodes, { bark, fork }, random) {
  const colorAt = patchyBark(bark, random);
  for (const limb of limbsOf(nodes)) {
    const [start, next] = limb;
    const isTrunk = !start.parent;
    // A trunk without boughs would stay as thick up to the fork.
    const radii = limb.map(({ place, radius }) =>
      isTrunk ? radius * (1 - 0.3 * clamp(place.y / fork, 0, 1)) : radius,
    );
    if (!isTrunk) {
      radii[0] = Math.min(start.radius, next.radius * 1.6); // it comes out of the thicker wood
    }

    const thick = radii[isTrunk ? 0 : 1];
    const sides = isTrunk ? 20 : thick > 0.05 ? 8 : thick > 0.02 ? 5 : 3;
    const points = limb.map(({ place }) => place);
    const foot = points[0].y + 0.2;
    const length = points[points.length - 1].y - points[0].y;
    const swell = (angle, part) => trunkSwell(angle, foot + part * length);
    wood.addLimb(points, radii, sides, colorAt, isTrunk ? swell : undefined);
  }
}

/** The lobe that a place belongs to, and how far out it is: 0 in its middle, 1 on its outside. */
function lobeAt(lobes, { x, y, z }) {
  let depth = Infinity;
  let nearest = lobes[0];
  for (const lobe of lobes) {
    const [middleX, middleY, middleZ, radius, flatness] = lobe;
    const distance =
      Math.hypot(x - middleX, (y - middleY) / flatness, z - middleZ) / Math.max(radius, 0.1);
    if (distance < depth) {
      depth = distance;
      nearest = lobe;
    }
  }

  return { depth, nearest };
}

function addLeaves(leaves, nodes, { crown, greens, leaf, size }, lobes, random) {
  const middle = new T.Vector3(0, crown - 0.2, 0);
  const tones = greens.map((green) => new T.Color(green));
  for (const { children, parent, place, radius } of nodes) {
    if (radius > LEAF_BEARING || !parent) {
      continue;
    }

    const { depth, nearest } = lobeAt(lobes, place);
    const out = place.clone().sub(middle).normalize();
    const clump = place
      .clone()
      .sub(new T.Vector3(...nearest))
      .normalize();
    const normal = out.multiplyScalar(0.55).addScaledVector(clump, 0.75);
    normal.y += 0.15; // the sky lights the lower twigs too
    normal.normalize();
    const growth = place.clone().sub(parent.place).normalize();
    // Inside the crown little light arrives.
    const light = 0.58 + 0.45 * clamp(depth, 0, 1.1) * (0.95 - 0.12 * normal.y);
    const count = children.length ? 2 : 3;
    for (let i = 0; i < count; i++) {
      const along = growth.clone().multiplyScalar(0.7).addScaledVector(normal, 0.5);
      along.x += (random() - 0.5) * 1.3;
      along.y += (random() - 0.55) * 0.9;
      along.z += (random() - 0.5) * 1.3;
      leaves.addSpray(place, {
        along: along.normalize(),
        color: random() < 0.6 ? tones[0] : anyOf(tones, random),
        kind: leaf,
        light: light * (0.86 + random() * 0.28),
        normal,
        size: size * (0.8 + random() * 0.45),
      });
    }
  }
}

/** Grows one at 0, 0, 0. */
function growBroadTree(kind, { leaves, random, wood }) {
  const look = KINDS[kind];
  const lobes = lobesOf(look, random);
  const nodes = growCrown({
    base: look.base,
    budCount: look.buds,
    lobes,
    random,
    trunk: trunkOf(look.fork, random),
  });
  addWood(wood, nodes, look, random);
  addLeaves(leaves, nodes, look, lobes, random);
}

export { growBroadTree };
