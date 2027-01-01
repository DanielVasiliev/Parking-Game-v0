// A day for everybody who walks about in the streets. It lasts five minutes and then begins again:
// out of their own front door, to a shop, the church, a bench or the fountain, and home again, once
// or twice. More than half of the time they are at home, where nobody sees them. Besides the people of the
// town's list there are neighbours, who are at home when a drive begins. How they walk, and what
// they do when they get there, is in errands.js and doing.js. No graphics here.
//
// person.round:
//   home        the place with their front door
//   outings     [{ at, stops }]: when they leave, in seconds from the start of their day, and the
//               places they go to
//   number      of the outing they are on, or came home from
//   stop        how many stops of it they have left behind
//   leaves      when the next outing begins, in seconds of the traffic's time

import { dice } from '../numbers.js';
import { newPerson } from './person.js';

const DAY = 300; // seconds
const NEIGHBOURS = { day: 50, night: 14 };
const SECOND_OUTING = [110, 80]; // seconds after the first: at least, and up to so much more
const SHORTEST_STAY = 8; // seconds at home
const HOMES_APART = 9; // metres
const NEAR_HOME = [7, 30]; // metres to where they go
const ONE_OUTING = 0.6; // the part of the people who go out only once a day
const FAR_FROM_HOME = [9, 90]; // if there is nothing near
const ONE_STOP = 0.7; // the part of the outings that go to one place only
const AT_HOME = 3; // metres from their door
const STROLL = 30; // metres between the stops of an outing, at most
const CHURCHGOERS = 8; // of the neighbours
const CHURCH_DOOR = 12; // metres from it to the first of their homes
const LOOKS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

// How much they like to go somewhere: in dry weather, and in rain or snow.
const WISHES = {
  shop: [3, 3],
  bench: [1.4, 0],
  seat: [1, 0],
  fountain: [1, 0.1],
  window: [0.5, 0.3],
};

class TownRounds {
  /** Call it before the first step, after everybody else is in town. */
  constructor(traffic, isNight) {
    this.traffic = traffic;
    this.errands = traffic.errands;
    this.chance = dice(50321);
    this.homes = []; // that are somebody's
    for (const person of traffic.people.filter(isOnFoot)) {
      this.giveRound(person, this.homeNear(person));
    }

    const count = isNight ? NEIGHBOURS.night : NEIGHBOURS.day;
    const church = !isNight && this.errands.places.find(({ type }) => type === 'church');
    for (let i = 0; i < count; i++) {
      const isDevout = church && i < CHURCHGOERS;
      const home = isDevout ? this.homeNear(church, CHURCH_DOOR) : this.anyHome();
      if (!home) {
        continue;
      }

      const person = this.newNeighbour(home, i);
      traffic.people.push(person);
      if (isDevout) {
        person.round.outings = [{ at: 0, stops: [church] }];
        person.round.leaves = (i * DAY) / CHURCHGOERS + this.chance() * 12;
      }
    }
  }

  // ---------- who lives where

  freeHomes() {
    return this.errands.places.filter(
      (place) =>
        place.type === 'home' &&
        !place.isShut &&
        this.homes.every(({ x, z }) => Math.hypot(x - place.x, z - place.z) > HOMES_APART),
    );
  }

  /** The nearest free home to a person or a place, but not closer than that. */
  homeNear(person, least = HOMES_APART) {
    const far = (place) => Math.hypot(place.x - person.x, place.z - person.z);
    const fits = (place) => far(place) > least && this.errands.isInQuarter(person, place);
    const [home] = this.freeHomes()
      .filter(fits)
      .sort((a, b) => far(a) - far(b));
    return home;
  }

  anyHome() {
    const homes = this.freeHomes();
    return homes[Math.floor(this.chance() * homes.length)];
  }

  newNeighbour(home, index) {
    const { face, floor, n, x, z } = home;
    const known = {
      look: LOOKS[index % LOOKS.length],
      state: 'walk',
      away: true,
      floor,
      x: x - n[0] * 0.8,
      z: z - n[1] * 0.8,
      face: face + Math.PI,
      phase: index,
      speed: 1.25 + this.chance() * 0.25,
      isNeighbour: true,
    };
    const person = newPerson(known, this.chance);
    this.errands.enlist(person);
    this.giveRound(person, home);
    Object.assign(person.plan, { phase: 'do', stage: 'inside', time: 0, place: home });
    person.round.leaves = this.chance() * DAY;
    return person;
  }

  // ---------- their day

  giveRound(person, home) {
    if (!home) {
      return; // they go on as they like, see errands.js
    }

    this.homes.push(home);
    person.luck = 1 + Math.floor(this.chance() * 2147483000); // dice of their own
    const outings = [{ at: 0, stops: this.stopsFrom(person, home, []) }];
    if (this.chance() > ONE_OUTING) {
      const at = SECOND_OUTING[0] + this.chance() * SECOND_OUTING[1];
      outings.push({ at, stops: this.stopsFrom(person, home, outings[0].stops) });
    }

    person.round = {
      home,
      outings,
      number: 0,
      stop: 0,
      leaves: outings[1]?.at ?? DAY,
    };
  }

  /** One or two places near their home where they have not been yet. */
  stopsFrom(person, home, known) {
    const isFar = (place, from, [least, most]) => {
      const distance = Math.hypot(place.x - from.x, place.z - from.z);
      return distance < least || distance > most;
    };

    const pick = (without, reaches) => {
      const list = this.errands.places.filter(
        (place) =>
          WISHES[place.type] &&
          !place.isShut &&
          this.errands.isInQuarter(person, place) &&
          without.every(({ type }) => type !== place.type) &&
          reaches.every(([from, reach]) => !isFar(place, from, reach)),
      );
      return this.pickByWish(list);
    };

    const first = pick(known, [[home, NEAR_HOME]]) ?? pick([], [[home, FAR_FROM_HOME]]);
    if (!first || this.chance() < ONE_STOP) {
      return first ? [first] : [];
    }

    const second = pick(
      [...known, first],
      [
        [home, NEAR_HOME],
        [first, [3, STROLL]],
      ],
    );
    return second ? [first, second] : [first];
  }

  /** First what kind of place, then which one, because there are many shops and few fountains. */
  pickByWish(places) {
    const byType = Object.entries(Object.groupBy(places, ({ type }) => type));
    const wishes = byType.map(([type]) => WISHES[type][this.errands.isWet ? 1 : 0]);
    let left = this.chance() * wishes.reduce((sum, wish) => sum + wish, 0);
    const found = byType.find((_, i) => (left -= wishes[i]) <= 0 && wishes[i]);
    return found?.[1][Math.floor(this.chance() * found[1].length)];
  }
}

const isOnFoot = ({ guest, officer, plan, postman, traveller, visitor }) =>
  plan && !guest && !officer && !postman && !traveller && !visitor;

/** Where somebody goes next: the next stop that is free, or home. */
function nextOnRound(errands, person) {
  const { round } = person;
  const { stops } = round.outings[round.number];
  while (round.stop < stops.length) {
    const place = stops[round.stop++];
    if (!place.user && !place.isShut && !place.obstacle?.gone && !place.obstacle?.moved) {
      return place;
    }
  }

  const isAtHome = Math.hypot(round.home.x - person.x, round.home.z - person.z) < AT_HOME;
  return isAtHome ? errands.chooseFreely(person) : round.home; // everything was taken
}

/** Somebody is behind a house door. Is it time to come out? If it is, the next outing begins. */
function isTimeToLeave(errands, { plan, round }) {
  if (plan.place !== round.home) {
    return plan.time > plan.lasts;
  }

  const { time } = errands.traffic;
  if (time < round.leaves || plan.time < SHORTEST_STAY) {
    return false;
  }

  do {
    beginNextOuting(round);
  } while (time > round.leaves); // whoever is very late leaves one out

  return true;
}

function beginNextOuting(round) {
  const { outings } = round;
  round.number = (round.number + 1) % outings.length;
  round.stop = 0;
  const next = outings[round.number + 1]?.at ?? DAY;
  round.leaves += next - outings[round.number].at;
}

export { NEIGHBOURS, TownRounds, isTimeToLeave, nextOnRound };
