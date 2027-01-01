// Off the line: around a wreck, out of a jam, back on the way after a knock. A car that is stuck
// leaves its line for a while and steers around whatever is in the way, backing up if it must. It
// tries several ways out in its mind and takes the best one.
//
// rider.detour:
//   offset        how far beside its line it wants to drive, right is plus
//   room          how far it can go before something is in the way, and "blockedBy" what that is
//   backLeft      metres still to reverse, with the steering at "backCurve"
//   escape        the best way to reverse out, when it is boxed in
//   stalled       seconds without room in front; "tries" is how often it has reversed since it
//                 last got ahead, "farthest" the place on the line where that was
//   avoid         the offset where it last had to reverse: next time it prefers another way
//   untilPlan, untilCheck   seconds until it thinks again, and until it looks again

import { clamp, wrapAngle } from '../numbers.js';
import { circlesNear, circlesReach, reachInto } from './surroundings.js';

const TIGHTEST = 0.23; // turn, as 1 / radius in metres
const FAR = 9; // metres that a way out is followed in the mind
const SAME_WAY = 1.5; // metres: offsets closer than that lead into the same gap
const DEAD_END = 7; // how much worse a way is that has failed already

/** Where the back axle is, behind the middle of the car. Cars turn around that point. */
const axleBehind = (obstacle) => obstacle.hz * 0.55;

const placeOf = (obstacle) => ({ x: obstacle.x, z: obstacle.z, heading: obstacle.a });

function startDetour(rider) {
  rider.detour = { offset: 0, backLeft: 0, backCurve: 0, room: 0, untilPlan: 0, stalled: 0 };
  rider.drift = null;
  rider.jammed = 0;
  findPlace(rider);
}

/** Where along its line the car is now, searched around the last known place. */
function findPlace(rider, span = 5) {
  const { obstacle, line } = rider;
  let least = 1e9;
  let place = rider.along;
  const from = line.closed ? rider.along - span : Math.max(0, rider.along - span);
  const to = line.closed ? rider.along + span : Math.min(line.len, rider.along + span);
  for (let s = from; s < to; s += 0.25) {
    const [x, z] = line.at(s);
    const distance = Math.hypot(x - obstacle.x, z - obstacle.z);
    if (distance < least) {
      least = distance;
      place = s;
    }
  }

  rider.along = place;
}

/** A spot beside the line. */
function beside(line, place, offset) {
  const [x, z] = line.at(place);
  const [nextX, nextZ] = line.at(place + 0.4);
  const length = Math.hypot(nextX - x, nextZ - z) || 1;
  return [x - ((nextZ - z) / length) * offset, z + ((nextX - x) / length) * offset];
}

/** The curve that leads a car at "at" to a spot a little further on, beside its line. */
function curveTowards(rider, at, place, offset) {
  const behind = axleBehind(rider.obstacle);
  const { x, z, heading } = at;
  const axleX = x - Math.sin(heading) * behind;
  const axleZ = z + Math.cos(heading) * behind;
  const [aimX, aimZ] = beside(rider.line, place + 3.4, offset);
  const apartX = aimX - axleX;
  const apartZ = aimZ - axleZ;
  const right = apartX * Math.cos(heading) + apartZ * Math.sin(heading);
  const ahead = apartX * Math.sin(heading) - apartZ * Math.cos(heading);
  if (ahead < 0.3) {
    return TIGHTEST * (right < 0 ? -1 : 1);
  }

  return clamp((2 * right) / (apartX * apartX + apartZ * apartZ), -TIGHTEST, TIGHTEST);
}

/** Moves "at" along a curve. */
function roll(at, distance, curve, behind) {
  const axleX = at.x - Math.sin(at.heading) * behind;
  const axleZ = at.z + Math.cos(at.heading) * behind;
  const halfWay = at.heading + (distance * curve) / 2;
  at.heading += distance * curve;
  at.x = axleX + Math.sin(halfWay) * distance + Math.sin(at.heading) * behind;
  at.z = axleZ - Math.cos(halfWay) * distance - Math.cos(at.heading) * behind;
}

/** How many of six points around the car are inside a wall. */
function pointsInWalls(city, obstacle, at) {
  let count = 0;
  const cos = Math.cos(at.heading);
  const sin = Math.sin(at.heading);
  for (const [right, ahead] of [
    [1, 1],
    [-1, 1],
    [1, -1],
    [-1, -1],
    [0, 1],
    [0, -1],
  ]) {
    const x = at.x + cos * obstacle.hx * right + sin * obstacle.hz * ahead;
    const z = at.z + sin * obstacle.hx * right - cos * obstacle.hz * ahead;
    if (city.inside(x, z)) {
      count++;
    }
  }

  return count;
}

/**
 * Tries a way out in the mind: forward along the line with a sideways offset, or back with a fixed
 * curve. Gives how far that goes, where it ends, what stops it, and how much of it is on the
 * sidewalk.
 */
function tryWay(traffic, rider, start, { offset = 0, backCurve = null }, circles, limit) {
  const { city } = traffic;
  const { obstacle, line } = rider;
  const STEP = 0.6;
  const isForward = backCurve === null;
  const move = isForward ? STEP : -STEP;
  const reach = circlesReach(obstacle.hx, obstacle.hz);
  const radius = obstacle.hx + 0.18;
  const at = { ...start };
  const ownCircles = () =>
    [-reach, -reach / 2, 0, reach / 2, reach].map((along) => [
      at.x + Math.sin(at.heading) * along,
      at.z - Math.cos(at.heading) * along,
    ]);
  const gap = ([x, z], circle) => Math.hypot(x - circle.x, z - circle.z) - circle.radius - radius;

  // Whoever is already too close now may stay that close, but not closer.
  const startCircles = ownCircles();
  const allowed = circles.map((circle) => {
    const least = Math.min(0, ...startCircles.map((own) => gap(own, circle))) - 0.03;
    return circle.soon && least < -0.03 ? -9 : least;
  });
  const wallsAtStart = pointsInWalls(city, obstacle, at);
  let place = rider.along;
  let onSidewalk = 0;
  for (let distance = STEP; distance <= limit; distance += STEP) {
    const curve = isForward ? curveTowards(rider, at, place, offset) : backCurve;
    roll(at, move, curve, axleBehind(obstacle));
    place += move * Math.cos(wrapAngle(at.heading - line.heading(place, place + 0.4)));
    if (pointsInWalls(city, obstacle, at) > wallsAtStart) {
      return { distance: distance - STEP, at, onSidewalk };
    }

    for (const own of ownCircles()) {
      const touched = circles.findIndex((circle, i) => gap(own, circle) < allowed[i]);
      if (touched >= 0) {
        return { distance: distance - STEP, at, onSidewalk, who: circles[touched].who };
      }
    }

    if (city.walkAt(at.x, at.z)) {
      onSidewalk++;
    }
  }

  return { distance: limit, at, onSidewalk };
}

/** Picks the best offset, and a way to reverse when there is no room in front. */
function plan(traffic, rider, player) {
  const { detour, obstacle } = rider;
  const start = placeOf(obstacle);
  const circles = circlesNear(traffic, [obstacle.x, obstacle.z], 9, {
    self: obstacle,
    player,
    props: true,
    planner: rider,
  });
  let best = null;
  for (const offset of [0, 0.7, -0.7, 1.4, -1.4, 2.1, -2.1, 2.8, -2.8, 3.5, -3.5]) {
    const way = tryWay(traffic, rider, start, { offset }, circles, FAR);
    const cost =
      -way.distance * 1.4 +
      Math.abs(offset) * 0.5 +
      Math.abs(offset - detour.offset) * 0.4 +
      way.onSidewalk * 0.12 +
      (Math.abs(offset - detour.avoid) < SAME_WAY ? DEAD_END : 0);
    if (!best || cost < best.cost) {
      best = { cost, offset, way };
    }

    if (!offset && way.distance >= FAR) {
      break; // the line itself is free
    }
  }

  detour.offset = best.offset;
  detour.room = best.way.distance;
  detour.blockedBy = best.way.who;
  detour.escape = detour.room < 1.4 ? wayBack(traffic, rider, start, circles) : null;
}

/** Boxed in: the reverse move that opens the most room in front, if one helps. */
function wayBack(traffic, rider, start, circles) {
  const { detour } = rider;
  let best = null;
  const side = curveTowards(rider, start, rider.along, detour.offset) >= 0 ? -1 : 1;
  for (const backCurve of [side * TIGHTEST, 0, -side * TIGHTEST]) {
    const back = tryWay(traffic, rider, start, { backCurve }, circles, 3.2);
    if (back.distance < 0.8) {
      continue;
    }

    let open = 0;
    for (const offset of [0, 1.4, -1.4, 2.8, -2.8]) {
      const forward = tryWay(traffic, rider, back.at, { offset }, circles, 6);
      open = Math.max(open, forward.distance);
    }

    const worth = open + back.distance * 0.2;
    if (!best || worth > best.worth) {
      best = { worth, curve: backCurve, distance: back.distance };
    }
  }

  return best && best.worth > detour.room + 0.8 ? best : null;
}

/** One step of driving off the line. */
function stepDetour(traffic, rider, dt, player) {
  const { detour, obstacle } = rider;
  traffic.findNextLight(rider);
  rider.stuck = rider.pace > 2 ? 0 : (rider.stuck || 0) + dt;
  detour.untilPlan -= dt;
  const isTime = detour.untilPlan <= 0;
  if (isTime) {
    thinkAgain(traffic, rider, player);
  }

  detour.untilCheck = (detour.untilCheck || 0) - dt;
  if (detour.untilCheck <= 0) {
    detour.untilCheck = 0.1;
    lookAgain(traffic, rider, player);
  }

  const { wanted, curve } = detour.backLeft > 0 ? reverse(rider, dt) : goAhead(traffic, rider, dt);
  rider.pace += clamp(wanted - rider.pace, -4 * dt, 1.6 * dt);
  if (Math.abs(rider.pace) < 0.02 && Math.abs(wanted) < 0.05) {
    rider.pace = 0;
  }

  rider.curve = curve;
  const at = placeOf(obstacle);
  roll(at, rider.pace * dt, curve, axleBehind(obstacle));
  if (rider.pace && rider.stuck < 20 && wouldTouch(traffic, rider, at)) {
    rider.pace = 0;
    detour.untilPlan = Math.min(detour.untilPlan, 0.1);
  } else {
    obstacle.x = at.x;
    obstacle.z = at.z;
    obstacle.a = at.heading;
  }

  rider.along += rider.pace * dt;
  rider.rolled += rider.pace * dt;
  rider.trip += Math.max(0, rider.pace) * dt;
  traffic.continueLine(rider);
  const atEnd = !rider.line.closed && rider.along > rider.line.len - obstacle.hz - 1;
  if (isTime || atEnd) {
    rejoinLine(rider, atEnd);
  }
}

function thinkAgain(traffic, rider, player) {
  const { detour, obstacle } = rider;
  detour.untilPlan = 0.35;
  findPlace(rider, 2.5);
  if (detour.backLeft > 0) {
    const circles = circlesNear(traffic, [obstacle.x, obstacle.z], 5, {
      self: obstacle,
      player,
      props: true,
      planner: rider,
    });
    const way = { backCurve: detour.backCurve };
    if (tryWay(traffic, rider, placeOf(obstacle), way, circles, 1.4).distance < 1.2) {
      detour.backLeft = 0;
    }
  } else if (traffic.someonePlans) {
    detour.untilPlan = 0.02; // only one at a time, it is a lot of work
  } else {
    traffic.someonePlans = true;
    plan(traffic, rider, player);
  }
}

/** Somebody else is squeezing through here too: looks again right before moving on. */
function lookAgain(traffic, rider, player) {
  const { detour, obstacle } = rider;
  const { x, z } = obstacle;
  const others = traffic.riders.some(
    (other) =>
      other !== rider &&
      other.spec &&
      Math.abs(other.pace) > 0.1 &&
      Math.hypot(other.obstacle.x - x, other.obstacle.z - z) < 7,
  );
  if (Math.abs(rider.pace) <= 0.15 || !others) {
    return;
  }

  const at = placeOf(obstacle);
  const circles = circlesNear(traffic, [x, z], 5, { self: obstacle, player, props: true });
  if (detour.backLeft > 0) {
    const way = { backCurve: detour.backCurve };
    if (tryWay(traffic, rider, at, way, circles, 1.2).distance < 0.3) {
      detour.backLeft = 0;
    }
  } else {
    const way = tryWay(traffic, rider, at, { offset: detour.offset }, circles, 2.4);
    detour.room = Math.min(detour.room, way.distance);
  }
}

function reverse(rider, dt) {
  const { detour } = rider;
  detour.backLeft -= Math.abs(rider.pace) * dt;
  if (detour.backLeft <= 0) {
    detour.untilPlan = 0;
    detour.stalled = 0;
  }

  return { wanted: -1.4, curve: detour.backCurve };
}

function goAhead(traffic, rider, dt) {
  const { detour, obstacle } = rider;
  const mustStop = rider.lightAt && !traffic.isGreen(rider);
  const toLight = mustStop ? rider.lightAt - rider.along - obstacle.hz : 99;
  const room = Math.min(detour.room, toLight > -0.5 ? toLight + 0.7 : 99);
  detour.room -= Math.max(0, rider.pace) * dt;

  // Two cars that both look for a way leave each other more space to move.
  const other =
    detour.blockedBy && traffic.riders.find((other) => other.obstacle === detour.blockedBy);
  const distance = other?.detour ? 2.4 : 0.55;
  const wanted = Math.min(2.8, Math.sqrt(2 * 2 * Math.max(0, room - distance)));
  const curve = curveTowards(rider, placeOf(obstacle), rider.along, detour.offset);
  if (detour.room < 1.4) {
    detour.stalled += dt;
    const patience = rider.patience + (detour.tries || 0) * 2.5;
    if (detour.escape && detour.stalled > patience) {
      detour.backLeft = detour.escape.distance - 0.1;
      detour.backCurve = detour.escape.curve;
      detour.stalled = 0;
      detour.untilPlan = 0.35;
      detour.tries = (detour.tries || 0) + 1;
      if (traffic.canTryOtherWays) {
        detour.avoid = detour.offset;
      }
    }
  } else {
    detour.stalled = Math.max(0, detour.stalled - dt);
    if (rider.along > (detour.farthest || 0) + 4) {
      detour.farthest = rider.along;
      detour.tries = 0;
      detour.avoid = undefined;
    }
  }

  return { wanted, curve };
}

/** Whether the car would reach deeper into another one at "at" than it does now. */
function wouldTouch(traffic, rider, at) {
  const { obstacle } = rider;
  const moved = { x: at.x, z: at.z, a: at.heading, hx: obstacle.hx, hz: obstacle.hz };
  return traffic.riders.some(
    (other) =>
      other !== rider &&
      other.spec &&
      !other.gone &&
      Math.hypot(other.obstacle.x - at.x, other.obstacle.z - at.z) < 5 &&
      reachInto(moved, other.obstacle) > Math.max(0.12, reachInto(obstacle, other.obstacle)),
  );
}

/** Ends the detour once the car is near enough to its line to follow it again. */
function rejoinLine(rider, atEnd) {
  const { detour, obstacle } = rider;
  const now = { x: obstacle.x, z: obstacle.z, a: obstacle.a };
  putOnLine(rider);
  const offX = now.x - obstacle.x;
  const offZ = now.z - obstacle.z;
  const turned = wrapAngle(now.a - obstacle.a);
  const isClose = Math.hypot(offX, offZ) < 0.3 && Math.abs(turned) < 0.1;
  if ((detour.offset === 0 && rider.pace > 0.5 && isClose && detour.room > 5) || atEnd) {
    rider.detour = null;
    keepDrift(rider, now);
  }

  Object.assign(obstacle, now);
}

// ---------- on the line

/** Puts a rider exactly on its line: both axles are on it, so long cars cut corners a little. */
function putOnLine(rider) {
  const { along, line, obstacle, toAxle = obstacle.hz * 0.62 } = rider;
  const [frontX, frontZ] = line.at(along + toAxle);
  const [backX, backZ] = line.at(along - toAxle);
  obstacle.x = (frontX + backX) / 2;
  obstacle.z = (frontZ + backZ) / 2;
  obstacle.a = Math.atan2(frontX - backX, backZ - frontZ);
}

/**
 * Remembers how far a rider really is from its line, whose place was just set. That "drift" fades
 * while it drives on, so nobody jumps sideways.
 */
function keepDrift(rider, now) {
  const { obstacle } = rider;
  rider.drift = {
    x: now.x - obstacle.x,
    z: now.z - obstacle.z,
    a: wrapAngle(now.a - obstacle.a),
    lastX: now.x,
    lastZ: now.z,
  };
}

/** Puts a rider on its line, or still a little beside it. */
function followLine(rider) {
  putOnLine(rider);
  const { drift, obstacle } = rider;
  if (!drift) {
    return;
  }

  obstacle.x += drift.x;
  obstacle.z += drift.z;
  obstacle.a += drift.a;
  const moved = Math.abs(obstacle.x - drift.lastX) * 0.5 + Math.abs(obstacle.z - drift.lastZ) * 0.5;
  const left = 1 - Math.min(1, moved);
  drift.x *= left;
  drift.z *= left;
  drift.a *= left;
  drift.lastX = obstacle.x;
  drift.lastZ = obstacle.z;
  if (Math.abs(drift.x) + Math.abs(drift.z) + Math.abs(drift.a) < 0.004) {
    rider.drift = null;
  }
}

export { startDetour, stepDetour, findPlace, putOnLine, keepDrift, followLine };
