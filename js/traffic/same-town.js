// Keeps the two towns of an online match the same. Each phone runs all of its town by itself, and
// what happens near a car can turn out a little different on the other phone. So for everybody and
// everything the phone whose car is nearest decides: it tells where they are, and the other one
// puts right what it has elsewhere. No graphics in here.
//
// Both towns count the same steps of time. Every 60 steps (a "tick") each phone writes down where
// everybody is and tells the other one about those it decides for. The other compares that with its
// own notes of the same tick:
//   people, riders   whoever is somewhere else, or is up to something else, is asked for. The answer
//                    is all that decides what they do next (whole-state.js), and they catch up.
//   falling people   are only moved: how they lie may differ
//   things           that move or have moved are put in the same place (driving/moved-things.js)
//
// A message is { tick, people, riders, things, touched } or { ask } or { at, whole }, each with
// "type". People and riders go by their number in the lists of this class, the same on both phones.

import { layThing, moveThing, putBack, readThing } from '../driving/moved-things.js';
import { wrapAngle } from '../numbers.js';
import { knockDown, stepSomebody } from '../people/reactions.js';
import { followLine } from './detour.js';
import { LOOK_EVERY, stepRider } from './rider.js';
import { readPerson, readRider, writePerson, writeRider } from './whole-state.js';

const TICK = 60; // steps
const REMEMBERS = 15; // ticks
const NEAR = 45; // metres from a car: those are told about in every tick
const TURNS = 10; // the others in every tenth, and not all at once
const ASTRAY = { person: 0.25, rider: 0.4 }; // metres that nobody notices
const ASK_AGAIN = 5; // ticks
const PATIENCE = 5; // ticks: a fall may end a little later here, a decision be made a little later
const AT_ONCE = 6; // people or riders in one answer
const MOST_ROWS = 400; // in a message from the other phone
const LONGEST_CATCH_UP = 300; // steps
const FELL_LATELY = 9; // seconds
const GLIDE = 0.6; // seconds for walking or driving over to the right place
const DRAG = 0.45; // how much of the way somebody who lies elsewhere is moved in one tick
const JUMP = 4; // metres: too far for that
const MOVED = 0.03; // metres

const PERSON = { up: 0, falls: 1, rises: 2, rides: 3 };
const RIDER = { drives: 0, detour: 1, crashed: 2, parked: 3 };

const cm = (value) => Math.round(value * 100) / 100;
const exact = (value) => Math.round(value * 1000) / 1000;
const isRow = (row, least) =>
  Array.isArray(row) &&
  row.length >= least &&
  Number.isInteger(row[0]) &&
  row.every(Number.isFinite);

class SameTown {
  /** "send" gets a message for the other phone. "traffic" must have its rival already. */
  constructor(traffic, run, send) {
    this.traffic = traffic;
    this.run = run;
    this.send = send;
    const { city, errands, lines, rally, riders } = traffic;
    const onFoot = traffic.people.filter((person) => !person.rail);
    const onWheels = riders
      .flatMap(
        ({ person, postman, travellers, visitor }) => travellers ?? person ?? postman ?? visitor,
      )
      .filter((person) => person && !onFoot.includes(person));
    this.people = [...onFoot, ...onWheels].map((person) => ({ who: person, kind: 'person' }));
    this.riders = riders.map((rider) => ({ who: rider, kind: 'rider' }));
    this.things = city.obstacles
      .filter(({ body, mass }) => body || mass)
      .map((obstacle) => ({
        obstacle,
        home: { x: obstacle.x, z: obstacle.z, a: obstacle.a },
        rider: riders.find((rider) => rider.obstacle === obstacle),
      }));
    // what whole-state.js needs to know
    this.town = {
      people: this.people.map(({ who }) => who),
      places: errands.places,
      lines,
      ring: rally?.people.find(({ ring }) => ring)?.ring,
    };
    this.notes = new Map(); // by tick: { people, riders }
    this.waiting = []; // messages about a moment that has not come here yet
    this.gliding = []; // see glide
    this.corrected = 0; // how often somebody was put right, for the tests
  }

  get steps() {
    return this.traffic.steps;
  }

  /** Whether this phone decides for what is at a spot. */
  isOurs(x, z) {
    const { traffic } = this;
    return traffic.carNear({ x, z }) === traffic.player;
  }

  /** After each step of the town. */
  step(dt) {
    this.glide(dt);
    if (this.steps % TICK === 0) {
      const tick = this.steps / TICK;
      this.takeNotes(tick);
      this.tell(tick);
    }

    if (this.waiting.length) {
      const due = this.waiting.filter(({ step }) => step <= this.steps);
      this.waiting = this.waiting.filter(({ step }) => step > this.steps);
      due.forEach(({ message }) => this.hear(message));
    }
  }

  // ---------- where everybody is

  takeNotes(tick) {
    const inTown = new Set(this.traffic.people);
    const people = this.people.map(({ who }, id) => this.personRow(who, id, inTown));
    const riders = this.riders.map(({ who }, id) => riderRow(who, id));
    this.people.forEach((entry, id) => {
      if ([PERSON.falls, PERSON.rises].includes(people[id][3])) {
        entry.fellAt = this.steps;
      }
    });
    this.notes.set(tick, { people, riders });
    this.notes.delete(tick - REMEMBERS);
  }

  /** [number, x, z, what they do, where they are going, and for those who fall their speed]. */
  personRow(person, id, inTown) {
    const { doll, plan, x, z } = person;
    if (!inTown.has(person)) {
      return [id, 0, 0, PERSON.rides, -1];
    }

    const goal = plan?.place ? this.town.places.indexOf(plan.place) : -1;
    if (!doll) {
      return [id, cm(x), cm(z), PERSON.up, goal];
    }

    const speed = doll.bodies?.[0].linvel() ?? { x: 0, z: 0 };
    const [rootX, , rootZ] = doll.pose.root;
    const isRising = doll.phase !== 'fall';
    const state = isRising ? PERSON.rises : PERSON.falls;
    return [id, cm(rootX), cm(rootZ), state, -1, cm(speed.x), cm(speed.z)];
  }

  // ---------- telling the other phone

  tell(tick) {
    const { people, riders } = this.notes.get(tick);
    const cars = [this.traffic.player, this.traffic.rival];
    const isDue = (id, x, z) =>
      (id + tick) % TURNS === 0 ||
      cars.some(({ position }) => Math.hypot(position[0] - x, position[2] - z) < NEAR);
    const places = this.people.map(({ who }, id) =>
      people[id][3] === PERSON.rides ? this.seatOf(who) : { x: people[id][1], z: people[id][2] },
    );
    const message = {
      type: 'town',
      tick,
      people: people.filter(
        ([id]) => isDue(id, places[id].x, places[id].z) && this.isOurs(places[id].x, places[id].z),
      ),
      riders: riders.filter(([id, x, z]) => isDue(id, x, z) && this.isOurs(x, z)),
      things: this.thingRows(tick),
    };
    if (tick % TURNS === 0) {
      message.touched = this.touchedThings().filter((id) => {
        const { x, z } = this.things[id].obstacle;
        return this.isOurs(x, z);
      });
    }

    this.send(message);
  }

  /** The scooter, mail van or tram that belongs to somebody, if any. */
  seatOf(person) {
    return (
      person.ride?.obstacle ??
      this.traffic.riders.find((rider) => rider.person === person)?.obstacle
    );
  }

  /** The numbers of things that are not as they were at the start. */
  touchedThings() {
    const list = [];
    this.things.forEach((thing, id) => {
      if (isTouched(thing)) {
        list.push(id);
      }
    });
    return list;
  }

  /** [number, place, turn, and the speeds of what moves]. What lies still is told about in turns. */
  thingRows(tick) {
    const rows = [];
    for (const id of this.touchedThings()) {
      const thing = this.things[id];
      const { obstacle } = thing;
      if (!obstacle.loose || !this.isOurs(obstacle.x, obstacle.z)) {
        continue;
      }

      const parts = readThing(obstacle);
      const isMoving = parts.length > 2;
      thing.stillFor = isMoving ? 0 : (thing.stillFor ?? 0) + 1;
      if (isMoving || thing.stillFor < 3 || (id + tick) % TURNS === 0) {
        rows.push([id, ...parts.flat().map(exact)]);
      }
    }

    return rows;
  }

  // ---------- what the other phone says

  /** Anything can come in here. What makes no sense is left out. */
  hear(message) {
    const { ask, at, tick, whole } = message;
    const step = Number.isInteger(tick) ? tick * TICK : at;
    if (Number.isInteger(step) && step > this.steps) {
      if (step - this.steps < LONGEST_CATCH_UP * 4 && this.waiting.length < 100) {
        this.waiting.push({ step, message });
      }

      return;
    }

    if (Array.isArray(ask)) {
      this.answer(ask);
    } else if (Array.isArray(whole) && Number.isInteger(at)) {
      whole.slice(0, AT_ONCE).forEach((data) => this.putRight(data, at));
    } else if (Number.isInteger(tick)) {
      this.compare(message);
    }
  }

  compare({ tick, people, riders, things, touched }) {
    const rows = (list, least) =>
      Array.isArray(list) ? list.slice(0, MOST_ROWS).filter((row) => isRow(row, least)) : [];
    const age = (this.steps / TICK - tick) * TICK * (1 / 300);
    for (const row of rows(things, 8)) {
      this.compareThing(row, age);
    }

    if (Array.isArray(touched)) {
      this.putBackOthers(new Set(touched));
    }

    const notes = this.notes.get(tick);
    if (!notes) {
      return; // too long ago
    }

    const lost = [
      ...rows(people, 5).filter((row) => this.isPersonLost(row, notes.people[row[0]], tick)),
      ...rows(riders, 4).filter((row) => this.isRiderLost(row, notes.riders[row[0]], tick)),
    ];
    const ids = lost.map((row) => (row.length > 4 ? ['person', row[0]] : ['rider', row[0]]));
    for (let i = 0; i < ids.length; i += AT_ONCE) {
      this.send({ type: 'town', ask: ids.slice(i, i + AT_ONCE) });
    }
  }

  isPersonLost([id, x, z, state, goal, vx = 0, vz = 0], own, tick) {
    const entry = this.people[id];
    const isElsewhere = state !== PERSON.rides && this.isOurs(x, z);
    if (!own || isElsewhere || tick * TICK <= entry.rightSince) {
      return false;
    }

    const { traffic } = this;
    const person = entry.who;
    const [, ownX, ownZ, ownState, ownGoal] = own;
    if (state === PERSON.falls || state === PERSON.rises) {
      if (person.doll && ownState !== PERSON.rides) {
        entry.shift = { x: (x - ownX) * DRAG, z: (z - ownZ) * DRAG, left: TICK };
      } else if (
        !person.doll &&
        state === PERSON.falls &&
        traffic.city.loose &&
        traffic.people.includes(person) &&
        !(this.steps - entry.fellAt < FELL_LATELY * 300)
      ) {
        // They fall where they are and slide over: put there at once, they could end up inside a car.
        const shift = { x: x - person.x, z: z - person.z, left: TICK };
        knockDown(traffic, person, [vx, vz], undefined, true);
        entry.shift = shift;
      }

      return false;
    }

    if (state === PERSON.rides) {
      return this.isOdd(entry, ownState !== PERSON.rides, tick, PATIENCE);
    }

    const isFar = Math.hypot(x - ownX, z - ownZ) > ASTRAY.person;
    if (ownState !== PERSON.up) {
      return this.isOdd(entry, true, tick, PATIENCE);
    }

    return this.isOdd(entry, isFar || goal !== ownGoal, tick, isFar ? 1 : PATIENCE);
  }

  isRiderLost([id, x, z, state], own, tick) {
    const entry = this.riders[id];
    if (!own || this.isOurs(x, z) || tick * TICK <= entry.rightSince) {
      return false;
    }

    const [, ownX, ownZ, ownState] = own;
    if (state === RIDER.crashed) {
      // "things" says where the car is, and that sets off the rest
      return this.isOdd(entry, ownState !== RIDER.crashed, tick, PATIENCE);
    }

    const isFar = Math.hypot(x - ownX, z - ownZ) > ASTRAY.rider;
    const isOther = state !== ownState;
    return this.isOdd(entry, isFar || isOther, tick, isFar && !isOther ? 1 : 2);
  }

  /** Whether something has been wrong for some ticks, and nobody has asked about it lately. */
  isOdd(entry, isWrong, tick, ticks) {
    if (!isWrong) {
      entry.oddSince = null;
      return false;
    }

    entry.oddSince ??= tick;
    if (tick - entry.oddSince < ticks - 1 || tick - entry.askedAt < ASK_AGAIN) {
      return false;
    }

    entry.askedAt = tick;
    return true;
  }

  // ---------- putting right

  entryOf(kind, id) {
    return Number.isInteger(id) ? { person: this.people, rider: this.riders }[kind]?.[id] : null;
  }

  answer(list) {
    const whole = [];
    for (const item of list.slice(0, AT_ONCE)) {
      const [kind, id] = Array.isArray(item) ? item : [];
      const { who } = this.entryOf(kind, id) ?? {};
      if (who && kind === 'rider') {
        whole.push([kind, id, writeRider(who, this.town)]);
      } else if (who && !who.doll) {
        const isInTown = this.traffic.people.includes(who) ? 1 : 0;
        whole.push([kind, id, writePerson(who, this.town), isInTown]);
      }
    }

    if (whole.length) {
      this.send({ type: 'town', at: this.steps, whole });
    }
  }

  /** "at" is the step of time that the answer is about. */
  putRight(item, at) {
    const [kind, id, data, isInTown] = Array.isArray(item) ? item : [];
    const entry = this.entryOf(kind, id);
    if (!entry || this.steps - at > LONGEST_CATCH_UP) {
      return;
    }

    try {
      const isStrange = kind === 'person' && !isInTown && !this.seatOf(entry.who);
      if (isStrange) {
        throw new Error('Only riders can be out of town');
      }

      if (kind === 'person') {
        this.putPersonRight(entry.who, readPerson(data, this.town, entry.who), !!isInTown, at);
      } else {
        this.putRiderRight(entry.who, readRider(data, this.town, entry.who), at);
      }
    } catch (error) {
      console.warn('The other phone sent something odd', error);
      return;
    }

    entry.rightSince = this.steps;
    entry.oddSince = null;
    this.corrected++;
  }

  putPersonRight(person, state, isInTown, at) {
    const { traffic } = this;
    const { errands } = traffic;
    const before = { x: person.x, z: person.z };
    person.doll?.removeBodies();
    if (person.doll) {
      person.doll.phase = 'done';
      person.doll = null;
    }

    if (person.plan?.place?.user === person) {
      person.plan.place.user = null;
    }

    Object.assign(person, state);
    if (person.plan) {
      person.plan.isQueued = errands.queue.includes(person);
      if (person.plan.place) {
        person.plan.place.user = person;
      }
    }

    const index = traffic.people.indexOf(person);
    const wasInTown = index >= 0;
    if (isInTown && index < 0) {
      traffic.people.push(person);
    } else if (!isInTown && index >= 0) {
      traffic.people.splice(index, 1);
    }

    for (let step = at; step < this.steps && isInTown && !person.doll; step++) {
      stepSomebody(traffic, person, 1 / 300, this.run);
    }

    if (wasInTown && isInTown && !person.doll) {
      this.startGlide(person, { x: before.x - person.x, z: before.z - person.z }, person);
    }
  }

  putRiderRight(rider, { state, at: place }, at) {
    const { traffic } = this;
    const { obstacle } = rider;
    const { city } = traffic;
    const before = { along: rider.along, line: rider.line, x: obstacle.x, z: obstacle.z };
    const wasOnLine = !rider.detour && !rider.gone;
    Object.assign(rider, state);
    if (rider.gone) {
      return; // the car itself is one of the things
    }

    city.loose?.drop(obstacle);
    obstacle.gone = null;
    obstacle.done = false;
    obstacle.driven = !rider.parked;
    Object.assign(obstacle, place);
    if (obstacle.body) {
      Object.assign(obstacle.body, { awake: false, vx: 0, vz: 0, w: 0 });
    }

    const isParked = rider.parked && !rider.ready;
    for (let step = at; step < this.steps && !isParked && !rider.gone; step++) {
      const looks = step % LOOK_EVERY === 0;
      stepRider(traffic, rider, 1 / 300, traffic.carNear(obstacle), this.run, looks);
    }

    if (rider.gone || isParked) {
      return;
    }

    const along = before.along - rider.along;
    if (wasOnLine && !rider.detour && before.line === rider.line && Math.abs(along) < JUMP) {
      this.startGlide(rider, { along }, rider);
      followLine(rider);
    } else if (rider.detour) {
      this.startGlide(obstacle, { x: before.x - obstacle.x, z: before.z - obstacle.z }, rider);
    }
  }

  /** Starts from where it was, "off" from the right place, and gets there in a moment. */
  startGlide(what, off, who) {
    this.gliding = this.gliding.filter((glide) => glide.who !== who);
    if (Math.hypot(...Object.values(off)) > JUMP) {
      return;
    }

    for (const [axis, distance] of Object.entries(off)) {
      what[axis] += distance;
    }

    this.gliding.push({ what, off, who, left: GLIDE });
  }

  glide(dt) {
    for (const { shift, who } of this.people) {
      if (shift?.left > 0 && who.doll) {
        shift.left--;
        who.doll.shift(shift.x / TICK, shift.z / TICK);
      }
    }

    if (!this.gliding.length) {
      return;
    }

    for (const glide of this.gliding) {
      const { off, what, who } = glide;
      const part = Math.min(dt, glide.left) / GLIDE;
      glide.left = who.doll || who.gone ? 0 : glide.left - dt;
      for (const [axis, distance] of Object.entries(off)) {
        what[axis] -= distance * part;
      }
    }

    this.gliding = this.gliding.filter(({ left }) => left > 0);
  }

  // ---------- things

  compareThing([id, ...numbers], age) {
    const { loose } = this.traffic.city;
    const { obstacle } = this.things[id] ?? {};
    const isMoving = numbers.length === 13;
    const [x, y, z] = numbers;
    if (!loose || !obstacle || (!isMoving && numbers.length !== 7) || this.isOurs(x, z)) {
      return;
    }

    const turn = numbers.slice(3, 7);
    const length = Math.hypot(...turn);
    const isInTown = Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) < 1000;
    if (
      !isInTown ||
      Math.abs(length - 1) > 0.05 ||
      numbers.slice(7).some((n) => Math.abs(n) > 60)
    ) {
      return;
    }

    if (isMoving) {
      const speed = numbers.slice(7, 10);
      const place = [x + speed[0] * age, y, z + speed[2] * age];
      moveThing(loose, obstacle, { place, turn, speed, spin: numbers.slice(10) });
      return;
    }

    const isSame = obstacle.loose && isTouched(this.things[id]) && isAt(obstacle, numbers);
    if (!isSame) {
      layThing(loose, obstacle, { place: [x, y, z], turn });
    }
  }

  /** What was hit here but not on the other phone stands up again. */
  putBackOthers(touched) {
    const { loose } = this.traffic.city;
    this.things.forEach((thing, id) => {
      const { home, obstacle, rider } = thing;
      const isWrong =
        loose &&
        !rider &&
        !touched.has(id) &&
        isTouched(thing) &&
        !this.isOurs(obstacle.x, obstacle.z);
      thing.wrongFor = isWrong ? (thing.wrongFor ?? 0) + 1 : 0;
      if (thing.wrongFor > 1) {
        thing.wrongFor = 0;
        putBack(loose, obstacle, home);
      }
    });
  }
}

/** [number, x, z, what they do]. */
function riderRow({ detour, gone, obstacle, parked }, id) {
  const isCrashed = gone || obstacle.gone || obstacle.body?.awake;
  const state = isCrashed
    ? RIDER.crashed
    : parked
      ? RIDER.parked
      : detour
        ? RIDER.detour
        : RIDER.drives;
  return [id, cm(obstacle.x), cm(obstacle.z), state];
}

function isTouched({ home, obstacle, rider }) {
  const { body, gone, x, z } = obstacle;
  if (gone || body?.awake || rider?.gone) {
    return true;
  }

  return (
    !rider &&
    !!obstacle.loose &&
    (Math.hypot(x - home.x, z - home.z) > MOVED || Math.abs(wrapAngle(obstacle.a - home.a)) > 0.02)
  );
}

function isAt(obstacle, numbers) {
  const [place, turn, speed] = readThing(obstacle);
  const off = Math.hypot(...place.map((value, i) => value - numbers[i]));
  const alike = Math.abs(turn.reduce((sum, value, i) => sum + value * numbers[i + 3], 0));
  return !speed && off < 0.04 && alike > 0.999;
}

export { SameTown };
