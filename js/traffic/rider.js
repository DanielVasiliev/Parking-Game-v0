// One driver, or somebody on a scooter or bicycle: follows a line through the town, keeps a
// distance and stops for lights and people. Once hit, the car is a loose body (see crash.js); its
// driver collects themselves and drives on. Who is stuck finds a way around, see detour.js.
//
// A rider:
//   obstacle      the vehicle as one of the town's obstacles: where it is and its size
//   spec          its numbers from cars.js; empty for scooters and bicycles
//   person        who sits on a scooter or bicycle; "driver" is how the driver of a car looks
//   line, lineName, along   the line it follows, and how far along it is
//   then          the line that comes after this one, if any
//   pace, speed   how fast it goes, and likes to go; "wanted" is what it aims for right now
//   trip, rolled  metres driven, and metres its wheels have turned (back is minus)
//   drift         how far beside its line it still is after a detour
//   detour        set while it drives off its line
//   lightAt, lightIsOwn, held   the place of the next light on its line, whether that is the one of
//                 the player's street, and whether it waits there
//   lightCrossing, lightIsMain, lightAcross   for a light at another crossing: the number of that,
//                 whether it is for the busier street, and metres to the far side
//   gap           free road ahead; "jammed" and "stuck" are seconds without getting on
//   gone, dazed   knocked off its line, and for how long it has been standing since
//   wait          seconds after the player's green light until it sets off, 0 when it has
//   duty, parked, ready   for the parking officer, see officer.js
//   stops, postman, …   for a mail van, see mail-van.js; "visitor" for a car that comes and goes, see
//                 visitor-car.js
//   onRails, toAxle     for the tram, see loop-tram.js; "behindTram" is said of who waits for it

import { clamp, wrapAngle } from '../numbers.js';
import { riding } from '../people/in-vehicles.js';
import { newPerson } from '../people/person.js';
import { knockDown, resume } from '../people/reactions.js';
import { findPlace, followLine, startDetour, stepDetour } from './detour.js';
import { loseTemper } from './horns.js';
import { gapAtSwitch, gapToTrams, isInWayOf, waitAtTramStop } from './loop-tram.js';
import { pullUp, waitAtStop } from './mail-van.js';
import { arrive, rideOn } from './officer.js';
import { circlesNear, distanceToCrossingPlayer, gapAhead, reachInto } from './surroundings.js';

const TWO_WHEELS = {
  scooter: { hx: 0.33, hz: 0.88, mass: 170 },
  bike: { hx: 0.28, hz: 0.85, mass: 85 },
};

const LOOK_EVERY = 6; // steps
const ROOM_TO_REVERSE = 4.5; // metres behind a car that is stuck
const BACKS_OFF = 0.8; // metres per second
const LONGEST_WAIT = 20; // seconds, for a tram to get past

/** How the drivers look, one after the other, see crowd.js. */
const DRIVER_LOOKS = [5, 7, 4, 0, 1, 8, 6, 9, 3, 2, 7];

/** "known" is an entry of the town's list of riders, "index" its place in it. */
function newRider(traffic, known, index, spec) {
  const line = traffic.lines[known.line];
  const rider = {
    ...known,
    lineName: known.line,
    line,
    spec,
    obstacle: spec ? carObstacle(spec) : twoWheelObstacle(known.type),
    along: line.nearest(known.at),
    trip: 0,
    pace: known.wait ? 0 : known.speed,
    gap: 99,
    rolled: 0,
    stuck: 0,
    gone: false,
    dazeLasts: 3.6 + traffic.diceFor(known)() * 2.5,
    patience: (index * 0.7) % 2.8,
    driver: DRIVER_LOOKS[index % 11],
  };
  if (!spec) {
    rider.person = newPerson({ look: known.look || 0, state: 'ride' }, traffic.random);
  }

  return rider;
}

function carObstacle(spec) {
  const { length, mass, width } = spec;
  const inertia = (mass * (length ** 2 + width ** 2)) / 12;
  return {
    a: 0,
    kind: 'car',
    driven: true,
    hx: width / 2,
    hz: length / 2,
    body: { m: mass, I: inertia, vx: 0, vz: 0, w: 0, awake: false },
  };
}

const twoWheelObstacle = (type) => ({ a: 0, kind: type, driven: true, ...TWO_WHEELS[type] });

/** One step of time. "looks" is true every few steps, when riders look around. */
function stepRider(traffic, rider, dt, player, run, looks) {
  const { obstacle } = rider;
  if (rider.parked && rider.stops) {
    const wait = rider.onRails ? waitAtTramStop : waitAtStop;
    if (!wait(traffic, rider, dt)) {
      return;
    }
  } else if (rider.parked) {
    // its rider is on foot
    rider.gone = !!obstacle.gone;
    if (!rider.ready || rider.gone) {
      return;
    }

    rideOn(traffic, rider);
  }

  if (rider.gone && !comesRound(traffic, rider, dt)) {
    return;
  }

  if (rider.detour && isOnlyRubbing(obstacle, player)) {
    traffic.city.loose?.drop(obstacle);
    obstacle.body.awake = false;
    rider.pace = clamp(rider.pace, -0.7, 0.7);
    rider.detour.untilPlan = 0;
  }

  if (obstacle.gone || obstacle.body?.awake) {
    crash(traffic, rider);
    return;
  }

  if (rider.wait) {
    if (!run.go || run.time < rider.wait) {
      return;
    }

    rider.wait = 0;
  }

  if (rider.detour) {
    const before = { x: obstacle.x, z: obstacle.z, a: obstacle.a };
    stepDetour(traffic, rider, dt, player);
    updateBody(rider, before, dt);
    const { detour } = rider;
    const blocker = detour?.room < 1.4 ? detour.blockedBy : null;
    loseTemper(traffic, rider, dt, { player, run, blocker, gap: detour?.room ?? 9 });
    return;
  }

  if (looks && !lookAhead(traffic, rider, dt * LOOK_EVERY, player, run)) {
    return;
  }

  driveOn(traffic, rider, dt);
  if (rider.onRails) {
    obstacle.driven = rider.pace > 0; // people walk round it while it stands
  }
}

/** Two bumpers rubbing as they part is no new crash. */
function isOnlyRubbing({ body }, player) {
  return body?.awake && Math.abs(player.speed) < 0.5 && Math.hypot(body.vx, body.vz) < 1.6;
}

/**
 * After a hit: once the car has come to rest its driver takes a few breaths, then finds the way
 * back. True when they set off again.
 */
function comesRound(traffic, rider, dt) {
  const { obstacle } = rider;
  const { body, pose } = obstacle;
  if (!body) {
    return false;
  }

  if (body.awake) {
    rider.dazed = 0;
    return false;
  }

  rider.dazed = (rider.dazed || 0) + dt;
  const isOnItsSide = pose && 1 - 2 * (pose.q[0] ** 2 + pose.q[2] ** 2) < 0.93;
  if (rider.dazed < rider.dazeLasts || isOnItsSide) {
    return false;
  }

  traffic.city.loose?.drop(obstacle);
  rider.gone = false;
  rider.dazed = 0;
  rider.dazeLasts = 3.6 + traffic.diceFor(rider)() * 2.5;
  rider.pace = 0;
  body.vx = body.vz = body.w = 0;
  findPlace(rider, 14);
  startDetour(rider);
  return true;
}

function crash(traffic, rider) {
  const { obstacle, person } = rider;
  rider.gone = true;
  traffic.events.push({ type: 'crash' });
  if (rider.spec) {
    const chance = traffic.diceFor(rider);
    const mood = chance() < 0.5 ? 'angry' : 'shock';
    traffic.yell(obstacle, rider.driver, mood, 1 + chance() * 0.8);
  }

  if (person) {
    const heading = obstacle.a;
    Object.assign(person, {
      x: obstacle.x,
      z: obstacle.z,
      face: heading,
      state: 'stay',
      vx: Math.sin(heading) * rider.pace,
      vz: -Math.cos(heading) * rider.pace,
    });
    traffic.people.push(person);
    const { gone } = obstacle;
    const push = gone ? [gone.vx * 1.2, gone.vz * 1.2] : [person.vx, person.vz];
    knockDown(traffic, person, push, riding(rider, traffic.city));
    if (!person.doll) {
      // without the crash library they just hop off
      resume(traffic, person);
    }
  }

  rider.pace = 0;
  rider.detour = null;
}

/**
 * Looks at the road ahead and decides how fast to go. "dt" is the time since the last look. False
 * when the rider does something else now.
 */
function lookAhead(traffic, rider, dt, player, run) {
  const { obstacle } = rider;
  traffic.findNextLight(rider);
  const front = rider.along + obstacle.hz;
  const { distance, who } = gapAhead(traffic, rider.line, front, obstacle.hx, obstacle, player);
  if (traffic.isPlayersCar(who)) {
    player = who; // in a match it may be the one that is farther away
  }

  rider.gap = Math.min(distance, distanceToCrossingPlayer(rider, player));
  waitForLight(traffic, rider, dt, player);
  if (rider.switch) {
    rider.gap = Math.min(rider.gap, gapAtSwitch(rider));
  } else if (traffic.trams) {
    rider.gap = Math.min(rider.gap, gapToTrams(traffic, rider));
  }

  if (isJammed(traffic, rider, dt, player, run, distance, who)) {
    startDetour(rider);
    return false;
  }

  const bend = sharpnessAhead(rider);
  if (rider.duty && arrive(traffic, rider, run)) {
    return false;
  }

  if (rider.stops && pullUp(rider)) {
    return false;
  }

  const stopsInTime = Math.sqrt(2 * 2.4 * Math.max(0, rider.gap - 1.3));
  rider.wanted = Math.min(rider.speed / (1 + bend * 1.6), stopsInTime);
  if (traffic.canTryOtherWays && mustBackOff(traffic, rider, who, distance, player)) {
    rider.wanted = -BACKS_OFF;
  }

  if (rider.onRails) {
    const facing = distance < 1.5 && rider.pace < 0.1 ? who : null;
    rider.facesFor = facing && facing === rider.facing ? rider.facesFor + dt : 0;
    rider.facing = facing;
  } else if (traffic.trams && letsTramPass(traffic, rider, who)) {
    const isInWay = isInWayOf(rider.letsPass, rider) && hasRoomBehind(traffic, rider, player);
    rider.wanted = isInWay ? -BACKS_OFF : 0;
  }

  let blocker = distance < 4 || rider.pace > 2.2 ? who : null;
  if (rider.held && traffic.isGreen(rider)) {
    const { cross, crossings } = traffic.city.def;
    const [crossX, crossZ] = crossings[rider.lightCrossing - 1]?.middle ?? cross;
    if (Math.hypot(player.position[0] - crossX, player.position[2] - crossZ) < 9) {
      blocker = player;
    }
  }

  loseTemper(traffic, rider, dt, { player, run, blocker, gap: distance });
  return true;
}

/** Whether the one in front is stuck and needs room to reverse, and there is some behind this one. */
function mustBackOff(traffic, rider, who, distance, player) {
  const inFront =
    who && distance < ROOM_TO_REVERSE && traffic.riders.find((other) => other.obstacle === who);
  if (!inFront?.detour || inFront.stuck < 5 || inFront.detour.room > 1.4) {
    return false;
  }

  return hasRoomBehind(traffic, rider, player);
}

/**
 * Once this one and a tram stand nose to nose, it backs off and waits until the tram is past, but not
 * for ever. "letsPass" is that tram.
 */
function letsTramPass(traffic, rider, who) {
  const { obstacle } = rider;
  if (!rider.letsPass) {
    const tram = who && traffic.trams.find((tram) => tram.obstacle === who);
    if (tram?.facing !== obstacle || tram.facesFor < 1.5) {
      return false;
    }

    rider.letsPass = tram;
    rider.letsPassUntil = traffic.time + LONGEST_WAIT;
  }

  const { a, x, z } = rider.letsPass.obstacle;
  const ahead = (obstacle.x - x) * Math.sin(a) - (obstacle.z - z) * Math.cos(a);
  if (ahead < 0 || rider.letsPass.parked || traffic.time > rider.letsPassUntil) {
    rider.letsPass = null;
  }

  return !!rider.letsPass;
}

function hasRoomBehind(traffic, { along, line, obstacle }, player) {
  const [x, z] = line.at(along - obstacle.hz - 0.5);
  return circlesNear(traffic, [x, z], 1, { self: obstacle, player }).every(
    (circle) => Math.hypot(circle.x - x, circle.z - z) > circle.radius + obstacle.hx + 0.5,
  );
}

/** Stops at a red light, and at a green one while there is no room behind the crossing. */
function waitForLight(traffic, rider, dt, player) {
  rider.held = false;
  if (!rider.lightAt) {
    return;
  }

  const left = rider.lightAt - rider.along - rider.obstacle.hz;
  const isGreen = traffic.isGreen(rider);
  if (left <= -0.5) {
    if (left < -0.5) {
      rider.waitedAtGreen = 0; // past it
    }

    return;
  }

  if (isGreen && (rider.lightIsOwn || left >= 5 || !keepsCrossingFree(traffic, rider, player))) {
    return;
  }

  if (isGreen) {
    rider.waitedAtGreen = (rider.waitedAtGreen || 0) + dt;
  }

  if (left + 1.2 < rider.gap) {
    rider.gap = left + 1.2;
    rider.held = true;
  }
}

/** Whether it is better to wait although the light is green, for a while. */
function keepsCrossingFree(traffic, rider, player) {
  const waited = rider.waitedAtGreen || 0;
  if (waited < 6 && isCrossingFull(traffic, rider, player)) {
    return true;
  }

  // Lets a car that has been stuck for longer go first.
  const { x, z } = rider.obstacle;
  return (
    waited < 30 &&
    traffic.riders.some(
      (other) =>
        other !== rider &&
        other.detour &&
        other.stuck > 8 &&
        other.stuck > (rider.stuck || 0) &&
        Math.hypot(other.obstacle.x - x, other.obstacle.z - z) < 22,
    )
  );
}

/** Whether the far side of the crossing is taken. */
function isCrossingFull(traffic, rider, player) {
  const { obstacle } = rider;
  const across = rider.lightAcross ?? 9;
  const spots = [0, 2, 4].map((more) => rider.line.at(rider.lightAt + across + more));
  return circlesNear(traffic, spots[1], 4, { self: obstacle, player }).some((circle) => {
    const other = traffic.riders.find((rider) => rider.obstacle === circle.who);
    const drivesOn = other && !other.gone && other.pace > 1;
    return (
      !drivesOn &&
      spots.some(([x, z]) => Math.hypot(x - circle.x, z - circle.z) < circle.radius + obstacle.hx)
    );
  });
}

/**
 * Stuck behind something that will not move by itself: waits a little, then it is time to act. Behind
 * the tram they wait for long: nobody passes it while people get in and out.
 */
function isJammed(traffic, rider, dt, player, run, distance, who) {
  const other = who && traffic.riders.find((other) => other.obstacle === who);
  const isQueue = other && !other.gone && (other.line === rider.line || other.held);
  const staysThere = who === player ? run.go && Math.abs(player.speed) < 0.6 : !!who;
  const standsStill = rider.pace < 0.3 && !rider.held && distance < 4;
  const isSameWay = other && Math.cos(other.obstacle.a - rider.obstacle.a) > 0.5;
  rider.behindTram = standsStill && isSameWay && !!(other.onRails || other.behindTram);
  const haste = rider.behindTram ? 0.08 : isQueue ? 0.25 : 1;
  rider.jammed = standsStill && staysThere ? (rider.jammed || 0) + dt * haste : 0;
  return rider.jammed > 2.6 + rider.patience && !!rider.obstacle.body;
}

/** How much the line turns between 2 and 8 metres ahead, in radians. */
function sharpnessAhead({ along, line }) {
  const near = line.heading(along + 2, along + 5);
  const far = line.heading(along + 5, along + 8);
  return Math.abs(wrapAngle(far - near));
}

/** Moves along the line. */
function driveOn(traffic, rider, dt) {
  const { along: alongBefore, line, obstacle } = rider;
  if (rider.pace > 1.5) {
    rider.stuck = 0;
  }

  rider.pace += clamp((rider.wanted ?? rider.speed) - rider.pace, -7 * dt, 1.8 * dt);
  const isStopping = rider.wanted >= 0 && rider.wanted < 0.05; // less than 0 is backing off
  if (rider.pace < 0.02 && isStopping) {
    rider.pace = 0;
  }

  const before = { x: obstacle.x, z: obstacle.z, a: obstacle.a };
  rider.along += rider.pace * dt;
  rider.rolled += rider.pace * dt;
  rider.trip += rider.pace * dt;
  traffic.continueLine(rider);
  if (!rider.line.closed && !rider.duty && rider.along > rider.line.len - obstacle.hz) {
    startOver(traffic, rider);
    return;
  }

  followLine(rider);
  if (rider.pace > 0 && obstacle.body && givesWay(traffic, rider, before)) {
    // two lines meet here: not into the side of someone else
    if (rider.line === line) {
      rider.along = alongBefore;
    }

    rider.pace = 0;
    rider.gaveWayFor = (rider.gaveWayFor || 0) + dt;
    Object.assign(obstacle, before);
  } else if (rider.pace > 1) {
    rider.gaveWayFor = 0;
  }

  updateBody(rider, before, dt);
}

/** Out of sight at the end of its line: comes round again when the start is free. */
function startOver(traffic, rider) {
  const { line, obstacle } = rider;
  const startIsTaken = traffic.riders.some(
    (other) => other !== rider && !other.gone && other.line === line && other.along < 9,
  );
  if (startIsTaken) {
    rider.along = line.len - obstacle.hz;
    rider.pace = 0;
  } else {
    rider.along = obstacle.hz;
    rider.pace = rider.speed;
    rider.drift = null;
  }

  followLine(rider);
}

/** Whether this step took it deeper into another car than it was before. */
function givesWay(traffic, rider, before) {
  const { obstacle } = rider;
  return (
    (rider.gaveWayFor || 0) < 4 &&
    traffic.riders.some((other) => {
      const isNear =
        other !== rider &&
        other.spec &&
        !other.gone &&
        Math.abs(other.obstacle.x - before.x) < 5 &&
        Math.abs(other.obstacle.z - before.z) < 5;
      if (!isNear) {
        return false;
      }

      const now = reachInto(obstacle, other.obstacle);
      return now > 0.1 && now > reachInto({ ...obstacle, ...before }, other.obstacle) + 1e-6;
    })
  );
}

/** How fast it moves and turns, for the crash that may come, and where the front wheels point. */
function updateBody(rider, before, dt) {
  const { body, x, z, a } = rider.obstacle;
  if (!body) {
    return;
  }

  body.vx = (x - before.x) / dt;
  body.vz = (z - before.z) / dt;
  body.w = wrapAngle(a - before.a) / dt;
  const wanted = clamp(wheelAngle(rider), -0.62, 0.62);
  const steer = rider.steer || 0;
  rider.steer = steer + clamp((wanted - steer) * Math.min(1, dt * 7), -1.6 * dt, 1.6 * dt);
}

/** The front wheels point along the line at the front of the car, or along the curve of a detour. */
function wheelAngle({ along, curve, detour, line, obstacle, spec }) {
  if (detour) {
    return Math.atan((curve || 0) * spec.wheelbase);
  }

  const front = along + obstacle.hz * 0.62;
  return wrapAngle(line.heading(front - 0.5, front + 1.1) - obstacle.a);
}

export { LOOK_EVERY, newRider, stepRider, twoWheelObstacle };
