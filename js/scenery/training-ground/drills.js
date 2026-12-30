// What the youths on the training ground do: passes, shots at goal, a run round the bricks, and one
// who keeps the ball in the air. Everything is worked out from the time alone, so it costs nothing
// while nobody looks and never gets out of step. No graphics here.
//
// Places are [to the right, out to the street], see js/town/training-ground.js. A player at a moment
// is { x, z, face, step, phase, moves }: where, which way (0 is away from the street), how fast the
// feet go, where they are in a stride, and the "moves" of player-poses.js with how far each has come.

import { clamp, ease, wrapAngle } from '../../numbers.js';
import { stride } from '../../people/gait.js';
import { GOAL, PITCH } from '../../town/training-ground.js';

const BALL = 0.11; // metres, half of it
const AT_FOOT = 0.42; // metres from a player to the ball
const TURNING = 0.35; // seconds to turn round

const wrap = (time, period) => ((time % period) + period) % period;
const partOf = (time, from, to) => clamp((time - from) / (to - from), 0, 1);
const mix = (a, b, part) => a.map((value, i) => value + (b[i] - value) * part);
const headingTo = ([x, z], [toX, toZ]) => Math.atan2(toX - x, z - toZ);
const ahead = ([x, z], face, distance) => [
  x + Math.sin(face) * distance,
  z - Math.cos(face) * distance,
];

const distanceBetween = ([x, z], [toX, toZ]) => Math.hypot(toX - x, toZ - z);
const turnTo = (from, to, part) => from + wrapAngle(to - from) * part;

/** What a body needs besides its place. "distance" is how far somebody has gone. */
const mover = ([x, z], face, step = 0, distance = 0, moves = {}) => ({
  x,
  z,
  face,
  step,
  phase: step ? (distance / stride(step)) * 2 * Math.PI : 0,
  moves,
});

/**
 * Somebody who goes from stop to stop: "stops" are { from, to, place, face } with the seconds spent
 * there and the way they look meanwhile. In between they walk or run, as the time allows.
 */
function betweenStops(stops, time, moves) {
  const next = stops.findIndex(({ from }) => time < from);
  const index = next < 0 ? stops.length - 1 : next - 1;
  const here = stops[index];
  const goal = stops[index + 1];
  if (!goal || time <= here.to) {
    return mover(here.place, faceAtStop(stops, index, time), 0, 0, moves);
  }

  const part = partOf(time, here.to, goal.from);
  const length = distanceBetween(here.place, goal.place);
  const pace = length / (goal.from - here.to);
  const face = turnTo(
    faceAtStop(stops, index, here.to),
    headingTo(here.place, goal.place),
    ease((time - here.to) / TURNING),
  );
  const player = mover(
    mix(here.place, goal.place, ease(part)),
    face,
    pace * 6 * part * (1 - part),
    0,
    moves,
  );
  player.phase = ((ease(part) * length) / stride(pace)) * 2 * Math.PI;
  return player;
}

/** They arrive looking the way they came, and then turn. */
function faceAtStop(stops, index, time) {
  const { face, from, place } = stops[index];
  const before = stops[index - 1];
  const cameFrom = before ? before.place : place;
  const isNew = distanceBetween(cameFrom, place) > 0.05;
  return isNew ? turnTo(headingTo(cameFrom, place), face, ease((time - from) / TURNING)) : face;
}

// ---------- two who pass the ball to each other

const PASS_PERIOD = 3.4;
const PASS_FLIGHT = 0.95;
const PASSERS = [
  [-9.6, -6.3],
  [-2.4, -7],
];

function passes(time) {
  const now = wrap(time, PASS_PERIOD);
  const half = PASS_PERIOD / 2;
  const isBack = now >= half;
  const since = now - (isBack ? half : 0);
  const faces = [headingTo(...PASSERS), headingTo(PASSERS[1], PASSERS[0])];
  const feet = PASSERS.map((place, i) => ahead(place, faces[i], AT_FOOT));
  const [from, to] = isBack ? [1, 0] : [0, 1];
  const rolled = partOf(since, 0, PASS_FLIGHT);
  const [x, z] = mix(feet[from], feet[to], 1 - (1 - rolled) ** 1.5);
  const players = PASSERS.map((place, i) => {
    const strikes = i * half; // when this one kicks
    const sinceKick = wrap(now - strikes + half, PASS_PERIOD) - half;
    const traps = wrap(now - strikes + half - PASS_FLIGHT + 1, PASS_PERIOD) - 1;
    return mover(place, faces[i], 0, 0, {
      ready: 1,
      kick: sinceKick,
      trap: Math.max(0, 1 - Math.abs(traps) / 0.3),
    });
  });
  return { players, balls: [{ x, y: BALL, z }] };
}

// ---------- round the bricks and back

const BRICKS = Array.from({ length: 6 }, (_, i) => [-10.2 + i * 1.55, -15.6]);
const RUNNERS = 3;
const RUNNING_PACE = 2.5; // metres per second
const SWERVE = 0.62; // metres to both sides of the bricks
const LANE_BACK = -12.9;

/** One round: in and out between the bricks, then back in a wide bend. */
const round = (() => {
  const points = [];
  const [first, last] = [BRICKS[0][0], BRICKS.at(-1)[0]];
  const start = first - 1.1;
  const end = last + 1.1;
  for (let x = start; x <= end; x += 0.1) {
    const fade = Math.min(1, (x - start) / 0.6, (end - x) / 0.6);
    points.push([x, BRICKS[0][1] + Math.sin(((x - first) / 1.55 + 0.5) * Math.PI) * SWERVE * fade]);
  }

  const middle = (BRICKS[0][1] + LANE_BACK) / 2;
  const radius = (LANE_BACK - BRICKS[0][1]) / 2;
  const bend = (x, side) => {
    for (let angle = 0.08; angle < Math.PI; angle += 0.08) {
      const across = side * Math.sin(angle) * radius * 0.8;
      points.push([x + across, middle - side * Math.cos(angle) * radius]);
    }
  };

  bend(end, 1);
  for (let x = end; x >= start; x -= 0.1) {
    points.push([x, LANE_BACK]);
  }

  bend(start, -1);
  const distances = [0];
  points.forEach((point, i) => {
    const next = points[(i + 1) % points.length];
    distances.push(distances[i] + Math.hypot(next[0] - point[0], next[1] - point[1]));
  });
  return { points, distances, length: distances.at(-1) };
})();

function placeOnRound(distance) {
  const { distances, length, points } = round;
  const along = wrap(distance, length);
  let [low, high] = [0, points.length];
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (distances[middle] <= along) {
      low = middle;
    } else {
      high = middle;
    }
  }

  const part = (along - distances[low]) / (distances[low + 1] - distances[low] || 1);
  return mix(points[low], points[(low + 1) % points.length], part);
}

function slalom(time) {
  const players = [];
  const balls = [];
  for (let i = 0; i < RUNNERS; i++) {
    const distance = time * RUNNING_PACE + (i * round.length) / RUNNERS;
    const place = placeOnRound(distance);
    const face = headingTo(placeOnRound(distance - 0.35), placeOnRound(distance + 0.35));
    const player = mover(place, face, RUNNING_PACE, distance, { closeBall: 1 });
    players.push(player);
    // a touch with every second step, and the ball rolls a little ahead
    const touch = wrap(player.phase / (2 * Math.PI) + 0.3, 1);
    const [x, z] = placeOnRound(distance + 0.36 + 0.42 * Math.sin(touch * Math.PI));
    balls.push({ x, y: BALL, z });
  }

  return { players, balls };
}

// ---------- shots at goal, one after the other

const SHOT_PERIOD = 7.2;
const SHOOTERS = 3;
const [STRIKE, FLIGHT] = [2, 0.55]; // seconds
const LINE = PITCH.right;
const QUEUE = [
  [1.9, GOAL.out - 0.3],
  [0.7, GOAL.out + 0.9],
  [0.2, GOAL.out + 2.4],
];
const KEEPER = [LINE - 0.45, GOAL.out];
const TO_GOAL = Math.PI / 2;
const ROLLS_OUT = 5.3; // seconds after the start of the run-up
// Where the shots go: to the side of the goal's middle, how high, and whether the keeper has it.
const SHOTS = [
  { side: 1.25, up: 0.5, isSaved: true, from: -0.9 },
  { side: -1.45, up: 0.9, isSaved: false, from: 0.8 },
  { side: 0.15, up: 1.05, isSaved: true, from: 0.3 },
  { side: 1.5, up: 0.3, isSaved: false, from: -0.4 },
  { side: -1.2, up: 0.35, isSaved: true, from: 1 },
];
const shotNumber = (number) => SHOTS[wrap(number, SHOTS.length)];
const spotOfShot = ({ from }) => [6.1, GOAL.out + from];

function shooter(time, index) {
  const cycle = SHOT_PERIOD * SHOOTERS;
  const now = wrap(time - index * SHOT_PERIOD, cycle);
  const number = Math.round((time - now) / SHOT_PERIOD);
  const spot = spotOfShot(shotNumber(number));
  const aim = headingTo(spot, [LINE, GOAL.out]);
  const [front, second, third] = QUEUE;
  const stops = [
    { from: 0, to: 0.15, place: front, face: TO_GOAL },
    { from: STRIKE - 0.1, to: 3.3, place: spot, face: aim },
    { from: 5, to: 5, place: [4.6, GOAL.out + 4.3], face: -TO_GOAL },
    { from: 7.6, to: SHOT_PERIOD + 4, place: third, face: TO_GOAL },
    { from: SHOT_PERIOD + 5, to: SHOT_PERIOD * 2 + 4, place: second, face: TO_GOAL },
    { from: SHOT_PERIOD * 2 + 5, to: cycle, place: front, face: TO_GOAL },
  ];
  const isWaiting = now > 7.6 || now < 0.15;
  return betweenStops(stops, now, { kick: now - STRIKE, idle: isWaiting ? 1 : 0 });
}

function keeper(now, { isSaved, side, up }) {
  const isHigh = Math.abs(side) < 0.4; // straight at the keeper
  const dives = isHigh ? 0 : ease((now - STRIKE - 0.12) / 0.42) * (1 - ease((now - 3.3) / 0.8));
  const catches = isSaved
    ? ease((now - STRIKE - 0.2) / 0.3) * (1 - ease((now - ROLLS_OUT + 0.1) / 0.3))
    : ease((now - 4.75) / 0.25) * (1 - ease((now - ROLLS_OUT + 0.1) / 0.3));
  const reach = isHigh ? 0 : side * (isSaved ? 0.62 : 0.5);
  const stays = [KEEPER[0], KEEPER[1] + reach * ease((now - STRIKE - 0.12) / 0.42)];
  const moves = {
    ready: 1 - Math.max(dives, catches),
    dive: { part: dives, side: Math.sign(side), jump: Math.sin(partOf(now, 2.12, 2.6) * Math.PI) },
    hold: catches * (1 - dives),
    reachUp: isHigh && up > 0.9 ? 0.4 : 0,
    roll: now - ROLLS_OUT,
    stoop: isSaved ? 0 : ease((now - 4.5) / 0.3) * (1 - ease((now - 4.9) / 0.3)),
  };
  const back = { from: 6.6, to: SHOT_PERIOD, place: KEEPER, face: -TO_GOAL };
  const stops = isSaved
    ? [
        { from: 0, to: 5.7, place: stays, face: -TO_GOAL },
        { ...back, from: 6.5 },
      ]
    : [
        { from: 0, to: 4.05, place: stays, face: -TO_GOAL },
        { from: 4.5, to: 4.9, place: [LINE + 0.35, GOAL.out + side * 0.75], face: 0 },
        { from: 5.05, to: 5.7, place: [LINE - 0.1, GOAL.out + side * 0.6], face: -TO_GOAL },
        back,
      ];
  return betweenStops(stops, now, moves);
}

/**
 * Where the ball for the shots is. "inHands" says that the keeper has it: then the hands know.
 * "sinceHands" are the seconds since it left them.
 */
function shotBall(now, shot, goalkeeper) {
  const spot = spotOfShot(shot);
  const aim = headingTo(spot, [LINE, GOAL.out]);
  const start = ahead(QUEUE[0], TO_GOAL, AT_FOOT);
  const struck = ahead(spot, aim, AT_FOOT);
  if (now < STRIKE) {
    const part = ease(partOf(now, 0.15, STRIKE - 0.1));
    const bounce = 0.25 * Math.abs(Math.sin(part * Math.PI * 3)) * (1 - part); // pushed ahead
    const [x, z] = mix(start, struck, Math.min(1, part + bounce * 0.4));
    return { x, y: BALL, z };
  }

  const isIn = !shot.isSaved;
  const arrives = [isIn ? LINE + GOAL.depth * 0.72 : KEEPER[0] - 0.3, GOAL.out + shot.side];
  const flown = partOf(now, STRIKE, STRIKE + FLIGHT);
  if (flown < 1) {
    const [x, z] = mix(struck, arrives, flown);
    return { x, y: BALL + (shot.up - BALL) * Math.sin((flown * Math.PI) / 2) ** 0.8, z };
  }

  if (isIn && now < 4.75) {
    const fallen = partOf(now, STRIKE + FLIGHT, 3.3); // the net stops it, it drops and bounces
    const height =
      (shot.up - BALL) * Math.abs(Math.cos(fallen * Math.PI * 1.5)) * (1 - fallen) ** 2;
    const [x, z] = mix(arrives, [LINE + 0.4, GOAL.out + shot.side * 0.8], ease(fallen));
    return { x, y: BALL + height, z };
  }

  const released = [goalkeeper.x - 0.75, goalkeeper.z];
  if (now < ROLLS_OUT) {
    return { x: released[0], y: BALL, z: released[1], inHands: true };
  }

  const rolled = 1 - (1 - partOf(now, ROLLS_OUT, SHOT_PERIOD - 0.05)) ** 1.6;
  const [x, z] = mix(released, start, rolled);
  return { x, y: BALL, z, sinceHands: now - ROLLS_OUT };
}

function shots(time) {
  const now = wrap(time, SHOT_PERIOD);
  const shot = shotNumber(Math.floor(time / SHOT_PERIOD));
  const inGoal = keeper(now, shot);
  const players = Array.from({ length: SHOOTERS }, (_, i) => shooter(time, i));
  return { players: [...players, inGoal], balls: [shotBall(now, shot, inGoal)] };
}

// ---------- the ball in the air

const TOUCH_EVERY = 0.68; // seconds
const JUGGLER = [5.2, -3.1];
const HIGHEST = 0.95;
const LOWEST = 0.42;

/** Foot, foot, knee, foot: "side" is 1 for the right leg. */
function juggling(time) {
  const count = Math.floor(time / TOUCH_EVERY);
  const part = time / TOUCH_EVERY - count;
  const face = Math.PI - 0.35 + Math.sin(time * 0.21) * 0.5;
  const sideOf = (number) => (number % 3 === 1 ? -1 : 1);
  const spotOf = (number) => {
    const [x, z] = ahead(JUGGLER, face, 0.42);
    const side = sideOf(number) * 0.1;
    return [x + Math.cos(face) * side, z + Math.sin(face) * side];
  };

  const [x, z] = mix(spotOf(count), spotOf(count + 1), part);
  const y = LOWEST + (HIGHEST - LOWEST) * 4 * part * (1 - part);
  const lift = (away) => Math.max(0, 1 - Math.abs(away) / 0.34);
  const lifts = [0, 0]; // of the left and the right leg
  lifts[sideOf(count) > 0 ? 1 : 0] = lift(part);
  lifts[sideOf(count + 1) > 0 ? 1 : 0] ||= lift(1 - part);
  const player = mover(JUGGLER, face, 0, 0, { juggle: lifts });
  return { players: [player], balls: [{ x, y, z }] };
}

// ---------- the coach, and one who has a rest

const COACH_SPOTS = [
  [-0.2, -9.3],
  [-5.6, -10],
];
const COACH_PERIOD = 46;

function coach(time) {
  const now = wrap(time, COACH_PERIOD);
  const [one, two] = COACH_SPOTS;
  const isAtFirst = now < 23;
  const since = isAtFirst ? now : now - 23;
  const looksAt = isAtFirst ? headingTo(one, [8, GOAL.out]) : headingTo(two, [-6, -15.6]);
  const stops = [
    { from: 0, to: 18, place: one, face: headingTo(one, [8, GOAL.out]) },
    { from: 23, to: 41, place: two, face: headingTo(two, [-6, -15.6]) },
    { from: 46, to: 46, place: one, face: looksAt },
  ];
  const during = (from, to) => ease((since - from) / 0.5) * (1 - ease((since - to) / 0.5));
  return betweenStops(stops, now, {
    idle: 1,
    point: during(4, 7.5),
    clap: during(11, 14),
  });
}

const RESTING = { x: 3.2, z: -19.35, face: Math.PI };

/** Everybody at a moment: { players, balls }. The players always come in the order of TEAM. */
function training(time) {
  const groups = [shots(time), passes(time), slalom(time), juggling(time)];
  return {
    players: [
      ...groups.flatMap(({ players }) => players),
      { ...mover([RESTING.x, RESTING.z], RESTING.face), moves: { sit: 1 } },
      coach(time),
    ],
    balls: groups.flatMap(({ balls }) => balls),
  };
}

/** Who that is, in the same order. */
const TEAM = [
  'shooter',
  'shooter',
  'shooter',
  'keeper',
  'passer',
  'passer',
  'runner',
  'runner',
  'runner',
  'juggler',
  'resting',
  'coach',
];

export { BALL, BRICKS, RESTING, TEAM, training };
