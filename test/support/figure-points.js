// Points of the skin of a figure in models/people.json or another file like it, for tests that look
// where hands go.

import { readFileSync } from 'node:fs';

/**
 * { joints, points, triangles }: the points that move with a limb, from its joint, in metres, and
 * three numbers of points for each triangle of its skin.
 */
function pointsOnLimb(figure, limb, model = 'people') {
  const path = new URL(`../../models/${model}.json`, import.meta.url);
  const packed = Buffer.from(JSON.parse(readFileSync(path, 'utf8')).base64, 'base64');
  const file = packed.buffer.slice(packed.byteOffset, packed.byteOffset + packed.length);
  const length = new DataView(file).getUint32(0, true);
  const table = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, length)));
  const { joints, levels } = table.people[figure];
  const { b, i: corners, indices, p, vertices, w } = levels[0];
  const start = 4 + length;
  const places = new Int16Array(file, start + p, vertices * 3);
  const bones = new Uint8Array(file, start + b, vertices * 4);
  const weights = new Uint8Array(file, start + w, vertices * 4);
  const points = [];
  const numbers = new Map(); // of the vertex in the file: which point it is
  for (let i = 0; i < vertices; i++) {
    const weight = [0, 1, 2, 3].reduce(
      (sum, slot) => sum + (bones[i * 4 + slot] === limb ? weights[i * 4 + slot] : 0),
      0,
    );
    if (weight > 127) {
      numbers.set(i, points.length);
      points.push(joints[limb].map((joint, axis) => places[i * 3 + axis] / 12000 - joint));
    }
  }

  const triangles = [];
  const index = new Uint16Array(file, start + corners, indices);
  for (let i = 0; i < indices; i += 3) {
    const triangle = [...index.subarray(i, i + 3)].map((vertex) => numbers.get(vertex));
    if (triangle.every((point) => point !== undefined)) {
      triangles.push(triangle);
    }
  }

  return { joints, points, triangles };
}

export { pointsOnLimb };
