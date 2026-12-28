// node test/jolt.js : is the driver thrown the right way, does everything stay in reach, and do
// they sit up again?

import { Jolt } from '../js/driving/driver-jolt.js';

let bad = 0;
const check = (ok, text) => {
  if (!ok) {
    bad++;
  }

  console.log((ok ? 'ok   ' : 'FAIL ') + text);
};

// "speed" gives the car's velocity [right, ahead] at each moment; the car keeps facing -z.
const ride = (speed, seconds, fps = 60) => {
  const j = new Jolt();
  const top = { ahead: 0, back: 0, side: 0, nod: 0 };
  for (let t = 0; t < seconds; t += 1 / fps) {
    const [r, a] = speed(t);
    j.step(1 / fps, [r, 0, -a], 0, (v) => v);
    top.ahead = Math.max(top.ahead, j.ahead.x);
    top.back = Math.min(top.back, j.ahead.x);
    top.nod = Math.max(top.nod, j.nod.x);
    if (Math.abs(j.side.x) > Math.abs(top.side)) {
      top.side = j.side.x;
    }
  }

  return { j, top };
};

const deg = (x) => (x * 57.3).toFixed(0) + ' deg';
const crash = (v, fps) =>
  ride((t) => [0, t < 1 ? v : t < 1.08 ? v * (1 - (t - 1) / 0.08) : 0], 5, fps);
{
  const { top } = ride((t) => [0, Math.max(0, 12 - Math.max(0, t - 1) * 6)], 6);
  check(top.ahead > 0.04 && top.ahead < 0.3, `hard braking leans them ${deg(top.ahead)} forward`);
}

{
  const { top } = ride((t) => [0, t * 2.5], 4);
  check(top.back < 0 && top.ahead < 0.02, `pulling away presses them ${deg(-top.back)} back`);
}

{
  const { top } = ride((t) => [t * 3, 0], 2);
  check(
    top.side < -0.02 && top.side > -0.25,
    `a right turn leans them ${deg(-top.side)} to the left`,
  );
}

{
  const a = crash(2.5);
  const b = crash(9);
  check(
    b.top.ahead > a.top.ahead && b.top.nod > 0.2,
    `a crash throws them forward: ${deg(a.top.ahead)} at 9 km/h, ${deg(b.top.ahead)} and the head another ${deg(b.top.nod)} at 32 km/h`,
  );
  check(
    Math.abs(b.j.ahead.x) + Math.abs(b.j.nod.x) < 0.03,
    'and four seconds later they sit upright again',
  );
}

{
  const a = crash(6, 30);
  const b = crash(6, 120);
  check(
    Math.abs(a.top.ahead - b.top.ahead) < 0.1,
    `the same at 30 and at 120 pictures a second: ${deg(a.top.ahead)}, ${deg(b.top.ahead)}`,
  );
}

{
  const { top } = ride((t) => [0, t < 1 ? 0 : 6], 4);
  check(top.back < -0.05, `hit from behind: pressed ${deg(-top.back)} into the seat`);
}

console.log(bad ? `${bad} failed` : 'all passed');
process.exit(bad ? 1 : 0);
