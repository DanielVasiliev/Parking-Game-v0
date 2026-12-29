// Engine, clutch or converter, and the automatic gearbox. The values of each car are in cars.js.

import { clamp } from '../numbers.js';

const TO_RPM = 9.549; // from radians per second
const LOSS = 0.88; // what is left of the torque after the gears

/** Reads a curve given as points [x, value], with straight lines between them. */
function curveAt(points, x) {
  if (x <= points[0][0]) {
    return points[0][1];
  }

  for (let i = 1; i < points.length; i++) {
    if (x < points[i][0]) {
      const [fromX, from] = points[i - 1];
      const [toX, to] = points[i];
      return from + ((to - from) * (x - fromX)) / (toX - fromX);
    }
  }

  return points.at(-1)[1];
}

/** The torque at the driven axle in newton metres, and changes of gear and revs on the way. */
function axleTorque(car, dt) {
  const [left, right] = car.drivenWheels();
  const axleSpeed = ((left.spin + right.spin) / 2) * car.direction; // forwards in this gear
  return car.spec.engine.electric
    ? electricTorque(car, axleSpeed)
    : combustionTorque(car, axleSpeed, dt);
}

function electricTorque(car, axleSpeed) {
  const { engine } = car.spec;
  const ratio = engine.final;
  car.rpm = Math.abs(axleSpeed) * ratio * TO_RPM;
  car.ratio = ratio;
  const most = Math.min(engine.torque, engine.power / Math.max(1, Math.abs(axleSpeed) * ratio));
  let torque = car.throttle * most * ratio;
  if (car.throttle < 0.02) {
    if (axleSpeed > 0.6) {
      torque = -engine.regen * Math.min(1, axleSpeed / 8);
    } else {
      torque = car.brake < 0.05 && axleSpeed < 2 ? engine.creep : 0;
    }
  }

  return torque * car.direction;
}

function combustionTorque(car, axleSpeed, dt) {
  const { engine } = car.spec;
  const ratio = (car.direction < 0 ? engine.reverse : engine.gears[car.gear]) * engine.final;
  car.ratio = ratio;
  const wheelRpm = axleSpeed * ratio * TO_RPM; // what the engine would turn without a clutch
  // The converter lets the engine rev above the wheels at low speed and multiplies its torque.
  const freeRpm = engine.idle + car.throttle * (engine.stall - engine.idle);
  const target = clamp(Math.max(wheelRpm, freeRpm), engine.idle * 0.9, engine.redline * 1.03);
  car.rpm += (target - car.rpm) * Math.min(1, dt * 9);
  car.shiftTime -= dt;
  chooseGear(car, wheelRpm);
  if (car.shiftTime > 0) {
    return 0;
  }

  if (wheelRpm > engine.redline) {
    return -engine.drag * ratio * car.direction;
  }

  const slip = 1 - clamp(wheelRpm / Math.max(car.rpm, 1), 0, 1);
  let torque;
  if (car.throttle >= 0.03) {
    torque = curveAt(engine.curve, car.rpm) * car.throttle * (1 + (engine.slipBoost - 1) * slip);
  } else if (wheelRpm < engine.idle) {
    torque = engine.creep * slip;
  } else {
    torque = -engine.drag * clamp((wheelRpm / engine.redline) * 2.2, 0, 1);
  }

  return torque * ratio * LOSS * car.direction;
}

/** Later up and earlier down the more throttle there is, and not twice within half a second. */
function chooseGear(car, wheelRpm) {
  const { engine } = car.spec;
  if (car.direction < 0) {
    car.gear = 0;
    return;
  }

  if (car.shiftTime >= -0.5) {
    return;
  }

  const between = ([gentle, hard]) => gentle + (hard - gentle) * car.throttle;
  if (wheelRpm > between(engine.shiftUp) && car.gear < engine.gears.length - 1) {
    car.gear++;
    car.shiftTime = engine.shiftTime;
  } else if (wheelRpm < between(engine.shiftDown) && car.gear > 0) {
    car.gear--;
    car.shiftTime = engine.shiftTime;
  }
}

export { axleTorque };
