// The little station when people go to work and come home: two railcars, and twice as many
// people. At sunrise more of them wait for the train, the ones with a suitcase for the whole week. At sunset
// they come with it, as soon as the player is near enough to see them get out. Otherwise it goes on as in
// railway.js. No graphics here.

import { sizeOf } from '../people/person.js';
import { PLAN } from '../town/station-plan.js';
import { GUARD, Railway, WAITING } from './railway.js';

const CARS = [12.6, -12.3]; // where their middles stop
const MORE = 10;
const COMES_WITHIN = 85; // metres from the station to the player, at sunset
const PAUSE = 1.8; // seconds between two people at a door
const TO_TRAIN = -7; // places between the waiting people and the edge are kept free
const LOOKS = [1, 5, 3, 7, 6, 4, 8, 0, 9, 2];
const BAGS = ['briefcase', '', 'lunch', 'briefcase', 'bag', '', 'lunch', 'briefcase', ''];
// Somebody leaves for the week, and somebody else has come along to say goodbye: [s, o, to, bag].
const GOODBYES = [
  [-23.6, -5.3, [1, 0.1], 'suitcase'],
  [-22.8, -5.2, [-1, -0.1], ''],
  [8.2, -3.5, [1, 0.3], 'suitcase'],
  [8.9, -3.2, [-1, -0.3], ''],
];
// What stands on the platform: [s, o, reach].
const IN_THE_WAY = [
  ...[-6.7, -3.25, 0.2].map((s) => [s, -4.7, 0.5]),
  [4.6, -2.1, 1.3],
  [20.4, -2.1, 1.3],
  [13.4, -1.7, 1.6],
  [5.4, -7.3, 1],
];

class RushHour extends Railway {
  /** "time" is sunrise or sunset. */
  constructor(traffic, station, time) {
    super(traffic, station);
    this.isMorning = time === 'sunrise';
    this.cars = CARS;
    this.doorways = CARS.flatMap((middle) => PLAN.doors.map((door) => middle + door));
    this.regulars = this.passengers;
    this.commuters = this.makeCommuters();
    this.passengers = [...this.regulars, ...this.commuters];
    traffic.people.push(...this.commuters);
    if (!this.isMorning) {
      this.commuters.forEach((person) => (person.away = true));
      this.offset = -999; // out of sight and hearing
      this.phase = 'expected';
    }
  }

  // ---------- who

  makeCommuters() {
    const homes = GOODBYES.map(([s, o, to, bag], i) => ({
      s,
      o,
      to,
      bag,
      act: i % 2 ? 'listen' : 'talk',
      look: [5, 6, 3, 4][i],
      seesOff: i % 2 === 1,
    }));
    const taken = [...WAITING, GUARD].map(({ s, o }) => [s, o, 0.8]);
    for (let tries = 0; tries < 3000 && homes.length < MORE; tries++) {
      const s = -26 + this.chance() * 51;
      const o = TO_TRAIN + 0.8 + this.chance() * 3.6;
      const others = homes.map((home) => [home.s, home.o, 0.85]);
      const isFree = [...IN_THE_WAY, ...taken, ...others].every(
        ([otherS, otherO, reach]) => Math.hypot(s - otherS, o - otherO) > reach,
      );
      if (isFree && !isAtTheHouse(s, o)) {
        const i = homes.length;
        const to = [this.chance() * 1.6 - 0.8, -1]; // towards the train, more or less
        homes.push({ s, o, to, bag: BAGS[i % BAGS.length], look: LOOKS[i % LOOKS.length] });
      }
    }

    return homes.map((home) => {
      home.door = this.nearestDoor(home.s);
      home.isCommuter = true;
      return this.addPerson(home, sizeOf(home.look));
    });
  }

  nearestDoor(s) {
    const distances = this.doorways.map((door) => Math.abs(door - s));
    return distances.indexOf(Math.min(...distances));
  }

  doorOf(home) {
    return (this.doorways ?? CARS)[home.door];
  }

  leaving() {
    this.pause = PAUSE;
    return this.isMorning ? this.passengers.filter(({ home }) => !home.seesOff) : this.regulars;
  }

  /** Whoever came along to say goodbye looks after the train, until the next ones are there. */
  next(phase) {
    super.next(phase);
    if (this.isMorning && (phase === 'shut' || phase === 'stand')) {
      const isLeft = phase === 'shut';
      for (const person of this.commuters.filter(({ home }) => home.seesOff)) {
        person.act = isLeft ? '' : person.home.act;
        person.turnTo = this.frame.heading(...(isLeft ? [0.7, -1] : person.home.to));
      }
    }
  }

  /** In the morning only the usual few get out. */
  arriving() {
    if (this.isMorning) {
      return this.regulars;
    }

    return this.hasCome ? this.passengers : this.commuters;
  }

  // ---------- the timetable, where it differs

  step(dt, player) {
    const { station } = this;
    const [x, , z] = player.position;
    this.isExpected = Math.hypot(x - station.x, z - station.z) < COMES_WITHIN;
    super.step(dt, player);
  }

  heard() {
    return this.phase === 'expected' ? null : super.heard();
  }

  expected() {
    if (this.isExpected) {
      this.comeIn();
    }
  }

  orderOut() {
    const arriving = this.arriving();
    const counts = this.doorways.map(() => 0);
    for (const person of arriving) {
      const { door } = person.home;
      person.isThere = false;
      person.goesAt = 1.9 + counts[door]++ * PAUSE + this.chance() * 0.4;
    }
  }

  /** Close to the train, past those who wait. */
  wayOut(door) {
    const way = Math.sign(HALL - door); // along the platform
    const o = -6.75 - this.chance() * 0.5;
    return [
      [door, -8],
      [door + way * 0.6, o],
      [HALL - way * 2.2, o],
      [HALL, -5.9],
      [HALL, PLAN.hall[1] + 0.9],
    ];
  }

  orderIn() {
    if (!this.isMorning && !this.hasCome) {
      this.hasCome = true; // the others have been waiting all the time
      this.regulars.forEach((person) => (person.isThere = true));
      return;
    }

    let count = 0;
    for (const person of this.leaving()) {
      person.isThere = false;
      person.goesAt = 4 + count++ * PAUSE;
    }
  }

  wayIn({ o, s }) {
    const way = Math.sign(s - HALL) || 1;
    return [
      [HALL, -6.1],
      [HALL + way * 2, -6.9],
      [s, -6.95],
      [s, o],
    ];
  }
}

const [HALL] = PLAN.hall;

/** In front of the wall of the house, or of its door. */
const isAtTheHouse = (s, o) =>
  (s > -21.8 && s < -7.4 && o > -5.5) || (Math.abs(s - HALL) < 1.9 && o > -6.9);

export { RushHour };
