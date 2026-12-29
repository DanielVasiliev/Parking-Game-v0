// Shows a recorded drive again. The town is built with the dice of that drive, the car follows the
// recording, and film-cameras.js films it. Crashes run in slow motion.

import { rebuild } from './build-town.js';
import { BEHIND, FILM, setView } from './camera.js';
import { letGoOfHorn, pressHorn } from './controls.js';
import { hideToast } from './dashboard.js';
import { FilmCameras } from './film-cameras.js';
import { fitToWindow } from './graphics.js';
import { EVENTS, Playback } from './recording.js';
import * as Sound from '../sound/sound.js';
import { game } from './state.js';

const SLOW = 0.3; // times the real speed, around a crash
const SLOW_BEFORE = 0.35; // seconds of the drive
const SLOW_AFTER = 0.8;
const WAITING = 8; // times the real speed, at the red light
const WAIT_SHOWN = 1.5; // seconds before the car moves off that run normally
const AFTERWARDS = 2.5; // seconds the last picture stays
const FASTER = 2;

const $ = (id) => document.getElementById(id);
let onEnd = null; // brings the card back
let before = null; // what to go back to: mode and view
let isFast = false;
let timeAfter = 0;

/**
 * Shows "recording", driven with "pick" (car, weather and time of day). "title" says whose drive it
 * is. "then" runs when it is over or the player has seen enough. With "keepTown" the picture behind
 * the card stays as the replay leaves it; otherwise the town is built again for the player's own
 * choice.
 */
function watch({ recording, pick, title, keepTown }, then) {
  before = { mode: game.mode, view: game.view, keepTown };
  onEnd = then;
  timeAfter = 0;
  setFast(false);
  game.watching = { recording, pick };
  game.mode = 'replay';
  document.body.classList.add('replay');
  $('sheet').hidden = true;
  $('bar').hidden = false;
  $('whose').textContent = title;
  $('menu').setAttribute('aria-label', 'Close the replay');
  hideToast();
  showProgress(0);
  Sound.start(); // browsers only allow sound right after a tap
  rebuild(begin);
}

function begin() {
  const { city, watching } = game;
  game.playback = new Playback(watching.recording, {
    horn: pressHorn,
    quiet: letGoOfHorn,
    gesture: () => game.gestures.show(game.car, game.traffic),
  });
  game.filmCameras = new FilmCameras(city, watching.recording);
  Sound.learn(city.def.tongue);
  setView(FILM);
}

/** Back to the card it was started from. */
function stopWatching() {
  const isUnfinished = game.loading;
  letGoOfHorn();
  Sound.quiet();
  Object.assign(game, {
    watching: null,
    playback: null,
    filmCameras: null,
    mode: before.mode,
  });
  document.body.classList.remove('replay');
  $('sheet').hidden = false;
  $('bar').hidden = true;
  $('menu').setAttribute('aria-label', 'Back to the start');
  setView(before.view ?? BEHIND);
  fitToWindow(); // the film cameras zoom
  if (isUnfinished || !before.keepTown) {
    rebuild();
  }

  onEnd?.();
}

function setFast(value) {
  isFast = value;
  $('pace').textContent = isFast ? `${FASTER}×` : '1×';
  $('pace').setAttribute('aria-pressed', isFast);
}

const switchPace = () => setFast(!isFast);

/** How fast time runs now. Outside a replay that is always 1. */
function pace() {
  const { playback } = game;
  if (!playback) {
    return 1;
  }

  const { recording, seconds } = playback;
  const timeOf = ([step]) => step / 300;
  const start = recording.events.find(([, kind]) => kind === EVENTS.start);
  if (start && seconds < timeOf(start) - WAIT_SHOWN) {
    return WAITING;
  }

  const isCrash = recording.events.some(
    (event) =>
      event[1] === EVENTS.hit &&
      seconds > timeOf(event) - SLOW_BEFORE &&
      seconds < timeOf(event) + SLOW_AFTER,
  );
  return (isCrash ? SLOW : 1) * (isFast ? FASTER : 1);
}

/** Once per picture, "dt" in real seconds. */
function updateReplay(dt) {
  const { playback, run } = game;
  if (!playback) {
    return;
  }

  $('clock').textContent = run.time.toFixed(1);
  showProgress(playback.step / playback.recording.steps);
  if (playback.isOver) {
    timeAfter += dt;
    if (timeAfter > AFTERWARDS) {
      stopWatching();
    }
  }
}

function showProgress(part) {
  $('watched').style.transform = `scaleX(${Math.min(1, part)})`;
}

export { pace, stopWatching, switchPace, updateReplay, watch };
