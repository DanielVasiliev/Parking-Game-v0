// The figures have hands without joints, half closed as they hang down. This gives such a hand
// another shape: it bends the fingers and the thumb to where somebody wants them.

import { clamp, ease } from '../numbers.js';
import { between, turnVector } from './turns.js';

const NO_TURN = [0, 0, 0, 1];
const SOFT = 0.008; // metres before and behind a joint in which the skin bends
const WIDE = 0.017; // metres round the bones that move all the way with them
const EDGE = 0.012; // metres, from there on ever less

const minus = (a, b) => a.map((value, i) => value - b[i]);
const plus = (a, b, times = 1) => a.map((value, i) => value + b[i] * times);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const lengthOf = (a) => Math.hypot(...a);
const unit = (a) => a.map((value) => value / lengthOf(a));

/** The shortest turn from one direction to another. */
function turnTo(from, to) {
  const [a, b] = [unit(from), unit(to)];
  const turn = [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
    1 + dot(a, b),
  ];
  const length = Math.hypot(...turn);
  return turn.map((value) => value / length);
}

/**
 * One finger: "joints" are the places of its joints and its tip as the figure has them, "ways" the
 * directions in which its bones should point.
 */
function makeFinger({ joints, ways }) {
  const bones = [];
  let [place] = joints;
  ways.forEach((way, i) => {
    const old = minus(joints[i + 1], joints[i]);
    bones.push({
      from: joints[i],
      length: lengthOf(old),
      old: unit(old),
      place,
      turn: turnTo(old, way),
    });
    place = plus(place, unit(way), lengthOf(old));
  });
  return { bones, tip: place };
}

/** How far a place is from a finger, and the bone it is nearest to: { away, bone, along }. */
function nearestBone({ bones }, spot) {
  let nearest = { away: Infinity };
  bones.forEach(({ from, length, old }, bone) => {
    const along = dot(minus(spot, from), old);
    const onBone = plus(from, old, clamp(along, 0, length));
    const away = lengthOf(minus(spot, onBone));
    if (away < nearest.away) {
      nearest = { away, along, bone };
    }
  });
  return nearest;
}

const moved = ({ from, place, turn }, spot) => plus(place, turnVector(turn, minus(spot, from)));

/** Where a place on the skin goes, and how it is turned: { place, turn }. */
function bendSkin(fingers, spot) {
  let best = { away: Infinity };
  for (const finger of fingers) {
    const near = nearestBone(finger, spot);
    best = near.away < best.away ? { ...near, bones: finger.bones } : best;
  }

  const { along, away, bone, bones } = best;
  const own = bones[bone];
  const [before, after] = [bones[bone - 1], bones[bone + 1]];
  let place = moved(own, spot);
  let { turn } = own;
  const blend = (other, part) => {
    const there = other ? moved(other, spot) : spot;
    place = place.map((value, i) => value + (there[i] - value) * part);
    turn = between(turn, other ? other.turn : NO_TURN, part);
  };

  if (along < SOFT) {
    blend(before, ease(clamp(0.5 - along / SOFT / 2, 0, 1)));
  } else if (after && along > own.length - SOFT) {
    blend(after, ease(clamp(0.5 + (along - own.length) / SOFT / 2, 0, 1)));
  }

  if (away > WIDE) {
    blend(null, ease(clamp((away - WIDE) / EDGE, 0, 1)));
  }

  return { place, turn };
}

/**
 * A copy of a figure's shape with one hand bent. "joint" is where the forearm starts, "limb" its
 * number; the fingers are in the space of the forearm.
 */
function withBentHand(shape, fingers, limb, joint) {
  const T = THREE;
  const { normal, position, skinIndex, skinWeight } = shape.attributes;
  const places = position.array.slice();
  const ways = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    let way = [normal.getX(i), normal.getY(i), normal.getZ(i)];
    if (skinIndex.getX(i) === limb && skinWeight.getX(i) > 0.5) {
      const spot = [position.getX(i), position.getY(i), position.getZ(i)];
      const { place, turn } = bendSkin(fingers, minus(spot, joint));
      places.set(plus(place, joint), i * 3);
      way = turnVector(turn, way);
    }

    ways.set(way, i * 3);
  }

  const result = new T.BufferGeometry();
  for (const [name, attribute] of Object.entries(shape.attributes)) {
    result.setAttribute(name, attribute);
  }

  result.setAttribute('position', new T.BufferAttribute(places, 3));
  result.setAttribute('normal', new T.BufferAttribute(ways, 3));
  return result.setIndex(shape.index);
}

export { bendSkin, makeFinger, withBentHand };
