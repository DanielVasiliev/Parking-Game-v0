// Loads the detailed bodies of the cars and the scooter, made by tools/cars.mjs and packed by
// tools/pack.py.

import { CARS } from '../../driving/cars.js';

const T = THREE;
const STEPS_PER_METRE = 8000; // places are saved as whole numbers
const loaded = {};

/**
 * The parts of a model, such as { paint, glass, wheel }, or undefined when it has not been loaded.
 * Level 0 is the detailed one for the player, 1 the simple one for everybody else.
 */
const modelParts = (name, level = 0) => loaded[name]?.[level];

async function loadCarModels() {
  const named = Object.values(CARS).map(({ look }) => look.model);
  const names = [...new Set(named.filter(Boolean)), 'scooter'];
  await Promise.all(
    names.map(async (name) => {
      try {
        loaded[name] = unpack(await fetchModel(name));
      } catch (error) {
        // the game goes on with a body drawn from a few numbers, see drawn-body.js
        console.warn('Car model missing:', name, error);
      }
    }),
  );
}

/** The bytes of a model file. The files hold text, see tools/pack.py. */
async function fetchModel(name) {
  const answer = await fetch(window.fresh(`models/${name}.json`));
  if (!answer.ok) {
    throw new Error(answer.status);
  }

  const text = atob((await answer.json()).base64);
  return Uint8Array.from(text, (letter) => letter.charCodeAt(0)).buffer;
}

/** The file starts with the length of a table of contents, the table, and then the numbers. */
function unpack(data) {
  const length = new DataView(data).getUint32(0, true);
  const contents = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, length)));
  const levels = [{}, {}];
  for (const [part, shapes] of Object.entries(contents.parts)) {
    shapes.forEach((entry, level) => {
      levels[level][part] = unpackShape(data, 4 + length, entry);
    });
  }

  return levels;
}

function unpackShape(data, start, entry) {
  const { indices, vertices } = entry;
  const packedPositions = new Int16Array(data, start + entry.p, vertices * 3);
  const packedNormals = new Int8Array(data, start + entry.n, vertices * 4);
  const packedColors = new Uint8Array(data, start + entry.c, vertices * 4);
  const positions = new Float32Array(vertices * 3);
  const normals = new Float32Array(vertices * 3);
  const colors = new Float32Array(vertices * 3);
  const color = new T.Color();
  for (let i = 0; i < vertices; i++) {
    for (let axis = 0; axis < 3; axis++) {
      positions[i * 3 + axis] = packedPositions[i * 3 + axis] / STEPS_PER_METRE;
      normals[i * 3 + axis] = packedNormals[i * 4 + axis] / 127;
    }

    const red = packedColors[i * 4] / 255;
    const green = packedColors[i * 4 + 1] / 255;
    const blue = packedColors[i * 4 + 2] / 255;
    color.setRGB(red, green, blue, T.SRGBColorSpace).toArray(colors, i * 3);
  }

  const Numbers = vertices > 65535 ? Uint32Array : Uint16Array;
  const shape = new T.BufferGeometry();
  shape.setAttribute('position', new T.BufferAttribute(positions, 3));
  shape.setAttribute('normal', new T.BufferAttribute(normals, 3));
  shape.setAttribute('color', new T.BufferAttribute(colors, 3));
  shape.setIndex(new T.BufferAttribute(new Numbers(data, start + entry.i, indices), 1));
  return shape;
}

export { fetchModel, loadCarModels, modelParts };
