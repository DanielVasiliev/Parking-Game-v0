// Life at the windows. Now and then a woman near the player's way opens a window and takes in the
// washing or waters her flowers, or she opens or closes the shutters. This decides who, where and
// when, without graphics; window-life-view.js draws it.
//
// A place is a window from scenery/houses/upper-windows.js: { kind, x, z, y, n, w, h, … } with y at its sill.
// "kind" is what can happen there: wash, water, open or close (the shutters).

import { dice, ease } from '../numbers.js';

// Seconds until the first time and between two, each [at least, up to so much more].
const FIRST_AFTER = [16, 10];
const NEXT_AFTER = [30, 30];
const PER_PIECE = 2.2; // seconds to take in one piece of washing
const [NEAREST, FARTHEST, BEST] = [13, 44, 26]; // metres from the car

/** 0 before "from", 1 after "to", smooth between. */
const during = (time, from, to) => ease((time - from) / (to - from));

/** How many seconds it lasts. */
function durationOf({ kind, pieces }) {
  if (kind === 'wash') {
    return 2.2 + PER_PIECE * (pieces || 3) + 2;
  }

  return { water: 10.4, open: 8.6, close: 5.4 }[kind];
}

/**
 * How far everything is at a time, all from 0 to 1: the two window "panes" (0 shut), whether she
 * is "atSill" (0 back in the room), how far she leans out ("lean"), and the "shutters" (1 folded
 * back).
 */
function progressAt(kind, time, duration) {
  const beforeEnd = (from, to) => 1 - during(time, duration - from, duration - to);
  switch (kind) {
    case 'wash':
      return {
        panes: during(time, 0, 1.1) * beforeEnd(1.1, 0),
        atSill: during(time, 0.7, 1.8) * beforeEnd(2, 0.9),
        lean: during(time, 1.7, 2.3) * beforeEnd(2.4, 1.8),
        shutters: 1,
      };
    case 'water':
      return {
        panes: during(time, 0, 1.1) * beforeEnd(1.1, 0),
        atSill: during(time, 0.7, 1.8) * beforeEnd(2, 0.9),
        lean: 0.3 * during(time, 1.6, 2.3) * beforeEnd(2.5, 1.8),
        shutters: 1,
      };
    case 'open':
      return {
        panes: beforeEnd(1.1, 0),
        atSill: during(time, 0, 0.5) * beforeEnd(2, 0.9), // unseen, behind the shutters
        lean: 0.55 * during(time, 0.5, 1.4) * beforeEnd(2.8, 2),
        shutters: during(time, 0.3, 2.1),
      };
    default:
      return {
        panes: during(time, 0, 1),
        atSill: during(time, 0.6, 1.5) * (1 - during(time, 4.2, 5.2)),
        lean: 0.8 * during(time, 1.4, 2.1) * (1 - during(time, 3.1, 4.2)),
        shutters: 1 - during(time, 2.5, 4.6),
      };
  }
}

class WindowLife {
  /**
   * "isWet": rain or snow. Nobody waters flowers or hangs out washing then or at night, but
   * shutters are always closed, and opened by day.
   */
  constructor(city, places, { isWet = false, isDark = false, seed = 60271 } = {}) {
    this.city = city;
    this.random = dice(seed);
    this.now = null; // { place, time, duration, look }
    this.done = new Set(); // places where something has happened
    this.lastKind = null;
    this.wait = FIRST_AFTER[0] + this.random() * FIRST_AFTER[1];
    this.places = places.filter(({ kind }) => {
      if (kind === 'close') {
        return true;
      }

      return kind === 'open' ? !isDark : !isWet && !isDark;
    });
  }

  step(dt, car) {
    if (this.now) {
      this.now.time += dt;
      if (this.now.time >= this.now.duration) {
        this.now = null;
        this.wait = NEXT_AFTER[0] + this.random() * NEXT_AFTER[1];
      }

      return;
    }

    this.wait -= dt;
    if (this.wait <= 0 && !this.start(car)) {
      this.wait = 0.6;
    }
  }

  /** False if there is no window worth looking at. */
  start(car) {
    const choices = this.places
      .map((place) => ({ place, worth: this.worthOf(place, car) }))
      .filter(({ worth }) => worth > 0);
    if (!choices.length) {
      return false;
    }

    // not the same thing twice in a row if there is another
    const kinds = [...new Set(choices.map(({ place }) => place.kind))].sort();
    const others = kinds.filter((kind) => kind !== this.lastKind);
    const from = others.length ? others : kinds;
    const kind = from[Math.floor(this.random() * from.length)];
    const place = this.pick(choices.filter((choice) => choice.place.kind === kind));
    this.lastKind = kind;
    this.done.add(place);
    this.now = {
      place,
      time: 0,
      duration: durationOf(place),
      look: Math.floor(this.random() * 997),
    };
    return true;
  }

  /** By chance, but rather the ones that are good to look at. */
  pick(choices) {
    let left = this.random() * choices.reduce((sum, { worth }) => sum + worth, 0);
    for (const { place, worth } of choices) {
      left -= worth;
      if (left <= 0) {
        return place;
      }
    }

    return choices[0].place;
  }

  /** How good a window is to look at from where the player will be; 0 is not at all. */
  worthOf(place, car) {
    if (this.done.has(place)) {
      return 0;
    }

    const [outX, outZ] = place.n;
    const [carX, , carZ] = car.position;
    const x = place.x + outX * 0.7;
    const z = place.z + outZ * 0.7;
    const apartX = x - carX;
    const apartZ = z - carZ;
    const distance = Math.hypot(apartX, apartZ);
    if (distance < NEAREST || distance > FARTHEST) {
      return 0;
    }

    const ahead = (apartX * Math.sin(car.heading) - apartZ * Math.cos(car.heading)) / distance;
    const facing = -(apartX * outX + apartZ * outZ) / distance;
    if (ahead < 0.75 || facing < 0.12 || !this.isClear([carX, carZ], [x, z])) {
      return 0;
    }

    return (1.3 - Math.abs(distance - BEST) / BEST) * (0.4 + facing);
  }

  /** No house between two points. */
  isClear([fromX, fromZ], [toX, toZ]) {
    const steps = Math.ceil(Math.hypot(toX - fromX, toZ - fromZ) / 0.6);
    for (let i = 1; i < steps; i++) {
      const x = fromX + ((toX - fromX) * i) / steps;
      const z = fromZ + ((toZ - fromZ) * i) / steps;
      if (this.city.inside(x, z)) {
        return false;
      }
    }

    return true;
  }
}

export { PER_PIECE, WindowLife, during, durationOf, progressAt };
