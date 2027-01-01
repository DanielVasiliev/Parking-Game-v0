// Everything that decides what a person or a driver does next, as plain data that fits in a message.
// In an online match one phone sends it when the other has lost track of somebody, see same-town.js.
//
// Each kind of value has a way to write it and a way to read it back. What comes in is from the
// internet: reading throws an error when something can't be true.

import { GESTURES } from '../people/disbelief.js';
import { isStage } from '../people/doing.js';
import { Line } from './line.js';

const FARTHEST = 1e5;
const MOST_SPOTS = 200; // on a way through the town

function demand(isTrue) {
  if (!isTrue) {
    throw new Error('This makes no sense');
  }
}

const number = {
  write: (value) => Math.round(value * 1000) / 1000,
  read(data) {
    demand(Number.isFinite(data) && Math.abs(data) < FARTHEST);
    return data;
  },
};
/** The number that somebody's own dice showed last, see diceFor in traffic.js. */
const luck = {
  write: (value) => value,
  read(data) {
    demand(Number.isInteger(data) && data > 0 && data < 2147483647);
    return data;
  },
};
/** The number of a crossing with lights, see traffic.js. */
const crossing = {
  write: (value) => value,
  read(data) {
    demand(Number.isInteger(data) && data > 0 && data < 100);
    return data;
  },
};
const flag = { write: (value) => (value ? 1 : undefined), read: (data) => data === 1 };
const oneOf = (words) => ({
  write: (value) => value || undefined,
  read(data) {
    demand(words.includes(data));
    return data;
  },
});
const listOf = (kind, least, most) => ({
  write: (list, town) => list.map((value) => kind.write(value, town)),
  read(data, town) {
    demand(Array.isArray(data) && data.length >= least && data.length <= most);
    return data.map((value) => kind.read(value, town));
  },
});
/** One of the things that both towns have, by its number in a list. "listIn" finds the list. */
const memberOf = (listIn) => ({
  write(value, town) {
    const index = listIn(town).indexOf(value);
    return index < 0 ? undefined : index;
  },
  read(data, town) {
    const member = Number.isInteger(data) ? listIn(town)[data] : null;
    demand(member);
    return member;
  },
});
/** An object with these parts. What is empty is left out, and is undefined on the other side. */
const partsOf = (parts) => ({
  write(value, town) {
    const data = {};
    for (const [name, kind] of Object.entries(parts)) {
      if (value[name] !== undefined && value[name] !== null) {
        data[name] = kind.write(value[name], town);
      }
    }

    return data;
  },
  read(data, town) {
    demand(data && typeof data === 'object');
    return Object.fromEntries(
      Object.entries(parts).map(([name, kind]) => [
        name,
        data[name] === undefined || data[name] === null ? undefined : kind.read(data[name], town),
      ]),
    );
  },
});

const all = (names, kind) => Object.fromEntries(names.split(' ').map((name) => [name, kind]));
const spot = listOf(number, 2, 3);
const place = memberOf(({ places }) => places);
const TYPES =
  'shop window home seat bench fountain ticket beat ride letterbox van tramstop tram car'.split(
    ' ',
  );

/** The officer's scooter, a mail van, the tram and a visitor's car are places that are made up on the spot, see errands.js. */
const VEHICLES = ['ride', 'van', 'tram', 'car'];
const placeOrRide = {
  write: (value, town) =>
    VEHICLES.includes(value.type)
      ? [...[value.x, value.z, value.face].map(number.write), VEHICLES.indexOf(value.type)]
      : place.write(value, town),
  read(data, town) {
    if (!Array.isArray(data)) {
      return place.read(data, town);
    }

    const [x, z, face, vehicle] = listOf(number, 4, 4).read(data);
    demand(VEHICLES[vehicle]);
    return { type: VEHICLES[vehicle], x, z, face };
  },
};

/** See errands.js and walking.js. */
const PLAN = partsOf({
  phase: oneOf(['think', 'plan', 'go', 'do', 'chat', 'mount', 'dismount']),
  place: placeOrRide,
  recent: listOf(placeOrRide, 0, 8),
  way: listOf(spot, 2, MOST_SPOTS),
  lastType: oneOf(TYPES),
  stage: { write: (value) => value, read: (data) => String(data) }, // checked below
  homeArea: spot,
  from: spot,
  spot: partsOf(all('x z', number)),
  mark: spot,
  with: memberOf(({ people }) => people),
  ...all('scripted talksFirst movesOver', flag),
  ...all(
    'time next lasts ownPace sidestep wantedSidestep paceLimit untilSense atKerbFor waitedFor stuck wedged sinceMet lastTurn caughtFor sinceMark',
    number,
  ),
});

/** See hanging-on.js. */
const HANG = partsOf({
  window: memberOf(({ barredWindows }) => barredWindows),
  isLettingGo: flag,
  ...all('up time glance', number),
});

/** See making-room.js. */
const WARY = partsOf({
  kind: oneOf(['curl', 'grab', 'heart', 'faint']),
  ...all('away home way', spot),
  hang: HANG,
  ...all('isGoingHome hasHeard hasThoughtOfBars isFlat', flag),
  ...all(
    'lean fear flat time side pause behind start neck shock clutch scaredFace sideOfCar patience',
    number,
  ),
});

/** See disbelief.js. */
const DISMAY = partsOf({
  gesture: oneOf(GESTURES),
  trail: listOf(spot, 1, MOST_SPOTS),
  ...all('at way', spot),
  ...all('isLeaving isGoingHome isCrossing', flag),
  ...all(
    'delay time patience gestureFor arms twist shoulder untilWay stuckFor onRoadFor homeFace',
    number,
  ),
});
const DISMAY_NEEDS = 'gesture trail at delay time patience gestureFor arms twist onRoadFor'.split(
  ' ',
);

/** The line that somebody of the rally walks on: the ring, or a way back to it. */
const rallyLine = {
  write: (line, town) =>
    line === town.ring ? 'ring' : listOf(spot, 2, MOST_SPOTS).write(line.points),
  read(data, town) {
    if (data === 'ring') {
      demand(town.ring);
      return town.ring;
    }

    return new Line(listOf(spot, 2, MOST_SPOTS).read(data));
  },
};

const PERSON = partsOf({
  state: oneOf(['stay', 'walk', 'wait', 'ride']),
  pose: oneOf(['sit']),
  act: oneOf('door place post write dig lean trowel talk listen look drink'.split(' ')),
  bag: oneOf(['bag', 'bread', 'box', 'flowers', 'suitcase']),
  plan: PLAN,
  wary: WARY,
  dismay: DISMAY,
  line: rallyLine,
  luck,
  ...all('saw willShout struck away once hasDelivered', flag),
  ...all(
    'x z face vx vz pace step speed phase clock along direction rest notice react untilLook glance safeFor scoldAgainIn heardFor hurryFor angryFor angerDelay keptWalking anger gestureKind timesAnnoyed turnBackTo sore drift shortened turnRate rings sit mount floor stop goal rejoinAt peek',
    number,
  ),
});

/** See rider.js and detour.js. */
const RIDER = partsOf({
  lineName: { write: (value) => value, read: (data) => String(data) }, // checked below
  then: { write: (value) => value, read: (data) => String(data) },
  drift: partsOf(all('x z a lastX lastZ', number)),
  detour: partsOf({
    escape: partsOf(all('worth curve distance', number)),
    ...all(
      'offset backLeft backCurve room untilPlan untilCheck stalled tries farthest avoid',
      number,
    ),
  }),
  luck,
  lightCrossing: crossing,
  ...all('gone lightIsOwn lightIsMain held parked ready', flag),
  ...all(
    'along trip rolled pace wanted speed lightAt lightAcross gap jammed stuck dazed dazeLasts wait waitedAtGreen gaveWayFor steer curve annoyed hornAt quietFor timesAnnoyed repliesAfter served restsFor readyFor',
    number,
  ),
});

const VEHICLE = partsOf(all('x z a', number));

const writePerson = (person, town) => PERSON.write(person, town);

function readPerson(data, town, person) {
  const state = PERSON.read(data, town);
  const needed = ['x', 'z', 'face', 'pace', 'phase', 'clock', 'state', 'luck'];
  demand(needed.every((name) => state[name] !== undefined));
  demand(!person.rally || !!state.line === (state.state === 'walk'));
  demand(!person.plan === !state.plan);
  if (state.plan) {
    demand([state.turnRate, state.step, state.speed].every(Number.isFinite));
    checkPlan(state.plan, person);
  }

  if (state.wary) {
    demand(state.wary.away && state.wary.home?.length === 3);
    demand(!state.wary.hang || (state.wary.hang.window && state.wary.hang.up >= 0));
  }

  if (state.dismay) {
    demand(DISMAY_NEEDS.every((name) => state.dismay[name] !== undefined));
  }

  return { ...state, pose: state.pose ?? '', act: state.act ?? '', bag: state.bag ?? '' };
}

/** Whether errands.js and doing.js find everything they need. */
function checkPlan(plan, person) {
  const { from, next, phase, spot: counter, stage, way } = plan;
  const needed = [
    'phase',
    'homeArea',
    'recent',
    'time',
    'sidestep',
    'stuck',
    'sinceMet',
    'untilSense',
  ];
  demand(needed.every((name) => plan[name] !== undefined));
  demand(!way || (Number.isInteger(next) && next >= 1 && next < way.length));
  demand(phase !== 'do' || (plan.place && isStage(plan.place.type, stage)));
  demand(phase !== 'chat' || plan.with);
  demand(!/mount/.test(phase) || (person.ride && (from || phase === 'dismount')));
  demand(!/sits|gets up/.test(stage) || from);
  demand(stage !== 'to the counter' || counter);
  demand(!VEHICLES.includes(plan.place?.type) || person.ride);
}

const writeRider = (rider, town) => [RIDER.write(rider, town), VEHICLE.write(rider.obstacle, town)];

/** Gives { state, at }: what changes in the rider, and where its vehicle is. */
function readRider(data, town, rider) {
  demand(Array.isArray(data) && data.length === 2);
  const state = RIDER.read(data[0], town);
  const at = VEHICLE.read(data[1], town);
  const { lines } = town;
  demand(Object.hasOwn(lines, state.lineName) && (!state.then || Object.hasOwn(lines, state.then)));
  demand(state.along !== undefined && state.pace !== undefined && state.speed && state.luck);
  demand(at.x !== undefined && at.z !== undefined && at.a !== undefined);
  demand(!state.detour || rider.obstacle.body);
  demand(!rider.stops || rider.stops[state.served]);
  return { state: { ...state, line: lines[state.lineName] }, at };
}

export { readPerson, readRider, writePerson, writeRider };
