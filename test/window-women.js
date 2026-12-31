// node test/window-women.js : the women at the windows in models/window-women.json. Their arms are
// whole and as long as those of the women in the street, and no hair hangs in front of the eyes.

import { readFileSync } from 'node:fs';
import { LIMB } from '../js/people/skeleton.js';
import { pointsOnLimb } from './support/figure-points.js';

let bad = 0;
const check = (ok, text) => {
  bad += ok ? 0 : 1;
  console.log((ok ? 'ok   ' : 'FAIL ') + text);
};

const IN_THE_STREET = [2, 4, 6, 4]; // figures in models/people.json with the same clothes
const HAIR = [512 / 1536, 0, 1024 / 1536, 512 / 1280]; // in textures/window-women.webp

const path = new URL('../models/window-women.json', import.meta.url);
const packed = Buffer.from(JSON.parse(readFileSync(path, 'utf8')).base64, 'base64');
const file = packed.buffer.slice(packed.byteOffset, packed.byteOffset + packed.length);
const length = new DataView(file).getUint32(0, true);
const { people } = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, length)));
const start = 4 + length;

const lowest = (points) => Math.min(...points.map(([, y]) => y));

/** The places of the hair in one level of detail, from the joint of the head. */
function hairOf({ p, u, vertices }, [, neck, back]) {
  const places = new Int16Array(file, start + p, vertices * 3);
  const uvs = new Uint16Array(file, start + u, vertices * 2);
  const hair = [];
  for (let i = 0; i < vertices; i++) {
    const [across, down] = [uvs[i * 2] / 65535, uvs[i * 2 + 1] / 65535];
    if (across > HAIR[0] && across < HAIR[2] && down < HAIR[3]) {
      const [x, y, z] = [0, 1, 2].map((axis) => places[i * 3 + axis] / 12000);
      hair.push([x, y - neck, z - back]);
    }
  }

  return hair;
}

check(people.length === 4, `${people.length} women`);
people.forEach(({ id, joints, levels }, i) => {
  for (const limb of [LIMB.leftForearm, LIMB.rightForearm]) {
    const mine = lowest(pointsOnLimb(i, limb, 'window-women').points);
    const usual = lowest(pointsOnLimb(IN_THE_STREET[i], limb).points);
    check(
      Math.abs(mine - usual) < 0.02,
      `${id}: ${Math.round(-mine * 100)} cm from elbow to fingertips, in the street ${Math.round(-usual * 100)}`,
    );
  }

  levels.forEach((level, far) => {
    const hair = hairOf(level, joints[LIMB.head]);
    const inTheEyes = hair.filter(
      ([x, y, z]) => Math.abs(x) < 0.05 && y > 0.07 && y < 0.115 && z < -0.08,
    );
    const top = Math.max(...hair.map(([, y]) => y));
    const triangles = level.indices / 3;
    check(
      hair.length > (far ? 100 : 1500) && top > 0.2 && !inTheEyes.length,
      `${id}, ${far ? 'far' : 'near'}: hair of ${hair.length} points, ${inTheEyes.length} in front of the eyes`,
    );
    check(
      triangles < (far ? 3200 : 19000),
      `${id}, ${far ? 'far' : 'near'}: ${triangles} triangles`,
    );
  });
});

process.exit(bad ? 1 : 0);
