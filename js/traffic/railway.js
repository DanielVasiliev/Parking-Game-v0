// The timetable of the little station: a railcar stands at the platform, people get in when somebody
// comes by to see it, the guard whistles, it leaves; after a while it is back, some get out, and the
// next ones are waiting. No graphics here (see scenery/landmarks/railcar.js). Places are (s, o), see
// town/station-plan.js. At sunrise and sunset rush-hour.js has more people and a longer train.

import { clamp, dice, ease, wrapAngle } from '../numbers.js';
import { sizeOf } from '../people/person.js';
import { PLAN, stationFrame } from '../town/station-plan.js';
import { Passengers } from './passengers.js';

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

const BETWEEN_TWO = 3.1;
const TOP_SPEED = 9;
const ARRIVING_SPEED = 7.6;

class Railway extends Passengers {
  constructor(traffic, station) {
    super(dice(90217));
    this.traffic = traffic;
    this.city = traffic.city;
    this.station = station;
    this.frame = stationFrame(station);
    this.groundHeight = this.city.smooth(station.x, station.z);
    this.cars = [stop]; // where the middle of each railcar stops, the first one in front
    this.offset = 0; // of the train from where it stops
    this.speed = 0;
    this.doorsOpen = 1; // 0 to 1
    this.phase = 'stand';
    this.time = 0; // seconds in this phase
    this.pause = BETWEEN_TWO; // seconds from one to the next at the same door
    this.passengers = WAITING.map((home) => this.addPerson(home, sizeOf(home.look)));
    this.guard = this.addPerson(GUARD, sizeOf(0));
    traffic.people.push(...this.passengers, this.guard);
  }

  /** For the sound: where the engine is, how fast it goes and whether it pulls. */
  heard() {
    if (this.phase === 'away') {
      return null;
    }

    const place = clamp(this.cars[0] + this.offset, -end - 12, end + 12);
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
      const leaving = this.leaving();
      for (const person of leaving) {
        const distance = ({ home }) => Math.abs(home.s - this.doorOf(home));
        const queue = leaving
          .filter((other) => other.home.door === person.home.door)
          .sort((a, b) => distance(a) - distance(b));
        person.goesAt = queue.indexOf(person) * this.pause + this.chance() * 0.7;
      }
    }
  }

  /** Who takes the next train, and who gets out of it when it comes back. */
  leaving() {
    return this.passengers;
  }

  arriving() {
    return this.passengers;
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
      this.sendAlong(person, way, () => {
        person.away = true;
      });
    }

    if (this.leaving().every((person) => person.away)) {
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
    const last = this.cars.at(-1);
    if (this.offset > end + halfLength + 8 + stop - last) {
      this.speed = 0;
      this.next('away');
    }
  }

  away() {
    if (this.time > 24) {
      this.comeIn();
    }
  }

  comeIn() {
    this.offset = -(this.cars[0] + end + halfLength + 2);
    this.speed = ARRIVING_SPEED;
    this.braking = this.speed ** 2 / 2 / -this.offset;
    this.next('come');
    this.sound('railhorn');
  }

  come({ dt }) {
    this.speed = Math.max(0.12, this.speed - this.braking * dt);
    this.offset += this.speed * dt;
    if (this.offset >= 0) {
      this.offset = this.speed = 0;
      this.next('open');
      this.orderOut();
    }
  }

  orderOut() {
    this.passengers.forEach((person, i) => {
      person.goesAt = 1.9 + GET_OUT_ORDER[i] * 2.3;
    });
  }

  /** Out, along the platform and through the hall. */
  open() {
    this.doorsOpen = ease((this.time - 0.6) / 1.1);
    for (const person of this.dueToGo()) {
      const { home } = person;
      const door = this.doorOf(home);
      [person.x, person.z] = this.frame.at(door, -9.4);
      person.face = this.frame.heading(0, 1);
      this.sendAlong(person, this.wayOut(door, home), () => {
        person.away = person.isThere = true;
      });
    }

    if (this.arriving().every((person) => person.isThere)) {
      this.next('fill');
      this.orderIn();
    }
  }

  wayOut(door, home) {
    const o = -5.5 - (home.look % 3) * 0.45; // not all in one row
    return [
      [door, -8.1],
      [door - 0.5, -6.9],
      [door - 2, o],
      [-11.5, o],
      [hall[0], -5.9],
      [hall[0], hall[1] + 0.9],
    ];
  }

  orderIn() {
    this.passengers.forEach((person, i) => {
      person.isThere = false;
      person.goesAt = 5 + COME_ORDER[i] * 2.4;
    });
  }

  /** The next ones come out of the hall and wait where the others stood. */
  fill() {
    for (const person of this.dueToGo()) {
      const { home } = person;
      this.sendAlong(person, this.wayIn(home), () => {
        person.state = 'stay';
        person.turnTo = this.frame.heading(...home.to);
        person.act = home.act;
        person.isThere = true;
      });
    }

    if (this.leaving().every((person) => person.isThere && person.turnTo === undefined)) {
      for (const person of this.passengers) {
        person.isThere = false;
      }

      this.next('stand');
    }
  }

  wayIn(home) {
    return [
      [hall[0], -6.1],
      [-11.5, -6.9],
      [home.s - 0.4, -6.95],
      [home.s, -6.6],
      [home.s, home.o],
    ];
  }

  // ---------- the people

  /** "home" is an entry of WAITING: the place they come back to. */
  addPerson(home, size) {
    return this.newPerson(
      home,
      this.frame.at(home.s, home.o),
      this.frame.heading(...home.to),
      size,
    );
  }

  /** Along "places" at the station, see station-plan.js. */
  sendAlong(person, places, whenThere) {
    this.send(
      person,
      places.map((place) => this.frame.at(...place)),
      whenThere,
    );
  }

  /** Where the door is that somebody takes, while the railcar stands. */
  doorOf(home) {
    return stop + doors[home.door];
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

export { GUARD, Railway, WAITING };
