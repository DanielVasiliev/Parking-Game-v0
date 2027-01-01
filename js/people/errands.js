// Where people on foot are going. Everybody has errands: buy something and take it home, look into a
// window, sit down at the café or on a bench, drink at the fountain, stop for a chat. This file
// chooses and plans, walking.js takes them there, and doing.js is what happens at the place. No
// graphics here.
//
// person.plan:
//   phase         think (what next?), plan (waits for the way to be found), go, do, chat, and for
//                 the officer mount and dismount
//   time          seconds in the phase, or left of it when thinking and chatting
//   place         where they are going or what they are doing, see places.js
//   way, next     the spots on the way there, and which one comes next
//   recent        the last places, the newest first; "lastType" is what they did last
//   homeArea      [x, z]; they don't go too far from there
//   scripted      they are still on the path from the town's data
//   stage, lasts, from, spot, ownPace   what they are doing at the place, see doing.js
//   hold          waits at a door until the player can see it, see house-visits.js
//   the rest      see walking.js

import { clamp } from '../numbers.js';
import { isOpenAtNight } from '../town/opening-hours.js';
import { chat, doErrand, swingLeg } from './doing.js';
import { stride } from './gait.js';
import { makePlaces } from './places.js';
import { choosePostmansPlace, hasStraightWay } from './postman.js';
import { nextOnRound } from './town-rounds.js';
import { chooseTravellersPlace } from './travellers.js';
import { chooseVisitorsPlace } from './visitor.js';
import { followWay } from './walking.js';
import { WalkingMap } from './walking-map.js';

// By town, because drawing one takes a while. Old replays need a map of their own.
const maps = new WeakMap();
const mapsOfOldReplays = new WeakMap();

const REST = 2; // seconds until they try again
const POOR_QUARTER_Z = 225; // it begins here and goes on to the south

class Errands {
  constructor(traffic) {
    const { city } = traffic;
    this.traffic = traffic;
    this.city = city;
    this.keepsAside = traffic.keepsAside;
    const known = this.keepsAside ? maps : mapsOfOldReplays;
    if (!known.has(city.def)) {
      known.set(city.def, new WalkingMap(city, traffic.lines, this.keepsAside));
    }

    this.map = known.get(city.def);
    this.map.forgetCircles();
    this.places = makePlaces(city, this.map);
    this.isWet = city.weather === 'Rain' || city.weather === 'Snow';
    this.queue = []; // who waits for their way to be found
    this.searching = null; // { person, plan, search } whose way is being looked for
    this.player = null;
  }

  /** At night nobody goes into a shop that has shut, not even through the house door that some use. */
  shutShops() {
    for (const place of this.places) {
      const isOldHouseDoor = place.type === 'home' && !!place.door.isShop;
      place.isShut = isOldHouseDoor || (place.type === 'shop' && !isOpenAtNight(place.kind));
    }
  }

  /** The dice that decide for somebody. */
  diceOf(person) {
    if (person.guest) {
      return person.guest.chance;
    }

    const { traffic } = this;
    return traffic.diceFor(person, person.local ? traffic.localChance : traffic.chance);
  }

  /** Gives somebody a life. "way" is one they are already on, or null. */
  enlist(person, way = null) {
    const chance = this.diceOf(person);
    person.plan = {
      phase: way ? 'go' : 'think',
      time: chance() * 2,
      way,
      next: 1,
      recent: [],
      place: null,
      homeArea: [person.x, person.z],
      sinceMet: 9,
      sidestep: 0,
      untilSense: chance() * 0.05,
      stuck: 0,
    };
    person.state = person.state === 'wait' ? 'wait' : 'walk';
    person.turnRate = 0;
    person.step = 0;
  }

  // ---------- what next?

  /** A place that fits what they did last, is free, and not at the other end of town. */
  choose(person) {
    if (person.guest) {
      return person.guest.next(person);
    }

    if (person.round) {
      return nextOnRound(this, person);
    }

    if (person.officer) {
      return this.chooseForOfficer(person);
    }

    if (person.postman) {
      return choosePostmansPlace(person);
    }

    if (person.visitor) {
      return chooseVisitorsPlace(person);
    }

    if (person.traveller) {
      return chooseTravellersPlace(this, person);
    }

    return this.chooseFreely(person);
  }

  /** By chance, whatever appeals to them most. */
  chooseFreely(person) {
    const list = [];
    let sum = 0;
    for (const place of this.places) {
      const weight = this.canGoTo(person, place) ? this.appeal(person, place) : 0;
      if (weight > 0) {
        sum += weight;
        list.push({ place, upTo: sum });
      }
    }

    if (!list.length) {
      return null;
    }

    const pick = this.diceOf(person)() * sum;
    return list.find(({ upTo }) => upTo >= pick).place;
  }

  /** Whether a place is in the part of the town where somebody lives. */
  isInQuarter({ local }, place) {
    return local ? place.z >= POOR_QUARTER_Z : !place.local;
  }

  canGoTo(person, place) {
    const { plan } = person;
    const wouldRepeat = plan.lastType === place.type && place.type !== 'shop';
    return (
      this.isInQuarter(person, place) &&
      !place.user &&
      !place.isShut &&
      !plan.recent.includes(place) &&
      !place.obstacle?.gone &&
      !place.obstacle?.moved &&
      !wouldRepeat
    );
  }

  appeal(person, place) {
    const distance = Math.hypot(place.x - person.x, place.z - person.z);
    if (distance < 9 || distance > 95) {
      return 0;
    }

    const [homeX, homeZ] = person.plan.homeArea;
    const fromHome = Math.hypot(place.x - homeX, place.z - homeZ);
    const nearness = Math.exp(-distance / 45 - Math.max(0, fromHome - 45) / 25);
    const perPlace = { home: 12, seat: 5 }[place.type] || 4; // there are many doors, few fountains
    return (this.wish(person, place.type) * nearness) / perPlace;
  }

  wish({ bag }, type) {
    const { isWet } = this;
    switch (type) {
      case 'shop':
        return bag ? 0.25 : 2.2;
      case 'window':
        return 0.45;
      case 'seat':
        return isWet ? 0 : 0.5;
      case 'bench':
        return isWet ? 0 : bag ? 0.8 : 0.45;
      case 'fountain':
        return isWet ? 0.1 : 0.5;
      case 'home':
        return bag ? 6 : 0.5;
      default:
        return 0; // the places of the officer, the postmen, the travellers and the visitors
    }
  }

  /** First a ticket for each car, then up and down the beat, then on to the next stop. */
  chooseForOfficer(person) {
    const { plan, ride } = person;
    if (this.isTimeToRide(person)) {
      const scooter = ride.obstacle;
      return {
        type: 'ride',
        x: scooter.x + Math.cos(scooter.a) * 0.74,
        z: scooter.z + Math.sin(scooter.a) * 0.74,
        face: scooter.a,
      };
    }

    if (ride.gone) {
      person.stop = 1; // no scooter any more: on foot, then
    }

    const here = this.places.filter((place) => place.stop === person.stop);
    const toTicket = here.find(
      ({ done, obstacle, type }) =>
        type === 'ticket' && !done && !obstacle.gone && !obstacle.moved && !obstacle.body?.awake,
    );
    if (toTicket) {
      return toTicket;
    }

    const justSeen = plan.recent.slice(0, 2);
    const beat = here.filter((place) => place.type === 'beat' && !justSeen.includes(place));
    return beat[Math.floor(this.diceOf(person)() * beat.length)];
  }

  /** The officer moves on once a ticket is given and the player is close enough to see it. */
  isTimeToRide(person) {
    const player = this.player && this.traffic.carNear(person);
    if (person.stop !== 0 || person.ride.gone || !player) {
      return false;
    }

    const apart = Math.hypot(player.position[0] - person.x, player.position[2] - person.z);
    return (
      apart < this.city.def.officer.near &&
      this.places.some((place) => place.type === 'ticket' && place.stop === 0 && place.done)
    );
  }

  /** Forgets the plan. After "rest" seconds they choose something new. */
  think(person, rest = 0) {
    const { plan } = person;
    if (plan.place) {
      plan.place.user = null;
    }

    plan.phase = 'think';
    plan.way = null;
    plan.place = null;
    plan.time = rest;
    person.act = '';
  }

  /** Done here. */
  finish(person, rest = 0.3) {
    const { plan } = person;
    plan.recent = [plan.place, ...plan.recent].slice(0, 5);
    plan.lastType = plan.place.type;
    plan.ownPace = 0;
    this.think(person, rest);
  }

  /** Can't get there. */
  giveUp(person) {
    const { plan } = person;
    plan.recent = [plan.place, ...plan.recent].slice(0, 6);
    this.think(person, person.round ? REST : 0);
  }

  /** Looks for a new way to the same place, or for something else to do. */
  planAgain(person) {
    const { plan } = person;
    if (plan.place) {
      plan.phase = 'plan';
      plan.way = null;
    } else {
      this.think(person);
    }
  }

  /** After a fall or a detour they carry on to the same place. */
  again(person) {
    person.state = 'walk';
    person.pose = '';
    person.sit = 0;
    person.act = '';
    person.floor = null;
    person.plan.time = 0;
    this.planAgain(person);
  }

  // ---------- finding ways

  /**
   * Once per step of time: moves the doors, and looks for one person's way at a time, a slice of it
   * per step, so nobody's thinking is ever felt in the picture.
   */
  tick(player) {
    this.player = player;
    for (const place of this.places) {
      if (place.open !== undefined) {
        place.open = clamp(place.open + (place.wanted ? 0.009 : -0.006), 0, 1);
        place.wanted = false;
      }
    }

    this.searching ??= this.nextSearch();
    if (!this.searching) {
      return;
    }

    const { person, plan, search } = this.searching;
    const { done, value: way } = search.next();
    if (done) {
      this.searching = null;
      plan.isQueued = false;
      if (person.plan === plan && plan.phase === 'plan') {
        this.setOut(person, way);
      }
    }
  }

  nextSearch() {
    const person = this.queue.shift();
    const plan = person?.plan;
    if (!plan) {
      return null;
    }

    if (plan.phase !== 'plan' || !plan.place) {
      plan.isQueued = false; // changed their mind
      return null;
    }

    const from = [person.x, person.z];
    const search = this.map.findWay(from, this.spotFor(plan.place), this.circlesFor(person));
    return { person, plan, search };
  }

  setOut(person, way) {
    const { plan } = person;
    if (!way || way.length < 2) {
      this.giveUp(person);
      return;
    }

    plan.way = [[person.x, person.z], ...way.slice(1, -1), this.spotFor(plan.place)];
    plan.next = 1;
    plan.phase = 'go';
    plan.sidestep = 0;
    plan.stuck = 0;
  }

  /** What stands around, as circles [x, z, reach] with room to pass. */
  circlesFor(person, obstacles = this.city.obstacles) {
    const circles = [];
    for (const obstacle of obstacles) {
      const { a, body, driven, gone, hx, hz, kind, x, z } = obstacle;
      const isInTraffic = driven && !gone && !body?.awake && kind;
      if (kind === 'wall' || isInTraffic) {
        continue;
      }

      const longer = Math.max(0, hz - hx);
      const count = longer > 0.3 ? Math.ceil((longer * 2) / 0.5) : 0;
      for (let i = 0; i <= count; i++) {
        const along = count ? -longer + (2 * longer * i) / count : 0;
        circles.push([x + Math.sin(a) * along, z - Math.cos(a) * along, Math.min(hx, hz) + 0.27]);
      }
    }

    const { player } = this;
    const { rival } = this.traffic;
    for (const car of [player, rival]) {
      if (!car || Math.abs(car.speed) >= 0.4) {
        continue;
      }

      const { length, width } = car.spec;
      const [x, , z] = car.position;
      const reach = length / 2 - width / 2;
      for (const along of [-reach, -reach / 3, reach / 3, reach]) {
        const circleX = x + Math.sin(car.heading) * along;
        const circleZ = z - Math.cos(car.heading) * along;
        circles.push([circleX, circleZ, width / 2 + 0.3]);
      }
    }

    for (const other of this.traffic.people) {
      if (other !== person && (other.state === 'stay' || other.state === 'down')) {
        circles.push([other.x, other.z, 0.45]);
      }
    }

    return circles;
  }

  /** The spot they walk to: in front of the door, beside the chair, at the window. */
  spotFor(place) {
    const { face, n, steps, type, x, z } = place;
    if (n) {
      const out = steps ? steps.deep + 0.5 : 0.62;
      return [x + n[0] * out, z + n[1] * out];
    }

    if (type === 'bench') {
      return [x + Math.sin(face) * 0.55, z - Math.cos(face) * 0.55];
    }

    return type === 'seat' ? this.spotBesideChair(place) : [x, z];
  }

  /** Beside or behind the chair, wherever there is the most room. */
  spotBesideChair(chair) {
    const cos = Math.cos(chair.face);
    const sin = Math.sin(chair.face);
    let best = null;
    let most = -9;
    for (const [right, ahead] of [
      [0.62, -0.1],
      [-0.62, -0.1],
      [0.5, -0.5],
      [-0.5, -0.5],
      [0, -0.7],
    ]) {
      const x = chair.x + cos * right + sin * ahead;
      const z = chair.z + sin * right - cos * ahead;
      let room = this.map.isFree(x, z) ? 0.8 : -3;
      for (const obstacle of this.city.obstacles) {
        if (obstacle.kind !== 'wall' && obstacle !== chair.obstacle) {
          const apart = Math.hypot(obstacle.x - x, obstacle.z - z);
          room = Math.min(room, apart - Math.max(obstacle.hx, obstacle.hz) - 0.2);
        }
      }

      if (room > most) {
        most = room;
        best = [x, z];
      }
    }

    return best;
  }

  // ---------- one step of time for one person

  step(person, dt, player) {
    const { plan } = person;
    plan.sinceMet += dt;
    person.vx = person.vz = 0;
    const before = [person.x, person.z];
    const isOutdoors = person.floor == null && !person.mount;
    if (plan.phase === 'think') {
      this.waitAndChoose(person, dt);
    }

    if (person.officer && this.canLeaveBeat(person) && this.isTimeToRide(person)) {
      this.think(person, 0.5);
    }

    if (plan.phase === 'mount' || plan.phase === 'dismount') {
      swingLeg(this, person, dt);
      return;
    }

    if (plan.phase === 'plan' && !plan.isQueued) {
      plan.isQueued = true;
      this.queue.push(person);
    }

    let wantedPace = 0;
    if (plan.phase === 'go') {
      wantedPace = followWay(this, person, dt, player);
    } else if (plan.phase === 'do') {
      doErrand(this, person, dt);
    } else if (plan.phase === 'chat') {
      chat(this, person, dt);
    }

    if (plan.phase !== 'go') {
      wantedPace = plan.ownPace || 0;
    }

    this.move(person, wantedPace, dt);
    if (isOutdoors && person.floor == null) {
      this.keepOutOfWalls(person, before, dt);
    }

    if (plan.phase === 'go') {
      this.freeFromCorner(person, before, dt);
    }

    this.moveFeet(person, dt);
  }

  waitAndChoose(person, dt) {
    const { plan } = person;
    person.turnRate *= 1 - Math.min(1, dt * 6);
    plan.time -= dt;
    if (plan.time > 0) {
      return;
    }

    const place = this.choose(person);
    if (place) {
      plan.place = place;
      place.user = place.isForMany ? null : person;
      plan.phase = 'plan';
      plan.time = 0;
      if (
        (person.postman || person.traveller || person.visitor) &&
        hasStraightWay(this, person, this.spotFor(place))
      ) {
        this.setOut(person, [[person.x, person.z], this.spotFor(place)]);
      }

      const way = person.guest?.knownWay?.(person);
      if (way) {
        this.setOut(person, way);
      }
    } else {
      plan.time = 1.5;
      plan.recent = plan.recent.slice(0, 2);
    }
  }

  canLeaveBeat({ mount, plan }) {
    const { phase, place } = plan;
    return (
      place && place.type !== 'ride' && !mount && (phase === 'go' || (phase === 'do' && place.post))
    );
  }

  /** Walking speed builds up and dies away within a step or two. */
  move(person, wantedPace, dt) {
    const { city } = this;
    person.pace += clamp(wantedPace - person.pace, -3.2 * dt, 1.9 * dt);
    if (person.pace < 0.01 && !wantedPace) {
      person.pace = 0;
    }

    if (person.sore) {
      person.sore = Math.max(0, person.sore - dt * 0.05);
    }

    if (!person.pace || person.plan.phase === 'do') {
      return; // doing.js moves them itself
    }

    person.vx = Math.sin(person.face) * person.pace;
    person.vz = -Math.cos(person.face) * person.pace;
    const x = person.x + person.vx * dt;
    const z = person.z + person.vz * dt;
    if (!city.inside(x + person.vx * 0.12, z + person.vz * 0.12)) {
      person.x = x;
      person.z = z;
    } else if (!city.inside(x, person.z)) {
      person.x = x; // along the wall
    } else if (!city.inside(person.x, z)) {
      person.z = z;
    }
  }

  /** Not even a shoulder through the corner of a house. */
  keepOutOfWalls(person, [beforeX, beforeZ], dt) {
    const { city, map } = this;
    if (!city.inside(person.x, person.z)) {
      return;
    }

    const [x, z] = map.nearestSpot(beforeX, beforeZ, 1.5) || [beforeX, beforeZ];
    const distance = Math.hypot(x - beforeX, z - beforeZ) || 1;
    const step = Math.min(distance, 0.7 * dt);
    person.x = beforeX + ((x - beforeX) / distance) * step;
    person.z = beforeZ + ((z - beforeZ) / distance) * step;
    if (city.inside(person.x, person.z) && !city.inside(beforeX, beforeZ)) {
      person.x = beforeX;
      person.z = beforeZ;
    }
  }

  /** Caught on a corner: one step back, then on. */
  freeFromCorner(person, [beforeX, beforeZ], dt) {
    const { plan } = person;
    const moved = Math.hypot(person.x - beforeX, person.z - beforeZ);
    const isCaught = person.pace > 0.3 && moved < person.pace * dt * 0.4;
    plan.caughtFor = isCaught ? (plan.caughtFor || 0) + dt : 0;

    // Every two seconds: have they got anywhere?
    plan.sinceMark = (plan.sinceMark || 0) + dt;
    if (plan.sinceMark > 2) {
      const { mark } = plan;
      if (mark && person.pace > 0.3 && Math.hypot(person.x - mark[0], person.z - mark[1]) < 0.25) {
        plan.caughtFor = 1;
      }

      plan.sinceMark = 0;
      plan.mark = [person.x, person.z];
    }

    if (plan.caughtFor > 0.7) {
      plan.caughtFor = plan.sidestep = plan.wantedSidestep = 0;
      person.pace = 0;
      plan.mark = null;
      const spot = this.map.roomySpot(beforeX, beforeZ);
      if (spot) {
        plan.way = [[person.x, person.z], spot, ...plan.way.slice(plan.next)];
        plan.next = 1;
      }
    }
  }

  /** Turning on the spot shuffles the feet. */
  moveFeet(person, dt) {
    const feet = Math.max(person.pace, Math.min(0.42, Math.abs(person.turnRate) * 0.2));
    person.step += (feet - person.step) * Math.min(1, dt * 10);
    person.phase += (person.step * dt * 2 * Math.PI) / stride(person.step, person.size);
  }
}

export { Errands };
