// How people walk along the way that was found for them: they turn like a body does, keep right when
// somebody comes, move over for the player's car, go round things, stop at the kerb and look both ways
// before they cross.
//
// Used in person.plan, besides what errands.js lists:
//   sidestep, wantedSidestep   metres they walk beside their way, right is plus
//   movesOver     whether they are making room for the player's car at the moment
//   paceLimit     what the things ahead allow, in m/s
//   untilSense    seconds until they look at what is ahead again
//   atKerbFor     seconds they have been waiting for a gap in the traffic
//   waitedFor     the same, but it goes on counting when they try again
//   stuck         seconds without moving; "wedged" is how often that has happened
//   sinceMet      seconds since the last greeting

import { clamp, wrapAngle } from '../numbers.js';

const SENSE_TIME = 0.05; // seconds between two looks ahead
const NO_LIMIT = 9;

// Making room for the player's car while they walk on. Closer than that see making-room.js.
const ROOM_FOR_CAR = 2; // metres between them and the side of the car
const SEEN_FROM = 34; // metres to the bumper at which they begin to move over
const SEEN_BEFORE = 9; // seconds before it is here
const FARTHEST_ASIDE = 4; // metres beside their way

/** Turns somebody the way a body does: it takes a moment to start and to stop. Gives what is left. */
function turnTowards(person, heading, dt, most = 3.4) {
  const left = wrapAngle(heading - person.face);
  const rate = clamp(left * 4.5, -most, most);
  person.turnRate += (rate - person.turnRate) * Math.min(1, dt * 9);
  person.face += person.turnRate * dt;
  return Math.abs(left);
}

const metresToAim = ({ pace }) => 0.55 + pace * 0.45;

/** Steers along the way. Gives how fast they would like to go. */
function followWay(errands, person, dt, player) {
  const { plan } = person;
  const { way } = plan;
  if (!way) {
    plan.phase = 'think';
    return 0;
  }

  passSpots(person);
  const [endX, endZ] = way.at(-1);
  const left = Math.hypot(endX - person.x, endZ - person.z);
  const isLast = plan.next === way.length - 1;
  if (isLast && left < (plan.place ? 0.14 : 0.4) + person.pace * 0.12) {
    arrive(errands, person);
    return 0;
  }

  // Look a little ahead along the way and steer for that point.
  const [aimX, aimZ] = spotAhead(person, metresToAim(person));
  const apartX = aimX - person.x;
  const apartZ = aimZ - person.z;
  const distance = Math.hypot(apartX, apartZ) || 1;
  const change = (plan.wantedSidestep || 0) - plan.sidestep;
  const most = dt * (plan.movesOver ? 1.8 : 0.9);
  plan.sidestep += clamp(change, -most, most);
  const part = isLast ? Math.min(1, left / 1.2) : 1; // no more sidestep at the end
  const goX = apartX - (apartZ / distance) * plan.sidestep * part;
  const goZ = apartZ + (apartX / distance) * plan.sidestep * part;
  const off = turnTowards(person, Math.atan2(goX, -goZ), dt);
  plan.untilSense -= dt;
  if (plan.untilSense <= 0) {
    plan.untilSense = SENSE_TIME;
    senseAhead(errands, person, [apartX / distance, apartZ / distance], left, player);
  }

  let pace =
    person.speed *
    (errands.isWet ? 1.12 : 1) *
    (1 - 0.45 * (person.sore || 0)) *
    (person.bag ? 0.94 : 1) *
    (person.hurryFor > 0 ? 1.6 : 1);
  pace *= off > 1.1 ? 0.12 : 1 - 0.45 * off; // first turn, then walk
  if (isLast) {
    pace = Math.min(pace, 0.25 + left * 1.3);
  }

  return Math.max(0, Math.min(pace, plan.paceLimit ?? NO_LIMIT));
}

/** Moves on to the next spot once they are level with one. */
function passSpots(person) {
  const { plan, x, z } = person;
  const { way } = plan;
  while (plan.next < way.length - 1) {
    const [lastX, lastZ] = way[plan.next - 1];
    const [spotX, spotZ] = way[plan.next];
    const length = Math.hypot(spotX - lastX, spotZ - lastZ) || 1;
    const past = ((x - spotX) * (spotX - lastX) + (z - spotZ) * (spotZ - lastZ)) / length;
    if (past <= -0.35 && Math.hypot(x - spotX, z - spotZ) >= 0.4) {
      break;
    }

    plan.next++;
  }
}

function arrive(errands, person) {
  const { plan } = person;
  plan.way = null;
  if (plan.place) {
    plan.phase = 'do';
    plan.time = 0;
    plan.stage = 'arrives';
  } else {
    errands.think(person);
  }
}

/** The spot on the way that is some metres ahead of where they are. */
function spotAhead(person, metres) {
  const { next, way } = person.plan;
  const [lastX, lastZ] = way[next - 1];
  const [nextX, nextZ] = way[next];
  const alongX = nextX - lastX;
  const alongZ = nextZ - lastZ;
  const length = Math.hypot(alongX, alongZ) || 1;
  const part = clamp(
    ((person.x - lastX) * alongX + (person.z - lastZ) * alongZ) / (length * length),
    0,
    1,
  );
  let x = lastX + alongX * part;
  let z = lastZ + alongZ * part;
  let left = metres;
  for (const [spotX, spotZ] of way.slice(next)) {
    const distance = Math.hypot(spotX - x, spotZ - z);
    if (distance >= left) {
      return [x + ((spotX - x) * left) / distance, z + ((spotZ - z) * left) / distance];
    }

    left -= distance;
    x = spotX;
    z = spotZ;
  }

  return way.at(-1);
}

// ---------- what is in the way?

/** People to pass, things to go round, cars to wait for. "ahead" is the direction they walk in. */
function senseAhead(errands, person, ahead, left, player) {
  const { plan } = person;
  const view = {
    errands,
    person,
    ahead,
    right: [-ahead[1], ahead[0]],
    left, // metres to go
    sidestep: 0,
    limit: NO_LIMIT,
    mustWait: false,
  };
  passPeople(view);
  if (plan.phase === 'chat') {
    return;
  }

  goRoundThings(view);
  if (errands.keepsAside) {
    moveOver(view, player);
  }

  stopAtPlayersCar(view, player);
  if (!lookBothWays(view, player)) {
    return;
  }

  plan.wantedSidestep = view.sidestep;
  plan.paceLimit = view.limit;
  plan.stuck = person.pace < 0.12 && !plan.atKerbFor ? plan.stuck + SENSE_TIME : 0;
  if (person.pace > 0.5) {
    plan.waitedFor = 0;
    plan.wedged = Math.max(0, (plan.wedged || 0) - 0.01);
  }

  if (plan.stuck > (view.mustWait ? 1.6 : 3)) {
    plan.stuck = 0;
    plan.wedged = (plan.wedged || 0) + 1;
    errands.planAgain(person);
  }
}

/** Whether there is no wall to the side, some metres to the right (or left, if below 0). */
function hasRoom({ ahead, errands, person, right }, sideways) {
  return [0.3, 0.8].every((forwards) =>
    errands.map.isFree(
      person.x + ahead[0] * forwards + right[0] * sideways,
      person.z + ahead[1] * forwards + right[1] * sideways,
    ),
  );
}

function passPeople(view) {
  const { ahead, errands, person, right } = view;
  for (const other of errands.traffic.people) {
    if (other === person || other.floor != null || (other.state === 'down' && !other.doll)) {
      continue;
    }

    const apartX = other.x - person.x;
    const apartZ = other.z - person.z;
    const forwards = apartX * ahead[0] + apartZ * ahead[1];
    const sideways = apartX * right[0] + apartZ * right[1];
    const distance = Math.hypot(apartX, apartZ);
    if (distance > 3.4 || forwards < -0.1) {
      continue;
    }

    const theirPace = (other.vx || 0) * ahead[0] + (other.vz || 0) * ahead[1];
    const comesTowards = theirPace < -0.3;
    if (
      Math.abs(sideways) < 0.62 &&
      forwards < (comesTowards ? 3.2 : 1.7) &&
      !(theirPace > person.pace * 0.92)
    ) {
      // on a meeting course both keep right
      const goal = comesTowards ? 0.42 : sideways > 0 ? sideways - 0.62 : sideways + 0.62;
      view.sidestep = hasRoom(view, goal) ? goal : hasRoom(view, -goal) ? -goal : 0;
      if (!view.sidestep && forwards < 0.8) {
        view.limit = Math.min(view.limit, Math.max(0, theirPace));
      }

      if (forwards < 0.5 && Math.abs(sideways) < 0.3) {
        view.limit = Math.min(view.limit, 0.25);
      }
    } else if (Math.abs(sideways) < 0.4 && forwards < 1.1) {
      view.limit = Math.min(view.limit, Math.max(0.2, theirPace));
    }

    keepElbowRoom(errands.map, person, apartX, apartZ, distance);
    const isGreeted = comesTowards && distance < 2.3 && greet(errands, person, other);
    if (isGreeted && person.plan.phase === 'chat') {
      return;
    }
  }
}

function keepElbowRoom(map, person, apartX, apartZ, distance) {
  if (distance >= 0.42 || distance <= 0.01) {
    return;
  }

  const awayX = apartX / distance;
  const awayZ = apartZ / distance;
  const step = (0.42 - distance) * 0.3;
  if (map.isFree(person.x - awayX * 0.3, person.z - awayZ * 0.3)) {
    person.x -= awayX * step;
    person.z -= awayZ * step;
  }
}

/** Someone they know: a word in passing, or a chat. */
function greet(errands, person, other) {
  const { isWet, map, traffic } = errands;
  const { plan } = person;
  const theirPlan = other.plan;
  const canStop = (somebody) =>
    somebody.plan?.sinceMet > 30 &&
    somebody.plan.phase === 'go' &&
    !somebody.officer &&
    !somebody.postman &&
    !somebody.visitor &&
    !map.isRoad(somebody.x, somebody.z);
  if (!canStop(person) || !canStop(other)) {
    return false;
  }

  plan.sinceMet = theirPlan.sinceMet = 0;
  const chance = errands.diceOf(person);
  if (chance() < 0.4 && !isWet) {
    const time = 5 + chance() * 6;
    Object.assign(plan, { phase: 'chat', time, with: other, talksFirst: true });
    Object.assign(theirPlan, { phase: 'chat', time, with: person, talksFirst: false });
  }

  traffic.yell(person, person.look, 'hello', 0.1);
  return true;
}

function goRoundThings(view) {
  const { ahead, errands, left, person, right } = view;
  for (const obstacle of errands.city.obstacles) {
    // Few are near, so the rest is only read once that is clear.
    if (
      obstacle.kind === 'wall' ||
      Math.abs(obstacle.x - person.x) > 4 ||
      Math.abs(obstacle.z - person.z) > 4
    ) {
      continue;
    }

    const { a: heading = 0, hx, hz, x, z } = obstacle;
    const cos = Math.cos(heading);
    const sin = Math.sin(heading);
    const touchesAt = (forwards) => {
      const apartX = person.x + ahead[0] * forwards - x;
      const apartZ = person.z + ahead[1] * forwards - z;
      return (
        Math.abs(apartX * cos + apartZ * sin) < hx + 0.2 &&
        Math.abs(apartX * sin - apartZ * cos) < hz + 0.2
      );
    };

    const forwards = [0.45, 0.9, 1.4].find((metres) => metres > left + 0.2 || touchesAt(metres));
    const isGoal = obstacle === person.plan.place?.obstacle;
    if (!forwards || forwards > left + 0.2 || isGoal) {
      continue;
    }

    const sideways = (x - person.x) * right[0] + (z - person.z) * right[1];
    const room = Math.min(hx, hz) + 0.5;
    const goal = sideways > 0 ? Math.max(-1.1, sideways - room) : Math.min(1.1, sideways + room);
    if (hasRoom(view, goal)) {
      view.sidestep = goal;
    } else if (hasRoom(view, -goal)) {
      view.sidestep = -goal;
    }

    if (forwards < 0.6) {
      view.limit = Math.min(view.limit, 0.3);
      view.mustWait = true;
    }
  }
}

/**
 * They see the car come up the street: they move over to the houses in good time and walk on there.
 * Whoever is crossing in front of it walks faster.
 */
function moveOver(view, player) {
  const { person } = view;
  const { plan } = person;
  plan.movesOver = false;
  if (
    !player ||
    !person.saw ||
    person.wary?.side ||
    person.wary?.hang ||
    plan.scripted ||
    view.sidestep
  ) {
    return; // or going round something at the moment
  }

  const { length, width } = player.spec;
  const pace = Math.abs(player.speed);
  const direction = Math.sign(player.speed);
  const sin = Math.sin(player.heading);
  const cos = Math.cos(player.heading);
  const apartX = person.x - player.position[0];
  const apartZ = person.z - player.position[2];
  const inFront = (apartX * sin - apartZ * cos) * direction - length / 2;
  const across = apartX * cos + apartZ * sin;
  const missing = ROOM_FOR_CAR - (Math.abs(across) - width / 2);
  const isComing =
    pace > 0.5 && inFront > -length && inFront < Math.min(SEEN_FROM, pace * SEEN_BEFORE + 3);
  if (!isComing || missing < -1) {
    return;
  }

  // The way they go, not the way they look at the moment: they may be on their way to the side.
  const [from, to] = plan.way.slice(plan.next - 1);
  const distance = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
  const ahead = [(to[0] - from[0]) / distance, (to[1] - from[1]) / distance];
  const right = [-ahead[1], ahead[0]];
  const toTheirRight = (right[0] * cos + right[1] * sin) * (Math.sign(across) || 1);
  if (Math.abs(toTheirRight) < 0.6) {
    person.hurryFor = missing > 0 ? Math.max(person.hurryFor || 0, 0.3) : person.hurryFor;
    return;
  }

  // Once there is enough room, or a wall beside them, they walk straight on until the car has gone by.
  const side = Math.sign(toTheirRight);
  let step = clamp(missing, -1, 1.5);
  while (step > -0.6 && !hasRoom({ ...view, ahead, right }, side * (step + 0.1))) {
    step -= 0.15;
  }

  // They steer for a spot not far ahead, so the farther from their way, the more it takes to stay there.
  const besideWay = (person.x - from[0]) * right[0] + (person.z - from[1]) * right[1];
  const goal = Math.max(0, side * besideWay + step);
  const steepness = Math.hypot(1, goal / metresToAim(person));
  view.sidestep = side * Math.min(goal * steepness, FARTHEST_ASIDE);
  plan.movesOver = true;
}

function stopAtPlayersCar(view, player) {
  if (!player) {
    return;
  }

  const { ahead, person } = view;
  const { length, width } = player.spec;
  // In a tight spot more than once: they squeeze past a car that stands there.
  const squeezes = person.plan.wedged > 1 && Math.abs(player.speed) < 0.3;
  const margin = squeezes ? 0.02 : 0.25;
  const sin = Math.sin(player.heading);
  const cos = Math.cos(player.heading);
  for (const forwards of [0.5, 1.1]) {
    const apartX = person.x + ahead[0] * forwards - player.position[0];
    const apartZ = person.z + ahead[1] * forwards - player.position[2];
    if (
      Math.abs(apartX * cos + apartZ * sin) < width / 2 + margin &&
      Math.abs(apartX * sin - apartZ * cos) < length / 2 + margin
    ) {
      view.limit = 0;
      view.mustWait = true;
    }
  }
}

// ---------- crossing the road

/**
 * About to step on the road: stop at the edge, look both ways, go when there is time. False when
 * they have waited too long and want to go somewhere else.
 */
function lookBothWays(view, player) {
  const { errands, person } = view;
  const { map } = errands;
  const { plan } = person;
  const isWalkingOnRoad = map.isRoad(person.x, person.z);
  const staysBesideRoad = plan.scripted || plan.movesOver;
  const toRoad = isWalkingOnRoad || staysBesideRoad ? null : metresToRoad(map, person);
  person.peek = 0; // how far they turn the head to look for cars
  if (toRoad === null) {
    plan.atKerbFor = 0;
    return true;
  }

  const crossing = spotsOnRoad(map, person, toRoad);
  const margin = plan.atKerbFor > 12 ? 0.35 : 0.9;
  const isTired = plan.atKerbFor > 5;
  if (crossing.length <= 1 || isRoadClear(errands.traffic, player, crossing, margin, isTired)) {
    return true;
  }

  view.limit = 0;
  plan.atKerbFor = (plan.atKerbFor || 0) + SENSE_TIME;
  person.peek = Math.sin(plan.atKerbFor * 1.5) * 0.95;
  plan.waitedFor = (plan.waitedFor || 0) + SENSE_TIME;
  if (plan.waitedFor > 14 && plan.place && !person.officer) {
    plan.waitedFor = 0;
    errands.giveUp(person);
    return false;
  }

  return true;
}

/** How far it is to the edge of the road, or null when that is not close. */
function metresToRoad(map, person) {
  for (let metres = 0.35; metres < 0.8; metres += 0.2) {
    if (map.isRoad(...spotAhead(person, metres))) {
      return metres;
    }
  }

  return null;
}

/** The next spots of the way on the road, up to the other side: { x, z, time } from now. */
function spotsOnRoad(map, person, toRoad) {
  const [endX, endZ] = person.plan.way.at(-1);
  const spots = [];
  let offRoad = 0;
  for (let metres = toRoad; metres < 14; metres += 0.7) {
    const [x, z] = spotAhead(person, metres);
    if (map.isRoad(x, z)) {
      offRoad = 0;
      spots.push({ x, z, time: metres / Math.max(1, person.speed) });
      if (Math.hypot(x - endX, z - endZ) < 0.2) {
        break;
      }
    } else if (++offRoad > 1) {
      break;
    }
  }

  return spots;
}

/** Whether a car would be over a spot. Cars reach a little farther than they are long. */
function covers(spot, x, z, heading, halfLength, halfWidth) {
  const apartX = spot.x - x;
  const apartZ = spot.z - z;
  const along = Math.abs(apartX * Math.sin(heading) - apartZ * Math.cos(heading));
  const across = Math.abs(apartX * Math.cos(heading) + apartZ * Math.sin(heading));
  return along < halfLength + 0.7 && across < halfWidth + 0.45;
}

/**
 * Would no car be where they are about to walk, give or take "margin" seconds? When they are tired
 * of waiting, cars that only shuffle about no longer put them off.
 */
function isRoadClear(traffic, player, spots, margin, isTired) {
  return spots.every((spot) => {
    const times = [spot.time - margin, spot.time, spot.time + margin].filter((time) => time >= 0);
    return (
      !times.some((time) => willPlayerCover(player, spot, time)) &&
      !traffic.riders.some((rider) => willRiderCover(rider, spot, times, isTired))
    );
  });
}

/** Where the player's car will be; in a bend it is on its way round it. */
function willPlayerCover(player, spot, time) {
  if (!player || Math.abs(player.speed) <= 0.4) {
    return false;
  }

  const [velocityX, , velocityZ] = player.velocity;
  const turnRate = -player.angularVelocity[1];
  const turn = Math.abs(turnRate) > 0.08 ? clamp(turnRate * time, -1.7, 1.7) : 0;
  const straight = turn ? Math.sin(turn) / turn : 1;
  const sideways = turn ? (1 - Math.cos(turn)) / turn : 0;
  const x = player.position[0] + (velocityX * straight - velocityZ * sideways) * time;
  const z = player.position[2] + (velocityZ * straight + velocityX * sideways) * time;
  const { length, width } = player.spec;
  return covers(spot, x, z, player.heading + turn, length / 2, width / 2);
}

function willRiderCover(rider, spot, times, isTired) {
  const { along, detour, gap, gone, held, line, obstacle, onRails, parked } = rider;
  const { a: heading, hx, hz, x, z } = obstacle;
  const isWaved = onRails && isTired && !rider.pace; // the tram has stopped for them: they go first
  if (gone || parked || isWaved || Math.hypot(x - spot.x, z - spot.z) > 40) {
    return false;
  }

  const willSpeedUp = gap > 20 && !held;
  const pace = Math.max(rider.pace, willSpeedUp ? rider.pace + 1.2 : rider.pace);
  if (pace < 0.4 || (isTired && Math.abs(rider.pace) < 1.7)) {
    return covers(spot, x, z, heading, hz, hx);
  }

  return times.some((time) => {
    const distance = pace * time;
    if (detour) {
      const soonX = x + Math.sin(heading) * pace * time;
      const soonZ = z - Math.cos(heading) * pace * time;
      return covers(spot, soonX, soonZ, heading, hz, hx);
    }

    const place = along + distance;
    if (!line.closed && place > line.len) {
      return false;
    }

    return covers(spot, ...line.at(place), line.heading(place, place + 0.5), hz, hx);
  });
}

export { turnTowards, followWay };
