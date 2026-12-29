// The small FPS counter in the corner: how many pictures a second this device really draws. Off
// until the player switches it on under "FPS counter" on the start screen.

import { settings } from './settings.js';

const INTERVAL = 500; // milliseconds between two readings, slow enough to read
const CHOICES = { off: { name: 'Off' }, on: { name: 'On' } };

const label = document.getElementById('fps');
let frames = 0;
let countingSince = null; // milliseconds, the time of the picture before the first one counted

const isOn = () => settings.frameCounter === 'on';

/** Called after each picture, with the time the browser gives for it. */
function countFrame(now) {
  if (!isOn()) {
    return;
  }

  if (countingSince === null) {
    countingSince = now;
    return;
  }

  frames++;
  const elapsed = now - countingSince;
  if (elapsed >= INTERVAL) {
    label.textContent = `${Math.round((frames * 1000) / elapsed)} FPS`;
    frames = 0;
    countingSince = now;
  }
}

/** For when no pictures are drawn on purpose: a pause must not look like a slow device. */
function restartCounting() {
  frames = 0;
  countingSince = null;
}

function showFrameCounter() {
  restartCounting();
  label.textContent = '– FPS';
  label.hidden = !isOn();
}

document.addEventListener('visibilitychange', restartCounting);
showFrameCounter();

export { CHOICES, countFrame, restartCounting, showFrameCounter };
