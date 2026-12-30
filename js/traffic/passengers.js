// People who wait for a train or a tram, get in, and come out of it again. Those who run the
// timetable (railway.js, tram.js) say who goes when, and which way. No graphics here.

import { clamp, wrapAngle } from '../numbers.js';
import { stride } from '../people/gait.js';
import { Line } from './line.js';

class Passengers {
  /** "chance" are dice of their own, so nobody else in town does anything differently. */
  constructor(chance) {
    this.chance = chance;
    this.passengers = [];
    this.time = 0; // seconds in this phase of the timetable
  }

  /** "home" says who they are and what they do while they wait at the place [x, z]. */
  newPerson(home, [x, z], face, size) {
    return {
      x,
      z,
      face,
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

  /** Those whose turn it is now. Each comes up once. */
  *dueToGo() {
    for (const person of this.passengers) {
      if (person.goesAt !== null && this.time > person.goesAt) {
        person.goesAt = null;
        yield person;
      }
    }
  }

  /** On foot along these spots [x, z] in the town. "whenThere" is called at the end. */
  send(person, spots, whenThere) {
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

  /** The height of the floor where somebody steps up; null on the ground. */
  floorAt() {
    return null;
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
}

export { Passengers };
