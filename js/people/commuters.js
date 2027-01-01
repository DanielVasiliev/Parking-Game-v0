// Those who work in another region and take the train: at sunrise they come out of their houses and
// walk to the station, at sunset they come out of the station and walk home. Whoever has gone in
// at a door is taken out of the town, and a while later comes as somebody else. How they walk
// and use doors is in errands.js and doing.js; the platform is in traffic/rush-hour.js. No graphics
// here.
//
// They don't depend on the player, only on dice of their own and on the time.

import { dice } from '../numbers.js';
import { stationFrame } from '../town/station-plan.js';
import { newPerson } from './person.js';

const COUNT = 22;
const HOMES = 16; // each has a way of its own to the station
const ROOM = 10; // metres: nobody sets out with another commuter closer than that
const NEAREST = 45; // metres from the station to a home
const FARTHEST = 270;
const APART = 14; // metres between two homes
const BREAK = [3, 22]; // seconds until somebody comes again: at least, and up to so much more
const HALL_DOOR = -14.6; // along the front of the station, see station-plan.js
const HALL_FLOOR = 0.3; // metres above the square
const IN_THE_HALL = 0.9; // metres behind the door, where nobody can see them
const LOOKS = [1, 5, 3, 7, 6, 4, 8, 0, 9, 2];
const BAGS = ['briefcase', '', 'lunch', 'briefcase', '', 'bag', 'lunch', '', 'briefcase'];
const WEEKLY = 15; // one in so many carries a suitcase: back on Saturday

// The ways take a while to find, so they are kept, by town and time of day.
const knownWays = new WeakMap();

class Commuters {
  /** "time" is sunrise or sunset. Call it before the first step. */
  constructor(traffic, time) {
    this.traffic = traffic;
    this.goesToTrain = time === 'sunrise';
    this.chance = dice(72101);
    this.station = this.stationDoor();
    this.ways = this.findWays(time);
    this.guests = [];
    this.waiting = []; // { person, left }: who comes next, and in how many seconds
    for (let i = 0; i < COUNT; i++) {
      const person = this.newGuest(i);
      this.guests.push(person);
      this.startOnTheWay(person, this.ways[i % this.ways.length]);
    }

    traffic.people.push(...this.guests);
  }

  stationDoor() {
    const { city } = this.traffic;
    const { station } = city.def;
    const [x, z] = stationFrame(station).at(HALL_DOOR, 0);
    const { n } = station;
    return {
      type: 'station',
      x,
      z,
      n,
      face: Math.atan2(-n[0], n[1]),
      floor: city.smooth(station.x, station.z) + HALL_FLOOR,
    };
  }

  newGuest(index) {
    const known = {
      look: LOOKS[index % LOOKS.length],
      guest: this,
      state: 'stay',
      away: true,
      floor: 0,
      x: 0,
      z: 0,
      face: 0,
      line: null,
      along: 0,
      direction: 1,
      rest: 0,
      phase: index,
      speed: 1.3 + this.chance() * 0.3,
      luggage: index % WEEKLY === WEEKLY - 1 ? 'suitcase' : BAGS[index % BAGS.length],
    };
    return newPerson(known, this.chance);
  }

  // ---------- the ways

  /** A list of { home, spots }: from the door of a home to the station, or back. */
  findWays(time) {
    const { def } = this.traffic.city;
    if (!knownWays.has(def)) {
      knownWays.set(def, {});
    }

    const { places } = this.traffic.errands;
    const ways = (knownWays.get(def)[time] ??= this.searchWays());
    this.traffic.errands.map.forgetCircles();
    return ways.map(({ at, spots }) => ({ home: places.find((place) => isAt(place, at)), spots }));
  }

  searchWays() {
    const { city, errands } = this.traffic;
    const homes = this.chooseHomes();
    // Trucks beside shops are somewhere else in the next drive, so people only notice them on the way.
    const standing = city.obstacles.filter((thing) => !city.deliveries?.includes(thing));
    const circles = errands.circlesFor(null, standing);
    return homes.flatMap((home) => {
      const ends = [errands.spotFor(home), errands.spotFor(this.station)];
      const [from, to] = this.goesToTrain ? ends : ends.reverse();
      const search = errands.map.findWay(from, to, circles);
      let step = search.next();
      while (!step.done) {
        step = search.next();
      }

      return step.value ? [{ at: [home.x, home.z], spots: [from, ...step.value, to] }] : [];
    });
  }

  chooseHomes() {
    const { errands } = this.traffic;
    const homes = errands.places.filter((place) => {
      const distance = Math.hypot(place.x - this.station.x, place.z - this.station.z);
      return place.type === 'home' && distance > NEAREST && distance < FARTHEST;
    });
    const chance = dice(38501); // of their own, because the ways are only searched once
    const chosen = [];
    for (let tries = 0; tries < 400 && chosen.length < Math.min(HOMES, homes.length); tries++) {
      const home = homes[Math.floor(chance() * homes.length)];
      if (chosen.every(({ x, z }) => Math.hypot(x - home.x, z - home.z) > APART)) {
        chosen.push(home);
      }
    }

    return chosen;
  }

  // ---------- setting out

  /** At the start of a drive they are spread out along their ways. */
  startOnTheWay(person, way) {
    const { spots } = way;
    let place = null;
    for (let tries = 0; tries < 40 && !place; tries++) {
      const some = placeAlong(spots, 0.04 + this.chance() * 0.9);
      place = this.hasRoom(some.at) ? some : null;
    }

    if (!place) {
      this.waiting.push({ person, left: BREAK[0] + this.chance() * BREAK[1] });
      return;
    }

    const { at, next } = place;
    this.renew(person, way, at);
    person.away = false;
    person.floor = null;
    person.face = Math.atan2(spots[next][0] - at[0], at[1] - spots[next][1]);
    Object.assign(person.plan, { place: this.goalOf(way), phase: 'go' });
    person.plan.way = [at, ...spots.slice(next)];
    person.pace = person.step = person.speed;
  }

  hasRoom([x, z]) {
    return this.guests.every(
      (other) => !other.plan || Math.hypot(other.x - x, other.z - z) >= ROOM,
    );
  }

  /** Out of a door: that of their home at sunrise, that of the station at sunset. */
  setOut(person, way) {
    const from = this.goesToTrain ? way.home : this.station;
    const { face, floor, n, x, z } = from;
    const depth = this.goesToTrain ? 0.8 : IN_THE_HALL;
    this.renew(person, way, [x - n[0] * depth, z - n[1] * depth]);
    person.floor = floor;
    person.away = this.goesToTrain;
    person.face = face + Math.PI;
    Object.assign(person.plan, { place: from, phase: 'do', time: 0, stage: 'opens from inside' });
  }

  renew(person, way, [x, z]) {
    Object.assign(person, {
      x,
      z,
      bag: person.luggage,
      act: '',
      pose: '',
      struck: false,
      saw: false,
      notice: 0,
      sore: 0,
      pace: 0,
      step: 0,
    });
    this.traffic.errands.enlist(person);
    person.commute = way;
  }

  goalOf({ home }) {
    return this.goesToTrain ? this.station : home;
  }

  // ---------- what errands.js asks

  /** Where they go, whatever happened to them on the way. */
  next({ commute }) {
    return this.goalOf(commute);
  }

  /** The way from the door they came out of; null if they stand anywhere else. */
  knownWay({ commute, x, z }) {
    const [[startX, startZ]] = commute.spots;
    return Math.hypot(x - startX, z - startZ) < 1 ? commute.spots : null;
  }

  /** In at the door and gone. */
  retire(person) {
    const place = person.plan?.place;
    if (place?.user === person) {
      place.user = null;
    }

    person.plan = null;
    person.state = 'stay';
    person.act = person.bag = person.pose = '';
    person.sit = person.pace = person.step = 0;
    person.away = true;
    person.floor = 0;
    this.waiting.push({ person, left: BREAK[0] + this.chance() * BREAK[1] });
  }

  step(dt) {
    for (const entry of this.waiting) {
      entry.left -= dt;
    }

    const ready = this.waiting.filter(({ left }) => left <= 0);
    if (ready.length) {
      this.waiting = this.waiting.filter(({ left }) => left > 0);
      for (const { person } of ready) {
        const way = this.ways[Math.floor(this.chance() * this.ways.length)];
        if (this.hasRoom(way.spots[0])) {
          this.setOut(person, way);
        } else {
          this.waiting.push({ person, left: BREAK[0] });
        }
      }
    }
  }
}

const isAt = (place, [x, z]) => place.type === 'home' && place.x === x && place.z === z;

/** A place on a way, "part" of it from its start: { at, next }, the spot and the number of the one after it. */
function placeAlong(spots, part) {
  const lengths = spots.slice(1).map(([x, z], i) => Math.hypot(x - spots[i][0], z - spots[i][1]));
  let left = part * lengths.reduce((sum, length) => sum + length, 0);
  let i = 0;
  while (i < lengths.length - 1 && left > lengths[i]) {
    left -= lengths[i++];
  }

  const share = lengths[i] ? left / lengths[i] : 0;
  const [from, to] = [spots[i], spots[i + 1]];
  return { at: from.map((value, axis) => value + (to[axis] - value) * share), next: i + 1 };
}

export { Commuters };
