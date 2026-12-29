// Horns of the time, from recordings of real ones (sounds/horns.*, see tools/horns.py): the small
// car bleats, the saloon sounds its two notes, a scooter croaks, bicycles ring. In every recording
// the middle goes round for as long as the horn is held; "off" is where it was let go. Until the
// file is there, a horn is silent.

import { audio, fetchRecordings, placeInStreet, ring } from './audio.js';

const LOUDNESS = { city65: 0.7, saloon66: 0.65, truck64: 0.42, scooter: 0.32 };
const OTHERWISE = 'city65'; // the horn of a car that has none of its own

// How others sound theirs: [start, length] of each press, in seconds.
const STYLES = {
  tap: [[0, 0.13]],
  double: [
    [0, 0.12],
    [0.24, 0.2],
  ],
  long: [[0, 0.75]],
};
const SHORTEST = 0.09; // seconds that your own horn sounds at least

// A bicycle bell: when it strikes, and its tones [frequency, loudness].
const BELL_STRIKES = [0, 0.13, 0.42, 0.55];
const BELL_TONES = [
  [2350, 1],
  [3880, 0.5],
  [5900, 0.2],
];

let horns = null;
let ownHorn = null; // the player's while it sounds: { release, since }

async function loadHorns() {
  horns = await fetchRecordings('horns');
}

/** Presses the horn button at a time. Returns a function that lets go of it at another time. */
function press(name, out, start, tune = 1) {
  const { context } = audio;
  const { at, end, loop, off } = horns.list[name];
  const held = context.createBufferSource();
  const heldVolume = context.createGain();
  held.buffer = horns.sound;
  held.loop = true;
  [held.loopStart, held.loopEnd] = loop;
  held.playbackRate.value = tune;
  heldVolume.gain.value = 1;
  held.connect(heldVolume).connect(out);
  held.start(start, at);
  return (stop) => {
    heldVolume.gain.setValueAtTime(1, stop);
    heldVolume.gain.linearRampToValueAtTime(0, stop + 0.025);
    held.stop(stop + 0.03);
    const ending = context.createBufferSource();
    const endingVolume = context.createGain();
    ending.buffer = horns.sound;
    ending.playbackRate.value = tune;
    endingVolume.gain.setValueAtTime(0, stop);
    endingVolume.gain.linearRampToValueAtTime(1, stop + 0.025);
    ending.connect(endingVolume).connect(out);
    ending.start(stop, off, end - off);
  };
}

/** Somebody else's horn. "event" is { x, z, kind, style }, kind is the car or bike. */
function horn(event) {
  if (!audio.context) {
    return;
  }

  const start = audio.context.currentTime + 0.01;
  if (event.kind === 'bike') {
    ringBicycleBell(event, start);
  } else if (horns) {
    const kind = LOUDNESS[event.kind] ? event.kind : OTHERWISE;
    const chance = Math.abs(event.x * 7.3 + event.z * 3.1);
    const tune = 0.95 + (chance % 1) * 0.1; // no two cars alike
    const out = placeInStreet(event, LOUDNESS[kind]);
    for (const [after, length] of STYLES[event.style] || STYLES.tap) {
      const release = press(recordingOf(kind, chance), out, start + after, tune);
      release(start + after + length);
    }
  }
}

function recordingOf(kind, chance = 1) {
  if (kind === 'truck64') {
    return 'scooter';
  }

  return kind === 'saloon66' && chance % 2 < 1 ? 'other' : kind;
}

function ringBicycleBell(at, start) {
  const out = placeInStreet(at, 0.12);
  for (const after of BELL_STRIKES) {
    for (const [frequency, loudness] of BELL_TONES) {
      ring(out, {
        frequency,
        loudness: loudness * 0.4,
        start: start + after,
        attack: 0.003,
        length: 0.4,
        quiet: 0.001,
      });
    }
  }
}

/** The player's own horn, from under the hood: it sounds until "releaseHorn". "car" is its id. */
function holdHorn(car) {
  if (!audio.context || ownHorn || !horns) {
    return;
  }

  const { context, echo, output } = audio;
  const kind = LOUDNESS[car] ? car : OTHERWISE;
  const since = context.currentTime + 0.005;
  const volume = context.createGain();
  const hood = context.createBiquadFilter();
  const toEcho = context.createGain();
  volume.gain.value = LOUDNESS[kind] * 0.9;
  hood.type = 'lowpass';
  hood.frequency.value = 5200;
  toEcho.gain.value = 0.3;
  hood.connect(volume);
  volume.connect(output);
  volume.connect(toEcho).connect(echo);
  ownHorn = { release: press(recordingOf(kind), hood, since), since };
}

function releaseHorn() {
  if (ownHorn) {
    ownHorn.release(Math.max(audio.context.currentTime + 0.005, ownHorn.since + SHORTEST));
    ownHorn = null;
  }
}

export { holdHorn, horn, loadHorns, releaseHorn };
