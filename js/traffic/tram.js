// The timetable of the tram at its last stop, where the street ahead is dug up. It stands with open
// doors until somebody comes by to see it. People get in at the rear, it rings its bell and backs
// away round the bend: these trams have a cab at one end only, and there is no loop to turn in.
// After a while it is back, some get out at the front, and the next ones come to the stop.
//
// Its people are not in the list of those in town, and it has its own dice. So nobody does anything
// differently because of it, and older replays still fit. No graphics here, see js/scenery/tram/.

import { clamp, dice, ease } from '../numbers.js';
import { sizeOf } from '../people/person.js';
import { GONE, SIDEWALK, STOP, TRAM, atTrack, besideTram, tramPose } from '../town/tram-line.js';
import { Passengers } from './passengers.js';

// Where they wait (s, o), which way they look (the same way round), and who they are.
const WAITING = [
  { s: 14.2, o: 5.95, to: [-0.4, -1], look: 6, bag: 'bag' },
  { s: 15.7, o: 5.85, to: [1, 0.1], look: 1, act: 'talk' },
  { s: 16.7, o: 5.9, to: [-1, 0], look: 9, act: 'talk' },
  { s: 18.2, o: 5.9, to: [-1, -0.7], look: 3, bag: 'suitcase' },
];
const [FRONT_DOOR, REAR_DOOR] = TRAM.doors;
const AT_STEP = 1.75; // metres from the middle of the tram: here one starts to climb in
const NEAR = 75; // metres: from here on one sees it from the barriers, or soon will
const BACKWARDS = 3.6; // m/s
const ARRIVING = 6;
const OUT_OF_SIGHT = 36; // metres along the track, for those on foot
const AWAY_FOR = 22; // seconds
const GET_OUT_ORDER = [1, 3, 0, 2];
const COME_ORDER = [0, 1, 2, 3];

class Tram extends Passengers {
  constructor(traffic, line) {
    super(dice(19604));
    this.traffic = traffic;
    this.place = { x: line.stop[0], z: line.stop[1] };
    this.groundHeight = traffic.city.smooth(this.place.x, this.place.z);
    this.s = STOP; // of its middle, see tram-line.js
    this.pose = tramPose(STOP);
    this.speed = 0; // m/s, whichever way
    this.isBacking = false;
    this.doorsOpen = 1; // 0 to 1
    this.phase = 'stand';
    this.passengers = WAITING.map((home) =>
      this.newPerson(home, atTrack(home.s, home.o), headingAt(home), sizeOf(home.look)),
    );
  }

  /** Whether it is where somebody could see it. */
  get isInTown() {
    return this.s < GONE;
  }

  /** For the sound: where it is, how fast it goes and whether its motors pull. */
  heard() {
    if (this.phase === 'away') {
      return null;
    }

    const { pose, s, speed } = this;
    return { x: pose.x, z: pose.z, speed, isPulling: this.isPulling, travelled: s };
  }

  ring(times) {
    const [x, z] = this.pose.front;
    this.traffic.events.push({ type: 'trambell', x, z, times });
  }

  // ---------- the timetable: one method for each phase

  step(dt, player) {
    const { x, z } = this.place;
    const apart = Math.hypot(player.position[0] - x, player.position[2] - z);
    const before = this.time;
    this.time += dt;
    const isNow = (time) => before < time && this.time >= time;
    this[this.phase]({ dt, isNow, isPlayerNear: apart < NEAR });
    for (const person of this.passengers) {
      this.move(person, dt);
    }
  }

  next(phase) {
    this.phase = phase;
    this.time = 0;
  }

  moveTo(s) {
    this.s = s;
    this.pose = tramPose(s);
  }

  stand({ isPlayerNear }) {
    if (!isPlayerNear) {
      this.time = 0;
    } else if (this.time > 5) {
      this.next('board');
      const apart = ({ home }) => Math.abs(home.s - STOP - REAR_DOOR);
      const queue = [...this.passengers].sort((a, b) => apart(a) - apart(b));
      queue.forEach((person, i) => {
        person.goesAt = i * 2.6 + this.chance() * 0.6;
      });
    }
  }

  board() {
    for (const person of this.dueToGo()) {
      const spots = [2.1, 1.4, 0.55].map((right) => besideTram(this.pose, right, REAR_DOOR));
      this.send(person, spots, () => {
        person.away = true;
      });
    }

    if (this.passengers.every((person) => person.away)) {
      this.next('shut');
    }
  }

  shut({ isNow }) {
    this.doorsOpen = 1 - ease((this.time - 1) / 1.2);
    if (isNow(3)) {
      this.ring(2);
    }

    if (this.time > 4.2) {
      this.isBacking = true;
      this.next('leave');
    }
  }

  leave({ dt }) {
    this.isPulling = this.speed < BACKWARDS;
    this.speed = Math.min(BACKWARDS, this.speed + 0.5 * dt);
    this.moveTo(this.s + this.speed * dt);
    if (this.s > GONE) {
      this.speed = 0;
      this.isPulling = false;
      this.next('away');
    }
  }

  away() {
    if (this.time > AWAY_FOR) {
      this.isBacking = false;
      this.speed = ARRIVING;
      this.braking = ARRIVING ** 2 / 2 / (GONE - STOP);
      this.next('come');
      this.ring(1);
    }
  }

  come({ dt }) {
    this.speed = Math.max(0.1, this.speed - this.braking * dt);
    this.moveTo(Math.max(STOP, this.s - this.speed * dt));
    if (this.s === STOP) {
      this.speed = 0;
      this.next('open');
      this.passengers.forEach((person, i) => {
        person.goesAt = 2 + GET_OUT_ORDER[i] * 2.4;
      });
    }
  }

  /** Out at the front, and away along the houses. */
  open() {
    this.doorsOpen = ease((this.time - 0.6) / 1.2);
    for (const person of this.dueToGo()) {
      [person.x, person.z] = besideTram(this.pose, 0.55, FRONT_DOOR);
      person.face = this.pose.heading + Math.PI / 2;
      const beside = STOP + FRONT_DOOR;
      const spots = [
        besideTram(this.pose, 1.4, FRONT_DOOR),
        ...alongHouses(beside + 2, OUT_OF_SIGHT),
      ];
      this.send(person, spots, () => {
        person.away = person.isThere = true;
      });
    }

    if (this.passengers.every((person) => person.isThere)) {
      this.next('fill');
      this.passengers.forEach((person, i) => {
        person.isThere = false;
        person.goesAt = 4 + COME_ORDER[i] * 3;
      });
    }
  }

  /** The next ones come along the houses and wait where the others stood. */
  fill() {
    for (const person of this.dueToGo()) {
      const { home } = person;
      const spots = [...alongHouses(OUT_OF_SIGHT, home.s), atTrack(home.s, home.o)];
      [person.x, person.z] = spots[0];
      this.send(person, spots.slice(1), () => {
        person.state = 'stay';
        person.turnTo = headingAt(home);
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

  /** The height of the floor on the steps up into the tram; null on the street. */
  floorAt(x, z) {
    const { heading, x: tramX, z: tramZ } = this.pose;
    const right = (x - tramX) * Math.cos(heading) + (z - tramZ) * Math.sin(heading);
    const back = (z - tramZ) * Math.cos(heading) - (x - tramX) * Math.sin(heading);
    if (right > AT_STEP || Math.abs(back) > TRAM.halfLength) {
      return null;
    }

    const part = clamp((AT_STEP - right) / (AT_STEP - 0.7), 0, 1);
    return this.groundHeight + TRAM.floor * part;
  }
}

/** Which way somebody looks who waits. */
function headingAt({ o, s, to }) {
  const [x, z] = atTrack(s, o);
  const [toX, toZ] = atTrack(s + to[0], o + to[1]);
  return Math.atan2(toX - x, z - toZ);
}

/** A way along the middle of the sidewalk. */
function alongHouses(from, to) {
  const pieces = Math.max(1, Math.round(Math.abs(to - from) / 2));
  return Array.from({ length: pieces + 1 }, (_, i) =>
    atTrack(from + ((to - from) * i) / pieces, SIDEWALK),
  );
}

export { Tram };
