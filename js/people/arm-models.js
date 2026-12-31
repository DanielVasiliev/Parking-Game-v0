// The arms of whoever drives a car that you can look into: one skin from the upper arm to the
// fingertips, with joints in the fingers. Made by tools/driver-arms.mjs from the same bodies as in
// looks.js. driver-hands.js bends them.

import { fetchModel } from '../picture/cars/car-files.js';
import { withSurface } from '../picture/surfaces.js';

const T = THREE;
const FINGERS = ['thumb', 'index', 'middle', 'ring', 'pinky'];
const STEPS_PER_METRE = 32000; // places are saved as whole numbers
const SKIN = [0.744, 0.614, 0.519]; // times the picture, as on the upper arm of the others, see looks.js
// Where a bar lies in the closed hand: part of the way from the wrist to the knuckles, and how far
// the skin gives way, in metres.
const BAR_ALONG = 0.86;
const SOFT = 0.002;

let models = null; // by the number of the figure

const vector = (numbers) => new T.Vector3(...numbers);

/**
 * One arm, in the space of somebody who stands upright with the arm hanging down, from the shoulder:
 *   elbow, wrist       where the joints are
 *   hand               turns the hand's own space into that one, see below
 *   fingers            { joints: [first, second, third, tip], radii } of each, in the hand's space
 *   palm               { along, deep }: where a bar lies in the closed hand, from the wrist
 *   shapes             the skin of the right and of the left arm
 * The hand's space: the wrist is in the middle, fingers up (+y), palm away from you (-z), the thumb
 * to the left. The left arm is the mirror image of the right one.
 */
function readArm(file, start, person) {
  const wrist = vector(person.wrist);
  const hand = handSpace(wrist, person);
  const intoHand = hand.clone().invert();
  const fingers = person.fingers.map((joints, i) => ({
    joints: joints.map((joint) => vector(joint).applyMatrix4(intoHand)),
    radii: person.thickness[i],
  }));
  const right = readShape(file, start, person);
  return {
    elbow: vector(person.elbow),
    wrist,
    hand,
    fingers,
    palm: palmOf(right, intoHand, fingers),
    shapes: { right, left: mirrored(right) },
  };
}

function handSpace(wrist, { back, fingers }) {
  const up = vector(fingers[FINGERS.indexOf('middle')][0]).sub(wrist).normalize();
  const out = vector(back);
  out.addScaledVector(up, -out.dot(up)).normalize();
  const right = new T.Vector3().crossVectors(up, out);
  return new T.Matrix4().makeBasis(right, up, out).setPosition(wrist);
}

function readShape(file, start, { b, i, indices, n, p, u, vertices, w }) {
  const shape = new T.BufferGeometry();
  const add = (name, attribute) => shape.setAttribute(name, attribute);
  const places = new Int16Array(file, start + p, vertices * 3);
  const normals = new T.InterleavedBuffer(new Int8Array(file, start + n, vertices * 4), 4);
  const bytes = (offset) => new Uint8Array(file, start + offset, vertices * 4);
  add(
    'position',
    new T.BufferAttribute(
      Float32Array.from(places, (value) => value / STEPS_PER_METRE),
      3,
    ),
  );
  add('normal', new T.InterleavedBufferAttribute(normals, 3, 0, true));
  add('uv', new T.BufferAttribute(new Uint16Array(file, start + u, vertices * 2), 2, true));
  add('skinIndex', new T.BufferAttribute(bytes(b), 4));
  add('skinWeight', new T.BufferAttribute(bytes(w), 4, true));
  shape.setIndex(new T.BufferAttribute(new Uint16Array(file, start + i, indices), 1));
  return shape;
}

/** The same points; the bones mirror them, so only the order of the corners changes. */
function mirrored(shape) {
  const result = new T.BufferGeometry();
  for (const [name, attribute] of Object.entries(shape.attributes)) {
    result.setAttribute(name, attribute);
  }

  result.setIndex(new T.BufferAttribute(shape.index.array.slice().reverse(), 1));
  return result;
}

/** Looks for the skin of the palm just below the knuckles. */
function palmOf({ attributes: { position } }, intoHand, fingers) {
  const [, index, , , pinky] = fingers.map(({ joints }) => joints[0]);
  const along = BAR_ALONG * fingers[2].joints[0].y;
  const point = new T.Vector3();
  let deep = 0;
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i).applyMatrix4(intoHand);
    if (point.x > index.x && point.x < pinky.x && Math.abs(point.y - along) < 0.006) {
      deep = Math.max(deep, -point.z);
    }
  }

  return { along, deep: deep - SOFT };
}

/** The arms in a file of tools/driver-arms.mjs, by the number of the figure. */
function readArms(file) {
  const length = new DataView(file).getUint32(0, true);
  const { people } = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, length)));
  return new Map(people.map((person) => [person.figure, readArm(file, 4 + length, person)]));
}

/** "loadPicture" is that of looks.js. Without the files the drivers keep the arms they have. */
async function loadArms(loadPicture) {
  try {
    const [file, map] = await Promise.all([
      fetchModel('driver-arms'),
      loadPicture('textures/driver-arms.webp'),
    ]);
    const material = withSurface(
      new T.MeshStandardMaterial({
        map,
        color: new T.Color(...SKIN),
        roughness: 0.72,
      }),
      'car',
    );
    models = readArms(file);
    for (const model of models.values()) {
      model.material = material;
    }
  } catch (error) {
    console.warn("Drivers' arms missing:", error);
  }
}

/** The arm of a figure of looks.js, or undefined. */
const armOf = (figure) => models?.get(figure);

export { armOf, loadArms, readArms };
