// The card over the picture: the start screen with the choices, and the result of a run.

import { CARS, TIMES, WEATHER } from '../driving/cars.js';
import * as Crash from '../driving/crash.js';
import * as Sound from '../sound/sound.js';
import * as City from '../town/city.js';
import { rebuild } from './build-town.js';
import { deviceUsed } from './controls.js';
import { hideToast, toast } from './dashboard.js';
import * as FrameCounter from './frame-counter.js';
import { LEVELS, chooseLevel } from './graphics.js';
import * as Leaderboard from './leaderboard.js';
import * as Match from './match.js';
import * as Bests from './personal-bests.js';
import { fromText, toText } from './recording.js';
import { watch } from './replay.js';
import * as Score from './score.js';
import { saveSettings, settings } from './settings.js';
import { chooseScenario, game } from './state.js';

const CREDITS = `<p class="credit">Small car: <a href="https://sketchfab.com/3d-models/fiat-500-1970-model-213cd126fcd744809fb7996eb88366f5" target="_blank" rel="noopener">3D model by Parsa Farvadian</a>, simplified, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>. Voices: <a href="https://zenodo.org/records/12616095" target="_blank" rel="noopener">Emozionalmente</a> by Fabio Catania, cut to phrases, CC BY 4.0, <a href="https://mlcommons.org/en/multilingual-spoken-words" target="_blank" rel="noopener">Multilingual Spoken Words Corpus</a>, MLCommons, cut to single words, CC BY 4.0, and <a href="https://github.com/fredbuhl/emogator" target="_blank" rel="noopener">EmoGator</a> by Fred Buhl, Apache 2.0. Cries: <a href="https://freesound.org/people/klankbeeld/sounds/368824/" target="_blank" rel="noopener">man screaming HEY</a> by klankbeeld and <a href="https://freesound.org/people/AderuMoro/sounds/213292/" target="_blank" rel="noopener">Gasps</a> by AderuMoro, filtered, CC BY 4.0</p>`;

const $ = (id) => document.getElementById(id);
const card = $('card');
const SHORTEST_REPLAY = 300; // steps, a second
let lastDrive = null; // the drive the result card is about

function showCard(isShown) {
  $('sheet').hidden = !isShown;
  $('bar').hidden = isShown;
  $('controls').hidden = isShown;
}

// ---------- start screen
/** A row of buttons, one per option. "options" holds a name and perhaps a note for each id. */
function choiceHtml(setting, title, options, ids = Object.keys(options)) {
  const chosen = settings.pick[setting] ?? settings[setting];
  const buttons = ids.map((id) => {
    const isChosen = id === chosen;
    return `<button data-set="${setting}" data-v="${id}" class="${isChosen ? 'on' : ''}" aria-pressed="${isChosen}">${options[id].name}</button>`;
  });
  const { note } = options[chosen];
  return `
    <fieldset>
      <legend>${title}</legend>
      <div class="opts">${buttons.join('')}</div>
      ${note ? `<p class="note">${note}</p>` : ''}
    </fieldset>`;
}

const runText = (run) => `${run.score} in ${run.time.toFixed(1)} s`;

/** The best run with this car, weather and time of day, and the best of all if it was another. */
function bestRunsHtml() {
  const { pick } = settings;
  const here = Bests.get(settings, game.scenario, pick);
  const top = Bests.top(settings, game.scenario);
  if (!top) {
    return '';
  }

  const { car, weather, time } = top.pick;
  const isSamePick = car === pick.car && weather === pick.weather && time === pick.time;
  if (isSamePick) {
    return `<p class="note best">Your best with this setup: ${runText(here)}, your best of all</p>`;
  }

  const conditions = [CARS[car], TIMES[time], WEATHER[weather]];
  const where = conditions.every(Boolean)
    ? ` (${conditions.map(({ name }) => name.toLowerCase()).join(', ')})`
    : '';
  const hereText = here
    ? `Your best with this setup: ${runText(here)}`
    : 'No score with this setup yet';
  return `<p class="note best">${hereText}<br>Best of all: ${runText(top)}${where}</p>`;
}

function showMenu() {
  chooseScenario(settings.pick.car);
  const { scenario } = game;
  const cars = City.SCENARIOS.flatMap((each) => each.cars);
  game.mode = 'menu';
  Sound.quiet();
  showCard(true);
  hideToast();
  card.innerHTML = `
    <p class="version">Version ${window.VERSION || '?'}${Crash.library ? '' : ', simple crashes'}</p>
    <h1>${scenario.title}</h1>
    <p>${scenario.brief}</p>
    ${choiceHtml('car', 'Car', CARS, cars)}
    ${choiceHtml('time', 'Time of day', TIMES)}
    ${choiceHtml('weather', 'Weather', WEATHER)}
    ${choiceHtml('level', 'Graphics', LEVELS)}
    ${choiceHtml('frameCounter', 'FPS counter', FrameCounter.CHOICES)}
    <div class="acts">
      ${Leaderboard.on(scenario.id) ? '<button data-do="top">Top 10</button>' : ''}
      ${Match.isOn() ? '<button data-match="find">Match</button>' : ''}
      <button class="go" data-do="drive">Drive</button>
    </div>
    ${bestRunsHtml()}
    ${CREDITS}`;
}

function choose(setting, value) {
  if (setting === 'frameCounter') {
    settings.frameCounter = value;
    saveSettings();
    FrameCounter.showFrameCounter();
    showMenu();
    return; // the town stays as it is
  }

  if (setting === 'level') {
    chooseLevel(value);
  } else {
    settings.pick[setting] = value;
    saveSettings();
  }

  showMenu();
  rebuild();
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
  card.innerHTML = resultHtml(game.result, best);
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

function resultHtml({ total, parts, notes }, best) {
  const { run, scenario } = game;
  const row = (name, points, most) => `
    <div class="row">
      <span>${name}</span>
      <u><i style="width:${(points / most) * 100}%"></i></u>
      <span>${points}/${most}</span>
    </div>`;
  const lateNote = run.time > scenario.limit ? 'Out of time. ' : '';
  const driveNote = notes.length ? `${notes.join('. ')}.` : 'Clean drive, tidy parking.';
  return `
    <div id="total">${total}<small> / 100</small></div>
    <p>${lateNote}${driveNote}</p>
    <p class="best">${bestText(best)}</p>
    ${row('Parking', parts.park, 40)}
    ${row('Clean drive', parts.clean, 30)}
    ${row('Time', parts.time, 20)}
    ${row('Smoothness', parts.smooth, 10)}
    <p class="note">${run.time.toFixed(1)} s from green. Full time points under ${scenario.par} s.</p>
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

  return before ? `Your best with this setup: ${runText(before)}.` : '';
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
  } else if (action === 'replay') {
    replayLastDrive();
  } else if (action === 'top') {
    Leaderboard.show(card, game.scenario.id, game.scenario.title);
  } else {
    Sound.start(); // browsers only allow sound right after a tap
    Leaderboard.leave(() => rebuild(startRun));
  }
});

export { endRun, showCard, showMenu, startRun };
