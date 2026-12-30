// The start screen: the car waits in the street, with the choices as plain words below it or beside
// it. Behind its Settings button are the graphics, the FPS counter, the credits and the version.

import { CARS, TIMES, WEATHER } from '../driving/cars.js';
import * as Crash from '../driving/crash.js';
import * as Sound from '../sound/sound.js';
import * as City from '../town/city.js';
import { rebuild } from './build-town.js';
import { showChangelog } from './changelog.js';
import { hideToast } from './dashboard.js';
import * as FrameCounter from './frame-counter.js';
import { LEVELS, chooseLevel } from './graphics.js';
import * as Leaderboard from './leaderboard.js';
import * as Match from './match.js';
import * as Bests from './personal-bests.js';
import { showCard } from './screens.js';
import { saveSettings, settings } from './settings.js';
import { chooseScenario, game } from './state.js';

const CREDITS = `<p class="credit">Small car: <a href="https://sketchfab.com/3d-models/fiat-500-1970-model-213cd126fcd744809fb7996eb88366f5" target="_blank" rel="noopener">3D model by Parsa Farvadian</a>, simplified, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>. Voices: <a href="https://zenodo.org/records/12616095" target="_blank" rel="noopener">Emozionalmente</a> by Fabio Catania, cut to phrases, CC BY 4.0, <a href="https://mlcommons.org/en/multilingual-spoken-words" target="_blank" rel="noopener">Multilingual Spoken Words Corpus</a>, MLCommons, cut to single words, CC BY 4.0, and <a href="https://github.com/fredbuhl/emogator" target="_blank" rel="noopener">EmoGator</a> by Fred Buhl, Apache 2.0. Cries: <a href="https://freesound.org/people/klankbeeld/sounds/368824/" target="_blank" rel="noopener">man screaming HEY</a> by klankbeeld and <a href="https://freesound.org/people/AderuMoro/sounds/213292/" target="_blank" rel="noopener">Gasps</a> by AderuMoro, filtered, CC BY 4.0</p>`;

const icon = (drawing) => `<svg viewBox="0 0 24 24" aria-hidden="true">${drawing}</svg>`;
const CUP = icon(
  '<path d="M7 4h10v5a5 5 0 0 1-10 0zM7 6H4c0 3 1 4.500 3.500 4.500M17 6h3c0 3-1 4.500-3.500 4.500M12 14v4M8.500 20h7" />',
);
const SLIDERS = icon(
  '<path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" />',
);

const card = document.getElementById('card');

/** One button for each option, the chosen one lit. "contentOf" gives what is in it. */
function buttonsHtml(setting, ids, contentOf) {
  const chosen = settings.pick[setting] ?? settings[setting];
  return ids
    .map((id) => {
      const isChosen = id === chosen;
      return `<button data-set="${setting}" data-v="${id}" class="${isChosen ? 'on' : ''}" aria-pressed="${isChosen}">${contentOf(id)}</button>`;
    })
    .join('');
}

/** A line of words to choose from. "options" holds a name for each id. */
const wordsHtml = (setting, title, options) => `
  <div class="words" role="group" aria-label="${title}">
    ${buttonsHtml(setting, Object.keys(options), (id) => options[id].name)}
  </div>`;

/** The cars, each with its picture. A car brings its own job. */
function carsHtml() {
  const cars = City.SCENARIOS.flatMap((scenario) => scenario.cars);
  const contentOf = (id) =>
    `<img src="${window.fresh(`textures/menu-${id}.webp`)}" alt="" />${CARS[id].name}`;
  return `<div class="cars" role="group" aria-label="Car">${buttonsHtml('car', cars, contentOf)}</div>`;
}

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
    return `<p class="best">Your best here, and of all: ${Bests.runText(here)}</p>`;
  }

  const conditions = [TIMES[time], WEATHER[weather]];
  const where = conditions.every(Boolean)
    ? ` (${conditions.map(({ name }) => name.toLowerCase()).join(', ')})`
    : '';
  const hereText = here ? `Your best here: ${Bests.runText(here)}` : 'No score here yet';
  return `<p class="best">${hereText}<br />Best of all: ${Bests.runText(top)}${where}</p>`;
}

function showMenu() {
  const { pick } = settings;
  chooseScenario(pick.car);
  const { scenario } = game;
  game.mode = 'menu';
  Sound.quiet();
  showCard(true);
  hideToast();
  card.innerHTML = `
    <div class="start">
      <div class="top-line">
        <b>Parking game</b>
        ${Leaderboard.on(scenario.id) ? `<button data-do="top">${CUP}Top 10</button>` : ''}
        <button data-do="changelog">Changelog</button>
        <button data-do="settings" aria-label="Settings">${SLIDERS}<span>Settings</span></button>
      </div>
      ${carsHtml()}
      <h1>${scenario.title}</h1>
      <p class="brief">${scenario.brief}</p>
      ${wordsHtml('time', 'Time of day', TIMES)}
      ${wordsHtml('weather', 'Weather', WEATHER)}
      <p class="hint">${CARS[pick.car].note}. ${WEATHER[pick.weather].note}.</p>
      ${bestRunsHtml()}
      <div class="acts">
        ${Match.isOn() ? '<button data-match="find">Multiplayer</button>' : ''}
        <button data-do="liveliness">Liveliness</button>
        <button class="go" data-do="drive">Drive</button>
      </div>
    </div>`;
}

function showSettings() {
  card.innerHTML = `
    <div class="settings">
      <div class="title"><h1>Settings</h1><button data-do="done">Done</button></div>
      <h2>Graphics</h2>
      ${wordsHtml('level', 'Graphics', LEVELS)}
      <p class="hint">${LEVELS[settings.level].note}</p>
      <h2>FPS counter</h2>
      ${wordsHtml('fpsCounter', 'FPS counter', FrameCounter.CHOICES)}
      <h2>Credits</h2>
      ${CREDITS}
      <p class="version">Version ${window.VERSION || '?'}${Crash.library ? '' : ', simple crashes'}</p>
    </div>`;
}

function showNews() {
  card.innerHTML = `
    <div class="settings">
      <div class="title"><h1>Changelog</h1><button data-do="done">Done</button></div>
      <div class="changes" tabindex="0"></div>
    </div>`;
  showChangelog(card.querySelector('.changes'));
}

function choose(setting, value) {
  if (setting === 'fpsCounter') {
    settings.fpsCounter = value;
    saveSettings();
    FrameCounter.showFrameCounter();
    showSettings();
    return; // the town stays as it is
  }

  if (setting === 'level') {
    chooseLevel(value);
    showSettings();
  } else {
    settings.pick[setting] = value;
    saveSettings();
    showMenu();
  }

  rebuild();
}

export { choose, showMenu, showNews, showSettings };
