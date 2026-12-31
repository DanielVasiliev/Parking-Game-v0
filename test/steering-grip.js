// node test/steering-grip.js : the driver's closed hand round the steering wheel. All the way round,
// the fingers and the thumb lie on the rim and do not go into it, and the thumb is never behind it.
import { createRequire } from 'node:module';

globalThis.THREE = createRequire(import.meta.url)('three');
const { WHEEL_RADIUS, wheelBar } = await import('../js/people/driver-arms.js');
const { DriverHand } = await import('../js/people/driver-hands.js');
const { holdBar } = await import('../js/people/wheel-grip.js');

const SEAT = { side: 0.264, wheelHeight: 0.8, wheel: -0.2 };
const BONES = { upper: 0.253, lower: 0.2615 };
const SHOULDERS = {
  '-1': new THREE.Vector3(-0.43, 0.86, 0.12),
  1: new THREE.Vector3(-0.102, 0.847, 0.141),
};
const RIM = 0.19; // metres
const COLUMN_LEAN = 0.45; // radians
const HOUR = Math.PI / 6;
const DEEPEST = 0.003; // metres that skin may be pressed in
const LOOSEST = 0.004;
let bad = 0;
const check = (ok, text) => {
  if (!ok) {
    bad++;
  }

  console.log((ok ? 'ok   ' : 'FAIL ') + text);
};

/** The point as seen by the wheel: x and y in its plane, z towards the driver. */
const onWheel = (point) =>
  point
    .sub(new THREE.Vector3(-SEAT.side, SEAT.wheelHeight, SEAT.wheel))
    .applyAxisAngle(new THREE.Vector3(1, 0, 0), COLUMN_LEAN);

/** Metres from the skin to the rim; negative inside it. */
const fromRim = ({ x, y, z }) => Math.hypot(Math.hypot(x, y) - RIM, z) - WHEEL_RADIUS;

for (const [side, hours] of [
  [1, [-3, -2, -1, 0, 1, 2, 3, 4, 5]],
  [-1, [-5, -4, -3, -2, -1, 0]],
]) {
  const hand = new DriverHand(side, new THREE.Color(1, 1, 1), {
    radius: WHEEL_RADIUS,
    isWheel: true,
  });
  for (const hour of hours) {
    const bar = wheelBar(SEAT, side, hour * HOUR, 0);
    const { elbow, fingers, fit, palm, wrist } = holdBar(
      SHOULDERS[side],
      bar,
      BONES,
      side,
      -SEAT.side,
    );
    hand.closeRound(fit);
    hand.show('grip', wrist, fingers, palm, wrist.clone().sub(elbow));
    const { grip } = hand.hands;
    let nearest = Infinity;
    let thumbNearest = Infinity;
    let thumbEnd = null;
    let farthest = 0;
    for (let i = 0; i < grip.geometry.attributes.position.count; i++) {
      const point = grip.getVertexPosition(i, new THREE.Vector3());
      const aside = -point.x; // towards the thumb
      const place = onWheel(point.applyMatrix4(hand.group.matrix));
      const distance = fromRim(place);
      nearest = Math.min(nearest, distance);
      if (aside > 0.045) {
        thumbNearest = Math.min(thumbNearest, distance);
      }

      if (aside > farthest) {
        farthest = aside;
        thumbEnd = place;
      }
    }

    const isNear = thumbEnd.z > 0 || Math.hypot(thumbEnd.x, thumbEnd.y) > RIM;
    check(
      nearest > -DEEPEST && Math.abs(thumbNearest) < LOOSEST && isNear,
      `${side > 0 ? 'right' : 'left'} hand at ${hour > 0 ? hour : hour + 12} o'clock: skin to rim ${(nearest * 1000).toFixed(1)} mm, thumb to rim ${(thumbNearest * 1000).toFixed(1)} mm`,
    );
  }
}

console.log(bad ? `${bad} failed` : 'all passed');
process.exit(bad ? 1 : 0);
