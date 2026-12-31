// node test/pulled-cloth.js : washing that is pulled in through a window hangs from the hands,
// keeps its size, never goes through the wall, ends up in the room, and can hang there again.
import { createRequire } from 'node:module';

globalThis.THREE = createRequire(import.meta.url)('three');
const { PulledCloth } = await import('../js/people/pulled-cloth.js');

const COLUMNS = 12;
const ROWS = 10;
const WIDTH = 0.5;
const LENGTH = 0.9;
const OFFSET = [-0.5, -0.2, 0.5]; // of the piece from the middle of the sill
let bad = 0;
const check = (ok, text) => {
  if (!ok) {
    bad++;
  }

  console.log((ok ? 'ok   ' : 'FAIL ') + text);
};

const mesh = new THREE.Mesh(
  new THREE.PlaneGeometry(WIDTH, LENGTH, COLUMNS, ROWS).translate(WIDTH / 2, -LENGTH / 2, 0),
);
const { position } = mesh.geometry.attributes;
const before = position.array.slice();
const cloth = new PulledCloth(mesh, OFFSET, 0.5);
const placeOf = (i) => [0, 1, 2].map((axis) => position.array[i * 3 + axis] + OFFSET[axis]);

/** Where the hands are: along to the middle and up, in over the sill, down into the room. */
function handsAt(time) {
  const part = (from, to) => Math.min(1, Math.max(0, (time - from) / (to - from)));
  const y = -0.2 + 0.5 * part(0.4, 0.8) - 1.2 * part(1.3, 1.9);
  const z = 0.5 - 0.33 * part(0, 0.4) - 0.6 * part(0.7, 1.3);
  const middle = -0.25 + 0.25 * part(0.2, 0.7);
  return [middle + 0.15, middle - 0.15].map((x) => [x, y, z]);
}

cloth.grab(handsAt(0));
let longest = 0;
let inWall = 0;
let apart = 0;
for (let frame = 1; frame <= 130; frame++) {
  const time = frame / 60;
  cloth.moveTo(time, handsAt(time));
  for (let i = 0; i < position.count; i++) {
    const [, y, z] = placeOf(i);
    if (y < -0.03 && z < 0.1 && z > -0.2) {
      inWall++;
    }
  }

  cloth.hold.forEach((point, hand) => {
    const from = placeOf(point);
    const to = handsAt(cloth.time)[hand];
    apart = Math.max(apart, Math.hypot(...from.map((value, axis) => value - to[axis])));
  });
  if (time < 1.3) {
    const top = placeOf(COLUMNS / 2);
    const hem = placeOf(ROWS * (COLUMNS + 1) + COLUMNS / 2);
    longest = Math.max(longest, Math.hypot(...top.map((value, axis) => value - hem[axis])));
  }
}

const isFinite = position.array.every(Number.isFinite);
check(isFinite && apart < 0.03, `it stays in her hands, ${(apart * 100).toFixed(1)} cm at most`);
check(
  longest < LENGTH * 1.12,
  `${LENGTH} m of cloth never get longer than ${longest.toFixed(2)} m`,
);
check(inWall === 0, `${inWall} points went through the wall`);
const outside = Array.from({ length: position.count }, (_, i) => placeOf(i)).filter(
  ([, , z]) => z > -0.2,
);
check(outside.length === 0, `${outside.length} points are still outside at the end`);
cloth.restore();
check(
  position.array.every((value, i) => value === before[i]),
  'it can hang on the line again as before',
);

console.log(bad ? `${bad} failed` : 'all passed');
process.exit(bad ? 1 : 0);
