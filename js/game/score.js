// The score, 0 to 100: parking 40, clean driving 30, time 20, smooth ride 10. Whoever parks before the
// parking officer arrives gets a bonus on top. The score service (server/worker.js) checks results
// against the same limits: change both together.

import { clamp } from '../numbers.js';

const OFFICER_BONUS = 5;
// Seconds from green. The officer is there by about 38 at the latest; one who was held up on the way
// doesn't make it easier.
const LATEST_FOR_BONUS = 45;

/**
 * How the car stands in the bay: metres off to the "side" and "along" it, the "angle" in degrees,
 * whether it is "near" enough to park and whether it is all "inside" the lines.
 */
function bayError(car, bay) {
  const LINE = 0.08; // metres a corner may stick out: the width of the painted line
  const corners = car.corners();
  const sin = Math.sin(bay.heading);
  const cos = Math.cos(bay.heading);
  const inBay = (x, z) => ({
    side: (x - bay.x) * cos + (z - bay.z) * sin,
    along: (x - bay.x) * sin - (z - bay.z) * cos,
  });

  const middleX = (corners[0][0] + corners[2][0]) / 2;
  const middleZ = (corners[0][1] + corners[2][1]) / 2;
  let turn = car.heading - bay.heading;
  turn -= Math.PI * Math.round(turn / Math.PI); // facing either way is fine
  return {
    ...inBay(middleX, middleZ),
    angle: (Math.abs(turn) * 180) / Math.PI,
    inside: corners.every(([x, z]) => {
      const { side, along } = inBay(x, z);
      return Math.abs(side) <= bay.width / 2 + LINE && Math.abs(along) <= bay.length / 2 + LINE;
    }),
    near: Math.hypot(middleX - bay.x, middleZ - bay.z) < 2.2,
  };
}

function parkingPoints(error) {
  return (
    40 -
    clamp((Math.abs(error.side) - 0.1) * 22, 0, 14) -
    clamp((Math.abs(error.along) - 0.35) * 9, 0, 10) -
    clamp((error.angle - 1.5) * 1.1, 0, 14) -
    (error.inside ? 0 : 6)
  );
}

function parkingNote(run, isParked, error) {
  if (!run.finished) {
    return 'You did not park in time';
  }

  if (!isParked) {
    return 'The car is not in the bay';
  }

  if (!error.inside) {
    return 'Part of the car is outside the bay';
  }

  return error.angle > 4 ? `Parked ${error.angle.toFixed(0)} degrees off straight` : null;
}

function cleanPoints(run) {
  let points = 30;
  for (const hit of run.hits) {
    points -= clamp(4 + hit.speed * 4, 5, 25);
  }

  if (run.redLight) {
    points -= 15;
  }

  if (run.struck) {
    points -= 20 * run.struck;
  }

  if (run.lost) {
    points -= 10;
  }

  if (wasOnSidewalk(run)) {
    points -= clamp(2 + run.walkTime * 3, 0, 12);
  }

  return points;
}

const wasOnSidewalk = (run) => run.walkTime > 0.15;

function cleanNotes(run) {
  const notes = [];
  const hits = run.hits.length;
  const knocked = run.struck || 0;
  if (hits) {
    notes.push(hits === 1 ? 'You hit something once' : `You hit something ${hits} times`);
  }

  if (run.redLight) {
    notes.push('You ran the red light');
  }

  if (knocked) {
    notes.push(knocked === 1 ? 'You knocked someone over' : `You knocked ${knocked} people over`);
  }

  if (run.lost) {
    notes.push('A box fell off the back');
  }

  if (wasOnSidewalk(run)) {
    notes.push('A wheel went up on the sidewalk');
  }

  return notes;
}

const isAheadOfOfficer = (run, scenario) =>
  Boolean(scenario.isOnOfficersRound && run.isBeforeOfficer && run.time <= LATEST_FOR_BONUS);

/** "run" is what drive.js counts, "scenario" has the bay and "par", the time for full points. */
function score(run, car, scenario) {
  const error = bayError(car, scenario.bay);
  const isParked = run.finished && error.near;
  const park = isParked ? parkingPoints(error) : 0;
  // Without parking the rest doesn't count either.
  const parts = {
    park: Math.max(0, Math.round(park)),
    clean: park ? Math.max(0, Math.round(cleanPoints(run))) : 0,
    time: park ? Math.round(20 * clamp(1 - (run.time - scenario.par) / 30, 0, 1)) : 0,
    smooth: park ? Math.round(clamp(10 - run.rough * 2.5, 0, 10)) : 0,
    bonus: park && isAheadOfOfficer(run, scenario) ? OFFICER_BONUS : 0,
  };
  return {
    total: parts.park + parts.clean + parts.time + parts.smooth + parts.bonus,
    parts,
    notes: [parkingNote(run, isParked, error), ...cleanNotes(run)].filter(Boolean),
    error,
  };
}

export { score, bayError };
