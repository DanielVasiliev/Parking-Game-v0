// How people sit on a bicycle or scooter, and at the wheel of a car.

import { reachWithArm, reachWithLeg, turnsOf } from './skeleton.js';
import { combine, facing, turnBy, turnVector } from './turns.js';

const SHOULDER = 0.26; // metres from the lowest joint of the back to the shoulders

// Seat, handlebar and pedals in metres: [sideways, up, back] or [up, back]. "lean" of the back.
const BICYCLE = { seat: [0, 0.97, 0.2], handlebar: [1.02, -0.36], lean: -0.32 };
const SCOOTER = { seat: [0, 0.87, 0.36], handlebar: [1, -0.4], lean: -0.08 };
const PEDALS_PER_RADIAN = 2.1; // how fast the pedals go round for the way that was rolled

/** Hip, knee and ankle. "turn" is where the pedal is on its way round. */
function legOnBicycle(turn, hip, size) {
  const ahead = BICYCLE.seat[2] - 0.06 + Math.cos(turn) * 0.13;
  const below = hip - 0.36 + Math.sin(turn) * 0.13;
  const [thigh, calf] = reachWithLeg(ahead / size, below / size);
  return [thigh, calf, -0.15 - (thigh + calf)];
}

function legOnScooter(hip, size) {
  const [thigh, calf] = reachWithLeg((SCOOTER.seat[2] + 0.12) / size, (hip - 0.42) / size);
  return [thigh, calf, -(thigh + calf)];
}

/** The pose of a rider, see traffic/rider.js. */
function riding(rider, city) {
  const { obstacle, person, rolled, type } = rider;
  const { a: heading, x, z } = obstacle;
  const isBicycle = type === 'bike';
  const { handlebar, lean, seat } = isBicycle ? BICYCLE : SCOOTER;
  const size = person.size || 1;
  const sin = Math.sin(heading) * 0.5;
  const cos = Math.cos(heading) * 0.5;
  const behind = city.ground(x - sin, z + cos);
  const inFront = city.ground(x + sin, z - cos);
  const frame = combine(facing(heading), turnBy(Math.atan2(inFront - behind, 1)));

  const hip = seat[1] - 0.015;
  const turn = rolled * PEDALS_PER_RADIAN;
  const left = isBicycle ? legOnBicycle(turn, hip, size) : legOnScooter(hip, size);
  const right = isBicycle ? legOnBicycle(turn + Math.PI, hip, size) : left;

  const shoulderUp = seat[1] + 0.15 * size + Math.cos(lean) * SHOULDER * size;
  const shoulderBack = seat[2] + Math.sin(lean) * SHOULDER * size;
  const [arm, forearm] = reachWithArm(
    (shoulderBack - handlebar[1]) / size,
    (shoulderUp - handlebar[0]) / size,
  );
  const turns = turnsOf(frame, {
    chest: lean,
    head: -lean * 0.8,
    leftArm: [arm - lean, 0, -0.1],
    rightArm: [arm - lean, 0, 0.1],
    leftForearm: forearm,
    rightForearm: forearm,
    leftThigh: [left[0], 0.06],
    leftCalf: left[1],
    leftFoot: left[2],
    rightThigh: [right[0], -0.06],
    rightCalf: right[1],
    rightFoot: right[2],
  });
  const saddle = turnVector(frame, seat);
  return { root: [x + saddle[0], (behind + inFront) / 2 + saddle[1], z + saddle[2]], turns };
}

/**
 * At the wheel of a car, in the car's own space. "hip" is [x, y, z], "wheel" the height and place
 * [y, z] of the steering wheel. "isUpright": on a high seat right over the front wheels, as in a
 * van, with the feet close by.
 */
function driving(hip, wheel, isUpright) {
  const back = 0.2; // how far the backrest leans
  const shoulderUp = hip[1] + Math.cos(back) * 0.41;
  const shoulderBack = hip[2] + Math.sin(back) * 0.41;
  const [arm, forearm] = reachWithArm(shoulderBack - wheel[1] - 0.03, shoulderUp - wheel[0]);
  const [thigh, calf] = reachWithLeg(isUpright ? 0.42 : 0.7, hip[1] - (isUpright ? 0.4 : 0.27));
  const turns = turnsOf(turnBy(back), {
    chest: 0,
    head: -back,
    leftArm: [arm - back, 0, -0.06],
    rightArm: [arm - back, 0, 0.06],
    leftForearm: forearm,
    rightForearm: forearm,
    leftThigh: [thigh - back, 0.1],
    rightThigh: [thigh - back + 0.05, -0.08],
    leftCalf: calf,
    rightCalf: calf - 0.05,
    leftFoot: 0.5,
    rightFoot: 0.4,
  });
  return { root: hip, turns };
}

export { driving, riding };
