// The buttons around the picture, and the keys.

import * as Sound from '../sound/sound.js';
import { rebuild } from './build-town.js';
import { nextView } from './camera.js';
import {
  drivingKey,
  heldKeys,
  input,
  letGoOfHorn,
  pressHorn,
  releaseControls,
  selectGear,
  selectPark,
} from './controls.js';
import * as Match from './match.js';
import { stopWatching, switchPace } from './replay.js';
import { endRun } from './screens.js';
import { saveSettings, settings } from './settings.js';
import { showMenu } from './start-menu.js';
import { game } from './state.js';
import { TownMap } from './town-map.js';

const $ = (id) => document.getElementById(id);

// ---------- the map: time stands still while it is open, except in an online match
const townMap = new TownMap($('chart').querySelector('canvas'));
const isMapOpen = () => !$('chart').hidden;
const drawMap = () => townMap.show(game.city, game.scenario, game.car, game.rival?.car);

function openMap() {
  if (game.mode !== 'drive' || game.loading) {
    return;
  }

  $('chart').hidden = false;
  releaseControls();
  Sound.quiet();
  drawMap();
}

function closeMap() {
  $('chart').hidden = true;
  releaseControls();
}

$('map').addEventListener('click', openMap);
$('chart').querySelector('button').addEventListener('click', closeMap);
addEventListener('resize', () => {
  if (isMapOpen()) {
    drawMap();
  }
});

// ---------- the other buttons
function park() {
  if (!selectPark()) {
    return;
  }

  if (game.match) {
    Match.park();
  } else {
    endRun();
  }
}

/** The driver waves an arm or shakes a hand at someone. */
function makeGesture() {
  if (game.mode === 'drive') {
    game.recording.note('gesture');
    Match.noteGesture();
    game.gestures.show(game.car, game.traffic);
  }
}

function applyMute() {
  Sound.setOn(!settings.mute);
  $('wave').style.display = settings.mute ? 'none' : '';
}

$('gears').addEventListener('click', (event) => {
  const gear = event.target.dataset.g;
  if (gear === 'P') {
    park();
  } else if (gear) {
    selectGear(gear);
  }
});
$('cam').addEventListener('click', nextView);
$('pace').addEventListener('click', switchPace);
$('hand').addEventListener('click', makeGesture);
$('mute').addEventListener('click', () => {
  settings.mute = !settings.mute;
  saveSettings();
  applyMute();
});
$('menu').addEventListener('click', () => {
  if (game.mode === 'replay') {
    stopWatching();
    return;
  }

  if (game.match) {
    Match.stop();
    return;
  }

  if (game.run.launched) {
    rebuild();
  }

  showMenu();
});
applyMute();

// ---------- keys
const REPLAY_KEYS = { c: nextView, Escape: stopWatching };
const KEYS = {
  c: nextView,
  g: makeGesture,
  h: pressHorn,
  m: openMap,
  p: park,
  r: () => selectGear(input.gear === 'R' ? 'D' : 'R'),
};

addEventListener('keydown', (event) => {
  if (game.mode === 'replay' && !event.repeat && Object.hasOwn(REPLAY_KEYS, event.key)) {
    REPLAY_KEYS[event.key]();
    return;
  }

  if (game.mode !== 'drive' || event.ctrlKey || event.metaKey) {
    return;
  }

  if (isMapOpen()) {
    if (!event.repeat && (event.key === 'm' || event.key === 'Escape')) {
      closeMap();
    }

    return;
  }

  const drivingAction = drivingKey(event);
  if (drivingAction) {
    event.preventDefault();
    heldKeys.add(drivingAction);
  } else if (!event.repeat && Object.hasOwn(KEYS, event.key)) {
    KEYS[event.key]();
  }
});
addEventListener('keyup', (event) => {
  heldKeys.delete(drivingKey(event));
  if (event.key === 'h' || event.key === 'H') {
    letGoOfHorn();
  }
});
addEventListener('blur', releaseControls);
addEventListener('contextmenu', (event) => event.preventDefault());

export { isMapOpen };
