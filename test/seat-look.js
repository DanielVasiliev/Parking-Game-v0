// node test/seat-look.js : the view from the driver's seat follows the steering wheel, but rests while
// the wheel is turned only a little. It turns and comes back gently, and shakes only after a knock.
import { SeatLook } from '../js/game/seat-look.js';

const DEGREE = Math.PI / 180;
let bad = 0;
const check = (ok, text) => {
  if (!ok) {
    bad++;
  }

  console.log((ok ? 'ok   ' : 'FAIL ') + text);
};

/** "wheel" gives where the steering wheel is at each moment, -1 (left) to 1. */
function drive(wheel, seconds, { fps = 60, isReversing = false, limp = () => 0 } = {}) {
  const look = new SeatLook();
  const seen = { least: 0, most: 0, quickest: 0, hardest: 0, shake: 0 };
  let last = 0;
  let lastSpeed = 0;
  for (let t = 0; t < seconds; t += 1 / fps) {
    look.update(1 / fps, wheel(t), isReversing, limp(t));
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
check(isStill(drive((t) => (t % 1 < 0.2 ? 0.25 : 0), 8)), 'taps on the wheel do not move the view');
check(isStill(drive((t) => 0.25 * Math.sin(t * 4), 8)), 'nor do small corrections');
const shortTap = drive((t) => (t < 0.1 ? 0.4 : 0), 4);
check(shortTap.most < 2, `a bigger one hardly does, ${shortTap.most.toFixed(1)} degrees`);

const bend = drive(() => 0.4, 5);
check(
  bend.end > 6 && bend.end < 14,
  `in an ordinary bend it turns a little and stays there, ${bend.end.toFixed(0)} degrees`,
);

const corner = (t) => (t > 1 && t < 4 ? 1 : 0); // full lock at once, and straight again at once
const right = drive(corner, 8);
const left = drive((t) => -corner(t), 8);
check(
  right.most > 20 && right.most < 24.1 && right.least > -0.1,
  `at a corner it turns ${right.most.toFixed(0)} degrees, and never past the middle on the way back`,
);
check(Math.abs(left.least + right.most) < 0.1, 'to the left as far as to the right');
check(Math.abs(drive(corner, 5.5).end) < 1, 'it is back soon after the wheel is');
check(
  right.quickest < 40 && right.hardest < 420,
  `gently, even when the wheel jumps: at most ${right.quickest.toFixed(0)} degrees a second`,
);
const slow = drive(corner, 8, { fps: 20 });
check(Math.abs(slow.most - right.most) < 1, 'the same at 20 pictures a second');
check(isStill(drive(corner, 8, { isReversing: true })), 'in reverse it rests');

check(right.shake === 0, 'turning does not shake it');
const knock = drive(() => 0, 6, { limp: (t) => (t < 1 ? 0 : Math.max(0, 0.6 - (t - 1) * 0.55)) });
check(knock.shake > 0.8, 'a crash does');

console.log(bad ? `${bad} failed` : 'all passed');
process.exit(bad ? 1 : 0);
