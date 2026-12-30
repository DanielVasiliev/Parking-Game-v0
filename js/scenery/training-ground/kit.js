// The clothes of the players: a jersey, shorts and socks, made out of the figures that everybody in
// town is made of. Those wear long trousers, so here their legs are slimmer and bare, and each
// triangle gets one plain color. Heads and hands keep their picture.

import { lookOf } from '../../people/looks.js';
import { JOINTS, LIMB } from '../../people/skeleton.js';

const T = THREE;
const WHITE_SPOT = [1314 / 2048, 942 / 2048]; // a white place in textures/people.webp
const SHORTS_END = 0.63; // metres above the ground
const SOCKS_END = 0.37;
const SHOES_END = 0.13;
const SLEEVES_END = 1.17;
const WAIST = 0.93;
const NECK = { above: 1.47, halfWidth: 0.085 };
const SLIM = { leg: 0.7, arm: 0.84 }; // of what the trousers and sleeves were
const LEATHER = '#2b221c'; // of the shoes
const CORNERS = 3;

const [, , , LEFT_ARM, RIGHT_ARM, LEFT_FOREARM, RIGHT_FOREARM] = Object.values(LIMB);
const HAND = 0.215; // metres below the elbow
const isArm = (limb) => limb === LEFT_ARM || limb === RIGHT_ARM;
const isForearm = (limb) => limb === LEFT_FOREARM || limb === RIGHT_FOREARM;

/** Which part of the clothes a place on the body belongs to; "own" keeps its picture. */
function partAt([x, y], limb) {
  if (y > NECK.above && (limb === LIMB.head || Math.abs(x) < NECK.halfWidth)) {
    return limb === LIMB.head ? 'own' : 'skin';
  }

  if (isForearm(limb) && y < JOINTS[limb][1] - HAND) {
    return 'own';
  }

  if (isArm(limb) || isForearm(limb)) {
    return y < SLEEVES_END ? 'skin' : 'jersey';
  }

  if (y > WAIST) {
    return 'jersey';
  }

  if (y > SHORTS_END) {
    return 'shorts';
  }

  return y > SOCKS_END ? 'skin' : y > SHOES_END ? 'socks' : 'shoes';
}

/** Trousers and sleeves come closer to the limb inside. */
function slimmed([x, y, z], limb) {
  if (isForearm(limb) && y > JOINTS[limb][1] - HAND) {
    const [middle] = JOINTS[limb];
    return [middle + (x - middle) * SLIM.arm, y, z * SLIM.arm];
  }

  if (y > SHORTS_END + 0.02 || y < 0.04 || isArm(limb) || isForearm(limb)) {
    return [x, y, z];
  }

  const middle = Math.sign(x) * 0.118;
  const share = y < SHOES_END ? 0.92 : SLIM.leg + (y < 0.3 ? (0.3 - y) * 0.6 : 0);
  return [middle + (x - middle) * share, y, y < SHOES_END ? z : z * share];
}

/** One point of a level with all that belongs to it. */
function pointOf({ color, normal, position, skinIndex, skinWeight, uv }, index) {
  const slots = [0, 1, 2, 3];
  const limbs = slots.map((slot) => skinIndex.getComponent(index, slot));
  const weights = slots.map((slot) => skinWeight.getComponent(index, slot));
  return {
    place: [position.getX(index), position.getY(index), position.getZ(index)],
    normal: [normal.getX(index), normal.getY(index), normal.getZ(index)],
    color: [color.getX(index), color.getY(index), color.getZ(index)],
    uv: [uv.getX(index), uv.getY(index)],
    limbs,
    weights,
    limb: limbs[weights.indexOf(Math.max(...weights))],
  };
}

/** The point where the side from one to the other crosses this height. */
function pointAtHeight(one, other, height) {
  // always from the lower one, so that both triangles at this side agree
  const [low, high] = one.place[1] < other.place[1] ? [one, other] : [other, one];
  const part = (height - low.place[1]) / (high.place[1] - low.place[1]);
  const mix = (name) => low[name].map((value, i) => value + (high[name][i] - value) * part);
  return {
    ...(part < 0.5 ? low : high),
    place: mix('place'),
    normal: mix('normal'),
    color: mix('color'),
    uv: mix('uv'),
  };
}

/** Cuts a triangle where a hem runs through, so that the edge of the clothes is straight. */
function cutAtHem(triangle, height) {
  const isAbove = triangle.map(({ place }) => place[1] > height);
  const alone = [0, 1, 2].find(
    (i) => isAbove[i] !== isAbove[(i + 1) % 3] && isAbove[i] !== isAbove[(i + 2) % 3],
  );
  if (alone === undefined) {
    return [triangle];
  }

  const [tip, next, last] = [0, 1, 2].map((i) => triangle[(alone + i) % 3]);
  const toNext = pointAtHeight(tip, next, height);
  const toLast = pointAtHeight(tip, last, height);
  return [
    [tip, toNext, toLast],
    [toNext, next, last],
    [toNext, last, toLast],
  ];
}

const hemsAt = (limb) =>
  isArm(limb) || isForearm(limb)
    ? [SLEEVES_END]
    : [NECK.above, WAIST, SHORTS_END, SOCKS_END, SHOES_END];

const middleOf = (triangle) =>
  [0, 1, 2].map((axis) => triangle.reduce((sum, { place }) => sum + place[axis] / CORNERS, 0));

/** Every triangle gets corners of its own: { attributes, ownColors, parts } with the part of each. */
function takeApart({ attributes, index }) {
  const triangles = [];
  const parts = [];
  for (let corner = 0; corner < index.count; corner += CORNERS) {
    const triangle = [0, 1, 2].map((i) => pointOf(attributes, index.getX(corner + i)));
    const { limb } = triangle[0];
    let pieces = [triangle];
    for (const height of hemsAt(limb)) {
      pieces = pieces.flatMap((piece) => cutAtHem(piece, height));
    }

    triangles.push(...pieces);
    parts.push(...pieces.map((piece) => partAt(middleOf(piece), limb)));
  }

  const points = triangles.flat();
  const partOf = (i) => parts[Math.floor(i / CORNERS)];
  const list = (Type, valuesOf) => Type.from(points.flatMap(valuesOf));
  return {
    attributes: {
      position: new T.BufferAttribute(
        list(Float32Array, ({ limb, place }) => slimmed(place, limb)),
        3,
      ),
      normal: new T.BufferAttribute(
        list(Int8Array, ({ normal }) => normal.map((value) => value * 127)),
        3,
        true,
      ),
      uv: new T.BufferAttribute(
        list(Float32Array, ({ uv }, i) => (partOf(i) === 'own' ? uv : WHITE_SPOT)),
        2,
      ),
      skinIndex: new T.BufferAttribute(
        list(Uint8Array, ({ limbs }) => limbs),
        4,
      ),
      skinWeight: new T.BufferAttribute(
        list(Float32Array, ({ weights }) => weights),
        4,
      ),
    },
    ownColors: list(Float32Array, ({ color }) => color),
    parts,
  };
}

const apart = new Map(); // by look: takes a moment, and all players share these

function levelsOf(look) {
  if (!apart.has(look)) {
    apart.set(look, lookOf(look).levels.map(takeApart));
  }

  return apart.get(look);
}

function colored({ attributes, ownColors, parts }, kit) {
  const tones = Object.fromEntries(
    Object.entries({ ...kit, shoes: LEATHER }).map(([part, color]) => [
      part,
      new T.Color(color).toArray(),
    ]),
  );
  const { normal, position } = attributes;
  const colors = new Uint8Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    const part = parts[Math.floor(i / CORNERS)];
    // a little darker where it looks down, as on the other figures
    const light = 0.74 + 0.26 * Math.min(1, Math.max(0, normal.getY(i) + 0.85));
    for (let channel = 0; channel < 3; channel++) {
      const own = ownColors[i * 3 + channel];
      colors[i * 3 + channel] = 255 * (part === 'own' ? own : tones[part][channel] * light);
    }
  }

  const shape = new T.BufferGeometry();
  for (const [name, attribute] of Object.entries(attributes)) {
    shape.setAttribute(name, attribute);
  }

  shape.setAttribute('color', new T.BufferAttribute(colors, 3, true));
  return shape;
}

const dressed = new Map();

/**
 * A figure in these clothes, for Figure in js/people/figure.js. "look" is one of LOOKS in
 * js/people/looks.js, "kit" has the colors of jersey, shorts, socks and skin.
 */
function inKit(look, kit) {
  const key = look + Object.values(kit).join();
  if (!dressed.has(key)) {
    const { joints } = lookOf(look);
    dressed.set(key, { joints, levels: levelsOf(look).map((level) => colored(level, kit)) });
  }

  return dressed.get(key);
}

export { inKit };
