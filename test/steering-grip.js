// node test/steering-grip.js : the driver's closed hand round the steering wheel. All the way round,
// the fingers and the thumb lie on the rim and do not go into it, and the thumb goes round it from the
// other side to the side that the palm looks to, until its end lies beside that of the first finger.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

globalThis.THREE = createRequire(import.meta.url)('three');
const { readArms } = await import('../js/people/arm-models.js');
const { WHEEL_RADIUS, wheelBar } = await import('../js/people/driver-arms.js');
const { DriverHand } = await import('../js/people/driver-hands.js');
const { holdBar } = await import('../js/people/wheel-grip.js');

const SEAT = { side: 0.264, wheelHeight: 0.8, wheel: -0.2 };
const SHOULDERS = {
  '-1': new THREE.Vector3(-0.43, 0.86, 0.12),
  1: new THREE.Vector3(-0.102, 0.847, 0.141),
};
const RIM = 0.19; // metres
const COLUMN_LEAN = 0.45; // radians
const TO_THE_RIGHT = new THREE.Vector3(1, 0, 0);
const HOUR = Math.PI / 6;
const DEEPEST = 0.006; // metres that the soft skin may be pressed in
const LOOSEST = 0.004;
const FIRST_FINGER = 8; // the number of the thumb's first bone, see tools/driver-arms.mjs
const THUMB_END = FIRST_FINGER + 2;
const FIRST_END = FIRST_FINGER + 5;
const APART = 0.012; // metres at most from the end of the thumb to that of the first finger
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
    .clone()
    .sub(new THREE.Vector3(-SEAT.side, SEAT.wheelHeight, SEAT.wheel))
    .applyAxisAngle(TO_THE_RIGHT, COLUMN_LEAN);

/** From the middle of the rim to the point, the shortest way. */
const outOfRim = (point) =>
  point.clone().sub(new THREE.Vector3(point.x, point.y, 0).setLength(RIM));

/** Metres from the skin to the rim; negative inside it. */
const fromRim = ({ x, y, z }) => Math.hypot(Math.hypot(x, y) - RIM, z) - WHEEL_RADIUS;

/** All corners of the skin where the bones put them, with the bone that each follows most. */
function skinOf({ skin }) {
  const { position, skinIndex, skinWeight } = skin.geometry.attributes;
  return Array.from({ length: position.count }, (_, i) => {
    const rest = new THREE.Vector3().fromBufferAttribute(position, i);
    const place = new THREE.Vector3();
    for (let slot = 0; slot < 4; slot++) {
      const { matrix } = skin.skeleton.bones[skinIndex.getComponent(i, slot)];
      place.addScaledVector(rest.clone().applyMatrix4(matrix), skinWeight.getComponent(i, slot));
    }

    return { bone: skinIndex.getX(i), place };
  });
}

const file = JSON.parse(readFileSync(new URL('../models/driver-arms.json', import.meta.url)));
const arms = readArms(Uint8Array.from(Buffer.from(file.base64, 'base64')).buffer);
for (const [who, figure] of [
  ['the player', 1],
  ['the opponent', 4],
]) {
  const model = arms.get(figure);
  const upper = model.elbow.length();
  const lower = model.wrist.distanceTo(model.elbow);
  for (const [side, hours] of [
    [1, [-3, -2, -1, 0, 1, 2, 3, 4, 5]],
    [-1, [-5, -4, -3, -2, -1, 0]],
  ]) {
    const hand = new DriverHand(side, model, new THREE.MeshBasicMaterial());
    for (const hour of hours) {
      const bar = wheelBar(SEAT, side, hour * HOUR, 0);
      const bones = { upper, lower, palm: model.palm };
      const shoulder = SHOULDERS[side];
      const grip = holdBar(shoulder, bar, bones, side, -SEAT.side);
      hand.show({ ...grip, shoulder, pose: hand.closeRound(bar, grip) });
      const skin = skinOf(hand).map(({ bone, place }) => ({ bone, place: onWheel(place) }));
      const nearestOf = (points) => Math.min(...points.map(({ place }) => fromRim(place)));
      const nearest = nearestOf(skin);
      const loosest = Math.max(
        ...[0, 1, 2, 3, 4].map((finger) =>
          nearestOf(skin.filter(({ bone }) => Math.floor((bone - FIRST_FINGER) / 3) === finger)),
        ),
      );
      const [thumbEnd, firstEnd] = [THUMB_END, FIRST_END].map((end) =>
        skin.filter(({ bone }) => bone === end).map(({ place }) => place),
      );
      const palm = grip.palm.clone().normalize().applyAxisAngle(TO_THE_RIGHT, COLUMN_LEAN);
      const isRound = thumbEnd.some((place) => outOfRim(place).dot(palm) > WHEEL_RADIUS);
      const apart = Math.min(
        ...thumbEnd.flatMap((place) => firstEnd.map((other) => place.distanceTo(other))),
      );
      check(
        nearest > -DEEPEST && loosest < LOOSEST && isRound && apart < APART,
        `${who}'s ${side > 0 ? 'right' : 'left'} hand at ${hour > 0 ? hour : hour + 12} o'clock: skin to rim ${(nearest * 1000).toFixed(1)} mm, loosest finger ${(loosest * 1000).toFixed(1)} mm, thumb ${isRound ? 'round it' : 'not round it'}, ${(apart * 1000).toFixed(1)} mm from the first finger`,
      );
    }
  }
}

console.log(bad ? `${bad} failed` : 'all passed');
process.exit(bad ? 1 : 0);
