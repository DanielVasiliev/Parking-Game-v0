// A wheel over the edge of a hole or an iron cap: a dull thump from real recordings
// (sounds/bumps.*, see tools/bumps.py), felt more than heard. No bright noise in here: on a phone,
// which has no bass, that turns into a snare drum.

import { audio, fetchRecordings, placeInStreet } from './audio.js';

let thumps = null;
let last = -1; // the one played last

async function loadThumps() {
  thumps = await fetchRecordings('bumps');
}

/** "edge" is how hard, 0 to 1; "side" of the car: -1 left, 1 right; "isIron": a cap in the road. */
function bump(edge, side = 0, isIron = false) {
  if (!thumps) {
    return;
  }

  const { context, output } = audio;
  const start = context.currentTime + 0.004;
  const strength = Math.min(1, edge);
  const source = context.createBufferSource();
  const treble = context.createBiquadFilter();
  const volume = context.createGain();
  const pan = context.createStereoPanner();
  const { at, long } = chooseThump();
  source.buffer = thumps.sound;
  source.playbackRate.value =
    (isIron ? 1.22 : 1.06 - 0.12 * strength) * (0.95 + Math.random() * 0.1);
  treble.type = 'lowpass';
  treble.frequency.value = 320 + 430 * strength;
  treble.Q.value = 0.5;
  volume.gain.value = (isIron ? 0.05 : 0.05 + 0.1 * strength) * (0.85 + Math.random() * 0.3);
  pan.pan.value = side * 0.3;
  source.connect(treble).connect(volume).connect(pan).connect(output);
  source.start(start, at, long);
}

/** Any but the last one. */
function chooseThump() {
  const { list } = thumps;
  let pick = Math.floor(Math.random() * (list.length - 1));
  if (pick >= last) {
    pick++;
  }

  last = pick;
  return list[pick % list.length];
}

/** A wheel of the railcar on a joint of the rails. */
function tapOnRail(place, start) {
  if (!thumps) {
    return;
  }

  const { context } = audio;
  const source = context.createBufferSource();
  const { at, long } = thumps.list[Math.floor(Math.random() * thumps.list.length)];
  source.buffer = thumps.sound;
  source.playbackRate.value = 1.35;
  source.connect(placeInStreet(place, 0.5));
  source.start(start, at, long);
}

export { bump, loadThumps, tapOnRail };
