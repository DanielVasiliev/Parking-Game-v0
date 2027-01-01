// A run while it lasts: moves the car and the street in small steps, plays what can be heard of
// it, and counts what the score needs.

import { sexOf } from '../people/looks.js';
import * as Sound from '../sound/sound.js';
import { hasOfficerArrived } from '../traffic/officer.js';
import { AT_THE_WHEEL } from './camera.js';
import { isHornPressed, keepHonking, useControls } from './controls.js';
import { toast } from './dashboard.js';
import { camera } from './graphics.js';
import { keepTownsAlike, stepRival } from './match.js';
import { endRun } from './screens.js';
import { drawSkidMarks } from './skid-marks.js';
import { game } from './state.js';

const STEP = 1 / 300; // seconds
const SAME_HIT = 0.7; // seconds: hits closer together than this count as one
const SLOW_MOTION_HIT = 1.5; // metres per second: harder hits are shown slowly in the replay
const LAST_WARNING = 60; // seconds before the time is up
const ROUGH = 4.5; // metres per second squared

let timeToDrive = 0; // seconds that have passed but not been driven yet
let lastCrunch = 0; // when loose things and the cargo were last heard
let lastRattle = 0;

const isMoving = () => game.mode === 'drive' || game.mode === 'replay';

/** "testDriver" takes the place of the controls: it gets the car, the step and the run. */
function drive(dt, testDriver) {
  timeToDrive += dt;
  while (timeToDrive >= STEP && isMoving()) {
    step(testDriver);
    timeToDrive -= STEP;
  }

  bumpWheels();
  drawSkidMarks();
  if (isMoving()) {
    updateSounds(dt);
  }
}

function step(testDriver) {
  const { car, gestures, playback, recording, run, traffic } = game;
  if (playback) {
    playback.before(car);
  } else if (testDriver) {
    testDriver(car, STEP, run);
  } else {
    useControls(STEP);
  }

  const oldHits = car.hits.length;
  const oldSpeed = Math.abs(car.speed);
  recording?.before(car);
  car.step(STEP);
  recording?.after(car);
  playback?.after(car);
  game.damage.step(STEP, car);
  game.stats.step(STEP, car);
  if (game.rival) {
    stepRival(STEP);
  }

  traffic.step(STEP, car, run);
  keepTownsAlike(STEP);
  run.struck = traffic.struck;
  run.isBeforeOfficer = !hasOfficerArrived(traffic);
  game.town.showSignals(traffic.allLights);
  gestures.isHonking = isHornPressed();
  gestures.step(STEP, car);
  keepHonking(STEP);
  // Scares, knocks and a red light are not announced while driving: they count, and the card at
  // the end tells.
  traffic.events.splice(0).forEach(playEvent);
  rattleCargo();
  crunchLooseThings();
  countHits(oldHits, oldSpeed);
  if (run.go && !playback?.isOver) {
    run.time += STEP;
  }

  countRoughDriving();
  waitForGreen();
  countSidewalk();
  if (!playback && !game.match) {
    watchTheTime();
  }
}

/** Whoever drives around for too long has lost. An online match goes on until somebody wins. */
function watchTheTime() {
  const { run, scenario } = game;
  if (run.time > scenario.limit) {
    endRun();
  } else if (!run.toldTime && run.time > scenario.limit - LAST_WARNING) {
    run.toldTime = true;
    toast('One minute left to park', 4);
  }
}

function waitForGreen() {
  const { car, run, scenario } = game;
  if (run.go) {
    return;
  }

  run.wait += STEP;
  if (run.wait > run.green) {
    run.go = true;
    if (game.mode === 'drive') {
      toast('Green. Off you go');
    }

    return;
  }

  const nose = Math.min(...car.corners().map(([, z]) => z));
  if (nose < scenario.stopLine - 0.3) {
    run.redLight = true;
  }
}

/** What the street has to say. */
function playEvent(event) {
  switch (event.type) {
    case 'horn':
      Sound.horn(event);
      break;
    case 'yell':
      Sound.say(event.mood, sexOf(event.look), event);
      break;
    case 'clink':
      Sound.clink(event);
      break;
    case 'whistle':
      Sound.whistle(event);
      break;
    case 'railhorn':
      Sound.railwayHorn(event);
      break;
    case 'trambell':
      Sound.tramBell(event);
      break;
    case 'chant':
      Sound.chant(event, event.many ? null : sexOf(event.look));
      break;
    case 'ticket':
      game.parkedCars.addTicket(event.car);
      break;
    case 'struck':
      if (event.isByRival) {
        break; // that sound is for the car you sit in
      }

      Sound.knock(event.speed * 0.6);
      game.recording?.note('hit');
      vibrate(60);
      break;
  }
}

function vibrate(milliseconds) {
  if (game.mode === 'replay') {
    return;
  }

  try {
    navigator.vibrate?.(milliseconds);
  } catch {
    // some browsers refuse
  }
}

function rattleCargo() {
  const { car, clock, run } = game;
  const { cargo } = car;
  if (!cargo) {
    return;
  }

  if (cargo.lost) {
    run.lost = true;
  }

  if (cargo.knock > 0.5 && clock - lastRattle > 0.14) {
    lastRattle = clock;
    Sound.bump(Math.min(0.7, cargo.knock * 0.22), 0);
  }

  if (clock !== lastRattle) {
    cargo.knock *= 0.8;
  }
}

function crunchLooseThings() {
  const { loose } = game.city;
  if (!loose?.noise) {
    return;
  }

  if (game.clock - lastCrunch > 0.16) {
    lastCrunch = game.clock;
    Sound.knock(loose.noise.power);
  }

  loose.noise = null;
}

/** Hits since "first" count, unless the car stood still and something ran into it. */
function countHits(first, speedBefore) {
  const { car, clock, run, traffic } = game;
  for (const hit of car.hits.slice(first)) {
    Sound.knock(hit.speed);
    if (speedBefore < 0.4) {
      continue;
    }

    game.stats.bill.addHit(hit);
    traffic.gasp(car.position[0], car.position[2], hit.speed);
    vibrate(40);
    const last = run.hits.at(-1);
    if (last && clock - last.t <= SAME_HIT) {
      last.speed = Math.max(last.speed, hit.speed);
      last.t = clock;
    } else {
      run.hits.push({ ...hit, t: clock });
      if (hit.speed > SLOW_MOTION_HIT) {
        game.recording?.note('hit');
      }
    }
  }
}

/** Hard braking and fast corners, but not the jolt of a hit, which costs points already. */
function countRoughDriving() {
  const { car, clock, run } = game;
  const lastHit = run.hits.at(-1)?.t ?? -9;
  if (Math.hypot(car.accel[0], car.accel[2]) > ROUGH && clock - lastHit > 0.5) {
    run.rough += STEP;
  }
}

function countSidewalk() {
  if (game.car.wheels.some((wheel) => wheel.surface === 'pavement')) {
    game.run.walkTime += STEP;
  }
}

/** Kerbs, joints and potholes: a sound on the side of the wheel that went over them. */
function bumpWheels() {
  const { car, city } = game;
  const speed = Math.abs(car.speed);
  car.wheels.forEach((wheel, i) => {
    const bump = wheel.ground ? city.bump(wheel.placeX, wheel.placeZ) : 0;
    const lastBump = wheel.bump || 0;
    wheel.bump = bump;
    if (bump === lastBump || speed <= 0.8) {
      return;
    }

    const force = Math.min(1, speed / 11);
    const side = i % 2 ? 1 : -1;
    if (bump === 1) {
      Sound.bump(0.12 + 0.3 * force, side, true);
    } else if (bump > 1) {
      Sound.bump(0.1 + 0.35 * force, side); // into a pothole
    } else if (lastBump > 1) {
      Sound.bump(0.25 + 0.75 * force, side); // and out of it
      vibrate(18);
    }
  });
}

/** One is enough to hear: the nearest of those that move. */
function loudestTram({ loopTram, tram }, { x, z }) {
  const distance = (one) => Math.hypot(one.x - x, one.z - z);
  return [tram, loopTram]
    .map((one) => one?.heard())
    .filter((one) => one?.speed)
    .sort((a, b) => distance(a) - distance(b))[0];
}

function updateSounds(dt) {
  const { car, city, hourBell, town, traffic } = game;
  const { weather } = game.pick;
  const atTheWheel = game.view === AT_THE_WHEEL;
  const isShut = weather === 'rain' || weather === 'snow'; // the driver's window
  const cabin = !atTheWheel ? 'outside' : isShut ? 'shut' : 'open';
  const at = { x: car.position[0], z: car.position[2] };
  Sound.listen(camera, city, cabin, game.pick, at);
  Sound.update(car, weather === 'rain', atTheWheel);
  Sound.train(traffic.railway?.heard());
  Sound.tramRuns(loudestTram(traffic, at));
  const struckBell = hourBell.step(dt, car.position[0], car.position[2]);
  const bellDistance = hourBell.distance(car.position[0], car.position[2]);
  Sound.followBell(bellDistance);
  if (struckBell) {
    Sound.strikeBell(struckBell, bellDistance);
  }

  if (town.bell) {
    town.bell.quaternion.setFromAxisAngle(town.bell.userData.axis, hourBell.angle);
  }
}

export { drive };
