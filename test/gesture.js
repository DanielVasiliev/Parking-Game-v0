// node test/gesture.js : the hand gesture works in every weather. When it is wet, the window comes
// down first and goes up again afterwards. With the fingertips together the hand rocks at the wrist.
import { createRequire } from 'node:module';
import { Temper } from '../js/people/driver-gestures.js';

globalThis.THREE = createRequire(import.meta.url)('three');
const { gesturePose } = await import('../js/people/driver-arms.js');

const dt = 1 / 100;
const car = { heading: 0, position: [0, 0, 0] };
const nobody = { people: [], riders: [] };
let bad = 0;
const check = (ok, text) => {
  if (!ok) {
    bad++;
  }

  console.log((ok ? 'ok   ' : 'FAIL ') + text);
};

for (const [name, dry] of [
  ['dry', true],
  ['wet', false],
]) {
  const m = new Temper(dry);
  for (let t = 0; t < 1; t += dt) {
    m.step(dt, car);
  }

  const before = m.windowOpen;
  m.show(car, nobody);
  let from = 0;
  let seen = 0;
  let glass = false;
  for (let t = 0; t < 6; t += dt) {
    m.step(dt, car);
    if (m.strength > 0.5) {
      from ||= t;
      seen += dt;
    }

    if (m.strength > 0.1 && m.windowOpen < 0.7) {
      glass = true;
    }
  }

  check(
    before === (dry ? 1 : 0) && m.windowOpen === before,
    `${name}: the window is ${dry ? 'down' : 'shut'} before and after`,
  );
  check(
    from < 0.5 && seen > 1.8 && !glass,
    `${name}: the hand is out after ${from.toFixed(2)} s for ${seen.toFixed(1)} s, never through the glass`,
  );
}

const SEAT = { side: 0.264, sill: [0.575, 0.905], wheel: -0.2 };
const DEGREE = Math.PI / 180;
const rangeOf = (angles) => (Math.max(...angles) - Math.min(...angles)) / DEGREE;
for (const [name, side, isInside] of [
  ['out of the window', -1, false],
  ['from the seat', 1, true],
]) {
  const forearms = [];
  const wrists = [];
  for (let beat = 0; beat < 2.4; beat += dt) {
    const pose = gesturePose({ beat, kind: 'purse', strength: 1 }, side, isInside, SEAT);
    forearms.push(Math.asin(pose.forearm.y));
    wrists.push(Math.asin(pose.fingers.y) - Math.asin(pose.forearm.y));
  }

  const [forearm, wrist] = [rangeOf(forearms), rangeOf(wrists)];
  check(
    wrist > 40 && wrist < 70 && forearm < 8,
    `${name}: the wrist bends ${wrist.toFixed(0)} degrees, the forearm moves ${forearm.toFixed(0)}`,
  );
}

console.log(bad ? `${bad} failed` : 'all passed');
process.exit(bad ? 1 : 0);
