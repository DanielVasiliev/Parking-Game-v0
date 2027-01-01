// Cars that come and go, see town/comings-and-goings.js. They drive and park as the mail vans do
// (mail-van.js), but whoever gets out goes into a house and stays there for a while
// (people/visitor.js). They come after everybody else in town and have dice of their own.
//
// Added to a rider, besides what a mail van has:
//   visitor       who drives it, also while they are out of it

import { dice } from '../numbers.js';
import { newVisitor } from '../people/visitor.js';
import { newRider } from './rider.js';

const SPEED = 6; // metres per second
const LUCK = 83047; // the dice of the first one, the next one adds to it
const AT_DOOR = 0.7; // metres between a place in the list and the door it is

function newVisitorCar(traffic, visit, index, spec) {
  const { ahead, line, look, name, paint, stops, type } = visit;
  const luck = LUCK + index * 7919;
  const known = { line: name, at: line[0], type, paint, speed: SPEED, luck };
  const rider = newRider(traffic, known, index, spec);
  const isParked = ahead === undefined;
  const { len } = rider.line;
  Object.assign(rider, {
    driver: look,
    stops: stops.map(({ along, door }) => ({ along, place: doorAt(traffic, door) })),
    along: isParked ? stops[0].along : (stops[0].along - ahead + len) % len,
    served: isParked ? 0 : stops.length - 1,
    pace: isParked ? 0 : SPEED,
    parked: isParked,
    ready: false,
    restsFor: 0,
    readyFor: 0,
  });
  rider.obstacle.driven = !isParked;
  rider.visitor = newVisitor(rider, look, dice(luck));
  rider.visitor.luck = luck + 1;
  return rider;
}

/** The house door at [x, z], one of the places of the town, if there are any. */
const doorAt = ({ errands }, [x, z]) =>
  errands.places.find(
    (place) => place.type === 'home' && Math.hypot(place.x - x, place.z - z) < AT_DOOR,
  );

export { newVisitorCar };
