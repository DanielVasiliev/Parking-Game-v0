// A rally: some stand, some walk round in a ring. They have their places and go back to them. One
// calls the first word through the megaphone, everybody answers with the second.
//
// People of a rally also have: "post", the place where they stand, or "ring", the line they walk;
// "raised", how far up they hold their sign, and "atMouth" the same for the megaphone.

import { clamp, dice } from '../numbers.js';
import { Line } from '../traffic/line.js';
import { sizeOf } from './person.js';

const ROUND = 1.9; // seconds for call and answer
const ANSWER = 0.85; // seconds from the call to the answer

class Rally {
  constructor(traffic, plan) {
    this.traffic = traffic;
    this.time = -3; // below 0 between two songs
    this.songs = plan.songs;
    this.song = plan.songs[0];
    this.chance = dice(1931);
    this.people = plan.stand.map((known) =>
      this.newMember({ ...known, state: 'stay', post: [known.x, known.z, known.face] }),
    );
    const ring = new Line(plan.ring);
    plan.walk.forEach((known, i) => {
      const along = (ring.len * i) / plan.walk.length;
      const person = this.newMember({ ...known, line: ring, ring, along, state: 'walk' });
      placeOnLine(person);
      this.people.push(person);
    });
    traffic.people.push(...this.people);
  }

  newMember(known) {
    return {
      clock: this.chance() * 9,
      size: sizeOf(known.look),
      quick: 0.85 + this.chance() * 0.3,
      wits: 0.5 + this.chance() * 1.1,
      pace: 0,
      phase: this.chance() * 6,
      notice: 0,
      saw: false,
      react: 0,
      rest: 0,
      direction: 1,
      speed: 0.62,
      turnRate: 0,
      raised: 0,
      rally: true,
      ...known,
    };
  }

  step(dt) {
    const able = this.people.filter(
      (person) => !person.doll && (person.state === 'stay' || person.state === 'walk'),
    );
    const leader = able.find((person) => person.holds.kind === 'horn');
    const before = this.time;
    this.time += dt;
    if (able.length < 5) {
      this.time = Math.min(this.time, -4);
    }

    const round = Math.floor(this.time / ROUND);
    const inRound = this.time - round * ROUND;
    if (this.time >= 0) {
      if (before < 0) {
        this.song = this.songs[Math.floor(this.chance() * this.songs.length)];
      }

      if (this.time < ROUND * this.song.times) {
        const isNewRound = before < 0 || Math.floor(before / ROUND) < round;
        this.sing({ able, leader, dt, inRound, isNewRound });
      } else {
        this.time = -9 - this.chance() * 9;
      }
    }

    for (const person of this.people) {
      this.moveArms(person, leader, inRound, dt);
    }
  }

  sing({ able, leader, dt, inRound, isNewRound }) {
    const { events } = this.traffic;
    if (isNewRound && leader) {
      const { look, x, z } = leader;
      events.push({ type: 'chant', word: this.song.call, x, z, look });
    }

    if (inRound >= ANSWER && inRound - dt < ANSWER) {
      const [{ x, z }] = this.people;
      events.push({ type: 'chant', word: this.song.answer, x, z, many: able.length });
    }
  }

  moveArms(person, leader, inRound, dt) {
    person.lateFor ??= Math.abs(Math.sin(this.chance() * 9)) * 0.12;
    const isLeader = person === leader;
    const sinceWord = this.time < 0 ? -1 : inRound - person.lateFor - (isLeader ? 0 : ANSWER);
    const goal = sinceWord > 0 && sinceWord < 0.7 ? Math.sin((sinceWord / 0.7) * Math.PI) : 0;
    person.raised += (goal - person.raised) * Math.min(1, dt * 14);
    if (person.holds.kind === 'horn') {
      const isCalling = this.time > -0.6 && isLeader;
      const change = isCalling ? dt * 2.2 : -dt * 1.6;
      person.atMouth = clamp((person.atMouth || 0) + change, 0, 1);
    }
  }

  /** Whether the one in front in the ring is too close. */
  isBehindSomeone(person) {
    const { ring } = person;
    return this.people.some(
      (other) =>
        other !== person &&
        other.line === ring &&
        (other.along - person.along + ring.len) % ring.len < 1.9,
    );
  }
}

/** Puts somebody at their place on the line they walk on, facing the way they go. */
function placeOnLine(person) {
  const { along, direction, line } = person;
  const [x, z] = line.at(along);
  const [nextX, nextZ] = line.at(along + 0.3 * direction);
  person.x = x;
  person.z = z;
  if (Math.hypot(nextX - x, nextZ - z) > 0.01) {
    person.face = Math.atan2(nextX - x, z - nextZ);
  }
}

/** After a fall: back to the others. */
function walkBack(person) {
  const { post, ring, x, z } = person;
  person.rejoinAt = ring ? ring.nearest([x, z]) : 0;
  const [toX, toZ] = ring ? ring.at(person.rejoinAt) : post;
  person.pose = '';
  person.state = 'walk';
  person.pace = 0;
  person.along = 0;
  person.line = new Line([
    [x, z],
    [toX + 0.001, toZ],
  ]);
  if (person.line.len < 0.25) {
    rejoin(person);
  }
}

function rejoin(person) {
  if (person.ring) {
    person.line = person.ring;
    person.along = person.rejoinAt;
    person.state = 'walk';
  } else {
    person.line = null;
    person.state = 'stay';
    person.pace = person.step = 0;
    person.turnBackTo = person.post[2];
  }

  person.rejoinAt = undefined;
}

export { Rally, placeOnLine, walkBack, rejoin };
