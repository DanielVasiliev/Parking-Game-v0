// The trams that drive in the streets: one between the station and the market, with a stop halfway,
// and one through the whole town (town/tram-route.js). They are drivers (rider.js): a tram keeps its
// distance, stops for people and at the lights, and the others mind it. But it stays on its rails,
// nothing can push it, and instead of a horn it has a bell. At each of its stops
// the doors open, people get out at the front and in at the rear (people/travellers.js), it rings
// twice and drives on. It has dice of its own.
//
// Added to a rider, besides what a mail van has (mail-van.js):
//   travellers    everybody who ever takes it
//   readyFor      seconds it has been standing at the stop
//   restsFor      seconds since the doors began to shut; "ready" says that they have
//   switch        the piece of its track, { from, to }, where there is room for only one of the two
//   otherTram     the one that it has to wait for there

import { dice, ease } from '../numbers.js';
import { isAtDoor, letOutOfTram, newTraveller } from '../people/travellers.js';
import { TRAM } from '../town/tram-line.js';
import { isOutOfTown } from '../town/tram-route.js';
import { newRider } from './rider.js';

const LINE = 'tram';
const ROUTE = 'tram across town';
const LUCK = 71993;
const SPEED = 5.2; // m/s
const DRIVER = 10; // how they look
const ACROSS_TOWN = { luck: 88003, speed: 6.6, driver: 4 };
const LOOKS_OUT = 34; // metres
const KEPT_FREE = 8;
const COMING = 12;
const IN_ITS_WAY = 1;
const STOPS_BEFORE_SWITCH = 1.3; // metres that every driver keeps to what is ahead
const SPEC = {
  name: 'Tram',
  length: TRAM.halfLength * 2,
  width: TRAM.halfWidth * 2,
  mass: 16000,
  wheelbase: TRAM.toBogie * 2,
};
const LOOKS = [1, 6, 9, 3, 7, 2, 4, 8]; // of the people who take it
const BAGS = ['suitcase', '', 'bag', '', '', 'suitcase', '', 'bag'];
const MORE_LOOKS = [6, 1, 9, 3, 7, 2]; // the same for the tram across town
const MORE_BAGS = ['bag', '', '', 'suitcase', '', 'bag'];
const DOORS_TURN = 1.2; // seconds
const FIRST_OUT = 2.2; // seconds after it has stopped
const NEXT_OUT = 2.6;
const SHORTEST_STOP = 11;
const LONGEST_STOP = 30; // after that it only waits for whoever is on the steps
const BELL = 1.4; // seconds after the doors begin to shut
const OFF = 2.6;

/** A tram as one of the riders, at its first stop. "places" are the waiting places of each stop. */
function newTram(traffic, { driver, line, luck, places, speed, stops, track }) {
  traffic.lines[line].corners = []; // it has no turn signals
  const known = { line, type: LINE, at: track.at(stops[0].along), speed, luck };
  const rider = newRider(traffic, known, 0, SPEC);
  delete rider.obstacle.body; // like a wall: nothing pushes it away
  Object.assign(rider.obstacle, { isLater: true, driven: false });
  return Object.assign(rider, {
    driver,
    toAxle: TRAM.toBogie,
    onRails: true,
    stops: stops.map(({ along }, i) => ({ along, waiting: places[i] })),
    along: stops[0].along,
    served: 0,
    pace: 0,
    parked: true,
    ready: false,
    restsFor: 0,
    readyFor: 0,
  });
}

const placesAt = ({ waiting }) => waiting.map(([x, z, face]) => ({ type: 'tramstop', x, z, face }));

/** The tram of the loop. Two people wait at each stop, and the others are in it. */
function newLoopTram(traffic, { stops, track }) {
  const places = stops.map(placesAt);
  const known = { driver: DRIVER, line: LINE, luck: LUCK, speed: SPEED };
  const rider = newTram(traffic, { ...known, places, stops, track });
  rider.travellers = LOOKS.map((look, i) => {
    const luck = LUCK + 1 + i * 104729;
    const from = i % stops.length; // where they got in, or wait
    const goal = (from + 1) % stops.length;
    return newTraveller(rider, { look, from, goal, luck, bag: BAGS[i] }, dice(luck));
  });
  return rider;
}

/**
 * The tram across town, at its stop in the west, where four people wait. At the other stops people
 * wait at the same places as for the tram of the loop, "loopTram", which is one of the riders too.
 */
function newTownTram(traffic, { stops, switches, track }, loopTram) {
  const places = stops.map((stop) =>
    stop.waiting ? placesAt(stop) : loopTram.stops[stop.sharedStop].waiting,
  );
  const rider = newTram(traffic, { ...ACROSS_TOWN, line: ROUTE, places, stops, track });
  rider.travellers = MORE_LOOKS.map((look, i) => {
    const luck = ACROSS_TOWN.luck + 1 + i * 104729;
    const goal = 1 + (i % (stops.length - 1));
    return newTraveller(rider, { look, from: 0, goal, luck, bag: MORE_BAGS[i] }, dice(luck));
  });
  Object.assign(rider, { switch: switches.route, otherTram: loopTram });
  Object.assign(loopTram, { switch: switches.loop, otherTram: rider });
  // closer to what it is than in replays of older drives: nobody puts a bumper into its side
  rider.obstacle.isLong = loopTram.obstacle.isLong = true;
  return rider;
}

/**
 * How far it is to the switch where the two tracks meet, as long as the other tram has the right of
 * way there, otherwise far. The one of the loop goes first, unless the other is on the switch already.
 */
function gapAtSwitch({ along, lineName, obstacle, otherTram, switch: own }) {
  const left = own.from - along - obstacle.hz;
  const mustWait = lineName === ROUTE ? isOnSwitch(otherTram, COMING) : isOnSwitch(otherTram, 0);
  return left < 0 || !mustWait ? 99 : left + STOPS_BEFORE_SWITCH;
}

/**
 * How far somebody else can drive without getting in the way of a tram: its next metres of track are
 * kept free, also while it waits for something, as it can't go round anybody. Otherwise far. Whoever
 * is already in its way drives on.
 */
function gapToTrams(traffic, { along, line, obstacle }) {
  let gap = 99;
  for (const tram of traffic.trams) {
    const { x, z } = tram.obstacle;
    const isSameWay = Math.cos(tram.obstacle.a - obstacle.a) > 0.5;
    const isFar = Math.hypot(x - obstacle.x, z - obstacle.z) > LOOKS_OUT;
    if (tram.parked || tram.held || isFar) {
      continue;
    }

    const room = tram.obstacle.hx + obstacle.hx + 0.4;
    const spots = trackAhead(tram);
    if (isSameWay && touches(obstacle, spots, room)) {
      continue;
    }

    const isTaken = ([atX, atZ]) =>
      spots.some(([spotX, spotZ]) => Math.hypot(spotX - atX, spotZ - atZ) < room);
    for (let ahead = 0; ahead < Math.min(gap, 10); ahead += 0.5) {
      if (isTaken(line.at(along + obstacle.hz + ahead))) {
        gap = ahead < IN_ITS_WAY ? gap : ahead;
        break;
      }
    }
  }

  return gap;
}

/** Whether a vehicle, its ends included, is that close to one of these spots. */
function touches({ a, hz, x, z }, spots, room) {
  return [-0.7, 0, 0.7].some((part) => {
    const atX = x + Math.sin(a) * hz * part;
    const atZ = z - Math.cos(a) * hz * part;
    return spots.some(([spotX, spotZ]) => Math.hypot(spotX - atX, spotZ - atZ) < room);
  });
}

/** Places on the track that a tram will need next. */
function trackAhead({ along, line, obstacle, pace }) {
  const reach = Math.max(KEPT_FREE, pace * 3);
  const count = Math.ceil(reach / 1.5);
  return Array.from({ length: count + 1 }, (_, i) =>
    line.at(along + obstacle.hz + (reach * i) / count),
  );
}

/** Whether somebody stands in the way of a tram that waits for them. */
function isInWayOf(tram, { obstacle }) {
  const room = tram.obstacle.hx + obstacle.hz;
  return trackAhead(tram).some(([x, z]) => Math.hypot(x - obstacle.x, z - obstacle.z) < room);
}

/** Whether a tram is on its switch, or that many metres or fewer before it and on its way. */
const isOnSwitch = ({ along, obstacle, parked, switch: { from, to } }, before) =>
  !parked && along + obstacle.hz > from - before && along - obstacle.hz < to;

/** While it stands at a stop. True when it drives on. */
function waitAtTramStop(traffic, rider, dt) {
  const before = rider.readyFor;
  rider.readyFor += dt;
  if (!rider.ready) {
    const turn = (time) => Math.floor((time - FIRST_OUT) / NEXT_OUT);
    if (rider.readyFor > FIRST_OUT && turn(rider.readyFor) > turn(before)) {
      const next = rider.travellers.find(
        ({ goal, state }) => state === 'ride' && goal === rider.served,
      );
      if (next) {
        letOutOfTram(traffic, next);
      }
    }

    rider.ready = isEverybodyIn(rider);
    rider.restsFor = 0;
    return false;
  }

  const shutFor = rider.restsFor;
  rider.restsFor += dt;
  if (shutFor < BELL && rider.restsFor >= BELL) {
    ringBell(traffic, rider, 2);
  }

  if (rider.restsFor < OFF) {
    return false;
  }

  rider.parked = rider.ready = false;
  rider.obstacle.driven = true;
  return true;
}

function isEverybodyIn({ readyFor, served, travellers }) {
  const isGettingOut = travellers.some(({ goal, state }) => state === 'ride' && goal === served);
  if (readyFor < SHORTEST_STOP || isGettingOut || travellers.some(isAtDoor)) {
    return false;
  }

  const isOnTheWay = travellers.some(({ plan, state }) => state !== 'ride' && isBoarding(plan));
  return !isOnTheWay || readyFor > LONGEST_STOP;
}

const isBoarding = ({ place }) => place?.type === 'tram';

/** From 0 to 1. */
function doorsOpen({ parked, ready, readyFor, restsFor }) {
  if (!parked) {
    return 0;
  }

  return ready ? 1 - ease(restsFor / DOORS_TURN) : ease((readyFor - 0.6) / DOORS_TURN);
}

function ringBell({ events }, { along, line }, times) {
  const [x, z] = line.at(along + TRAM.toBogie);
  events.push({ type: 'trambell', x, z, times });
}

/** What the picture, the sounds and the map need to know, as for the other tram (tram.js). */
class LoopTram {
  constructor(rider) {
    this.rider = rider;
    this.isBacking = false;
  }

  /** Whether it is where somebody could see it. */
  get isInTown() {
    return this.rider.lineName !== ROUTE || !isOutOfTown(this.rider.along);
  }

  get pose() {
    const { along, line, obstacle } = this.rider;
    return {
      x: obstacle.x,
      z: obstacle.z,
      heading: obstacle.a,
      front: line.at(along + TRAM.toBogie),
      rear: line.at(along - TRAM.toBogie),
    };
  }

  get speed() {
    return this.rider.pace;
  }

  get doorsOpen() {
    return doorsOpen(this.rider);
  }

  /** For the sound: where it is, how fast it goes and whether its motors pull. */
  heard() {
    if (!this.isInTown) {
      return null;
    }

    const { obstacle, pace, rolled, wanted = 0 } = this.rider;
    return {
      x: obstacle.x,
      z: obstacle.z,
      speed: pace,
      isPulling: wanted > pace + 0.05,
      travelled: rolled,
    };
  }
}

const TRAVELLERS = LOOKS.length + MORE_LOOKS.length;

export {
  LINE,
  LoopTram,
  ROUTE,
  TRAVELLERS,
  gapAtSwitch,
  gapToTrams,
  isInWayOf,
  newLoopTram,
  newTownTram,
  waitAtTramStop,
};
