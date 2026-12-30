// The page behind the Liveliness button: a slider for everything that makes the town lively or
// quiet. The town is only built again when the player is done.

import { AMOUNTS, TODAY, tidyAmounts } from '../town/liveliness.js';
import { rebuild } from './build-town.js';
import { saveSettings, settings } from './settings.js';

const card = document.getElementById('card');
let before = ''; // the amounts when the page was opened, as text

const amountsNow = () => tidyAmounts(settings.liveliness);

const sliderHtml = ([id, { most, name, step = 1, today }], amount) => `
  <label class="amount" for="amount-${id}">
    <span>${name}</span>
    <b id="shown-${id}">${amount}</b>
    <input id="amount-${id}" type="range" min="0" max="${most}" step="${step}" value="${amount}" data-amount="${id}" />
    <small>${today} today, up to ${most}</small>
  </label>`;

/** All of it in words, to send to somebody. */
const mixText = () => {
  const amounts = amountsNow();
  const lines = Object.entries(AMOUNTS).map(([id, { name, today }]) => {
    const change = amounts[id] === today ? '' : ` (today ${today})`;
    return `${name}: ${amounts[id]}${change}`;
  });
  return ['My mix for the town', ...lines].join('\n');
};

function showLiveliness(isOpening = true) {
  const amounts = amountsNow();
  if (isOpening) {
    before = JSON.stringify(amounts);
  }

  card.innerHTML = `
    <div class="settings">
      <div class="title"><h1>Liveliness</h1><button data-do="lively-done">Done</button></div>
      ${Object.entries(AMOUNTS)
        .map((entry) => sliderHtml(entry, amounts[entry[0]]))
        .join('')}
      <p class="hint">With a lot of people and cars the game may run slower. The FPS counter shows it.</p>
      <div class="acts">
        <button data-do="lively-today">Today's town</button>
        <button data-do="lively-copy">Copy my mix</button>
      </div>
      <p class="mix" role="status" hidden></p>
    </div>`;
}

function backToToday() {
  settings.liveliness = { ...TODAY };
  saveSettings();
  showLiveliness(false);
}

async function copyMix() {
  const text = mixText();
  const status = card.querySelector('.mix');
  status.hidden = false;
  try {
    await navigator.clipboard.writeText(text);
    status.textContent = `Copied. Paste it into the chat.\n\n${text}`;
  } catch {
    status.textContent = `Select this and copy it:\n\n${text}`;
  }

  status.scrollIntoView({ block: 'end' });
}

/** Builds the town again if something has changed. */
function applyLiveliness() {
  if (JSON.stringify(amountsNow()) !== before) {
    rebuild();
  }
}

card.addEventListener('input', ({ target }) => {
  const id = target.dataset.amount;
  if (!id) {
    return;
  }

  settings.liveliness = { ...amountsNow(), [id]: Number(target.value) };
  document.getElementById(`shown-${id}`).textContent = target.value;
  saveSettings();
});

export { applyLiveliness, backToToday, copyMix, showLiveliness };
