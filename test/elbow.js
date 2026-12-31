// node test/elbow.js : the left arm of the small car's driver lies in the open window while the right
// hand steers alone, and comes to help only when that one has passed 9 o'clock or 5 o'clock.
import { createRequire } from 'node:module';

globalThis.THREE = createRequire(import.meta.url)('three');
const { wheelBar } = await import('../js/people/driver-arms.js');
const { HOUR, SteeringHands } = await import('../js/people/steering-hands.js');
const { holdBar, restInWindow } = await import('../js/people/wheel-grip.js');

const EDGE = [-0.575, 0.905]; // of the open window, as in seatOf in picture/cars/car-inside.js
const SEAT = { side: 0.264, wheelHeight: 0.8, wheel: -0.2 };
const BONES = { upper: 0.2535, lower: 0.261, palm: { along: 0.089, deep: 0.022 } };
const DEGREE = Math.PI / 180;
let bad = 0;
const check = (ok, text) => {
  if (!ok) {
    bad++;
  }

  console.log((ok ? 'ok   ' : 'FAIL ') + text);
};

const shoulder = new THREE.Vector3(-0.459, 0.871, 0.106);
const rest = restInWindow(shoulder, EDGE, BONES);
const above = rest.elbow.y - EDGE[1];
check(
  above > 0.02 && above < 0.08 && rest.elbow.x < EDGE[0],
  `the elbow is out, ${(above * 100).toFixed(1)} cm over the edge`,
);
const HALF_A_HAND = 0.042;
const HAND = 0.17; // metres from the wrist to the fingertips
const COLUMN_LEAN = 0.45; // radians, as in driver-arms.js
const inside = rest.wrist.x - HALF_A_HAND - EDGE[0];
const fingertips = rest.wrist.clone().addScaledVector(rest.fingers, HAND);
/** Metres from the plane of the steering wheel towards the driver. */
const behindWheel = ({ y, z }) =>
  (z - SEAT.wheel) * Math.cos(COLUMN_LEAN) + (y - SEAT.wheelHeight) * Math.sin(COLUMN_LEAN);
const gap = Math.min(behindWheel(rest.wrist), behindWheel(fingertips));
const CHEST = shoulder.z - 0.12;
check(
  inside > 0 && gap > 0.02 && rest.wrist.z < CHEST + 0.05,
  `the hand is inside, between the driver and the wheel, ${(gap * 100).toFixed(1)} cm behind it`,
);
const bent = rest.wrist.clone().sub(rest.elbow).angleTo(rest.fingers) / DEGREE;
const drop = Math.asin(-rest.fingers.y) / DEGREE;
check(
  bent < 20 && drop > 0 && drop < 35,
  `the wrist is loose, not hanging: bent by ${bent.toFixed(0)} degrees, the hand ${drop.toFixed(0)} below level`,
);

// The right hand alone, from 9 o'clock to 5 o'clock.
const rightShoulder = new THREE.Vector3(-0.102, 0.847, 0.141);
for (const hour of [-3, -1, 0, 2, 3, 5]) {
  const bar = wheelBar(SEAT, 1, hour * HOUR, 0);
  const { elbow, fingers, wrist } = holdBar(rightShoulder, bar, BONES, 1, -SEAT.side);
  const apart = Math.abs(wrist.distanceTo(elbow) - BONES.lower);
  const bend = wrist.clone().sub(elbow).angleTo(fingers) / DEGREE;
  check(
    apart < 0.01 && bend < 65,
    `at ${hour > 0 ? hour : hour + 12} o'clock the arm reaches the hand, the wrist bends by ${bend.toFixed(0)} degrees`,
  );
}

/** Turns the wheel to each of "turns" (degrees) and then holds it still; returns what was seen. */
function steer(turns, options) {
  const hands = new SteeringHands();
  const seen = { cameAt: null, alone: 0, isHeld: true };
  let wheel = 0;
  const step = () => {
    hands.step(1 / 60, wheel * DEGREE, options);
    const { left, right } = hands;
    if (left.away < 1) {
      seen.cameAt ??= right.angle / HOUR;
    }

    seen.isHeld &&= left.isHolding || right.isHolding;
  };

  step();
  for (const to of turns) {
    const from = wheel;
    for (let i = 1; i <= 90; i++) {
      wheel = from + ((to - from) * i) / 90;
      step();
    }

    for (let i = 0; i < 90; i++) {
      step();
    }
  }

  return { ...seen, hands };
}

const dry = { canRest: true };
check(steer([-145, 0, 85, 0], dry).cameAt === null, 'the right hand steers alone up to 9 and 5');
const toLeft = steer([-270], dry).cameAt;
const toRight = steer([270], dry).cameAt;
check(toLeft < -3 && toLeft > -3.3, 'to the left, the left hand comes when the right one passes 9');
check(toRight > 5 && toRight < 5.3, 'to the right, it comes when the right one passes 5');
for (const turns of [
  [-270, 0],
  [270, 0],
  [-270, 270, 0],
  [200, -100, 0],
]) {
  const { hands, isHeld } = steer(turns, dry);
  const { left, right } = hands;
  check(
    isHeld && left.away === 1 && Math.abs(right.angle - 2 * HOUR) < 0.1,
    `after ${turns.join(', ')} degrees the left arm is back in the window, and one hand always held the wheel`,
  );
}

check(steer([-270, 270, 0], {}).hands.left.away === 0, 'with the window shut both hands stay');

console.log(bad ? `${bad} failed` : 'all passed');
process.exit(bad ? 1 : 0);
