// The parking officer arrives on a scooter, gets off, goes to work on foot (see errands.js) and
// later rides on to the next stop. "duty" is the plan for that, from the town's data.

import { clamp } from '../numbers.js';
import { newPerson } from '../people/person.js';
import { keepDrift, putOnLine } from './detour.js';

/** The officer as one of the riders. "obstacle" is the scooter. */
function newOfficer(traffic, duty, obstacle) {
  const rider = {
    type: duty.type,
    paint: duty.paint,
    lineName: duty.line,
    line: traffic.lines[duty.line],
    obstacle,
    along: obstacle.hz + 0.1,
    trip: 0,
    pace: 0,
    gap: 99,
    rolled: 0,
    stuck: 0,
    gone: false,
    dazeLasts: 4,
    patience: 1,
    wait: 0.2,
    speed: 6,
    duty,
  };
  rider.person = newPerson(
    { look: 10, state: 'ride', officer: true, speed: 1.25, stop: 0, ride: rider },
    traffic.random,
  );
  return rider;
}

/** Slows down towards the end of the line, and gets off there. True when that has happened. */
function arrive(traffic, rider, run) {
  const left = rider.line.len - rider.along - rider.obstacle.hz;
  if (!rider.person.stop) {
    // the first stop, in time for the player to see it
    rider.speed = clamp(left / Math.max(1, rider.duty.arrive - 1.2 - run.time), 3.5, 8);
  }

  rider.gap = Math.min(rider.gap, left + 1.35);
  if (left < 0.45 && rider.pace < 0.25) {
    getOff(traffic, rider);
    return true;
  }

  return false;
}

function getOff(traffic, rider) {
  const { obstacle, person } = rider;
  rider.parked = true;
  rider.pace = 0;
  obstacle.driven = false;
  Object.assign(person, {
    x: obstacle.x,
    z: obstacle.z,
    face: obstacle.a,
    state: 'walk',
    ride: rider,
    mount: 1,
  });
  person.plan.phase = 'dismount';
  traffic.people.push(person);
}

/** Whether the officer has got off at the first stop, beside the bay at home. */
const hasOfficerArrived = (traffic) =>
  traffic.riders.some((rider) => rider.duty && (rider.parked || rider.person.stop > 0));

/** Back in the saddle and on to the next stop. */
function rideOn(traffic, rider) {
  const { duty, obstacle, person } = rider;
  rider.parked = rider.ready = false;
  obstacle.driven = true;
  const index = traffic.people.indexOf(person);
  if (index >= 0) {
    traffic.people.splice(index, 1);
  }

  person.mount = 0;
  person.state = 'ride';
  person.plan.phase = 'think';
  person.plan.place = null;
  person.stop++;

  const now = { x: obstacle.x, z: obstacle.z, a: obstacle.a };
  rider.lineName = duty.stops[person.stop].line;
  rider.line = traffic.lines[rider.lineName];
  rider.along = rider.line.nearest([obstacle.x, obstacle.z]);
  rider.pace = 0;
  rider.speed = 5.4;
  rider.lightAt = 0;
  rider.jammed = 0;
  putOnLine(rider);
  keepDrift(rider, now);
  Object.assign(obstacle, now);
}

export { newOfficer, arrive, hasOfficerArrived, rideOn };
