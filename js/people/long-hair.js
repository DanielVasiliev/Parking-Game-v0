// Long black hair for the women at the windows. The figures come with a bob, see tools/people.mjs:
// this dyes it black and adds locks to the shape that fall over it, behind the shoulders and in
// front of them. The locks hang on the head and lie on the chest, and move with both.

import { clamp } from '../numbers.js';
import { LIMB } from './skeleton.js';

const T = THREE;
const mix = (from, to, part) => from + (to - from) * part;

// Where a figure's hair is in textures/people.webp, from the corner of its part of the picture.
const PATCH = { u: 0.125, v: 0.344, width: 0.094, height: 0.094 };
const BLACK = [0.0072, 0.0062, 0.0062]; // light that comes back, not the numbers of the screen
const BROWNS = { 2: [0.067, 0.028, 0.0137], 4: [0.032, 0.0159, 0.0097], 6: [0.367, 0.32, 0.262] };

const IN_THE_SUN = 0.8; // the locks catch more light than the crown
const DEGREE = Math.PI / 180;
// Each lock: degrees from the back of the head, where it ends [metres to the side, metres under the
// neck's joint], and whether it falls in front of the shoulder.
const BEHIND = [0, 18, 36, 55, 74, 92].map((angle) => ({
  angle,
  end: [0.135 * Math.sin(angle * DEGREE), 0.33 - 0.0006 * angle],
}));
const IN_FRONT = [
  { angle: 104, end: [0.118, 0.27], isInFront: true },
  { angle: 118, end: [0.092, 0.3], isInFront: true },
  { angle: 130, end: [0.068, 0.26], isInFront: true },
];
const LOCKS = [...BEHIND, ...IN_FRONT].flatMap((lock) =>
  lock.angle ? [-1, 1].map((side) => ({ ...lock, side })) : [{ ...lock, side: 1 }],
);
const TOP = 0.175; // metres above the neck's joint
const CHIN = 0.03;
const SHOULDER = -0.09;
const HALF_WIDTH = 0.027;
const HALF_THICK = 0.011;
const DETAIL = [
  { rows: 18, around: 8 },
  { rows: 8, around: 4 },
];

/** The places of all points of the figure for which "isWanted" is true. */
function placesOf({ position }, isWanted) {
  const places = [];
  for (let i = 0; i < position.count; i++) {
    if (isWanted(i)) {
      places.push([position.getX(i), position.getY(i), position.getZ(i)]);
    }
  }

  return places;
}

/** How far the hair reaches from the middle of the head, this way and at this height. */
function reach(hair, middle, angle, y) {
  let most = 0.07;
  for (const [x, height, z] of hair) {
    const apart = Math.atan2(x, z - middle) - angle;
    if (
      Math.abs(height - y) < 0.025 &&
      Math.abs(Math.atan2(Math.sin(apart), Math.cos(apart))) < 0.3
    ) {
      most = Math.max(most, Math.hypot(x, z - middle));
    }
  }

  return most;
}

/** The surface of the clothes behind (1) or in front of (-1) a place. */
function surface(clothes, x, y, way) {
  let most = -0.02;
  for (const [px, py, pz] of clothes) {
    if (Math.abs(px - x) < 0.035 && Math.abs(py - y) < 0.03) {
      most = Math.max(most, pz * way);
    }
  }

  return most * way;
}

/** The middle of a lock from its top to its end. */
function pathOf({ angle, end, isInFront, side }, rows, { clothes, hair, neck }) {
  const around = angle * DEGREE * side;
  const middle = neck[2] - 0.025;
  const bottom = neck[1] - end[1];
  const top = neck[1] + TOP - (isInFront ? 0.035 : 0);
  const path = [];
  for (let row = 0; row <= rows; row++) {
    const y = mix(top, bottom, row / rows);
    const below = clamp((neck[1] + CHIN - y) / (CHIN - SHOULDER), 0, 1); // 1 on the shoulders
    const headHeight = Math.max(y, neck[1] + CHIN);
    const out = reach(hair, middle, around, headHeight) + mix(-0.012, 0.004, Math.min(1, row / 4));
    const way = isInFront ? -1 : 1;
    const x = mix(Math.sin(around) * out, end[0] * side, below);
    const onHead = middle + Math.cos(around) * out;
    const onBody = surface(clothes, x, y, way) + way * (HALF_THICK + 0.004);
    path.push([x, y, y > neck[1] + CHIN ? onHead : mix(onHead, onBody, below)]);
  }

  // Hair doesn't follow every fold: it hangs from what stands out.
  for (let round = 0; round < 3; round++) {
    for (let row = 1; row < rows; row++) {
      for (const axis of [0, 2]) {
        path[row][axis] = (path[row - 1][axis] + 2 * path[row][axis] + path[row + 1][axis]) / 4;
      }
    }
  }

  return path;
}

/** Wide and flat, thin at both ends. */
function widthAt(part) {
  return Math.min(1, 0.55 + part * 3) * (1 - 0.6 * Math.max(0, (part - 0.65) / 0.35) ** 1.5);
}

/** Adds a lock to "parts", lists of numbers for each attribute. */
function addLock(lock, path, { around }, corner, neck, parts) {
  const first = parts.position.length / 3;
  const rows = path.length - 1;
  const index = LOCKS.indexOf(lock);
  path.forEach(([x, y, z], row) => {
    const part = row / rows;
    const isHead = clamp((y - neck[1] + 0.12) / 0.14, 0, 1);
    // flat on the head, then flat on the shoulders
    const flat = mix(
      lock.isInFront ? Math.PI * lock.side : 0,
      lock.angle * DEGREE * lock.side,
      isHead,
    );
    const wide = [Math.cos(flat), -Math.sin(flat)];
    const thick = [Math.sin(flat), Math.cos(flat)];
    const size = widthAt(part);
    for (let i = 0; i <= around; i++) {
      const turn = (i / around) * 2 * Math.PI;
      const along = Math.cos(turn) * HALF_WIDTH * size;
      const out = Math.sin(turn) * HALF_THICK * size;
      const wave = Math.sin(part * 9 + index * 2.4) * 0.004 * part;
      parts.position.push(
        x + wide[0] * (along + wave) + thick[0] * out,
        y,
        z + wide[1] * (along + wave) + thick[1] * out,
      );
      const normal = [
        wide[0] * Math.cos(turn) * 0.5 + thick[0] * Math.sin(turn),
        wide[1] * Math.cos(turn) * 0.5 + thick[1] * Math.sin(turn),
      ];
      const length = Math.hypot(...normal);
      parts.normal.push(normal[0] / length, 0, normal[1] / length);
      const across = 0.08 + ((index * 0.13) % 0.36) + 0.12 * Math.abs(1 - (2 * i) / around);
      parts.uv.push(
        corner[0] + PATCH.u + PATCH.width * across,
        corner[1] + PATCH.v + PATCH.height * mix(0.06, 0.9, part),
      );
      parts.skinIndex.push(LIMB.head, LIMB.chest, 0, 0);
      parts.skinWeight.push(isHead, 1 - isHead, 0, 0);
    }
  });
  for (let row = 0; row < rows; row++) {
    for (let i = 0; i < around; i++) {
      const a = first + row * (around + 1) + i;
      const b = a + around + 1;
      parts.index.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
}

const listOf = (attribute) => {
  const read = ['getX', 'getY', 'getZ', 'getW'].slice(0, attribute.itemSize);
  const list = [];
  for (let i = 0; i < attribute.count; i++) {
    list.push(...read.map((name) => attribute[name](i)));
  }

  return list;
};

/** The shape of a woman with long black hair. "figure" is her number, "level" 0 near by. */
function withLongHair(shape, figure, joints, level) {
  const { attributes } = shape;
  const { color, uv } = attributes;
  const corner = [(figure % 4) * 0.25, Math.floor(figure / 4) * 0.5];
  const isHair = (i) => {
    const u = uv.getX(i) - corner[0] - PATCH.u;
    const v = uv.getY(i) - corner[1] - PATCH.v;
    return u > 0 && v > 0 && u < PATCH.width && v < PATCH.height;
  };
  const neck = joints[LIMB.head];
  const { cloth } = shape.userData;
  const isLow = (i) => attributes.position.getY(i) < neck[1] + 0.02;
  const body = {
    neck,
    hair: placesOf(attributes, isHair),
    clothes: placesOf(attributes, (i) => !isHair(i) && isLow(i)),
  };
  const dye = BLACK.map((value, i) => value / BROWNS[figure][i]);
  const colours = listOf(color);
  for (let i = 0; i < color.count; i++) {
    if (isHair(i)) {
      dye.forEach((value, slot) => (colours[i * 3 + slot] *= value));
    }
  }

  const names = ['position', 'normal', 'uv', 'skinIndex', 'skinWeight'];
  const parts = { index: [...shape.index.array] };
  for (const name of names) {
    parts[name] = listOf(attributes[name]);
  }

  for (const lock of LOCKS) {
    const path = pathOf(lock, DETAIL[level].rows, body);
    addLock(lock, path, DETAIL[level], corner, neck, parts);
  }

  const count = parts.position.length / 3;
  for (let i = color.count; i < count; i++) {
    colours.push(...dye.map((value) => value * IN_THE_SUN));
  }

  const result = new T.BufferGeometry();
  for (const name of names) {
    const list = parts[name];
    const { itemSize } = attributes[name];
    const array = name === 'skinIndex' ? new Uint8Array(list) : new Float32Array(list);
    result.setAttribute(name, new T.BufferAttribute(array, itemSize));
  }

  result.setAttribute('color', new T.BufferAttribute(new Float32Array(colours), 3));
  result.setIndex(parts.index);
  result.userData.cloth = Uint8Array.from({ length: count }, (_, i) => cloth[i] ?? 0);
  return result;
}

export { withLongHair };
