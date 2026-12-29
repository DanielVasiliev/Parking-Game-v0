// The timetable of the little station: a railcar stands at the platform, people get in when somebody
// comes by to see it, the guard whistles, it leaves; after a while it is back, some get out, and the
// next ones are waiting. No graphics here (see scenery/landmarks/railcar.js). Places are (s, o), see
// town/station-plan.js.

import { clamp, dice, ease, wrapAngle } from '../numbers.js';
import { stride } from '../people/gait.js';
import { sizeOf } from '../people/person.js';
import { PLAN, stationFrame } from '../town/station-plan.js';
import { Line } from './line.js';

const { doors, end, halfLength, hall, stop } = PLAN;

const WAITING = [
  // where they wait, which way they look, which door they take
  { s: -4.9, o: -5.6, to: [1, 0.2], look: 1, bag: 'suitcase', door: 0 },
  { s: -3.7, o: -5.4, to: [-1, 0.1], look: 6, act: 'talk', door: 0 },
  { s: -0.6, o: -6.4, to: [0.2, -1], look: 9, door: 0 },
  { s: 1.7, o: -4.1, to: [-0.4, -1], look: 3, bag: 'suitcase', door: 0 },
  { s: 11.6, o: -5.2, to: [1, -0.3], look: 7, bag: 'suitcase', door: 1 },
  { s: 12.7, o: -5.5, to: [-1, 0.3], look: 2, act: 'talk', door: 1 },
  { s: 15.1, o: -6.1, to: [-0.3, -1], look: 4, bag: 'bag', door: 1 },
  { s: 18.8, o: -4.6, to: [-1, -0.6], look: 0, door: 1 },
];
const GUARD = { s: 5.4, o: -7.7, to: [-1, 0.35], look: 10 };

// In which order they get out, and come through the hall as the next ones.
const GET_OUT_ORDER = [1, 3, 0, 2, 0, 1, 3, 2];
const COME_ORDER = [4, 5, 0, 7, 2, 3, 6, 1];

const TOP_SPEED = 9;
const ARRIVING_SPEED = 7.6;

class Railway {
  constructor(traffic, station) {
    this.traffic = traffic;
    this.city = traffic.city;
    this.station = station;
    this.frame = stationFrame(station);
    this.groundHeight = this.city.smooth(station.x, station.z);
    this.offset = 0; // of the railcar from where it stops
    this.speed = 0;
    this.doorsOpen = 1; // 0 to 1
    this.phase = 'stand';
    this.time = 0; // seconds in this phase
    this.chance = dice(90217);
    this.passengers = WAITING.map((home) => this.newPerson(home, sizeOf(home.look)));
    this.guard = this.newPerson(GUARD, sizeOf(0));
    traffic.people.push(...this.passengers, this.guard);
  }

  /** "home" is an entry of WAITING: the place they come back to. */
  newPerson(home, size) {
    const [x, z] = this.frame.at(home.s, home.o);
    return {
      x,
      z,
      face: this.frame.heading(...home.to),
      state: 'stay',
      clock: this.chance() * 9,
      phase: this.chance() * 6,
      quick: 1,
      wits: 1,
      pace: 0,
      step: 0,
      notice: 0,
      saw: false,
      react: 0,
      rest: 0,
      direction: 1,
      rail: true,
      speed: 1.12 + this.chance() * 0.2,
      look: home.look,
      size,
      home,
      bag: home.bag,
      act: home.act,
    };
  }

  /** For the sound: where the engine is, how fast it goes and whether it pulls. */
  heard() {
    if (this.phase === 'away') {
      return null;
    }

    const place = clamp(stop + this.offset, -end - 12, end + 12);
    const [x, z] = this.frame.at(place, PLAN.track);
    const isPulling = this.phase === 'leave';
    return { x, z, speed: this.speed, isPulling, travelled: this.offset + 99 };
  }

  /** A sound from where the guard stands. */
  sound(type, more) {
    const [x, z] = this.frame.at(5.4, -7.3);
    this.traffic.events.push({ type, x, z, ...more });
  }

  // ---------- the timetable: one method for each phase

  step(dt, player) {
    const { station } = this;
    const apart = Math.hypot(player.position[0] - station.x, player.position[2] - station.z);
    const before = this.time;
    this.time += dt;
    const isNow = (time) => before < time && this.time >= time;
    this[this.phase]({ dt, isNow, isPlayerNear: apart < 58 });
    for (const person of [...this.passengers, this.guard]) {
      this.move(person, dt);
    }

    this.turnGuard(dt);
  }

  next(phase) {
    this.phase = phase;
    this.time = 0;
  }

  /** The railcar stands with open doors until somebody comes by to see it. */
  stand({ isNow, isPlayerNear }) {
    if (!isPlayerNear) {
      this.time = 0;
    } else if (isNow(1.2)) {
      this.sound('yell', { on: 'people', look: 0, mood: 'depart', soft: 1.8 });
    } else if (this.time > 2.2) {
      this.next('board');
      for (const person of this.passengers) {
        const distance = ({ home }) => Math.abs(home.s - this.doorOf(home));
        const queue = this.passengers
          .filter((other) => other.home.door === person.home.door)
          .sort((a, b) => distance(a) - distance(b));
        person.goesAt = queue.indexOf(person) * 3.1 + this.chance() * 0.7;
      }
    }
  }

  board() {
    for (const person of this.dueToGo()) {
      const { home } = person;
      const door = this.doorOf(home);
      const beside = door + (home.s < door ? -0.35 : 0.35);
      const way = [
        [beside, -6.7],
        [door, -7.9],
        [door, -9.5],
      ];
      this.send(person, way, () => {
        person.away = true;
      });
    }

    if (this.passengers.every((person) => person.away)) {
      this.next('shut');
    }
  }

  shut({ isNow }) {
    this.doorsOpen = 1 - ease((this.time - 0.8) / 1.1);
    if (isNow(2.4)) {
      this.sound('whistle');
    }

    if (isNow(4.2)) {
      this.sound('railhorn');
    }

    if (this.time > 5) {
      this.next('leave');
    }
  }

  leave({ dt }) {
    this.speed = Math.min(TOP_SPEED, this.speed + 0.55 * dt);
    this.offset += this.speed * dt;
    if (this.offset > end + halfLength + 8) {
      this.speed = 0;
      this.next('away');
    }
  }

  away() {
    if (this.time > 24) {
      this.offset = -(stop + end + halfLength + 2);
      this.speed = ARRIVING_SPEED;
      this.braking = this.speed ** 2 / 2 / -this.offset;
      this.next('come');
      this.sound('railhorn');
    }
  }

  come({ dt }) {
    this.speed = Math.max(0.12, this.speed - this.braking * dt);
    this.offset += this.speed * dt;
    if (this.offset >= 0) {
      this.offset = this.speed = 0;
      this.next('open');
      this.passengers.forEach((person, i) => {
        person.goesAt = 1.9 + GET_OUT_ORDER[i] * 2.3;
      });
    }
  }

  /** Out, along the platform and through the hall. */
  open() {
    this.doorsOpen = ease((this.time - 0.6) / 1.1);
    for (const person of this.dueToGo()) {
      const { home } = person;
      const door = this.doorOf(home);
      [person.x, person.z] = this.frame.at(door, -9.4);
      person.face = this.frame.heading(0, 1);
      const o = -5.5 - (home.look % 3) * 0.45; // not all in one row
      const way = [
        [door, -8.1],
        [door - 0.5, -6.9],
        [door - 2, o],
        [-11.5, o],
        [hall[0], -5.9],
        [hall[0], hall[1] + 0.9],
      ];
      this.send(person, way, () => {
        person.away = person.isThere = true;
      });
    }

    if (this.passengers.every((person) => person.isThere)) {
      this.next('fill');
      this.passengers.forEach((person, i) => {
        person.isThere = false;
        person.goesAt = 5 + COME_ORDER[i] * 2.4;
      });
    }
  }

  /** The next ones come out of the hall and wait where the others stood. */
  fill() {
    for (const person of this.dueToGo()) {
      const { home } = person;
      const way = [
        [hall[0], -6.1],
        [-11.5, -6.9],
        [home.s - 0.4, -6.95],
        [home.s, -6.6],
        [home.s, home.o],
      ];
      this.send(person, way, () => {
        person.state = 'stay';
        person.turnTo = this.frame.heading(...home.to);
        person.act = home.act;
        person.isThere = true;
      });
    }

    if (this.passengers.every((person) => person.isThere && person.turnTo === undefined)) {
      for (const person of this.passengers) {
        person.isThere = false;
      }

      this.next('stand');
    }
  }

  // ---------- the people

  /** Where the door is that somebody takes, while the railcar stands. */
  doorOf(home) {
    return stop + doors[home.door];
  }

  /** Those whose turn it is now. Each comes up once. */
  *dueToGo() {
    for (const person of this.passengers) {
      if (person.goesAt !== null && this.time > person.goesAt) {
        person.goesAt = null;
        yield person;
      }
    }
  }

  send(person, places, whenThere) {
    const spots = places.map((place) => this.frame.at(...place));
    person.line = new Line([[person.x, person.z], ...spots]);
    person.along = 0;
    person.state = 'walk';
    person.act = '';
    person.whenThere = whenThere;
    person.away = false;
  }

  move(person, dt) {
    person.clock += dt;
    if (person.away) {
      return;
    }

    if (person.state === 'walk') {
      this.walk(person, dt);
    } else if (person.turnTo !== undefined) {
      const left = wrapAngle(person.turnTo - person.face);
      person.face += clamp(left, -dt * 2.4, dt * 2.4);
      if (Math.abs(left) < 0.03) {
        person.turnTo = undefined;
      }
    }
  }

  walk(person, dt) {
    const { line } = person;
    const wanted = this.isBehindSomeone(person)
      ? 0.15
      : Math.min(person.speed, 0.35 + (line.len - person.along) * 1.6);
    person.pace += clamp(wanted - person.pace, -dt * 3, dt * 1.8);
    person.along = Math.min(line.len, person.along + person.pace * dt);
    const [x, z] = line.at(person.along);
    const [nextX, nextZ] = line.at(Math.min(line.len, person.along + 0.45));
    if (Math.hypot(nextX - x, nextZ - z) > 0.02) {
      const goal = Math.atan2(nextX - x, z - nextZ);
      person.face += clamp(wrapAngle(goal - person.face), -dt * 4.2, dt * 4.2);
    }

    person.x = x;
    person.z = z;
    person.step = person.pace;
    person.phase += (person.pace * dt * 2 * Math.PI) / stride(person.pace, person.size);
    person.floor = this.floorAt(x, z);
    if (person.along >= line.len - 0.005) {
      person.pace = person.step = 0;
      person.line = null;
      const { whenThere } = person;
      person.whenThere = null;
      whenThere();
    }
  }

  /** The height of the floor on the steps up into the railcar; null on the platform. */
  floorAt(x, z) {
    const { n, x: stationX, z: stationZ } = this.station;
    const { carFloor, platformHeight } = PLAN;
    const o = (x - stationX) * n[0] + (z - stationZ) * n[1];
    const part = clamp((-7.75 - o) / 1.3, 0, 1);
    return part > 0
      ? this.groundHeight + platformHeight + (carFloor - platformHeight) * part
      : null;
  }

  isBehindSomeone(person) {
    const isRightAhead = (other) => {
      const ahead =
        (other.x - person.x) * Math.sin(person.face) - (other.z - person.z) * Math.cos(person.face);
      return ahead > 0.05 && ahead < 0.8;
    };

    return this.passengers.some(
      (other) =>
        other !== person &&
        !other.away &&
        other.state === 'walk' &&
        other.along >= 0 &&
        isRightAhead(other) &&
        Math.hypot(other.x - person.x, other.z - person.z) < 0.85,
    );
  }

  /** The guard follows the train with their eyes. */
  turnGuard(dt) {
    const { guard, offset, phase } = this;
    let look = guard.home.to;
    if (phase === 'leave') {
      look = [clamp(offset / 9, 0, 1.6), -1 + clamp(offset / 20, 0, 0.8)];
    } else if (phase === 'come') {
      look = [-1, -0.5];
    } else if (phase === 'shut' && this.time > 1.8) {
      look = [0.9, -0.5];
    }

    const left = wrapAngle(this.frame.heading(...look) - guard.face);
    guard.face += clamp(left, -dt * 1.6, dt * 1.6);
  }
}

export { Railway };
