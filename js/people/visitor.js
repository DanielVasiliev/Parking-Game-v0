// Whoever comes by car: out at the driver's door, round the car and in at a house door, and some
// time later back to the car and behind the wheel. js/traffic/visitor-car.js drives the car and lets
// them out. No graphics here.
//
// Of a visitor: "ride" is the car, "hasDelivered" says that they have been in the house, and "rings"
// how often they have tried a door that somebody else was using.

import { clamp, ease } from '../numbers.js';
import { newPerson } from './person.js';
import { isUsable, placeAtVan } from './postman.js';
import { turnTowards } from './walking.js';

const STEP_OUT = 0.42; // metres from the side of the car to where they stand
const SEAT = { side: 0.2, ahead: 0.02 }; // the side as a part of the width of the car
const DOOR_AHEAD = 0.1; // metres ahead of the middle of the car
const SITS_LOWER = 0.27; // metres, than on a chair
const MOVES = 1.5; // seconds to get in or out
const DOOR_OPENS = 0.7; // seconds
const IN_HOUSE = 0.8; // metres behind the door
const ROOM_TO_PASS = 0.2; // metres beside a car
const SEES_CAR = 60; // metres
const MOST_RINGS = 5; // then they give up and drive on

function newVisitor(ride, look, random) {
  const known = { look, state: 'ride', visitor: true, speed: 1.35, ride };
  return newPerson({ ...known, hasDelivered: false }, random);
}

/** Where they stand beside the driver's door, which is on the left, and where they sit. */
function doorwayOfCar({ obstacle, spec }) {
  return {
    outside: placeAtVan(obstacle, -obstacle.hx - STEP_OUT, DOOR_AHEAD),
    seat: placeAtVan(obstacle, -spec.width * SEAT.side, SEAT.ahead),
  };
}

function carPlace(ride) {
  const [x, z] = doorwayOfCar(ride).outside;
  return { type: 'car', x, z, face: ride.obstacle.a };
}

/** Between the seat (person.sit is 1) and the street beside the car (0). */
function slideOut({ city }, person) {
  const { ride, sit } = person;
  const { outside, seat } = doorwayOfCar(ride);
  const part = ease(sit);
  person.x = outside[0] + (seat[0] - outside[0]) * part;
  person.z = outside[1] + (seat[1] - outside[1]) * part;
  person.face = ride.obstacle.a;
  person.floor = city.ground(person.x, person.z) - SITS_LOWER * part;
}

/** The driver gets out. */
function letOutOfCar(traffic, person) {
  const { ride } = person;
  Object.assign(person, {
    state: 'walk',
    pace: 0,
    step: 0,
    act: '',
    hasDelivered: false,
    rings: 0,
  });
  Object.assign(person, { pose: 'sit', sit: 1 });
  slideOut(traffic, person);
  Object.assign(person.plan, {
    phase: 'do',
    stage: 'gets out',
    time: 0,
    place: carPlace(ride),
    homeArea: [person.x, person.z],
  });
  traffic.people.push(person);
  sendOthersRound(traffic, ride.obstacle);
}

/** Whoever was going to walk where the car stands now looks for another way. */
function sendOthersRound({ errands, people }, { a, hx, hz, x, z }) {
  const isInCar = ([pointX, pointZ]) => {
    const [apartX, apartZ] = [pointX - x, pointZ - z];
    return (
      Math.abs(apartX * Math.cos(a) + apartZ * Math.sin(a)) < hx + ROOM_TO_PASS &&
      Math.abs(apartX * Math.sin(a) - apartZ * Math.cos(a)) < hz + ROOM_TO_PASS
    );
  };

  for (const person of people) {
    const { next, phase, way } = person.plan ?? {};
    if (phase !== 'go' || person.visitor || Math.hypot(person.x - x, person.z - z) > SEES_CAR) {
      continue;
    }

    const ahead = [[person.x, person.z], ...way.slice(next)];
    const leadsThroughCar = ahead.slice(1).some(([toX, toZ], i) => {
      const [fromX, fromZ] = ahead[i];
      const steps = Math.ceil(Math.hypot(toX - fromX, toZ - fromZ) / 0.4);
      return Array.from({ length: steps + 1 }, (_, k) => k / Math.max(1, steps)).some((part) =>
        isInCar([fromX + (toX - fromX) * part, fromZ + (toZ - fromZ) * part]),
      );
    });
    if (leadsThroughCar) {
      errands.planAgain(person);
    }
  }
}

/** At the start of a drive: somebody who comes out of the house in so many seconds. */
function startIndoors(traffic, person, wait) {
  const { ride } = person;
  const place = ride.stops[ride.served].place;
  if (!place) {
    return false;
  }

  const { floor, n, x, z } = place;
  Object.assign(person, { x: x - n[0] * IN_HOUSE, z: z - n[1] * IN_HOUSE, floor });
  Object.assign(person, {
    state: 'walk',
    away: true,
    face: Math.atan2(n[0], -n[1]),
    hasDelivered: true,
  });
  Object.assign(person.plan, { phase: 'do', stage: 'inside', time: 0, lasts: wait, place });
  person.plan.homeArea = [x, z];
  place.user = person;
  traffic.people.push(person);
  return true;
}

/** First the house, if the door is free, then back to the car; null while there is nothing to do. */
function chooseVisitorsPlace(person) {
  const { plan, ride } = person;
  const { place } = ride.stops[ride.served];
  if (!person.hasDelivered) {
    const isInUse = place?.user && place.user !== person;
    if (isInUse && person.rings < MOST_RINGS) {
      person.rings++;
      return null;
    }

    person.hasDelivered = true;
    if (place && !place.isShut && !isInUse) {
      return place;
    }
  }

  plan.recent = [];
  return isUsable(ride) ? carPlace(ride) : null;
}

/** What they do at the car, every step of time. */
function getInOrOutOfCar(errands, person, dt) {
  const { plan, ride } = person;
  plan.ownPace = 0;
  if (plan.stage === 'gets out') {
    person.sit = clamp(1 - (plan.time - DOOR_OPENS) / MOVES, 0, 1);
    slideOut(errands, person);
    if (!person.sit) {
      person.pose = '';
      person.floor = null;
      errands.think(person, 0.3);
    }

    return;
  }

  if (plan.stage === 'gets in') {
    person.sit = clamp((plan.time - DOOR_OPENS) / MOVES, 0, 1);
    if (person.sit) {
      person.pose = 'sit';
      slideOut(errands, person);
    }

    if (person.sit === 1) {
      takeTheWheel(errands.traffic, person);
    }

    return;
  }

  const { outside } = doorwayOfCar(ride);
  const isElsewhere = Math.hypot(outside[0] - person.x, outside[1] - person.z) > 0.6;
  if (isElsewhere || !isUsable(ride)) {
    errands.finish(person, 0.5); // somebody has pushed the car
  } else if (turnTowards(person, plan.place.face, dt, 2.8) < 0.2 || plan.time > 3) {
    plan.stage = 'gets in';
    plan.time = 0;
  }
}

function takeTheWheel(traffic, person) {
  const index = traffic.people.indexOf(person);
  if (index >= 0) {
    traffic.people.splice(index, 1);
  }

  traffic.errands.think(person);
  Object.assign(person, { floor: null, pose: '', sit: 0, state: 'ride' });
  person.ride.ready = true;
}

/** Whether the driver's door stands open. */
const isCarDoorOpen = ({ plan, state }) =>
  state !== 'ride' &&
  plan?.phase === 'do' &&
  plan.place?.type === 'car' &&
  (plan.stage === 'gets in' || plan.stage === 'gets out');

export {
  chooseVisitorsPlace,
  doorwayOfCar,
  getInOrOutOfCar,
  isCarDoorOpen,
  letOutOfCar,
  newVisitor,
  startIndoors,
};
