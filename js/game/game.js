// Where the game starts: loads what it needs, builds the town, then runs the main loop.

import { TIMES, WEATHER } from '../driving/cars.js';
import * as Crash from '../driving/crash.js';
import * as Looks from '../people/looks.js';
import { loadCarModels } from '../picture/cars/car-files.js';
import { loadTextures } from '../picture/photo-textures.js';
import { buildAtOnce, rebuild } from './build-town.js';
import { isMapOpen } from './buttons.js';
import { setView } from './camera.js';
import { draw } from './draw.js';
import { drive } from './drive.js';
import { countFrame, restartCounting } from './frame-counter.js';
import { secondsToDrive, showInvitation, updateMatch } from './match.js';
import { camera, easeOffIfSlow, renderer, scene } from './graphics.js';
import { pace, updateReplay } from './replay.js';
import { endRun, startRun } from './screens.js';
import { settings } from './settings.js';
import { showMenu } from './start-menu.js';
import { game, scenarioOf } from './state.js';

const LONGEST_FRAME = 0.05; // seconds: slower devices get slow motion instead of jumps

// The tests play the game through this.
const testAccess = {
  paused: false, // stops the main loop
  hook: null, // drives instead of the controls, see drive.js
  setup: buildAtOnce,
  drive() {
    buildAtOnce();
    startRun();
  },
  tick,
  draw,
  end: endRun,
  menu: showMenu,
  pace,
  updateReplay,
  change: rebuild,
  setCam: setView,
  save: settings,
  scene,
  camera,
  gl: renderer,
  get sc() {
    return game.scenario;
  },
  get busy() {
    return game.loading;
  },
};
for (const name of [
  'car',
  'guide',
  'match',
  'mode',
  'playback',
  'recording',
  'result',
  'rival',
  'run',
  'stats',
  'town',
  'traffic',
]) {
  Object.defineProperty(testAccess, name, { enumerable: true, get: () => game[name] });
}

window.game = testAccess;

// ---------- main loop
let lastFrame = 0; // milliseconds

function frame(now) {
  requestAnimationFrame(frame);
  const seconds = (now - lastFrame) / 1000;
  lastFrame = now;
  const isStill = isMapOpen() && !game.match; // time goes on for the other player
  if (window.game.paused || game.loading || isStill) {
    restartCounting();
    return; // the old picture stays
  }

  const dt = Math.min(LONGEST_FRAME, seconds);
  const slowed = dt * pace();
  const isMatch = game.match && game.mode === 'drive';
  tick(isMatch ? secondsToDrive() : slowed);
  updateMatch();
  draw(slowed);
  updateReplay(dt);
  easeOffIfSlow(seconds);
  countFrame(now);
  if (game.mode === 'drive') {
    game.stats.countFrame(seconds);
  }
}

function tick(dt) {
  game.clock += dt;
  if (game.mode === 'drive' || game.mode === 'replay') {
    drive(dt, window.game.hook);
  }
}

// ---------- start
/** The library for crashes. A phone that loses it on the way gets a second chance. Without it
 * vehicle.js moves what is hit in a simpler way, and the start screen says so. */
async function loadCrashLibrary() {
  for (const address of ['../../lib/rapier.mjs', '../../lib/rapier.mjs?again']) {
    try {
      const { default: library } = await import(address);
      await library.init();
      Crash.useLibrary(library);
      return;
    } catch (error) {
      console.warn('Crash library not loaded:', error);
    }
  }
}

function showLoading(text) {
  const line = document.getElementById('load');
  if (line) {
    line.textContent = text;
  }
}

/** "saved" is what the last page kept, when a page on claude.ai is replaced by a newer one. */
function start(saved) {
  const pick = saved?.pick;
  if (pick && WEATHER[pick.weather] && TIMES[pick.time] && scenarioOf(pick.car)) {
    settings.pick = pick;
  }

  showLoading('Building the street');
  rebuild(() => {
    showMenu();
    showInvitation();
    requestAnimationFrame((now) => {
      lastFrame = now;
      frame(now);
    });
  });
}

async function load() {
  const replacement = window.claude?.hot;
  replacement?.snapshot?.(() => ({ pick: settings.pick }));
  await loadTextures((part) => {
    showLoading(`Building the street, ${Math.round(part * 100)}%`);
  });
  await Promise.all([loadCarModels(), Looks.load()]);
  await loadCrashLibrary();
  if (replacement?.ready) {
    await replacement.ready(start);
  } else {
    start(replacement?.data);
  }
}

load();
