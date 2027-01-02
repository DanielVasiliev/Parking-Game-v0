// The town as it was before a tram drove all the way through it, for replays of older drives: the road
// works closed the whole street in the west. What moves and what gets hit follows this town then.
// The picture always shows the town of today.

import { closurePeople, workersBefore } from './road-closures.js';
import { Town } from './town.js';

/** A thing where it stood then. "sameAs" is the thing of today, which the picture shows. */
function putBack(thing) {
  const { before, ...others } = thing;
  return before ? { ...others, ...before, sameAs: thing } : thing;
}

const withWorkersBefore = (person) => workersBefore[closurePeople.indexOf(person)] ?? person;

const townBeforeTramway = {
  ...Town,
  props: Town.props.map(putBack),
  shut: Town.shut.map(putBack),
  trackBed: null,
  traffic: { ...Town.traffic, locals: Town.traffic.locals.map(withWorkersBefore) },
};

export { townBeforeTramway };
