// The people who take the trams. At each stop they have something
// to do nearby, a shop or a bench, then they go to the stop, wait, and get in at the rear. In the
// tram they are out of sight, and at another stop they come out at the front. Otherwise they are
// like everybody in town (errands.js); js/traffic/loop-tram.js drives them. No graphics here.
//
// Of a traveller: "ride" is the tram, "stop" the number of the stop where they are, or got in,
// "goal" the one they ride to, and
// "hasDelivered" says that they have done what they came for.

import { clamp } from '../numbers.js';
import { TRAM, besideTram } from '../town/tram-line.js';
import { newPerson } from './person.js';

const [FRONT_DOOR, REAR_DOOR] = TRAM.doors;
const OUTSIDE = 1.95; // metres to the right of the middle of the tram: in front of the steps
const INSIDE = 0.5;
const FOOT_OF_STEPS = 1.75;
const TOP_OF_STEPS = 0.7;
const NEARBY = 38; // metres from the stop that they go on foot
const DOORS_STAY_OPEN = 2.4; // seconds after the tram has stopped until somebody gets in
const WAITING = 2; // the first ones of them wait at their stops, the others sit in the tram

function newTraveller(ride, { bag, from, goal, look, luck }, random) {
  const known = {
    look,
    bag,
    luck,
    ride,
    goal,
    stop: from,
    state: 'ride',
    traveller: true,
    speed: 1.3,
  };
  return newPerson({ ...known, hasDelivered: false }, random);
}

/**
 * At the start: two at each stop, as if they had been waiting for a while, as long as there are any.
 * For the tram across town as many as find a place at the first stop, where all of them are.
 */
function placeTravellers(traffic, { stops, travellers }) {
  const areAtFirst = travellers.every(({ stop }) => stop === 0);
  travellers.forEach((person, i) => {
    const { stop } = person;
    const number = areAtFirst ? i : Math.floor(i / stops.length);
    const place = stops[stop].waiting[number];
    traffic.errands.enlist(person);
    person.state = 'ride';
    if (number >= (areAtFirst ? stops[stop].waiting.length : WAITING)) {
      return;
    }

    const { face, x, z } = place;
    Object.assign(person, { x, z, face, state: 'walk', hasDelivered: true });
    Object.assign(person.plan, { phase: 'do', stage: 'arrives', time: 0, place, homeArea: [x, z] });
    place.user = person;
    traffic.people.push(person);
  });
}

const poseOf = ({ obstacle }) => ({ x: obstacle.x, z: obstacle.z, heading: obstacle.a });

/** Where they stand before they get in or after they got out, and where they are gone from sight. */
function doorwayOfTram({ plan, ride }) {
  const door = plan.stage === 'gets out' ? FRONT_DOOR : REAR_DOOR;
  const pose = poseOf(ride);
  return { outside: besideTram(pose, OUTSIDE, door), inside: besideTram(pose, INSIDE, door) };
}

/** The height of the floor under them on the steps, above the street. */
function heightOnSteps({ ride, x, z }) {
  const { heading, x: tramX, z: tramZ } = poseOf(ride);
  const right = (x - tramX) * Math.cos(heading) + (z - tramZ) * Math.sin(heading);
  return TRAM.floor * clamp((FOOT_OF_STEPS - right) / (FOOT_OF_STEPS - TOP_OF_STEPS), 0, 1);
}

/** Whether somebody is on the steps, so that the doors must stay open. */
const isAtDoor = ({ plan, state }) =>
  state !== 'ride' &&
  plan.place?.type === 'tram' &&
  /^gets/.test(plan.stage) &&
  plan.phase === 'do';

/** Whether one can get in at this stop now. */
const isOpenFor = ({ ride, stop }) =>
  ride.parked && !ride.ready && ride.served === stop && ride.readyFor > DOORS_STAY_OPEN;

function tramPlace(person) {
  const pose = poseOf(person.ride);
  const [x, z] = besideTram(pose, OUTSIDE, REAR_DOOR);
  return { type: 'tram', x, z, face: pose.heading - Math.PI / 2 };
}

function letOutOfTram(traffic, person) {
  const { plan, ride } = person;
  const pose = poseOf(ride);
  const [x, z] = besideTram(pose, INSIDE, FRONT_DOOR);
  const face = pose.heading + Math.PI / 2;
  Object.assign(person, { x, z, face, state: 'walk', pace: 0, step: 0, act: '' });
  Object.assign(person, { stop: ride.served, hasDelivered: false });
  Object.assign(plan, {
    phase: 'do',
    stage: 'gets out',
    time: 0,
    place: tramPlace(person),
    homeArea: [x, z],
  });
  person.floor = traffic.city.ground(x, z) + heightOnSteps(person);
  traffic.people.push(person);
}

/** Into the tram and out of sight. */
function takeSeat(traffic, person) {
  const index = traffic.people.indexOf(person);
  if (index >= 0) {
    traffic.people.splice(index, 1);
  }

  traffic.errands.think(person);
  person.goal = chooseGoal(traffic.errands, person);
  person.floor = null;
  person.state = 'ride';
}

/** Any other stop. With only one other there is nothing to choose. */
function chooseGoal(errands, person) {
  const { ride, stop } = person;
  const others = ride.stops.length - 1;
  const further = others > 1 ? Math.floor(errands.diceOf(person)() * others) : 0;
  return (stop + 1 + further) % ride.stops.length;
}

/** What they came for, then the tram if it is there, or a place at the stop. */
function chooseTravellersPlace(errands, person) {
  const { ride, stop } = person;
  if (!person.hasDelivered) {
    person.hasDelivered = true;
    const errand = chooseNearby(errands, person);
    if (errand) {
      return errand;
    }
  }

  if (isOpenFor(person)) {
    return tramPlace(person);
  }

  return ride.stops[stop].waiting.find(({ user }) => !user) ?? null;
}

function chooseNearby(errands, person) {
  const [stopX, stopZ] = person.plan.homeArea;
  const list = errands.places.filter(
    (place) =>
      ['shop', 'window', 'bench'].includes(place.type) &&
      errands.canGoTo(person, place) &&
      errands.wish(person, place.type) > 0 &&
      Math.hypot(place.x - stopX, place.z - stopZ) < NEARBY,
  );
  return list[Math.floor(errands.diceOf(person)() * list.length)];
}

export {
  chooseTravellersPlace,
  doorwayOfTram,
  heightOnSteps,
  isAtDoor,
  isOpenFor,
  letOutOfTram,
  newTraveller,
  placeTravellers,
  takeSeat,
};
