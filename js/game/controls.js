// Pedals, steering wheel, gear lever and horn: on the screen, or with the keys. buttons.js has
// everything else that can be pressed.

import { clamp } from '../numbers.js';
import * as Sound from '../sound/sound.js';
import { toast } from './dashboard.js';
import * as Score from './score.js';
import { game } from './state.js';

const LETTING_GO = ['pointerup', 'pointercancel', 'lostpointercapture'];
const HONK_EVERY = 1; // seconds
const FULL_CIRCLE = 2 * Math.PI;
const DRIVING_KEYS = {
  ArrowUp: 'gas',
  w: 'gas',
  ArrowDown: 'brake',
  s: 'brake',
  ' ': 'brake',
  ArrowLeft: 'left',
  a: 'left',
  ArrowRight: 'right',
  d: 'right',
};

const $ = (id) => document.getElementById(id);

// Where the pedals and the wheel are now: gas and brake 0 to 1, steer -1 (left) to 1.
const input = { gas: 0, brake: 0, steer: 0, gear: 'D' };
// What is held down: for each finger on a pedal how hard it presses, the driving keys, and the
// finger that turns the wheel.
const pedalFingers = { gas: new Map(), brake: new Map() };
const heldKeys = new Set();
let wheelFinger = null;
// Seconds of this drive that were steered with fingers on the screen, and with keys or a mouse.
const timeWith = { touch: 0, keys: 0 };
let isMouse = false; // what last pressed a pedal or the wheel

// ---------- pedals
for (const id of ['gas', 'brake']) {
  const pedal = $(id);
  const fingers = pedalFingers[id];
  const forceOf = (event) => {
    const { top, height } = pedal.getBoundingClientRect();
    return clamp(1.15 - ((event.clientY - top) / height) * 0.75, 0.45, 1);
  }; // press higher for more

  pedal.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    pedal.setPointerCapture(event.pointerId);
    isMouse = event.pointerType === 'mouse';
    fingers.set(event.pointerId, forceOf(event));
    pedal.classList.add('on');
  });
  pedal.addEventListener('pointermove', (event) => {
    if (fingers.has(event.pointerId)) {
      fingers.set(event.pointerId, forceOf(event));
    }
  });
  for (const type of LETTING_GO) {
    pedal.addEventListener(type, (event) => {
      fingers.delete(event.pointerId);
      if (!fingers.size) {
        pedal.classList.remove('on');
      }
    });
  }
}

// ---------- steering wheel
const wheel = $('wheel');
const angleAround = (event) => {
  const { left, top, width, height } = wheel.getBoundingClientRect();
  return Math.atan2(event.clientY - top - height / 2, event.clientX - left - width / 2);
};

wheel.addEventListener('pointerdown', (event) => {
  if (wheelFinger) {
    return;
  }

  event.preventDefault();
  wheel.setPointerCapture(event.pointerId);
  isMouse = event.pointerType === 'mouse';
  wheelFinger = { id: event.pointerId, angle: angleAround(event) };
});
wheel.addEventListener('pointermove', (event) => {
  if (wheelFinger?.id !== event.pointerId) {
    return;
  }

  const angle = angleAround(event);
  let turned = angle - wheelFinger.angle;
  turned -= FULL_CIRCLE * Math.round(turned / FULL_CIRCLE);
  wheelFinger.angle = angle;
  const fullLock = (game.car.spec.lockTurns * 0.62 * Math.PI) / 180;
  input.steer = clamp(input.steer + turned / fullLock, -1, 1);
});
for (const type of LETTING_GO) {
  wheel.addEventListener(type, (event) => {
    if (wheelFinger?.id === event.pointerId) {
      wheelFinger = null;
    }
  });
}

// ---------- horn
// It sounds while it is held, and the street hears it again every second.
let isHonking = false;
let honkTime = 0; // seconds since the street last heard it

function pressHorn() {
  if (!(game.mode === 'drive' || game.mode === 'replay') || isHonking) {
    return;
  }

  game.recording?.note('horn');
  isHonking = true;
  honkTime = 0;
  $('horn').classList.add('on');
  game.traffic.honk(game.car);
  Sound.holdHorn(game.car.spec.id || game.pick.car);
}

function letGoOfHorn() {
  if (isHonking) {
    isHonking = false;
    game.recording?.note('quiet');
    $('horn').classList.remove('on');
    Sound.releaseHorn();
  }
}

/** One physics step of holding the horn. */
function keepHonking(dt) {
  if (!isHonking) {
    return;
  }

  honkTime += dt;
  if (honkTime > HONK_EVERY) {
    honkTime = 0;
    game.traffic.honk(game.car);
  }
}

$('horn').addEventListener('pointerdown', (event) => {
  event.preventDefault();
  $('horn').setPointerCapture(event.pointerId);
  pressHorn();
});
for (const type of LETTING_GO) {
  $('horn').addEventListener(type, letGoOfHorn);
}

const isHornPressed = () => isHonking;

// ---------- gear lever
function selectGear(gear) {
  const direction = gear === 'R' ? -1 : 1;
  if (!game.car.select(direction)) {
    toast('Slow down to 10 km/h first');
    return;
  }

  input.gear = gear;
  for (const button of $('gears').children) {
    button.classList.toggle('on', button.dataset.g === gear);
  }
}

/** P ends the run, if the car stands in the bay. Returns whether it does. */
function selectPark() {
  if (game.mode !== 'drive') {
    return false;
  }

  if (Math.abs(game.car.speed) > 0.3) {
    toast('Stop first, then choose P');
    return false;
  }

  if (!Score.bayError(game.car, game.scenario.bay).near) {
    toast('You are not in the bay yet');
    return false;
  }

  game.run.finished = true;
  return true;
}

// ---------- all together
/** Lets go of everything, for example when the page goes to the background. */
function releaseControls() {
  heldKeys.clear();
  letGoOfHorn();
  wheelFinger = null;
  for (const [id, fingers] of Object.entries(pedalFingers)) {
    fingers.clear();
    $(id).classList.remove('on');
  }
}

function resetControls() {
  input.steer = 0;
  input.gas = 0;
  input.brake = 0;
  Object.assign(timeWith, { touch: 0, keys: 0 });
  releaseControls();
  selectGear('D');
}

/** What a key does while driving: 'gas', 'brake', 'left', 'right' or nothing. */
const drivingKey = (event) =>
  DRIVING_KEYS[event.key.length === 1 ? event.key.toLowerCase() : event.key];

function countDevice(dt) {
  const isTouched = wheelFinger || pedalFingers.gas.size || pedalFingers.brake.size;
  if (heldKeys.size || (isTouched && isMouse)) {
    timeWith.keys += dt;
  } else if (isTouched) {
    timeWith.touch += dt;
  }
}

/**
 * What this drive was driven with: 'phone', 'tablet' or 'computer'. A laptop with a touchscreen is
 * a computer if the keys did most of the work.
 */
function deviceUsed() {
  const SMALLEST_TABLET = 600; // the short side of the screen, in CSS pixels
  if (timeWith.keys >= timeWith.touch) {
    return 'computer';
  }

  return Math.min(screen.width, screen.height) < SMALLEST_TABLET ? 'phone' : 'tablet';
}

/** Moves pedals and wheel towards what is held down, as fast as feet and hands can, for one step. */
function useControls(dt) {
  const { car } = game;
  const speed = Math.abs(car.speed);
  countDevice(dt);
  const hardest = (fingers) => Math.max(0, ...fingers.values());
  const gas = heldKeys.has('gas') ? 0.85 : hardest(pedalFingers.gas);
  const brake = heldKeys.has('brake') ? 0.8 : hardest(pedalFingers.brake);
  input.gas += clamp(gas - input.gas, -dt * 7, dt * 3);
  input.brake += clamp(brake - input.brake, -dt * 9, dt * 4.5);

  const steering = heldKeys.has('right') - heldKeys.has('left');
  if (steering) {
    const quickness = 1.7 - Math.min(0.9, speed * 0.06);
    input.steer = clamp(input.steer + steering * dt * quickness, -1, 1);
  } else if (!wheelFinger) {
    // the wheels straighten as the car rolls
    input.steer -= clamp(input.steer, -1, 1) * Math.min(1, dt * Math.min(4, speed * 0.9));
  }

  car.throttle = input.gas;
  car.brake = input.brake;
  car.steer = input.steer;
  // In a match nobody can leave before green, and whoever has parked stays there.
  const isHeld = game.match && (!game.run.go || game.match.isParked);
  if (input.gas > 0.05 && car.hold && !isHeld) {
    car.hold = false; // the handbrake
    game.run.launched = true;
  }
}

export {
  LETTING_GO,
  deviceUsed,
  drivingKey,
  heldKeys,
  input,
  isHornPressed,
  keepHonking,
  letGoOfHorn,
  pressHorn,
  releaseControls,
  resetControls,
  selectGear,
  selectPark,
  useControls,
};
