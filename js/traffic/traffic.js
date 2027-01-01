// Everybody else in town: drivers (rider.js), people on foot (reactions.js, errands.js), the parking
// officer, the rally, the toasts and the little railway. This file sets them up, runs the traffic
// lights and takes all of them through each step of time.
//
// What the game reads:
//   riders, people    see rider.js and person.js
//   events            what happened since the last look, mostly to be heard: { type, x, z, ... }
//   struck            how many people the player has hit
//   scared            the people who took fright at the player's car
//
// In an online match "rival" is the other player's car. Everybody then minds whichever of the two
// cars is nearer.

import { dice } from '../numbers.js';
import { Commuters } from '../people/commuters.js';
import { watchForCrashes } from '../people/disbelief.js';
import { Errands } from '../people/errands.js';
import { HouseVisits } from '../people/house-visits.js';
import { newPerson } from '../people/person.js';
import { placeTravellers } from '../people/travellers.js';
import { placeOnLine, Rally } from '../people/rally.js';
import { stepPeople } from '../people/reactions.js';
import { startRoutine } from '../people/routine.js';
import { TownRounds } from '../people/town-rounds.js';
import { makeParties, stepParties } from '../people/toasts.js';
import {
  listBarredWindows,
  listWindowsBeforeBarbers,
  listWindowsBeforeNewShops,
} from '../town/barred-windows.js';
import { makeRoomBeside } from './beside-track.js';
import { findPlace, followLine } from './detour.js';
import { hearPlayersHorn, sendWhatIsDue } from './horns.js';
import { Line } from './line.js';
import { LINE as TRAM_LINE, LoopTram, ROUTE, newLoopTram, newTownTram } from './loop-tram.js';
import { newMailVan } from './mail-van.js';
import { newOfficer } from './officer.js';
import { Railway } from './railway.js';
import { RushHour } from './rush-hour.js';
import { Tram } from './tram.js';
import { newVisitorCar } from './visitor-car.js';
import { startIndoors } from '../people/visitor.js';
import { LOOK_EVERY, newRider, stepRider, twoWheelObstacle } from './rider.js';
import { gapAhead } from './surroundings.js';
import { lightsAt } from './town-lights.js';

const MORE_CARS_LUCK = 52009; // the dice of the first of them, the next one adds to it
// With the lines beside the tracks it would meet a car that turns left, nose to nose, early in every
// drive and right ahead of the delivery van: [whose line, metres].
const STARTS_FARTHER_BACK = ['visit-bridge', 10];
const YELLOW = 3; // seconds that yellow shows beside green
const YELLOW_BEFORE = 8; // metres before the player is through the crossing for the first time

class Traffic {
  /**
   * "keepsAside" is false only for replays of drives from before people on foot kept to the sides of
   * the streets.
   */
  constructor(city, cars, random = Math.random, { keepsAside = true } = {}) {
    const plan = city.def.traffic;
    this.city = city;
    this.specs = cars;
    this.keepsAside = keepsAside;
    this.random = random; // for drivers and reactions
    this.chance = dice(4711); // for errands and small things that don't change the traffic
    this.localChance = dice(60623); // for the people of the shacks
    this.dismayChance = dice(90121); // for people who see a crash
    this.areCrashesMinded = true; // false only for replays of drives from before people did
    this.barredWindows = listBarredWindows(city);
    this.canHangOn = true; // to those windows; false only for replays of drives from before that
    this.time = 0;
    this.steps = 0;
    this.struck = 0;
    this.scared = new Set();
    this.player = null;
    this.rival = null; // see driving/rival-car.js
    this.events = [];
    this.later = []; // what will be said or honked, see horns.js
    this.ownLight = 'red'; // what the lights show the player: red, green, or yellow beside green
    this.crossLight = 'green'; // and the main street
    this.townLights = []; // the same for each of the other crossings: { own, cross }

    this.lines = {};
    this.lights = {};
    for (const name in plan.lines) {
      this.addLine(name, plan.lines[name], plan.lights[name]);
    }

    this.crossings = city.def.crossings || [];
    this.switchTownLights();

    this.riders = [];
    plan.riders.forEach((known, i) => this.addRider(newRider(this, known, i, cars[known.type])));
    const { officer, station } = city.def;
    if (officer) {
      this.addRider(newOfficer(this, officer, twoWheelObstacle(officer.type)));
    }

    this.people = plan.people.map((known, i) => this.newWalker(known, i));
    this.parties = makeParties(this.people, city);
    this.errands = new Errands(this);
    this.sendOnErrands();
    this.addLocals(plan.locals || []);
    if (city.doors) {
      this.houseVisits = new HouseVisits(this);
    }

    if (plan.rally) {
      this.rally = new Rally(this, plan.rally);
    }

    if (station) {
      this.railway = new Railway(this, station);
    }

    if (city.def.tramLine) {
      this.tram = new Tram(this, city.def.tramLine);
    }

    this.addWorkers(plan.workers || []);
  }

  // ---------- setting up

  /** A way through the town, and the lights on it. */
  addLine(name, points, lights = []) {
    const line = Object.assign(new Line(points), { meets: this.city.def.traffic.meets });
    this.lines[name] = line;
    if (lights.length) {
      this.lights[name] = lights.map((light) => ({
        place: light.place ?? line.nearest(light.at),
        isOwn: !!light.own,
        across: light.across, // these three only at the other crossings
        crossing: light.crossing,
        isMain: light.isMain,
      }));
    }
  }

  /**
   * For a drive at night. Call it before the first step. The masons are gone in every drive at night;
   * "areShopsShut" is false only for replays of drives from before the shops shut.
   */
  startNight(areShopsShut) {
    this.people = this.people.filter(({ day, sells }) => !day && !(sells && areShopsShut));
    if (areShopsShut) {
      this.errands.shutShops();
    }
  }

  /**
   * For replays of drives from before the barbers moved in: people may have held on to the bars of a
   * window that is a shop now. Call it before the first step.
   */
  leaveOutBarbers() {
    this.barredWindows = listWindowsBeforeBarbers(this.city);
  }

  /** The same for drives from before the many small shops. */
  leaveOutNewShops() {
    this.barredWindows = listWindowsBeforeNewShops(this.city);
  }

  /**
   * For replays of drives from before the other crossings had lights: nobody stops there, and the
   * posts are gone. Call it before the first step.
   */
  leaveOutTownLights() {
    const { lights } = this;
    this.crossings = [];
    this.townLights = [];
    for (const name in lights) {
      lights[name] = lights[name].filter(({ crossing }) => !crossing);
      if (!lights[name].length) {
        delete lights[name];
      }
    }

    const { obstacles } = this.city;
    obstacles.splice(0, obstacles.length, ...obstacles.filter(({ crossing }) => !crossing));
  }

  /**
   * With these there is a car in every street. They come after everybody else and have dice of their
   * own. Call it before the first step, and not for replays of drives from before there were any.
   */
  addMoreCars() {
    this.canTryOtherWays = true; // in a jam, see detour.js
    const count = this.riders.length;
    this.city.def.traffic.moreCars.forEach((known, i) => {
      const luck = MORE_CARS_LUCK + i * 7919;
      this.addRider(newRider(this, { ...known, luck }, count + i, this.specs[known.type]));
    });
  }

  /**
   * The mail vans and their postmen come after everybody else and have dice of their own. Call it
   * before the first step. Not at night, and not for replays of drives from before there were any.
   */
  addMail() {
    this.city.def.mailRounds.forEach((round, i) => {
      const { lights, line, name } = round;
      this.addLine(name, line, lights);
      const rider = newMailVan(this, round, i);
      this.addRider(rider);
      this.errands.places.push(...rider.stops.map(({ place }) => place));
      this.errands.enlist(rider.postman);
      rider.postman.state = 'ride';
    });
  }

  /**
   * The cars that come and go, and who drives them. They come after everybody else and have dice of
   * their own. Call it before the first step, and not for replays of drives from before there were any.
   */
  addVisitors() {
    this.city.def.visits.forEach((visit, i) => {
      this.addLine(visit.name, visit.line, visit.lights);
      const rider = newVisitorCar(this, visit, i, this.specs[visit.type]);
      const { visitor } = rider;
      this.addRider(rider);
      this.errands.enlist(visitor);
      visitor.state = 'ride';
      if (rider.parked && !startIndoors(this, visitor, visit.wait)) {
        rider.ready = true; // there are no houses to come out of
      }
    });
  }

  /**
   * The tram between the station and the market, and the people who take it. They come after
   * everybody else and have dice of their own. Call it before the first step. Not for replays of
   * drives from before there was one; "stopsHalfway" is false for those from before it did.
   */
  addLoopTram(stopsHalfway = true) {
    const { tramLoop } = this.city.def;
    if (!tramLoop) {
      return;
    }

    this.addLine(TRAM_LINE, tramLoop.track.points, tramLoop.lights);
    const stops = tramLoop.stops.filter(({ isLater }) => stopsHalfway || !isLater);
    const rider = newLoopTram(this, { ...tramLoop, stops });
    this.addRider(rider);
    this.errands.places.push(...rider.stops.flatMap(({ waiting }) => waiting));
    placeTravellers(this, rider);
    this.loopTram = new LoopTram(rider);
  }

  /**
   * The tram through the whole town in place of the one that only came to the road works, and the
   * people who take it. All others keep further to the side of the main street, so that it fits
   * between them. Call it after everybody else who drives was added and before the first step. Not for
   * replays of drives from before there was one.
   */
  addTownTram() {
    const { tramLink, tramRoute } = this.city.def;
    if (!tramRoute || !this.loopTram) {
      return;
    }

    makeRoomBeside(this, tramLink.track);
    const [name, metres] = STARTS_FARTHER_BACK;
    this.riders.find(({ line }) => line === this.lines[name]).along -= metres;
    this.riders.forEach(followLine);
    this.addLine(ROUTE, tramRoute.track.points, tramRoute.lights);
    const rider = newTownTram(this, tramRoute, this.loopTram.rider);
    this.addRider(rider);
    this.errands.places.push(...rider.stops[0].waiting);
    placeTravellers(this, rider);
    this.tram = new LoopTram(rider);
    this.trams = [rider, this.loopTram.rider]; // from here on the others look out for them
  }

  /**
   * Those who take the train to work and back. "time" is sunrise or sunset. Call it before the first
   * step. Not in a match, and not for replays of drives from before there were any.
   */
  addCommuters(time) {
    const former = new Set([...this.railway.passengers, this.railway.guard]);
    this.people = this.people.filter((person) => !former.has(person));
    this.railway = new RushHour(this, this.city.def.station, time);
    this.commuters = new Commuters(this, time);
  }

  /**
   * From here on, everybody who walks about has a home and a day of five minutes, and there are
   * neighbours. Call it before the first step, after startNight. Not in a match, and not for replays
   * of drives from before that.
   */
  addRounds(isNight) {
    this.rounds = new TownRounds(this, isNight);
  }

  addRider(rider) {
    followLine(rider);
    this.city.obstacles.push(rider.obstacle);
    this.riders.push(rider);
  }

  /** Somebody from the town's list. Those with a path walk along it, the others stay. */
  newWalker(known, index) {
    const { city, random } = this;
    const { day, deck, path } = known; // "day": they are gone at night
    const speed = known.speed || (day ? 1.3 : 1.25 + random() * 0.25);
    const person = {
      look: index,
      ...known,
      line: path && new Line(path),
      along: 0,
      x: path ? path[0][0] : known.x,
      z: path ? path[0][1] : known.z,
      face: known.face || 0,
      direction: 1,
      pace: 0,
      phase: index,
      speed,
      state: path ? (known.when ? 'wait' : 'walk') : 'stay',
      rest: 0,
    };
    if (deck) {
      person.floor = city.ground(known.x, known.z) + deck; // up on a scaffold
    }

    return newPerson(person, day ? () => 0.5 : random);
  }

  /** From here on, those who walk have places to go to. Some first finish the path they are on. */
  sendOnErrands() {
    const { errands, random } = this;
    for (const person of this.people) {
      const { line } = person;
      if (!line) {
        continue;
      }

      const isOnTheWay = person.state === 'walk' && !person.once;
      if (isOnTheWay) {
        person.along = random() * line.len;
        placeOnLine(person);
        errands.enlist(person, null);
      } else {
        faceAlong(person, line.points);
        errands.enlist(person, line.points);
        person.plan.scripted = true;
      }

      person.line = null;
    }

    for (const rider of this.riders) {
      if (rider.duty) {
        errands.enlist(rider.person);
      }
    }
  }

  /**
   * The people of the shacks come last and have their own dice, so nobody else in town does
   * anything different because of them.
   */
  addLocals(locals) {
    const { errands, localChance, people } = this;
    locals.forEach((known, i) => {
      const { path } = known;
      const speed = 1.2 + localChance() * 0.2;
      const person = newPerson(
        {
          ...known,
          local: true,
          line: null,
          along: 0,
          x: path ? path[0][0] : known.x,
          z: path ? path[0][1] : known.z,
          face: known.face || 0,
          direction: 1,
          pace: 0,
          phase: i,
          speed,
          state: path ? 'walk' : 'stay',
          rest: 0,
        },
        known.day ? () => 0.5 : localChance,
      );
      people.push(person);
      if (path) {
        errands.enlist(person, path);
        person.plan.scripted = true;
        faceAlong(person, path);
      }
    });
  }

  /** Those who work at one place all day. They come last and with their own dice, too. */
  addWorkers(workers) {
    const chance = dice(38183);
    this.workers = workers.map((known, i) => {
      const { around, stops, ...others } = known;
      const [{ act, face, x, z }] = stops;
      const routine = startRoutine({ around, stops });
      const place = { x, z, face, act, state: 'stay', phase: i, line: null };
      return newPerson({ ...others, ...place, routine }, chance);
    });
    this.people.push(...this.workers);
  }

  /** For replays of drives from before they were there. Call it before the first step. */
  leaveOutWorkers() {
    this.people = this.people.filter(({ routine }) => !routine);
    this.workers = [];
  }

  /**
   * An online match: "rival" is the other player's car. From now on everybody has dice of their
   * own, so that one person who does something else on one phone changes nobody else.
   */
  startMatch(rival) {
    this.rival = rival;
    const everybody = [
      ...this.people,
      ...this.riders,
      ...this.riders.flatMap(
        ({ person, postman, travellers, visitor }) => travellers ?? person ?? postman ?? visitor,
      ),
    ];
    for (const somebody of everybody) {
      if (somebody && !somebody.rail) {
        somebody.luck = 1 + Math.floor(this.random() * 2147483645);
      }
    }
  }

  /** The dice that decide for a person or rider: their own in a match, otherwise "shared". */
  diceFor(somebody, shared = this.random) {
    if (!somebody.luck) {
      return shared;
    }

    return () => {
      somebody.luck = (somebody.luck * 16807) % 2147483647;
      return somebody.luck / 2147483647;
    };
  }

  // ---------- each step

  /** "run" is the player's drive: whether the light is green yet, and since when, see drive.js. */
  step(dt, player, run) {
    this.someonePlans = false;
    this.time += dt;
    this.player = player;
    this.switchLights(player, run);
    this.switchTownLights();
    const looks = this.steps++ % LOOK_EVERY === 0;
    for (const rider of this.riders) {
      stepRider(this, rider, dt, this.carNear(rider.obstacle), run, looks);
    }

    this.commuters?.step(dt);
    this.errands.tick(player);
    stepParties(this, dt);
    this.rally?.step(dt);
    this.railway?.step(dt, this.rival ? this.carNear(this.city.def.station) : player);
    if (this.tram?.step) {
      // in replays of older drives, see tram.js; the one of today is one of the riders
      this.tram.step(dt, this.rival ? this.carNear(this.tram.place) : player);
    }

    if (!this.rival) {
      // Who comes out of which door depends on where the player looks, so in a match it would be
      // somebody else on each phone.
      this.houseVisits?.step(dt, player);
    }

    watchForCrashes(this, player);
    stepPeople(this, dt, run);
    sendWhatIsDue(this);
  }

  /** The player's car, or the other player's if that is nearer to a place { x, z }. */
  carNear({ x, z }) {
    const { player, rival } = this;
    if (!rival) {
      return player;
    }

    const distance = ({ position }) => Math.hypot(position[0] - x, position[2] - z);
    return distance(rival) < distance(player) ? rival : player;
  }

  isPlayersCar(who) {
    return !!who && (who === this.player || who === this.rival);
  }

  /**
   * Once the player is through the crossing, or has dawdled, the crossing street and the player's
   * street take turns: 21 seconds for both. In a match only the clock counts, which is the same on both phones.
   */
  switchLights(player, run) {
    const isThrough = run.time > 14 || (!this.rival && player.position[2] < this.city.def.through);
    if (run.go && this.takeTurnsSince === undefined && isThrough) {
      this.takeTurnsSince = run.time;
    }

    const time = this.takeTurnsSince === undefined ? -1 : (run.time - this.takeTurnsSince) % 21;
    this.crossGreen = run.go ? time > 1.5 && time < 10.5 : run.wait < run.green - 1.7;
    this.ownGreen = run.go && (time < 0 || time > 12.5);
    this.showYellow(time, player, run);
  }

  /**
   * As in Italy at that time, yellow comes on beside green, to say that red is next. It is only
   * shown: nobody in town minds it, so that old replays and scores still fit.
   */
  showYellow(time, player, run) {
    const isLeaving =
      run.time > 14 - YELLOW ||
      (!this.rival && player.position[2] < this.city.def.through + YELLOW_BEFORE);
    const isOwnEnding = time < 0 ? isLeaving : time > 21 - YELLOW;
    const isCrossEnding = run.go ? time > 10.5 - YELLOW : run.wait > run.green - 1.7 - YELLOW;
    this.ownLight = this.ownGreen ? (isOwnEnding ? 'yellow' : 'green') : 'red';
    this.crossLight = this.crossGreen ? (isCrossEnding ? 'yellow' : 'green') : 'red';
  }

  switchTownLights() {
    this.townLights = this.crossings.map((crossing) => lightsAt(crossing, this.time));
  }

  /** What every light shows, the crossing at the start first: a list of { own, cross }. */
  get allLights() {
    return [{ own: this.ownLight, cross: this.crossLight }, ...this.townLights];
  }

  // ---------- for the riders

  /** Whether the next light of a rider is green. */
  isGreen(rider) {
    if (rider.lightCrossing) {
      const lights = this.townLights[rider.lightCrossing - 1];
      return lights?.[rider.lightIsMain ? 'cross' : 'own'] !== 'red';
    }

    return rider.lightIsOwn ? this.ownGreen : this.crossGreen;
  }

  /** Sets rider.lightAt, where the next light on its way stands, or 0, and which one that is. */
  findNextLight(rider) {
    const lights = this.lights[rider.lineName];
    if (!lights) {
      rider.lightAt = 0;
      return;
    }

    const { along, line, obstacle } = rider;
    const { hz } = obstacle;
    let nearest = 1e9;
    for (const light of lights) {
      // A light counts until the front of the car is one metre past it.
      const left = ((((light.place - along - hz + 1) % line.len) + line.len) % line.len) - 1;
      if (left < nearest) {
        nearest = left;
        rider.lightAt = along + hz + left;
        rider.lightIsOwn = light.isOwn;
        rider.lightCrossing = light.crossing;
        rider.lightIsMain = light.isMain;
        rider.lightAcross = light.across;
      }
    }
  }

  /** Round and round: a closed line has no end, others hand over to the next one. */
  continueLine(rider) {
    const { line, obstacle } = rider;
    if (line.closed) {
      if (rider.along >= line.len) {
        rider.along -= line.len;
        rider.lightAt -= line.len;
      }
    } else if (rider.then && rider.along > line.len - obstacle.hz) {
      const spot = line.at(rider.along);
      rider.lineName = rider.then;
      rider.line = this.lines[rider.then];
      rider.then = null;
      rider.along = rider.line.nearest(spot);
      rider.along -= 0.5;
      findPlace(rider, 1);
      rider.drift = null;
    }
  }

  /** Free distance along a line from a place on it, and what ends it, see surroundings.js. */
  gapAhead(...where) {
    return gapAhead(this, ...where);
  }

  // ---------- sounds

  /** Somebody at a spot says something, "wait" seconds from now. "look" decides whose voice. */
  yell(at, look, mood, wait = 0) {
    this.later.push({ time: this.time + wait, at, look, mood });
  }

  /** The player's horn, once for every second it is held. */
  honk(player) {
    hearPlayersHorn(this, player);
  }

  /** Something banged at a spot: whoever stands close and is on their feet may gasp. */
  gasp(x, z, speed) {
    if (speed < 1.2 || this.time < (this.quietUntil || 0)) {
      return;
    }

    const distance = (person) => Math.hypot(person.x - x, person.z - z);
    const [nearest] = this.people
      .filter((person) => !person.doll && distance(person) < 15)
      .sort((a, b) => distance(a) - distance(b));
    if (nearest && this.chance() < 0.75) {
      this.quietUntil = this.time + 5;
      this.yell(nearest, nearest.look, 'shock', 0.3 + this.chance() * 0.35);
    }
  }
}

function faceAlong(person, path) {
  const [x, z] = path[1];
  person.face = Math.atan2(x - person.x, person.z - z);
}

export { Traffic };
