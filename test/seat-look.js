// node test/seat-look.js : the view from the driver's seat rests while the car is steered a little,
// turns gently at a sharp corner, comes back gently, and shakes only after a knock.
import { SeatLook } from '../js/game/seat-look.js';

const DEGREE = Math.PI / 180;
let bad = 0;
const check = (ok, text) => {
  if (!ok) {
    bad++;
  }

  console.log((ok ? 'ok   ' : 'FAIL ') + text);
};

/** "turning" gives how fast the car turns at each moment, in degrees per second. */
function drive(turning, seconds, { fps = 60, isReversing = false, limp = () => 0 } = {}) {
  const look = new SeatLook();
  const seen = { least: 0, most: 0, quickest: 0, hardest: 0, shake: 0 };
  let heading = 3; // passes half a turn on the way, where the angle jumps from 180 to -180
  let last = 0;
  let lastSpeed = 0;
  for (let t = 0; t < seconds; t += 1 / fps) {
    heading += (turning(t) * DEGREE) / fps;
    look.update(1 / fps, Math.atan2(Math.sin(heading), Math.cos(heading)), isReversing, limp(t));
    const angle = look.angle / DEGREE;
    const speed = (angle - last) * fps;
    seen.least = Math.min(seen.least, angle);
    seen.most = Math.max(seen.most, angle);
    seen.quickest = Math.max(seen.quickest, Math.abs(speed));
    seen.hardest = Math.max(seen.hardest, Math.abs(speed - lastSpeed) * fps);
    seen.shake = Math.max(seen.shake, look.shake);
    last = angle;
    lastSpeed = speed;
  }

  return { ...seen, end: last };
}

const isStill = ({ least, most }) => least === 0 && most === 0;
check(isStill(drive((t) => (t % 1 < 0.3 ? 25 : 0), 8)), 'taps to one side do not move the view');
check(isStill(drive((t) => 25 * Math.sin(t * 4), 8)), 'nor does weaving');
check(isStill(drive(() => 15, 8)), 'nor a long gentle bend');

const corner = (t) => (t > 1 && t < 3 ? 45 : 0); // 90 degrees in two seconds
const right = drive(corner, 10);
const left = drive((t) => -corner(t), 10);
check(
  right.most > 8 && right.most < 20.1 && right.least > -0.1,
  `a street corner turns it ${right.most.toFixed(0)} degrees into the bend, and never past the middle on the way back`,
);
check(Math.abs(left.least + right.most) < 0.1, 'to the left as far as to the right');
check(Math.abs(right.end) < 0.2, 'afterwards it looks straight ahead again');
check(
  right.quickest < 25 && right.hardest < 90,
  `gently: at most ${right.quickest.toFixed(0)} degrees a second, without a jerk`,
);
const slow = drive(corner, 10, { fps: 20 });
check(Math.abs(slow.most - right.most) < 1, 'the same at 20 pictures a second');
check(isStill(drive(corner, 10, { isReversing: true })), 'in reverse it rests');

check(right.shake === 0, 'turning does not shake it');
const knock = drive(() => 0, 6, { limp: (t) => (t < 1 ? 0 : Math.max(0, 0.6 - (t - 1) * 0.55)) });
check(knock.shake > 0.8, 'a crash does');

console.log(bad ? `${bad} failed` : 'all passed');
process.exit(bad ? 1 : 0);
