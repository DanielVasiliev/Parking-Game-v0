// The postmen: out of the van at the kerb, over to the door or mailbox, a few letters into the slot,
// and back. js/traffic/mail-van.js drives the van and lets them out. What they do at each place is in
// doing.js. No graphics here.

import { clamp } from '../numbers.js';
import { newPerson } from './person.js';

const VAN_FLOOR = 0.2; // metres above the sidewalk
// The sliding door on the right side of the van, as metres to the right and ahead of its middle.
const DOOR_AHEAD = 0.16;
const INSIDE = 0.22;
const STEP_OUT = 0.34; // metres from the side of the van to where they stand
const STRAIGHT_WAY = 9; // metres at most
const ELBOW_ROOM = 0.2; // metres
const BESIDE_VAN = 0.05; // the same beside their own van, where they stand close

function newPostman(ride, random) {
  const known = { look: ride.driver, state: 'ride', postman: true, speed: 1.35, ride };
  return newPerson({ ...known, hasDelivered: false }, random);
}

/** A place beside or in a van or car: metres to the right and ahead of its middle. */
function placeAtVan({ a: heading, x, z }, right, ahead) {
  const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
  return [x + cos * right + sin * ahead, z + sin * right - cos * ahead];
}

/** Where they stand before they get in, and where they are gone from sight. */
const doorwayOf = ({ obstacle }) => ({
  outside: placeAtVan(obstacle, obstacle.hx + STEP_OUT, DOOR_AHEAD),
  inside: placeAtVan(obstacle, INSIDE, DOOR_AHEAD),
});

/** How far they are from the side of the van, in metres: less than 0 inside. */
function outOf({ ride, x, z }) {
  const { a: heading, hx, x: vanX, z: vanZ } = ride.obstacle;
  return (x - vanX) * Math.cos(heading) + (z - vanZ) * Math.sin(heading) - hx;
}

/** 0 with the feet in the street, 1 with the feet in the van. */
const howFarInside = (person) => clamp((0.1 - outOf(person)) / 0.25, 0, 1);

/** How low they stoop for the roof of the van, 0 to 1. */
const howLow = (person) => clamp((STEP_OUT - 0.02 - outOf(person)) / 0.28, 0, 1);

/** Not while it still rolls after a hit, or when it lies on its side. */
function isUsable({ obstacle }) {
  const { body, pose } = obstacle;
  const isOnItsSide = pose && 1 - 2 * (pose.q[0] ** 2 + pose.q[2] ** 2) < 0.93;
  return !body.awake && !isOnItsSide;
}

/** Puts the postman in the street, in the doorway of the van. */
function letOut(traffic, person) {
  const { ride } = person;
  const [x, z] = doorwayOf(ride).inside;
  const { a: heading } = ride.obstacle;
  const face = heading + Math.PI / 2;
  Object.assign(person, { x, z, face, state: 'walk', pace: 0, step: 0, hasDelivered: false });
  Object.assign(person, { floor: traffic.city.ground(x, z) + VAN_FLOOR, act: '' });
  Object.assign(person.plan, {
    phase: 'do',
    stage: 'gets out',
    time: 0,
    place: vanPlace(ride),
    homeArea: [x, z],
  });
  traffic.people.push(person);
}

/** Back behind the wheel. */
function goAboard(traffic, person) {
  const index = traffic.people.indexOf(person);
  if (index >= 0) {
    traffic.people.splice(index, 1);
  }

  traffic.errands.think(person);
  person.floor = null;
  person.state = 'ride';
  person.ride.ready = true;
}

function vanPlace(ride) {
  const [x, z] = doorwayOf(ride).outside;
  return { type: 'van', x, z, face: ride.obstacle.a - Math.PI / 2 };
}

/** First the letters, then back to the van; null while nobody can get in. */
function choosePostmansPlace({ hasDelivered, ride }) {
  if (!hasDelivered) {
    return ride.stops[ride.served].place;
  }

  return isUsable(ride) ? vanPlace(ride) : null;
}

/** Whether nothing stands between them and a spot, so that no way has to be looked for. */
function hasStraightWay({ city }, person, [toX, toZ]) {
  const [apartX, apartZ] = [toX - person.x, toZ - person.z];
  const distance = Math.hypot(apartX, apartZ);
  if (distance > STRAIGHT_WAY) {
    return false;
  }

  const middleX = person.x + apartX / 2;
  const middleZ = person.z + apartZ / 2;
  const near = city.obstacles.filter(
    ({ kind, x, z }) => kind !== 'wall' && Math.hypot(x - middleX, z - middleZ) < distance / 2 + 4,
  );
  for (let way = 0; way < distance; way += 0.25) {
    const x = person.x + (apartX * way) / distance;
    const z = person.z + (apartZ * way) / distance;
    const isBlocked = near.some((thing) => {
      const { a = 0, hx, hz } = thing;
      const [dx, dz] = [x - thing.x, z - thing.z];
      const room = thing === person.ride.obstacle ? BESIDE_VAN : ELBOW_ROOM;
      return (
        Math.abs(dx * Math.cos(a) + dz * Math.sin(a)) < hx + room &&
        Math.abs(dx * Math.sin(a) - dz * Math.cos(a)) < hz + room
      );
    });
    if (isBlocked || city.inside(x, z)) {
      return false;
    }
  }

  return true;
}

export {
  DOOR_AHEAD,
  VAN_FLOOR,
  choosePostmansPlace,
  doorwayOf,
  goAboard,
  hasStraightWay,
  howFarInside,
  howLow,
  isUsable,
  letOut,
  newPostman,
  placeAtVan,
};
