// node test/elbow.js : with the elbow in the window, the arm of the small car's driver lies on the
// edge of the door, and the hand still holds the wheel without a sharp bend of the wrist.
import { createRequire } from 'node:module';

globalThis.THREE = createRequire(import.meta.url)('three');
const { wheelBar } = await import('../js/people/driver-arms.js');
const { elbowOnSill, holdBar } = await import('../js/people/wheel-grip.js');

const EDGE = [-0.575, 0.905]; // of the open window, as in seatOf in picture/cars/car-inside.js
const SEAT = { side: 0.264, wheelHeight: 0.8, wheel: -0.2 };
const BONES = { upper: 0.253, lower: 0.2615 };
const DEGREE = Math.PI / 180;
let bad = 0;
const check = (ok, text) => {
  if (!ok) {
    bad++;
  }

  console.log((ok ? 'ok   ' : 'FAIL ') + text);
};

// The wheel turns a little while the elbow is out, see restElbow in js/people/driver.js.
for (const turned of [-0.25, 0, 0.25]) {
  const shoulder = new THREE.Vector3(-0.459, 0.871, 0.106);
  const bar = wheelBar(SEAT, -1, 0.1 + turned, 0);
  const sill = elbowOnSill(shoulder, EDGE, BONES.upper);
  const { elbow, fingers, wrist } = holdBar(shoulder, bar, BONES, -1, {
    middle: -SEAT.side,
    rest: 1,
    sill,
  });
  const above = elbow.y - EDGE[1];
  const bend = wrist.clone().sub(elbow).angleTo(fingers) / DEGREE;
  const name = `wheel turned by ${turned}`;
  check(
    above > 0.02 && above < 0.08 && elbow.x < EDGE[0],
    `${name}: the elbow is out, ${(above * 100).toFixed(1)} cm over the edge`,
  );
  check(bend < 60, `${name}: the wrist bends by ${bend.toFixed(0)} degrees`);
}

console.log(bad ? `${bad} failed` : 'all passed');
process.exit(bad ? 1 : 0);
