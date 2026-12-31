// Builds the arms of the two who drive in the game, from the same bodies as in tools/people.mjs, but
// with every point of the hands and with joints in the fingers. Only the right arm is saved: the
// left one is its mirror image. js/people/driver-hands.js bends them.
//   npm i sharp
//   node tools/driver-arms.mjs <as for tools/people.mjs> models/driver-arms.bin textures/driver-arms.webp
// The output is like that of tools/people.mjs.
import sharp from 'sharp';
import { writeFileSync } from 'node:fs';
import { bonesAt, cross, data, dot, makePerson, norm, sub } from './makehuman.mjs';

const [outBin, outImage] = process.argv.slice(4);

// "figure" is the number in tools/people.mjs, and the body the same. "from" is where the arm starts:
// parts of the way from the shoulder (0) to the elbow (1) and on to the wrist (2). A sleeve covers the rest.
const PEOPLE = [
  {
    figure: 1,
    sex: 'male',
    age: 0.52,
    weight: 0.47,
    muscle: 0.55,
    height: 0.5,
    features: { 'hands/r-hand-scale-decr': 0.5 }, // narrower than the average
    skin: 'young_caucasian_male',
    from: 1.72,
  },
  {
    figure: 4,
    sex: 'female',
    age: 0.56,
    weight: 0.5,
    muscle: 0.45,
    height: 0.48,
    skin: 'middleage_caucasian_female',
    from: 0.3,
  },
];
const FINGERS = ['thumb', 'index', 'middle', 'ring', 'pinky'];
// The bones, in the order that driver-hands.js knows. "elbow" and "wrist" turn halfway, so that the
// skin keeps its thickness in the bend, and the forearm is four pieces because it twists. After these
// come three for each finger, and the chest.
const BONES = ['upper', 'elbow', 'fore0', 'fore1', 'fore2', 'fore3', 'wrist', 'hand'];
const HAND = BONES.indexOf('hand');
const CHEST = BONES.length + FINGERS.length * 3;
const TWISTS = 3; // pieces of the forearm after the first

// Parts of the skin's picture, x0, y0, x1, y1, and where they go: x, y, width, height.
const PICTURE = [832, 672]; // for both, side by side
const SPOTS = {
  hand: { from: [0.355, 0.795, 0.56, 0.998], to: [0, 0, 416, 416] },
  arm: { from: [0, 0.03, 0.39, 0.35], to: [0, 416, 312, 256] },
};

const along = (from, to, part) => from.map((value, i) => value + (to[i] - value) * part);
const clamp01 = (value) => Math.min(1, Math.max(0, value));

/** The weight of each bone at a point: a list as long as BONES and all joints of the fingers. */
function weightsAt(key, down) {
  const weights = new Array(CHEST + 1).fill(0);
  const add = (bone, weight) => (weights[bone] += weight);
  let upper = 0;
  let lower = 0;
  let hand = 0;
  for (const [name, weight] of bonesAt(key)) {
    const [part, joint] = name.split('_');
    if (FINGERS.includes(part)) {
      add(BONES.length + FINGERS.indexOf(part) * 3 + Number(joint) - 1, weight);
    } else if (part === 'hand') {
      hand += weight;
    } else if (part === 'lowerarm') {
      lower += weight;
    } else if (part === 'upperarm') {
      upper += weight;
    } else {
      add(CHEST, weight);
    }
  }

  // Half of the way over a joint belongs to the bone that turns halfway.
  if (upper > 0 && lower > 0) {
    const share = lower / (upper + lower);
    const all = upper + lower;
    add(0, all * Math.max(0, 1 - 2 * share));
    add(1, all * (1 - Math.abs(2 * share - 1)));
    lower = all * Math.max(0, 2 * share - 1);
  } else {
    add(0, upper);
  }

  if (lower > 0 && hand > 0) {
    const share = hand / (lower + hand);
    const all = lower + hand;
    add(HAND, all * Math.max(0, 2 * share - 1));
    add(HAND - 1, all * (1 - Math.abs(2 * share - 1)));
    lower = all * Math.max(0, 1 - 2 * share);
  } else {
    add(HAND, hand);
  }

  const twist = clamp01(down - 1) * TWISTS;
  const piece = Math.min(TWISTS - 1, Math.floor(twist));
  add(2 + piece, lower * (1 - twist + piece));
  add(3 + piece, lower * (twist - piece));
  return weights;
}

/** The largest part of the skin that hangs together: triangles with only used corners. */
function connected(tri, isUsed, key) {
  const triangles = [];
  for (let i = 0; i < tri.length; i += 3) {
    const corners = tri.slice(i, i + 3);
    if (corners.every((k) => isUsed[k])) {
      triangles.push(corners);
    }
  }

  const parent = new Map();
  const rootOf = (k) => (parent.has(k) ? rootOf(parent.get(k)) : k);
  for (const [a, b, c] of triangles.map((corners) => corners.map((k) => key[k]))) {
    for (const other of [b, c]) {
      const [from, to] = [rootOf(other), rootOf(a)];
      if (from !== to) {
        parent.set(from, to);
      }
    }
  }

  const parts = Map.groupBy(triangles, ([a]) => rootOf(key[a]));
  return [...parts.values()].sort((a, b) => b.length - a.length)[0];
}

/** One arm: { joints, thickness, points … } in metres from the shoulder. */
function makeArm(person) {
  const { hands, joints, parts } = makePerson(person, {}, { straightFingers: true });
  const [shoulder, elbow] = [joints[4], joints[6]];
  const wrist = hands.hand_r;
  const { key, nor, pos, tri, uv } = parts.body;
  const upperWay = sub(elbow, shoulder);
  const lowerWay = sub(wrist, elbow);
  /** 0 at the shoulder, 1 at the elbow, 2 at the wrist. */
  const downAt = (point) => {
    const lower = dot(sub(point, elbow), lowerWay) / dot(lowerWay, lowerWay);
    const upper = dot(sub(point, shoulder), upperWay) / dot(upperWay, upperWay);
    return lower > 0 ? 1 + lower : Math.min(1, upper);
  };

  // Some of the chest follows the arm a little.
  const isArm = key.map((k) => {
    const ofArm = bonesAt(k).filter(([name]) => /_r$/.test(name) && /arm|hand|_0\d_/.test(name));
    return ofArm.reduce((sum, [, weight]) => sum + weight, 0) > 0.6;
  });
  const isUsed = pos.map((point, i) => isArm[i] && downAt(point) > person.from);
  const numbers = new Map();
  const shape = { pos: [], nor: [], uv: [], bones: [], weights: [], tri: [] };
  for (const corners of connected(tri, isUsed, key)) {
    for (const corner of corners) {
      if (!numbers.has(corner)) {
        numbers.set(corner, numbers.size);
        shape.pos.push(...sub(pos[corner], shoulder));
        shape.nor.push(...nor[corner]);
        shape.uv.push(placeInPicture(uv[corner], PEOPLE.indexOf(person)));
        const best = weightsAt(key[corner], downAt(pos[corner]))
          .map((weight, bone) => [weight, bone])
          .sort((a, b) => b[0] - a[0])
          .slice(0, 4);
        const sum = best.reduce((total, [weight]) => total + weight, 0);
        const bytes = best.map(([weight]) => Math.round((weight / sum) * 255));
        bytes[0] += 255 - bytes.reduce((total, value) => total + value, 0);
        shape.weights.push(...bytes);
        shape.bones.push(...best.map(([, bone]) => bone));
      }

      shape.tri.push(numbers.get(corner));
    }
  }

  const fingers = FINGERS.map((finger) => {
    const [first, second, third] = [1, 2, 3].map((i) => hands[`${finger}_0${i}_r`]);
    const way = norm(sub(third, second));
    let tip = 0;
    pos.forEach((point, i) => {
      if (isArm[i] && bonesAt(key[i]).some(([name]) => name === `${finger}_03_r`)) {
        tip = Math.max(tip, dot(sub(point, third), way));
      }
    });
    return [first, second, third, third.map((value, i) => value + way[i] * tip)];
  });
  return { shape, fingers, shoulder, elbow, wrist, thickness: thicknessOf(fingers, pos, key) };
}

/** How far the skin is from the middle of each piece of each finger, in metres. */
function thicknessOf(fingers, pos, key) {
  return fingers.map((places, f) =>
    [0, 1, 2].map((piece) => {
      const [from, to] = [places[piece], places[piece + 1]];
      const way = sub(to, from);
      const found = [];
      pos.forEach((point, i) => {
        const name = `${FINGERS[f]}_0${piece + 1}_r`;
        if (bonesAt(key[i]).some(([bone, weight]) => bone === name && weight > 0.9)) {
          const part = dot(sub(point, from), way) / dot(way, way);
          if (part > 0.25 && part < 0.75) {
            found.push(Math.hypot(...sub(point, along(from, to, part))));
          }
        }
      });
      return found.reduce((sum, value) => sum + value, 0) / found.length;
    }),
  );
}

function placeInPicture([u, v], person) {
  const { from, to } = v > 0.7 ? SPOTS.hand : SPOTS.arm;
  const [x, y, width, height] = to;
  const left = (person * PICTURE[0]) / PEOPLE.length;
  return [
    (left + x + ((u - from[0]) / (from[2] - from[0])) * width) / PICTURE[0],
    (y + ((v - from[1]) / (from[3] - from[1])) * height) / PICTURE[1],
  ];
}

async function savePicture() {
  const layers = [];
  for (const [person, { skin }] of PEOPLE.entries()) {
    const picture = sharp(`${data}/skins/${skin}.jpg`);
    const { height, width } = await picture.metadata();
    for (const { from, to } of Object.values(SPOTS)) {
      const input = await picture
        .clone()
        .extract({
          left: Math.round(from[0] * width),
          top: Math.round(from[1] * height),
          width: Math.floor((from[2] - from[0]) * width),
          height: Math.floor((from[3] - from[1]) * height),
        })
        .resize(to[2], to[3], { fit: 'fill' })
        .toBuffer();
      layers.push({ input, left: to[0] + (person * PICTURE[0]) / PEOPLE.length, top: to[1] });
    }
  }

  const [width, height] = PICTURE;
  await sharp({ create: { width, height, channels: 3, background: '#d6a98a' } })
    .composite(layers)
    .webp({ quality: 86 })
    .toFile(outImage);
}

const chunks = [];
let length = 0;

/** Adds numbers to the file and returns where they start. */
function put(numbers) {
  const bytes = Buffer.from(numbers.buffer, numbers.byteOffset, numbers.byteLength);
  const start = length;
  const padding = Buffer.alloc((4 - (bytes.length % 4)) % 4);
  chunks.push(bytes, padding);
  length += bytes.length + padding.length;
  return start;
}

const rounded = (point) => point.map((value) => +value.toFixed(5));
const people = PEOPLE.map((person) => {
  const { elbow, fingers, shape, shoulder, thickness, wrist } = makeArm(person);
  const fromShoulder = (point) => rounded(sub(point, shoulder));
  const hand = sub(fingers[2][0], wrist);
  const across = sub(fingers[4][0], fingers[1][0]);
  console.log(person.sex, shape.tri.length / 3, 'triangles, palm', Math.hypot(...hand).toFixed(3));
  const vertices = shape.pos.length / 3;
  return {
    figure: person.figure,
    vertices,
    indices: shape.tri.length,
    elbow: fromShoulder(elbow),
    wrist: fromShoulder(wrist),
    fingers: fingers.map((places) => places.map(fromShoulder)),
    thickness: thickness.map(rounded),
    back: rounded(norm(cross(across, hand))), // the way out of the back of the hand
    p: put(Int16Array.from(shape.pos, (value) => Math.round(value * 32000))),
    n: put(
      Int8Array.from({ length: vertices * 4 }, (_, i) =>
        i % 4 === 3 ? 0 : Math.round(shape.nor[Math.floor(i / 4) * 3 + (i % 4)] * 127),
      ),
    ),
    u: put(Uint16Array.from(shape.uv.flat(), (value) => Math.round(value * 65535))),
    b: put(Uint8Array.from(shape.bones)),
    w: put(Uint8Array.from(shape.weights)),
    i: put(Uint16Array.from(shape.tri)),
  };
});
await savePicture();
let head = Buffer.from(JSON.stringify({ people }));
head = Buffer.concat([head, Buffer.alloc((4 - (head.length % 4)) % 4, ' ')]);
const size = Buffer.alloc(4);
size.writeUInt32LE(head.length);
writeFileSync(outBin, Buffer.concat([size, head, ...chunks]));
