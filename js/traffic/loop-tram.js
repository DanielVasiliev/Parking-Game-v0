// The tram between the station and the market, with a stop halfway. It is one of the drivers (rider.js): it keeps its
// distance, stops for people and at the lights, and the others mind it. But it stays on its rails,
// nothing can push it, and instead of a horn it has a bell. At each of its stops (town/tram-loop.js)
// the doors open, people get out at the front and in at the rear (people/travellers.js), it rings
// twice and drives on. It has dice of its own.
//
// Added to a rider, besides what a mail van has (mail-van.js):
//   travellers    everybody who ever takes it
//   readyFor      seconds it has been standing at the stop
//   restsFor      seconds since the doors began to shut; "ready" says that they have

import { dice, ease } from '../numbers.js';
import { isAtDoor, letOutOfTram, newTraveller } from '../people/travellers.js';
import { TRAM } from '../town/tram-line.js';
import { newRider } from './rider.js';

const LINE = 'tram';
const LUCK = 71993;
const SPEED = 5.2; // m/s
const DRIVER = 10; // how they look
const SPEC = {
  name: 'Tram',
  length: TRAM.halfLength * 2,
  width: TRAM.halfWidth * 2,
  mass: 16000,
  wheelbase: TRAM.toBogie * 2,
};
const LOOKS = [1, 6, 9, 3, 7, 2, 4, 8]; // of the people who take it
const BAGS = ['suitcase', '', 'bag', '', '', 'suitcase', '', 'bag'];
const DOORS_TURN = 1.2; // seconds
const FIRST_OUT = 2.2; // seconds after it has stopped
const NEXT_OUT = 2.6;
const SHORTEST_STOP = 11;
const LONGEST_STOP = 30; // after that it only waits for whoever is on the steps
const BELL = 1.4; // seconds after the doors begin to shut
const OFF = 2.6;

/** The tram as one of the riders, at its first stop. Two people wait at each stop, and the others are in it. */
function newLoopTram(traffic, { stops, track }) {
  traffic.lines[LINE].corners = []; // it has no turn signals
  const known = { line: LINE, type: LINE, at: track.at(stops[0].along), speed: SPEED, luck: LUCK };
  const rider = newRider(traffic, known, 0, SPEC);
  delete rider.obstacle.body; // like a wall: nothing pushes it away
  Object.assign(rider.obstacle, { isLater: true, driven: false });
  Object.assign(rider, {
    driver: DRIVER,
    toAxle: TRAM.toBogie,
    onRails: true,
    stops: stops.map(({ along, waiting }) => ({
      along,
      waiting: waiting.map(([x, z, face]) => ({ type: 'tramstop', x, z, face })),
    })),
    along: stops[0].along,
    served: 0,
    pace: 0,
    parked: true,
    ready: false,
    restsFor: 0,
    readyFor: 0,
  });
  rider.travellers = LOOKS.map((look, i) => {
    const luck = LUCK + 1 + i * 104729;
    const from = i % stops.length; // where they got in, or wait
    const goal = (from + 1) % stops.length;
    return newTraveller(rider, { look, from, goal, luck, bag: BAGS[i] }, dice(luck));
  });
  return rider;
}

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
    this.isInTown = true;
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

const TRAVELLERS = LOOKS.length;

export { LINE, LoopTram, TRAVELLERS, newLoopTram, waitAtTramStop };
