// Turn signals: when to blink, for everybody on wheels. A line knows where it turns into another
// street, and drivers signal from a little before until the car is round. The player's car does so
// by itself too, on the marked way or when the wheel is turned far. Side 1 is right, -1 is left.

import { wrapAngle } from '../numbers.js';

const SIGNAL_BEFORE = 17; // metres to the corner
const SHARP = 0.85; // radians within a few metres that make a corner of a bend
const NEARBY = 5; // metres before and after a place that count for this
const JUNCTION_REACH = 16; // metres from the middle of a junction to a corner that belongs to it
const BLINKS_PER_SECOND = 1.45;
const LEVER_RETURNS = 0.5; // seconds after the wheel is straight again

/**
 * Where a line turns sharply enough to be a corner and not only a bend in the street: a list of
 * { from, to, side }, in metres along the line.
 */
function cornersOf(line) {
  line.corners ??= findCorners(line);
  return line.corners;
}

function findCorners(line) {
  const turns = turnsPerMetre(line);
  const corners = [];
  let current = null;
  turns.forEach((_, metre) => {
    const turned = turnedAround(turns, metre, line.closed);
    const side = Math.abs(turned) > SHARP ? Math.sign(turned) : 0;
    if (!side) {
      current = null;
    } else if (current?.side === side) {
      current.to = metre;
    } else {
      current = { from: metre, to: metre, side };
      corners.push(current);
    }
  });
  return corners.filter((corner) => isAtJunction(line, corner)).map(trimmed);
}

/** How far the line turns at each metre, in radians. */
function turnsPerMetre(line) {
  const count = Math.floor(line.len);
  const headings = [];
  for (let metre = 0; metre < count; metre++) {
    const [x, z] = line.at(metre);
    const [nextX, nextZ] = line.at(line.closed ? metre + 1 : Math.min(line.len, metre + 1));
    const hasMoved = Math.hypot(nextX - x, nextZ - z) > 0.2;
    headings.push(hasMoved ? Math.atan2(nextX - x, z - nextZ) : headings.at(-1) || 0);
  }

  return headings.map((heading, metre) => {
    const isEnd = metre === count - 1;
    if (isEnd && !line.closed) {
      return 0;
    }

    return wrapAngle(headings[isEnd ? 0 : metre + 1] - heading);
  });
}

/** How far the line turns in the metres around a place. */
function turnedAround(turns, metre, isClosed) {
  const count = turns.length;
  let sum = 0;
  for (let near = metre - NEARBY; near <= metre + NEARBY; near++) {
    if (isClosed) {
      sum += turns[(near + count) % count];
    } else {
      sum += turns[near] ?? 0;
    }
  }

  return sum;
}

/** A winding alley has sharp bends too. If the line knows where streets meet, only those count. */
function isAtJunction(line, { from, to }) {
  if (!line.meets) {
    return true;
  }

  const [x, z] = line.at((from + to) / 2);
  return line.meets.some(([meetX, meetZ]) => Math.hypot(meetX - x, meetZ - z) < JUNCTION_REACH);
}

function trimmed({ from, to, side }) {
  const start = from + 3;
  return { from: start, to: Math.max(start + 2, to - 2), side };
}

/** Which way to signal at a place on a line, for a car whose nose is "nose" metres ahead of it. */
function signalAt(line, place, nose = 1.8) {
  const rounds = line.closed ? [0, line.len, -line.len] : [0];
  const corner = cornersOf(line).find(({ from, to }) =>
    rounds.some(
      (round) => place + nose > from + round - SIGNAL_BEFORE && place - nose < to + round,
    ),
  );
  return corner?.side ?? 0;
}

/** The player's driver at the lever. */
class SignalHabit {
  /** "line" is the marked way. */
  constructor(line) {
    this.line = line;
    this.place = 0; // along the line, metres
    this.side = 0; // what is signalled now
    this.sideOfWay = 0; // because the marked way turns there
    this.sideOfWheel = 0; // because the wheel is turned far
    this.straightFor = 0; // seconds
    this.untilLook = 0; // seconds until the place is looked up again
  }

  /** Returns the side to signal, 0 for none. */
  step(dt, car) {
    this.followWheel(dt, car);
    this.untilLook -= dt;
    if (this.untilLook <= 0) {
      this.untilLook = 0.1;
      this.followWay(car);
    }

    this.side = this.sideOfWheel || this.sideOfWay;
    return this.side;
  }

  followWheel(dt, { speed, steer }) {
    if (speed > 0.8 && Math.abs(steer) > 0.5) {
      this.sideOfWheel = Math.sign(steer);
      this.straightFor = 0;
    } else if (this.sideOfWheel) {
      this.straightFor += dt;
      if (this.straightFor > LEVER_RETURNS) {
        this.sideOfWheel = 0;
      }
    }
  }

  followWay({ heading, position, speed }) {
    const { line } = this;
    const [carX, , carZ] = position;
    this.findPlace(carX, carZ);
    const [x, z] = line.at(this.place);
    const wayHeading = line.heading(this.place, Math.min(line.len, this.place + 1));
    const isOnWay =
      Math.hypot(x - carX, z - carZ) < 4 && Math.cos(wayHeading - heading) > 0.5 && speed >= -0.3;
    this.sideOfWay = isOnWay ? signalAt(line, this.place) : 0;
  }

  /** Looks near the last place first, and everywhere if the car is not there. */
  findPlace(carX, carZ) {
    const { line } = this;
    const end = Math.min(line.len, this.place + 12);
    let least = 1e9;
    for (let place = Math.max(0, this.place - 12); place < end; place += 0.5) {
      const [x, z] = line.at(place);
      const distance = Math.hypot(x - carX, z - carZ);
      if (distance < least) {
        least = distance;
        this.place = place;
      }
    }

    if (least > 12) {
      this.place = line.nearest([carX, carZ]);
    }
  }
}

/** The relay: on, off, on, off. Bulbs of the time take a moment to glow and to die away. */
class SignalRelay {
  constructor() {
    this.blinks = 0; // since the lever was moved
    this.brightness = [0, 0]; // left and right, 0 to 1
    this.isOn = false;
    this.side = 0;
  }

  /** Returns whether it has clicked. */
  step(dt, side) {
    if (side !== this.side) {
      this.side = side;
      this.blinks = 0;
    }

    const wasOn = this.isOn;
    this.blinks += dt * BLINKS_PER_SECOND;
    this.isOn = !!side && this.blinks % 1 < 0.55;
    this.brightness = this.brightness.map((brightness, i) => {
      const goal = this.isOn && side === (i ? 1 : -1) ? 1 : 0;
      const next = brightness + (goal - brightness) * Math.min(1, dt * (goal ? 26 : 16));
      return next < 0.01 ? 0 : next;
    });
    return this.isOn !== wasOn;
  }
}

export { SignalHabit, SignalRelay, cornersOf, signalAt };
