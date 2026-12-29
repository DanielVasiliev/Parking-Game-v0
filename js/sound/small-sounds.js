// Short sounds made of a few tones: glasses that touch, a window that breaks, and the relay of the
// turn signals.

import { audio, placeInStreet, ring } from './audio.js';

// Tones of a thin glass: [frequency, loudness, seconds].
const GLASS = [
  [2650, 0.1, 0.34],
  [4180, 0.07, 0.24],
  [6050, 0.045, 0.15],
  [7900, 0.02, 0.08],
];
const SPLINTERS = 34;
const RELAY_ON = [
  [1750, 0.05, 0.012],
  [620, 0.035, 0.02],
];
const RELAY_OFF = [
  [1350, 0.038, 0.012],
  [520, 0.028, 0.018],
];

/** "event" is { x, z, many }: how many glasses touch, one after the other. */
function clink(event) {
  if (!audio.context) {
    return;
  }

  const out = placeInStreet(event, 0.3);
  for (let i = 0; i < (event.many || 2); i++) {
    const start = audio.context.currentTime + 0.01 + i * 0.055 + Math.random() * 0.02;
    const tune = 0.93 + Math.random() * 0.16;
    for (const [frequency, loudness, length] of GLASS) {
      ring(out, {
        frequency: frequency * tune,
        loudness,
        start,
        attack: 0.0015,
        length,
        quiet: 0.0003,
      });
    }
  }
}

/** Glass breaks at { x, z }: many small pieces, most of them at once, the last ones tinkle. */
function shatter(at, splinters) {
  if (!audio.context) {
    return;
  }

  const size = Math.min(1, 0.35 + splinters / 70); // a lamp is not a window
  const out = placeInStreet(at, 0.3 * size);
  for (let i = 0; i < SPLINTERS; i++) {
    const late = (i / SPLINTERS) ** 2.5;
    ring(out, {
      frequency: 1900 + Math.random() * 4600,
      loudness: 0.05 * (1 - late * 0.7) * (0.4 + Math.random() * 0.6),
      start: audio.context.currentTime + 0.01 + late * 0.75 + Math.random() * 0.03,
      attack: 0.001,
      length: 0.05 + Math.random() * 0.13,
      quiet: 0.0003,
    });
  }
}

/** Behind the dashboard: a small dry click, a shade lower when it lets go. */
function relay(isOn) {
  if (!audio.context) {
    return;
  }

  const { context, output } = audio;
  const start = context.currentTime + 0.005;
  for (const [frequency, loudness, length] of isOn ? RELAY_ON : RELAY_OFF) {
    const tone = context.createOscillator();
    const volume = context.createGain();
    tone.type = 'triangle';
    tone.frequency.setValueAtTime(frequency, start);
    tone.frequency.exponentialRampToValueAtTime(frequency * 0.6, start + length);
    volume.gain.setValueAtTime(0, start);
    volume.gain.linearRampToValueAtTime(loudness, start + 0.0012);
    volume.gain.exponentialRampToValueAtTime(0.0004, start + length);
    tone.connect(volume).connect(output);
    tone.start(start);
    tone.stop(start + length + 0.01);
  }
}

export { clink, relay, shatter };
