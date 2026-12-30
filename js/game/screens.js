// The card over the picture: beginning a run, its result, and the buttons on all cards. What the
// start screen shows is in start-menu.js.

import * as Sound from '../sound/sound.js';
import { rebuild } from './build-town.js';
import { deviceUsed } from './controls.js';
import { hideToast, toast } from './dashboard.js';
import * as Leaderboard from './leaderboard.js';
import { applyLiveliness, backToToday, copyMix, showLiveliness } from './liveliness-menu.js';
import * as Bests from './personal-bests.js';
import { fromText, toText } from './recording.js';
import { watch } from './replay.js';
import * as Score from './score.js';
import { saveSettings, settings } from './settings.js';
import { choose, showMenu, showNews, showSettings } from './start-menu.js';
import { game } from './state.js';
import { statsHtml } from './stats-list.js';

const $ = (id) => document.getElementById(id);
const card = $('card');
const SHORTEST_REPLAY = 300; // steps, a second
let lastDrive = null; // the drive the result card is about

function showCard(isShown) {
  $('sheet').hidden = !isShown;
  $('bar').hidden = isShown;
  $('controls').hidden = isShown;
}

// ---------- the run
/** The town has to be built and the car at the light. */
function startRun() {
  const isUpright = innerWidth < innerHeight;
  game.mode = 'drive';
  Leaderboard.start(game.scenario.id);
  Sound.start();
  Sound.learn(game.city.def.tongue);
  showCard(false);
  toast(
    isUpright
      ? 'Press higher on a pedal for more'
      : 'Arrow keys drive. R reverse, P park, C camera, M map',
    4,
  );
}

function endRun() {
  const { car, pick, recording, run, scenario } = game;
  game.mode = 'over';
  Sound.quiet();
  hideToast();
  game.result = Score.score(run, car, scenario);
  const { total, parts } = game.result;
  const best = Bests.add(settings, scenario, pick, { score: total, time: run.time });
  if (best.fresh) {
    saveSettings();
  }

  recording.finish(car);
  lastDrive = { pick, title: `Your drive · ${total}`, text: toText(recording) };
  const stats = game.stats.read({
    damage: game.damage,
    obstacles: game.city.obstacles,
    traffic: game.traffic,
  });
  card.innerHTML = resultHtml(game.result, best, stats);
  Leaderboard.offer(card, scenario.id, {
    total,
    parts,
    time: run.time,
    car: pick.car,
    weather: pick.weather,
    light: pick.time,
    recording: lastDrive.text,
    device: deviceUsed(),
  });
  showCard(true);
}

function replayLastDrive() {
  const { pick, text, title } = lastDrive;
  watch({ recording: fromText(text), pick, title, keepTown: true });
}

function resultHtml({ total, parts, notes }, best, stats) {
  const { run, scenario } = game;
  const row = (name, points, most) => `
    <div class="row">
      <span>${name}</span>
      <u><i style="width:${(points / most) * 100}%"></i></u>
      <span>${points}/${most}</span>
    </div>`;
  const lostTitle = run.finished ? '' : '<h1>Time is up</h1>';
  const timeNote = run.finished
    ? `${run.time.toFixed(1)} s from green. Full time points under ${scenario.par} s.`
    : `You have ${scenario.limit / 60} minutes from green to park.`;
  const driveNote = notes.length ? `${notes.join('. ')}.` : 'Clean drive, tidy parking.';
  return `
    ${lostTitle}
    <div id="total">${total}<small> / 100</small></div>
    <p>${driveNote}</p>
    <p class="best">${bestText(best)}</p>
    ${row('Parking', parts.park, 40)}
    ${row('Clean drive', parts.clean, 30)}
    ${row('Time', parts.time, 20)}
    ${row('Smoothness', parts.smooth, 10)}
    <p class="note">${timeNote}</p>
    ${statsHtml(stats)}
    <div class="acts">
      <button data-do="menu">Change setup</button>
      ${game.recording.steps > SHORTEST_REPLAY ? '<button data-do="replay">Replay</button>' : ''}
      <button class="go" data-do="drive">Again</button>
    </div>`;
}

function bestText({ fresh, before, overall }) {
  if (overall) {
    return 'Your best of all.';
  }

  if (fresh) {
    return 'Your best with this car, time of day and weather.';
  }

  return before ? `Your best with this setup: ${Bests.runText(before)}.` : '';
}

// ---------- the buttons on the card
card.addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button || button.dataset.match) {
    return; // the second kind is for match.js
  }

  const { set: setting, v: value, do: action } = button.dataset;
  if (setting) {
    choose(setting, value);
  } else if (action === 'menu') {
    Leaderboard.leave(() => {
      showMenu();
      rebuild();
    });
  } else if (action === 'changelog') {
    showNews();
  } else if (action === 'settings') {
    showSettings();
  } else if (action === 'liveliness') {
    showLiveliness();
  } else if (action === 'lively-today') {
    backToToday();
  } else if (action === 'lively-copy') {
    copyMix();
  } else if (action === 'lively-done') {
    showMenu();
    applyLiveliness();
  } else if (action === 'done') {
    showMenu();
  } else if (action === 'replay') {
    replayLastDrive();
  } else if (action === 'top') {
    Leaderboard.show(card, game.scenario.id, game.scenario.title);
  } else {
    Sound.start(); // browsers only allow sound right after a tap
    Leaderboard.leave(() => rebuild(startRun));
  }
});

export { endRun, showCard, startRun };
