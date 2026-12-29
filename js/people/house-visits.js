// Who comes home and who goes out. Now and then somebody walks up to a house door near the player,
// opens it, goes in and shuts it behind them; or a door opens, somebody steps out, and goes to a
// shop nearby and home again. Whoever is indoors for good is taken out of the town until they are
// needed again. How they walk and use doors is in errands.js. No graphics here.

import { dice } from '../numbers.js';
import { newPerson } from './person.js';

// Seconds until the first visit, and between two: at least, and up to so much more.
const FIRST = [9, 7];
const NEXT = [26, 26];

const LOOKS = [3, 6, 0, 8]; // of the people who do this, see crowd.js
const BAGS = ['bag', 'bread', '', 'bag']; // what they bring home

class HouseVisits {
  constructor(traffic) {
    this.traffic = traffic;
    this.chance = dice(90173);
    this.wait = FIRST[0] + this.chance() * FIRST[1];
    this.visit = null; // { person, home, kind: 'in' or 'out', time }
    this.seenCount = 0; // how many the player has seen
    this.recentHomes = [];
    this.guests = LOOKS.map((look, i) => this.newGuest(look, i));
    traffic.people.push(...this.guests);
  }

  newGuest(look, index) {
    const known = {
      look,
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
      speed: 1.25 + this.chance() * 0.2,
    };
    return newPerson(known, this.chance);
  }

  // ---------- what the player can see

  /** Whether there is nothing but air between two spots. */
  isClear([fromX, fromZ], [toX, toZ]) {
    const { city } = this.traffic;
    const steps = Math.ceil(Math.hypot(toX - fromX, toZ - fromZ) / 0.6);
    for (let i = 1; i < steps; i++) {
      if (city.inside(fromX + ((toX - fromX) * i) / steps, fromZ + ((toZ - fromZ) * i) / steps)) {
        return false;
      }
    }

    return true;
  }

  /**
   * How a door lies for the player: its distance, how much it is "ahead" (1 is straight on), how
   * much it "faces" the player, and whether it is in sight.
   */
  viewOf({ n, x, z }, player) {
    const [playerX, , playerZ] = player.position;
    const inFront = [x + n[0] * 0.7, z + n[1] * 0.7];
    const apartX = inFront[0] - playerX;
    const apartZ = inFront[1] - playerZ;
    const distance = Math.hypot(apartX, apartZ);
    const forwards = apartX * Math.sin(player.heading) - apartZ * Math.cos(player.heading);
    return {
      distance,
      ahead: forwards / (distance || 1),
      faces: -(apartX * n[0] + apartZ * n[1]) / (distance || 1),
      isInSight: distance < 75 && this.isClear([playerX, playerZ], inFront),
    };
  }

  /** Whether the player would see somebody turn up here out of nowhere. */
  wouldBeNoticed(x, z, player) {
    const [playerX, , playerZ] = player.position;
    const distance = Math.hypot(x - playerX, z - playerZ);
    if (distance < 12 || distance >= 90) {
      return distance < 12;
    }

    // seen from the seat, and from the camera behind the car
    return [0, 7].some((back) => {
      const eyeX = playerX - Math.sin(player.heading) * back;
      const eyeZ = playerZ + Math.cos(player.heading) * back;
      return this.isClear([eyeX, eyeZ], [x, z]);
    });
  }

  // ---------- the guests

  /** Out of the town until they are needed again. */
  retire(person) {
    const place = person.plan?.place;
    if (place) {
      place.user = null;
    }

    person.plan = null;
    person.state = 'stay';
    person.act = person.bag = person.pose = '';
    person.sit = person.pace = person.step = 0;
    person.away = true;
    person.floor = 0;
    if (this.visit?.person === person) {
      this.visit = null;
    }
  }

  /**
   * The next thing somebody who came out wants: first a shop that is open, then home, to whichever
   * door is near.
   */
  next(person) {
    const type = person.hasShopped ? 'home' : 'shop';
    const distanceTo = (place) => Math.hypot(place.x - person.x, place.z - person.z);
    const [best] = this.traffic.errands.places
      .filter((place) => {
        const isFree = !place.user && !place.isShut && !place.local && place !== person.cameFrom;
        return isFree && place.type === type && distanceTo(place) > 7 && distanceTo(place) < 110;
      })
      .map((place) => ({ place, far: distanceTo(place) * (0.6 + 0.8 * this.chance()) }))
      .sort((a, b) => a.far - b.far);
    person.hasShopped = true;
    return best?.place || null;
  }

  /** Starts a visit near the player. False if there is nobody or no door for it. */
  start(player) {
    const person = this.guests.find((guest) => !guest.plan && !guest.doll);
    const home = person && this.chooseHome(player);
    if (!home) {
      return false;
    }

    const from = this.chance() < 0.5 ? this.hiddenSpotNear(home, player) : null;
    if (from) {
      this.comeHome(person, home, from);
    } else {
      this.goOut(person, home);
    }

    return true;
  }

  chooseHome(player) {
    const homes = [];
    let sum = 0;
    for (const place of this.traffic.errands.places) {
      if (place.type !== 'home' || place.isShut || place.user || this.recentHomes.includes(place)) {
        continue;
      }

      const distance = Math.hypot(place.x - player.position[0], place.z - player.position[2]);
      if (distance < 20 || distance > 75) {
        continue;
      }

      const { ahead, faces, isInSight } = this.viewOf(place, player);
      if (ahead >= 0.45 && faces >= 0.05) {
        const weight = (isInSight ? 3 : 1) * (1.2 - Math.abs(distance - 45) / 60);
        homes.push({ place, weight });
        sum += weight;
      }
    }

    if (!homes.length) {
      return null;
    }

    let left = this.chance() * sum;
    const pick = homes.find(({ weight }) => (left -= weight) <= 0) || homes[0];
    return pick.place;
  }

  /** A spot to come from where nobody looks, or null. */
  hiddenSpotNear({ n, x, z }, player) {
    const { map } = this.traffic.errands;
    for (let i = 0; i < 40; i++) {
      const angle = this.chance() * 6.283;
      const distance = 8 + this.chance() * 18;
      const spot = map.nearestSpot(
        x + n[0] + Math.sin(angle) * distance,
        z + n[1] - Math.cos(angle) * distance,
        1,
      );
      if (spot && !map.isRoad(...spot) && !this.wouldBeNoticed(...spot, player)) {
        return spot;
      }
    }

    return null;
  }

  comeHome(person, home, from) {
    this.place(person, home, from);
    person.floor = null;
    person.away = false;
    person.face = Math.atan2(home.x - from[0], from[1] - home.z);
    person.bag = BAGS[Math.floor(this.chance() * BAGS.length)];
    person.plan.phase = 'plan';
    person.plan.time = 0;
    this.visit = { person, home, kind: 'in', time: 0 };
  }

  goOut(person, home) {
    const { floor, n, x, z } = home;
    this.place(person, home, [x - n[0] * 0.8, z - n[1] * 0.8]);
    person.floor = floor;
    person.away = true;
    person.face = Math.atan2(n[0], -n[1]);
    Object.assign(person.plan, { phase: 'do', stage: 'opens from inside', time: 0, hold: true });
    this.visit = { person, home, kind: 'out', time: 0 };
  }

  /** Makes somebody new out of a guest, on an errand to a house door. */
  place(person, home, [x, z]) {
    Object.assign(person, {
      x,
      z,
      hasShopped: false,
      bag: '',
      act: '',
      pose: '',
      struck: false,
      saw: false,
      notice: 0,
      sore: 0,
      pace: 0,
      step: 0,
      cameFrom: home,
    });
    this.traffic.errands.enlist(person);
    person.plan.place = home;
    home.user = person;
  }

  // ---------- each step

  step(dt, player) {
    if (!player) {
      return;
    }

    if (this.visit) {
      this.followVisit(dt, player);
    } else {
      this.wait -= dt;
      if (this.wait <= 0 && !this.start(player)) {
        this.wait = 1;
      }
    }

    this.retireThoseFarAway(player);
  }

  /**
   * They wait for the player to come close, but not for ever: "hold" stops them inside the door, or
   * in front of it looking for the key.
   */
  followVisit(dt, player) {
    const { visit } = this;
    const { home, kind, person } = visit;
    const { plan } = person;
    visit.time += dt;
    if (!plan || plan.place !== home) {
      this.visit = null; // something else came up
      return;
    }

    const view = this.viewOf(home, player);
    const isSeen =
      view.isInSight &&
      view.distance < 34 &&
      view.ahead > 0.3 &&
      (view.distance < 26 || Math.abs(player.speed) < 3);
    const comesHome = kind === 'in';
    if (comesHome && plan.phase === 'do' && plan.stage === 'arrives' && plan.time < 0.1) {
      plan.hold = true;
    }

    if (plan.hold && (isSeen || (comesHome && plan.time > 15))) {
      plan.hold = false;
      plan.time = 0;
      this.recentHomes = [home, ...this.recentHomes].slice(0, 12);
      if (isSeen) {
        this.seenCount++;
      }

      this.visit = null;
      this.wait = isSeen ? NEXT[0] + this.chance() * NEXT[1] : 4;
      return;
    }

    const isMissed = view.distance > 85 || (view.ahead < -0.2 && view.distance > 12);
    if (!comesHome && (visit.time > 22 || isMissed)) {
      this.retire(person);
      this.wait = 0.5;
    } else if (comesHome && visit.time > 60) {
      this.visit = null;
      this.wait = 1;
    }
  }

  retireThoseFarAway(player) {
    const [playerX, , playerZ] = player.position;
    for (const person of this.guests) {
      const isOutdoors = person.plan && !person.away && !person.doll && person.floor == null;
      if (
        isOutdoors &&
        this.visit?.person !== person &&
        Math.hypot(person.x - playerX, person.z - playerZ) > 170
      ) {
        this.retire(person);
      }
    }
  }
}

export { HouseVisits };
