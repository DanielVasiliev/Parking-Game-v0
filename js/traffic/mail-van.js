// The mail vans: drivers like the others (rider.js), on rounds of their own. At each stop the van
// runs along the kerb, the postman gets out with the letters (people/postman.js), and once they are
// back it waits for a gap in the traffic and pulls out. The rounds are in town/mail-rounds.js.
//
// Added to a rider:
//   stops         { along, place }: how far along its line, and the letterbox as a place, see places.js
//   served        the number of the stop where it is, or was last
//   postman       who drives it, also while they are out of it
//   parked        it stands at a stop; "ready" when the postman is back in
//   restsFor      seconds until the postman gets out
//   readyFor      seconds it has been waiting for a gap

import { dice } from '../numbers.js';
import { letOut, newPostman } from '../people/postman.js';
import { letOutOfCar } from '../people/visitor.js';
import { VAN } from '../town/mail-rounds.js';
import { newRider } from './rider.js';

const SPEED = 5.6; // metres per second
const PAINT = '#8f2f27';
const FIRST_POSTMAN = 1005; // their looks, see UNIFORMS in people/looks.js
const LUCK = 40093; // the dice of the first van, the next one adds to it
const SEES_STOP = 25; // metres
const TOO_FAR = 0.6; // metres past the stop that still count as there
const HANDBRAKE = 0.8; // seconds until the postman gets out
const PATIENCE = 12; // seconds it waits for a gap
const GAP = 16; // metres behind it that must be free
const TRAM_NEAR = 26; // metres
const MOVED = 0.12; // metres: farther than that, somebody has pushed it

function newMailVan(traffic, round, index) {
  const [first] = round.stops;
  const luck = LUCK + index * 7919;
  const known = { line: round.name, at: round.line[0], paint: PAINT, speed: SPEED, luck };
  const rider = newRider(traffic, known, index, VAN);
  Object.assign(rider, {
    driver: FIRST_POSTMAN + (index % 2),
    stops: round.stops.map(({ along, letterbox }) => ({ along, place: letterboxPlace(letterbox) })),
    along: first.along,
    served: 0,
    pace: 0,
    parked: true,
    ready: false,
    restsFor: round.wait,
    readyFor: 0,
  });
  rider.obstacle.driven = false;
  rider.postman = newPostman(rider, dice(luck));
  rider.postman.luck = luck + 1;
  return rider;
}

const letterboxPlace = ({ n, x, z }) => ({
  type: 'letterbox',
  x,
  z,
  n,
  face: Math.atan2(-n[0], n[1]),
});

/** How far it is to a stop, along the round. */
const wayTo = ({ along, line }, stop) => (((stop.along - along) % line.len) + line.len) % line.len;

/** Slows down for the next stop. True when it stands there. */
function pullUp(rider) {
  const isNear = (left) => left < SEES_STOP || left > rider.line.len - TOO_FAR;
  const ahead = rider.stops.findIndex(
    (stop, i) => i !== rider.served && isNear(wayTo(rider, stop)),
  );
  if (ahead < 0) {
    return false;
  }

  const left = wayTo(rider, rider.stops[ahead]);
  if (left > 0.1 && left < SEES_STOP) {
    rider.gap = Math.min(rider.gap, left + 1.3); // "gap" leaves that much room to a bumper
    return false;
  }

  Object.assign(rider, { served: ahead, parked: true, ready: false, pace: 0, wanted: 0 });
  Object.assign(rider, { restsFor: HANDBRAKE, readyFor: 0 });
  rider.obstacle.driven = false;
  return true;
}

/** While it stands at a stop. True when it drives on. */
function waitAtStop(traffic, rider, dt) {
  const { obstacle, postman, visitor } = rider;
  if (rider.restsFor > 0) {
    rider.restsFor -= dt;
    if (rider.restsFor <= 0 && !obstacle.body.awake) {
      if (visitor) {
        letOutOfCar(traffic, visitor);
      } else {
        letOut(traffic, postman);
      }
    } else if (rider.restsFor <= 0) {
      rider.restsFor = HANDBRAKE;
    }

    return false;
  }

  if (!rider.ready || obstacle.body.awake) {
    return false;
  }

  if (traffic.trams?.some((tram) => isTramBeside(rider, tram))) {
    return false; // that one can't go round it
  }

  rider.readyFor += dt;
  if (rider.readyFor < PATIENCE && isSomeoneComing(traffic, rider)) {
    return false;
  }

  rider.parked = rider.ready = false;
  rider.jammed = 0;
  obstacle.driven = true;
  const [x, z] = rider.line.at(rider.along);
  if (obstacle.pose || Math.hypot(obstacle.x - x, obstacle.z - z) > MOVED) {
    // like any other driver after a knock, see comesRound in rider.js
    rider.gone = true;
    rider.dazed = rider.dazeLasts;
  } else {
    traffic.city.loose?.drop(obstacle);
  }

  return true;
}

/** Whether a tram comes by, or stands so that whoever pulls out now gets in front of it. */
function isTramBeside({ obstacle }, { obstacle: tram, pace, parked }) {
  const [dx, dz] = [tram.x - obstacle.x, tram.z - obstacle.z];
  const ahead = dx * Math.sin(obstacle.a) - dz * Math.cos(obstacle.a);
  const isSameWay = Math.cos(tram.a - obstacle.a) > 0;
  const comesFrom = isSameWay ? -ahead : ahead; // metres that it still has to go until it is here
  return (
    Math.hypot(dx, dz) < TRAM_NEAR &&
    comesFrom > -tram.hz - 2 &&
    (!parked || Math.abs(ahead) < tram.hz + 6) &&
    (pace > 0.5 || Math.abs(ahead) < tram.hz + 6)
  );
}

/** Whether somebody comes up the lane beside it from behind. */
function isSomeoneComing(traffic, { obstacle }) {
  const { player, riders, rival } = traffic;
  const sin = Math.sin(obstacle.a);
  const cos = Math.cos(obstacle.a);
  const isComing = (x, z, heading, pace) => {
    const ahead = (x - obstacle.x) * sin - (z - obstacle.z) * cos;
    const right = (x - obstacle.x) * cos + (z - obstacle.z) * sin;
    return (
      pace > 0.5 &&
      ahead > -GAP &&
      ahead < 3 &&
      Math.abs(right) < 4 &&
      Math.cos(heading - obstacle.a) > 0.4
    );
  };

  return (
    riders.some(
      ({ gone, obstacle: other, pace }) =>
        other !== obstacle && !gone && isComing(other.x, other.z, other.a, pace),
    ) ||
    [player, rival].some(
      (car) => car && isComing(car.position[0], car.position[2], car.heading, car.speed),
    )
  );
}

/** Which way it signals beside a stop: right to pull over, left to pull out, 0 elsewhere. */
function signalAtStop(rider) {
  const { parked, ready, served, stops } = rider;
  if (parked) {
    return ready ? -1 : 0;
  }

  const past = (rider.along - stops[served].along + rider.line.len) % rider.line.len;
  if (past < 6) {
    return -1;
  }

  return stops.some((stop, i) => i !== served && wayTo(rider, stop) < 18) ? 1 : 0;
}

export { newMailVan, pullUp, signalAtStop, waitAtStop };
