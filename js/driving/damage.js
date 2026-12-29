// What crashes do to a car: which parts are damaged and how badly. It only listens to what the car
// ran into and never changes how the car drives. No graphics in here; picture/cars/car-damage.js
// shows it.
//
// Every part goes from level 0 (fine) to 3. A part keeps what it has been through, so two medium
// hits in the same place add up to a hard one. Each blow is also written down for the picture.

import { clamp } from '../numbers.js';

// Metres per second at which a part reaches level 1, 2 and 3.
const LIMITS = {
  front: [0.3, 2, 4.5],
  back: [0.3, 2, 4.5],
  left: [0.3, 1.5, 3.5],
  right: [0.3, 1.5, 3.5],
  leftDoor: [0.5, 1.5, 3],
  rightDoor: [0.5, 1.5, 3],
  leftMirror: [0.5, 1.5, 3],
  rightMirror: [0.5, 1.5, 3],
  windscreen: [3, 4.5, 6.5],
  rearWindow: [3, 4.5, 6],
  leftWindows: [2, 3, 4.5],
  rightWindows: [2, 3, 4.5],
  leftHead: [1.2, 2.5, 4],
  rightHead: [1.2, 2.5, 4],
  leftTail: [1.2, 2.5, 4],
  rightTail: [1.2, 2.5, 4],
  leftFrontSignal: [1.2, 2.5, 4],
  rightFrontSignal: [1.2, 2.5, 4],
  leftBackSignal: [1.2, 2.5, 4],
  rightBackSignal: [1.2, 2.5, 4],
  exhaust: [6, 9.5, 14],
};
const LAMPS = { front: 'Head', back: 'Tail' };
// The glass that each side of the car shakes.
const GLASS = {
  front: 'windscreen',
  back: 'rearWindow',
  left: 'leftWindows',
  right: 'rightWindows',
};
const LOW_SHAKES = 0.75; // how much of a hit below the windows reaches them
const SAME_HIT = 0.5; // seconds: a car that grinds along a wall takes one hit, not a hundred
const SAME_BANG = 0.12; // the same for a kerb: the rear wheels follow soon
const NEXT_MARK = 0.35; // metres further along, it leaves another mark
const KERB = 0.12; // metres: the height of a normal one
const SLOWEST_KERB = 2; // metres per second: at this speed the exhaust clears it
const MOST_BLOWS = 60;
const WALL_TO_MIDDLE = 0.45; // see placeOnSide
const LAMP_AT = 0.36; // of the width of the car, to the side of its middle
const LAMP_FEELS = 1.1; // metres
const MIRROR_FEELS = 1; // metres: beside a wall it always gets caught
const DOOR_FEELS = 1.3; // metres: a hit this far from the door leaves it alone

// Things that reach no higher than the bonnet. Everything else dents the whole height.
const LOW = new Set(
  'car scooter pot table chair crate bollard board bicycle bench bin basin bed barrier warning barrow sand stones stall tyres drum timber cart wreck'.split(
    ' ',
  ),
);

/** How far metal goes in, in metres. The sides have less behind them, and there people sit. */
const depthOf = (speed, isSide) =>
  isSide ? clamp((speed - 0.4) * 0.036, 0, 0.13) : clamp((speed - 0.6) * 0.036, 0, 0.22);

class Damage {
  constructor(spec) {
    this.spec = spec;
    this.door = spec.look.door ?? [-0.5, 0.2]; // from its front to its back edge, metres
    this.levels = {};
    this.powers = {}; // by part: what it has been through, as the speed of one hit
    this.contacts = {}; // by part: the hit that is going on, or the last one
    for (const part of Object.keys(LIMITS)) {
      this.levels[part] = 0;
      this.powers[part] = 0;
    }

    this.blows = []; // { part, place, isLow, depth }, see strike
    this.time = 0;
    this.isUp = []; // by wheel: whether it is on the sidewalk
    this.heard = 0; // how many of the car's hits have been dealt with
  }

  /** After each step of the car. */
  step(dt, car) {
    this.time += dt;
    for (; this.heard < car.hits.length; this.heard++) {
      this.take(car, car.hits[this.heard]);
    }

    this.feelKerbs(car);
  }

  /** A wheel that goes over a kerb fast bangs the exhaust on it, up or down. */
  feelKerbs({ velocity, wheels, world }) {
    for (const [i, { ground, placeX, placeZ, surface }] of wheels.entries()) {
      const isUp = surface === 'pavement';
      if (!ground || isUp === !!this.isUp[i]) {
        continue;
      }

      const raised = isUp ? world.ground(placeX, placeZ) - world.smooth(placeX, placeZ) : KERB;
      const speed = Math.hypot(velocity[0], velocity[2]) * clamp(raised / KERB, 0, 1.3);
      this.isUp[i] = isUp;
      if (speed > SLOWEST_KERB) {
        this.bang('exhaust', speed);
      }
    }
  }

  /** Both wheels of an axle count as one hit. */
  bang(part, speed) {
    let contact = this.contacts[part];
    if (!contact || this.time - contact.time > SAME_BANG) {
      contact = { before: { ...this.powers }, speed: 0, time: this.time };
      this.contacts[part] = contact;
    }

    contact.speed = Math.max(contact.speed, speed);
    this.wear(part, contact.speed, contact);
  }

  take(car, { kind, normal, speed, x, z }) {
    const { heading, position } = car;
    const place = turnToCar(heading, x - position[0], z - position[2]);
    const push = turnToCar(heading, normal[0], normal[1]);
    const isSide = Math.abs(push.z) < Math.abs(push.x);
    const sides = push.x > 0 ? 'left' : 'right';
    const ends = push.z > 0 ? 'front' : 'back';
    this.strike(isSide ? sides : ends, { ...place, speed, isLow: LOW.has(kind) });
  }

  /**
   * One hit in the car's own space. Its "place" is how far along that side of the car it is: to the
   * right of the middle for front and back, behind the centre of gravity for left and right.
   */
  strike(part, { isLow, speed, x, z }) {
    const { width } = this.spec;
    const isSide = part === 'left' || part === 'right';
    const place = isSide ? this.placeOnSide(z, isLow) : clamp(x, -width / 2, width / 2);
    let contact = this.contacts[part];
    if (!contact || this.time - contact.time > SAME_HIT) {
      contact = { before: { ...this.powers }, speed: 0, depth: 0, place: null };
      this.contacts[part] = contact;
    }

    contact.time = this.time;
    const isNew = contact.place === null || Math.abs(place - contact.place) > NEXT_MARK;
    const isHarder = speed > contact.speed * 1.15;
    if (!isNew && !isHarder) {
      return;
    }

    contact.speed = Math.max(contact.speed, speed);
    this.wear(part, contact.speed, contact);
    this.wear(GLASS[part], contact.speed * (isLow ? LOW_SHAKES : 1), contact);
    if (isSide) {
      this.wear(`${part}Door`, contact.speed * this.shareOfDoor(place), contact);
      const caught = isLow ? Math.max(0, 1 - Math.abs(z - this.door[0]) / MIRROR_FEELS) : 1;
      this.wear(`${part}Mirror`, contact.speed * caught, contact);
    } else {
      const end = part === 'front' ? 'Front' : 'Back';
      const isSingle = this.spec.threeWheels && part === 'front'; // the headlight in the middle
      for (const [name, side] of [
        ['left', -1],
        ['right', 1],
      ]) {
        const share = this.shareOfLamp(place, side);
        const shareOfHead = isSingle ? this.shareOfLamp(place, 0) : share;
        this.wear(name + LAMPS[part], contact.speed * shareOfHead, contact);
        this.wear(`${name}${end}Signal`, contact.speed * share, contact);
      }
    }

    const depth = depthOf(speed, isSide);
    const deeper = isNew ? depth : Math.max(0, depth - contact.depth);
    contact.depth = isNew ? depth : Math.max(depth, contact.depth);
    contact.place = place;
    if (this.blows.length < MOST_BLOWS) {
      this.blows.push({ part, place, isLow, depth: deeper });
    }
  }

  /**
   * To the driving a car is a box, and a wall beside it touches a corner of that. In truth cars are
   * widest around the doors, so a wall marks them there, and lower things mark the wings too.
   */
  placeOnSide(z, isLow) {
    const { bodyBack = 0, length } = this.spec;
    const reach = length / 2 - 0.35;
    const [front, back] = this.door;
    return isLow
      ? clamp(z, bodyBack - reach, bodyBack + reach)
      : clamp(z * WALL_TO_MIDDLE, front + 0.15, back);
  }

  /** How much of a hit on that side the door feels. */
  shareOfDoor(place) {
    const [front, back] = this.door;
    const away = Math.max(0, front - place, place - back);
    return Math.max(0, 1 - away / DOOR_FEELS);
  }

  /** The same for a lamp; "side" is -1, 1, or 0 for one in the middle. */
  shareOfLamp(place, side) {
    const away = Math.abs(place - side * this.spec.width * LAMP_AT);
    return Math.max(0, 1 - Math.max(0, away - 0.2) / LAMP_FEELS);
  }

  /** Adds a hit to what a part had been through before it. */
  wear(part, speed, { before }) {
    this.powers[part] = Math.max(this.powers[part], Math.hypot(before[part], speed));
    this.levels[part] = LIMITS[part].filter((limit) => this.powers[part] >= limit).length;
  }
}

/** From the street's x and z to the car's: x to its right, z behind it. */
function turnToCar(heading, x, z) {
  const sin = Math.sin(heading);
  const cos = Math.cos(heading);
  return { x: x * cos + z * sin, z: z * cos - x * sin };
}

export { Damage, LIMITS, MOST_BLOWS };
