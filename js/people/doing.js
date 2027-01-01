// What people do when they have got somewhere: look into a window, drink, sit down, go in at a door,
// chat; and the officer's work. Each kind of place has a function that is called every step of time.
//
// Used in person.plan, besides what errands.js lists:
//   stage         how far they are with it; it begins with "arrives"
//   lasts         how many seconds they will stay
//   ownPace       how fast they walk while they are busy, instead of following a way

import { clamp, ease } from '../numbers.js';
import { VAN_FLOOR, doorwayOf, goAboard, howFarInside, isUsable } from './postman.js';
import { isTimeToLeave } from './town-rounds.js';
import { doorwayOfTram, heightOnSteps, isOpenFor, takeSeat } from './travellers.js';
import { getInOrOutOfCar } from './visitor.js';
import { turnTowards } from './walking.js';

/** What they carry home from each kind of shop. */
const BUYS = {
  alimentari: 'bag',
  frutta: 'bag',
  forno: 'bread',
  vino: 'bag',
  scarpe: 'box',
  libri: 'box',
  fiori: 'flowers',
  spaccio: 'bread',
  friggitoria: 'bag',
};

const POSTING = 3.4; // seconds at a letterbox
const TALK_TURN = 2.2; // seconds that one of the two talks
const BEHIND_CURTAIN = 1.5; // metres behind the front of the church, see church-door.js
const BESIDE = 0.72; // metres from the middle of the scooter to who stands next to it

const DOING = {
  window: standAndLook,
  fountain: standAndLook,
  seat: sitForAWhile,
  bench: sitForAWhile,
  shop: visitThroughDoor,
  home: visitThroughDoor,
  station: walkThroughHall,
  church: goToChurch,
  ride: walkUpToScooter,
  beat: watchTheStreet,
  ticket: writeTicket,
  letterbox: postLetters,
  van: getInOrOut,
  tramstop: waitForTram,
  tram: takeTram,
  car: getInOrOutOfCar,
};

function doErrand(errands, person, dt) {
  const { plan } = person;
  const { obstacle, type } = plan.place;
  plan.time += dt;
  if (obstacle && (obstacle.gone || obstacle.body?.awake) && !person.sit) {
    errands.finish(person);
    return;
  }

  DOING[type](errands, person, dt);
}

function changeStage(plan, stage) {
  plan.stage = stage;
  plan.time = 0;
}

// ---------- standing, sitting, talking

function standAndLook(errands, person, dt) {
  const { plan } = person;
  const isWindow = plan.place.type === 'window';
  const chance = errands.diceOf(person);
  plan.ownPace = 0;
  const off = turnTowards(person, plan.place.face, dt, 2.6);
  plan.lasts ||= 4 + chance() * (isWindow ? 6 : 2);
  person.act = off < 0.3 ? (isWindow ? 'look' : 'drink') : '';
  if (plan.time > plan.lasts) {
    plan.lasts = 0;
    errands.finish(person, 0.4);
  }
}

function sitForAWhile(errands, person, dt) {
  const { plan } = person;
  const { place } = plan;
  const seat = [place.x, place.z];
  switch (plan.stage) {
    case 'arrives':
      plan.ownPace = 0;
      if (turnTowards(person, place.face, dt, 3) < 0.15 || plan.time > 3) {
        changeStage(plan, 'sits down');
        plan.from = [person.x, person.z];
        plan.lasts = 14 + errands.diceOf(person)() * 22;
      }

      break;
    case 'sits down':
      person.pose = 'sit';
      person.sit = clamp(plan.time / 1.25, 0, 1);
      turnTowards(person, place.face, dt);
      slide(person, plan.from, seat, person.sit);
      if (person.sit === 1) {
        changeStage(plan, 'sits');
      }

      break;
    case 'sits':
      person.turnRate = 0;
      if (plan.time > plan.lasts || place.obstacle?.gone) {
        changeStage(plan, 'gets up');
      }

      break;
    default:
      person.sit = clamp(1 - plan.time / 1.1, 0, 1);
      slide(person, seat, plan.from, 1 - person.sit);
      if (!person.sit) {
        person.pose = '';
        plan.lasts = 0;
        errands.finish(person, 0.2);
      }
  }
}

function slide(person, [fromX, fromZ], [toX, toZ], part) {
  const moved = ease(part);
  person.x = fromX + (toX - fromX) * moved;
  person.z = fromZ + (toZ - fromZ) * moved;
}

/** Two people who know each other take turns. */
function chat(errands, person, dt) {
  const { plan } = person;
  const { with: other } = plan;
  const { traffic } = errands;
  const chance = errands.diceOf(person);
  const distance = Math.hypot(other.x - person.x, other.z - person.z);
  plan.time -= dt;
  turnTowards(person, Math.atan2(other.x - person.x, person.z - other.z), dt, 2.4);
  plan.ownPace = distance > 1.15 && !person.doll ? 0.5 : 0;
  const turn = Math.floor((plan.time + 20) / TALK_TURN);
  const isTalking = turn % 2 === (plan.talksFirst ? 0 : 1);
  if (isTalking && turn !== plan.lastTurn && distance < 1.6) {
    plan.lastTurn = turn;
    if (chance() < 0.45) {
      traffic.yell(person, person.look, 'talk', 0.1 + chance() * 0.4);
    }
  }

  person.act = distance < 1.6 ? (isTalking ? 'talk' : 'listen') : '';
  if (plan.time <= 0 || other.plan?.phase !== 'chat' || distance > 3.2) {
    person.act = '';
    plan.ownPace = 0;
    plan.with = null;
    errands.planAgain(person);
  }
}

// ---------- the parking officer

function walkUpToScooter(errands, person, dt) {
  const { plan, ride } = person;
  plan.ownPace = 0;
  if (ride.gone) {
    errands.finish(person);
    return;
  }

  const isThere = turnTowards(person, plan.place.face, dt, 2.8) < 0.12 && person.pace < 0.05;
  if (isThere || plan.time > 3) {
    const { a: heading, x, z } = ride.obstacle;
    person.face = heading;
    plan.phase = 'mount';
    person.mount = 0.001;
    plan.from = [
      person.x - x - Math.cos(heading) * BESIDE,
      person.z - z - Math.sin(heading) * BESIDE,
    ];
  }
}

/** On to the scooter, or off it. person.mount is 1 in the saddle. */
function swingLeg(errands, person, dt) {
  const { plan, ride } = person;
  const { a: heading, x, z } = ride.obstacle;
  const getsOn = plan.phase === 'mount';
  person.mount = clamp(person.mount + (getsOn ? dt : -dt) / 1.35, 0, 1);
  const part = ease(1 - person.mount);
  const [fromX, fromZ] = getsOn ? plan.from : [0, 0];
  person.x = x + (Math.cos(heading) * BESIDE + fromX) * part;
  person.z = z + (Math.sin(heading) * BESIDE + fromZ) * part;
  person.pace = person.step = 0;
  if (getsOn && person.mount === 1) {
    ride.ready = true;
  } else if (!getsOn && !person.mount) {
    errands.think(person);
  }
}

function watchTheStreet(errands, person, dt) {
  const { plan } = person;
  const { face, post } = plan.place;
  plan.ownPace = 0;
  if (post) {
    // until the player comes, see isTimeToRide() in errands.js
    turnTowards(person, face + Math.sin(plan.time * 0.35) * 0.5, dt, 0.8);
    return;
  }

  turnTowards(person, face, dt, 2.2);
  plan.lasts ||= 7 + errands.diceOf(person)() * 8;
  if (plan.time > plan.lasts) {
    plan.lasts = 0;
    errands.finish(person, 0.2);
  }
}

/** The number plate, a few lines, tear it off, under the wiper with it. */
function writeTicket(errands, person, dt) {
  const { plan } = person;
  const { place } = plan;
  plan.ownPace = 0;
  const off = turnTowards(person, place.face, dt, 2.6);
  if (off > 0.3 && plan.time < 2) {
    return;
  }

  if (plan.stage === 'arrives') {
    person.act = 'write';
    if (plan.time > 5.5) {
      changeStage(plan, 'puts it there');
      person.act = 'place';
    }

    return;
  }

  if (plan.time > 1 && !place.done) {
    place.done = true;
    errands.traffic.events.push({ type: 'ticket', car: place.obstacle });
  }

  if (plan.time > 1.7) {
    person.act = '';
    errands.finish(person, 0.5);
  }
}

// ---------- the postmen, see postman.js

/** A few letters through the slot, one after the other. */
function postLetters(errands, person, dt) {
  const { plan } = person;
  plan.ownPace = 0;
  const off = turnTowards(person, plan.place.face, dt, 2.8);
  person.act = off < 0.3 ? 'post' : '';
  if (plan.time > POSTING) {
    person.act = '';
    person.hasDelivered = true;
    errands.finish(person, 0.2);
  }
}

function getInOrOut(errands, person, dt) {
  const { plan, ride } = person;
  const { inside, outside } = doorwayOf(ride);
  plan.ownPace = 0;
  if (plan.stage === 'gets out') {
    if (walkStraight(person, outside, dt, 0.8)) {
      person.floor = null;
      errands.think(person, 0.1);
    } else {
      stepUp(errands, person);
    }

    return;
  }

  if (plan.stage === 'gets in') {
    stepUp(errands, person);
    if (walkStraight(person, inside, dt, 0.8)) {
      goAboard(errands.traffic, person);
    }

    return;
  }

  const isElsewhere = Math.hypot(outside[0] - person.x, outside[1] - person.z) > 0.6;
  if (isElsewhere || !isUsable(ride)) {
    errands.finish(person, 0.5); // somebody has pushed the van
  } else if (turnTowards(person, plan.place.face, dt, 2.8) < 0.3 || plan.time > 3) {
    changeStage(plan, 'gets in');
  }
}

/** The floor of the van is a step above the street. */
function stepUp({ city }, person) {
  const part = howFarInside(person);
  person.floor = city.ground(person.x, person.z) + VAN_FLOOR * ease(part);
}

// ---------- the travellers, see travellers.js

function waitForTram(errands, person, dt) {
  const { plan } = person;
  plan.ownPace = 0;
  turnTowards(person, plan.place.face, dt, 2.2);
  if (isOpenFor(person)) {
    errands.finish(person, 0.2 + errands.diceOf(person)() * 1.4);
  }
}

/** In at the rear, up the steps; out at the front, and a few steps away. */
function takeTram(errands, person, dt) {
  const { plan } = person;
  const { city, traffic } = errands;
  const { inside, outside } = doorwayOfTram(person);
  plan.ownPace = 0;
  if (plan.stage === 'gets out') {
    if (walkStraight(person, outside, dt, 0.8)) {
      person.floor = null;
      errands.think(person, 0.1);
      return;
    }
  } else if (plan.stage === 'gets in') {
    if (walkStraight(person, inside, dt, 0.8)) {
      takeSeat(traffic, person);
      return;
    }
  } else {
    const isElsewhere = Math.hypot(outside[0] - person.x, outside[1] - person.z) > 0.6;
    if (isElsewhere || !isOpenFor(person)) {
      errands.finish(person, 0.5); // too late
    } else if (isDoorFree(traffic, person)) {
      changeStage(plan, 'gets in');
    } else {
      turnTowards(person, plan.place.face, dt, 2.8);
    }

    return;
  }

  const height = heightOnSteps(person);
  person.floor = height ? city.ground(person.x, person.z) + height : null;
}

/** One after the other. */
const isDoorFree = ({ people }, person) =>
  !people.some(
    ({ plan, traveller }) =>
      traveller && plan !== person.plan && plan.phase === 'do' && plan.stage === 'gets in',
  );

// ---------- shops and houses

/** The stages of a visit, in this order. Only shops have the walk to the counter and back. */
const VISIT = {
  arrives: openDoor,
  'goes in': goIn,
  'to the counter': walkToCounter,
  inside: stayInside,
  'back to the door': walkToDoor,
  'opens from inside': openFromInside,
  'goes out': goOut,
};

function visitThroughDoor(errands, person, dt) {
  const { plan } = person;
  const depth = depthBehind(plan.place, person);
  if (plan.stage !== 'arrives') {
    climbDoorstep(errands, person, depth);
  }

  VISIT[plan.stage](errands, person, dt, depth);
}

const depthBehind = ({ n, x, z }, person) => -((person.x - x) * n[0] + (person.z - z) * n[1]);

function climbDoorstep({ city }, person, depth) {
  const { floor, n, x, z } = person.plan.place;
  const part = clamp((depth + 0.55) / 0.5, 0, 1);
  const street = city.ground(x + n[0] * 0.5, z + n[1] * 0.5);
  person.floor = street * (1 - part) + floor * part;
}

/** The door of the station stands open: in from the square and out of sight, or out of it. */
function walkThroughHall(errands, person, dt) {
  const { plan } = person;
  const { place } = plan;
  climbDoorstep(errands, person, depthBehind(place, person));
  if (plan.stage === 'arrives') {
    if (walkStraight(person, spotBehind(place, 0.9), dt, 1.1)) {
      person.guest.retire(person);
    }
  } else if (walkStraight(person, spotBehind(place, -0.75), dt, 1.1)) {
    person.floor = null;
    errands.finish(person, 0);
  }
}

/** Up the steps, in through the open door and behind the curtain, and after a while out again. */
function goToChurch(errands, person, dt) {
  const { plan } = person;
  const { place } = plan;
  const { deep, rise } = place.steps;
  const street = place.floor - rise;
  const climbed = (depthBehind(place, person) + deep + 0.1) / (deep * 0.7);
  person.floor = street + rise * clamp(climbed, 0, 1);
  if (plan.stage === 'arrives') {
    if (walkStraight(person, spotBehind(place, BEHIND_CURTAIN), dt)) {
      changeStage(plan, 'prays');
      plan.ownPace = 0;
      plan.lasts = 30 + errands.diceOf(person)() * 25;
      person.away = true;
    }
  } else if (plan.stage === 'prays') {
    if (plan.time > plan.lasts) {
      person.away = false;
      person.face = facingOut(place);
      changeStage(plan, 'goes out');
    }
  } else if (walkStraight(person, spotBehind(place, -deep - 0.4), dt)) {
    person.floor = null;
    plan.lasts = 0;
    errands.finish(person, 0.1);
  }
}

/** Behind the door, or in front of it if below 0. */
const spotBehind = ({ n, x, z }, depth) => [x - n[0] * depth, z - n[1] * depth];

const facingOut = ({ n }) => Math.atan2(n[0], -n[1]);

/** Waits for the door to swing open. */
function openDoor(errands, person, dt) {
  const { plan } = person;
  const { place } = plan;
  plan.ownPace = 0;
  person.act = 'door';
  const off = turnTowards(person, place.face, dt, 3);
  if (plan.hold) {
    // looks for the key
    plan.time = Math.max(0.2, plan.time);
    return;
  }

  place.wanted = plan.time > 0.35;
  if (off < 0.25 && place.open > 0.85) {
    plan.stage = 'goes in';
    person.act = '';
  }

  if (plan.time > 6) {
    errands.finish(person);
  }
}

function goIn(errands, person, dt) {
  const { plan } = person;
  const { place } = plan;
  const isShop = place.type === 'shop';
  place.wanted = true;
  if (walkStraight(person, spotBehind(place, isShop ? 0.75 : 0.8), dt)) {
    const chance = errands.diceOf(person);
    changeStage(plan, isShop ? 'to the counter' : 'inside');
    plan.spot = place.spots?.[Math.floor(chance() * place.spots.length)];
    plan.lasts = isShop ? 7 + chance() * 12 : 9 + chance() * 24;
  }
}

function walkToCounter(errands, person, dt) {
  const { plan } = person;
  if (walkStraight(person, [plan.spot.x, plan.spot.z], dt, 0.7)) {
    changeStage(plan, 'inside');
  }
}

function stayInside(errands, person, dt) {
  const { plan } = person;
  const { place } = plan;
  plan.ownPace = 0;
  if (place.type === 'shop') {
    turnTowards(person, place.face + 0.25, dt, 2.4);
    person.act = plan.time % 5 < 2.4 ? 'talk' : 'listen';
    if (plan.time > plan.lasts) {
      person.act = '';
      changeStage(plan, 'back to the door');
      person.bag = BUYS[place.kind] || person.bag;
    }

    return;
  }

  if (place.open > 0.03) {
    // shuts the door behind them
    person.act = 'door';
    turnTowards(person, facingOut(place), dt, 3.4);
    return;
  }

  person.act = '';
  person.away = true;
  person.bag = '';
  if (person.guest) {
    person.guest.retire(person);
  } else if (person.round ? isTimeToLeave(errands, person) : plan.time > plan.lasts) {
    changeStage(plan, 'opens from inside');
  }
}

function walkToDoor(errands, person, dt) {
  const { plan } = person;
  if (walkStraight(person, spotBehind(plan.place, 0.75), dt, 0.8)) {
    plan.stage = 'opens from inside';
  }
}

function openFromInside(errands, person, dt) {
  const { plan } = person;
  const { place } = plan;
  if (plan.hold) {
    return;
  }

  place.wanted = true;
  if (place.type === 'home') {
    person.face = facingOut(place);
    if (place.open > 0.02) {
      person.away = false;
    }
  }

  const off = turnTowards(person, facingOut(place), dt, 3.4);
  plan.ownPace = 0;
  if (place.open > 0.85 && off < 0.4) {
    plan.stage = 'goes out';
    person.away = false;
  }
}

function goOut(errands, person, dt, depth) {
  const { plan } = person;
  plan.place.wanted = depth > -0.35;
  if (walkStraight(person, spotBehind(plan.place, -0.75), dt)) {
    person.floor = null;
    plan.lasts = 0;
    errands.finish(person, 0.1);
  }
}

/** Walks straight to a spot in a doorway or room, where the map has no cells. True when there. */
function walkStraight(person, [x, z], dt, pace = 0.85) {
  const { plan } = person;
  const apartX = x - person.x;
  const apartZ = z - person.z;
  const distance = Math.hypot(apartX, apartZ);
  if (distance < 0.06) {
    plan.ownPace = 0;
    return true;
  }

  const off = turnTowards(person, Math.atan2(apartX, -apartZ), dt, 4.2);
  plan.ownPace = off > 0.9 ? 0 : Math.min(pace, 0.2 + distance * 2);
  const step = Math.min(distance, person.pace * dt);
  person.x += (apartX / distance) * step;
  person.z += (apartZ / distance) * step;
  return false;
}

/** Whether there is such a stage at that type of place. */
const isStage = (type, stage) => {
  switch (type) {
    case 'shop':
    case 'home':
      return Object.hasOwn(VISIT, stage) && (type === 'shop' || !/counter|back/.test(stage));
    case 'station':
    case 'church':
      return false; // not in a match, see commuters.js and town-rounds.js
    case 'seat':
    case 'bench':
      return ['arrives', 'sits down', 'sits', 'gets up'].includes(stage);
    case 'van':
    case 'tram':
    case 'car':
      return ['arrives', 'gets in', 'gets out'].includes(stage);
    default:
      return Object.hasOwn(DOING, type) && ['arrives', 'puts it there'].includes(stage);
  }
};

export { chat, doErrand, isStage, swingLeg };
