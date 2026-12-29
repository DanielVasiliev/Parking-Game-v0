// The little railway: the railcar's engine, its wheels on the rails, its horn, and the guard's
// whistle.

import { audio, distanceTo, glide, placeInStreet, sideOf } from './audio.js';
import { engineRecordings } from './engine-sound.js';
import { tapOnRail } from './thumps.js';

const REACH = 110; // metres
const RAIL = 12; // metres from joint to joint
const AXLES = 2.3; // metres apart
const SLOWLY = 0.25; // how fast the engine changes, see "glide"

let engine = null; // while the railcar is near

/** "railcar" is { x, z, speed, isPulling, travelled } (see traffic/railway.js), or nothing when there is none. */
function train(railcar) {
  if (!audio.context) {
    return;
  }

  const distance = railcar ? distanceTo(railcar) : Infinity;
  if (distance > REACH) {
    stopEngine();
    return;
  }

  // The recorded four-cylinder at half its pitch makes a big slow diesel of it.
  const recordings = engineRecordings('four');
  if (!recordings.list) {
    return;
  }

  engine ??= startEngine(recordings);
  setEngine(railcar, distance);
  tapOnJoints(railcar);
}

function startEngine({ list, sound }) {
  const { context, echo, output } = audio;
  const volume = context.createGain();
  const treble = context.createBiquadFilter();
  const side = context.createStereoPanner();
  const toEcho = context.createGain();
  volume.gain.value = 0;
  treble.type = 'lowpass';
  toEcho.gain.value = 0.35;
  volume.connect(treble).connect(side).connect(output);
  treble.connect(toEcho).connect(echo);
  const startLoop = ({ at, long }) => {
    const source = context.createBufferSource();
    const share = context.createGain();
    source.buffer = sound;
    source.loop = true;
    source.loopStart = at;
    source.loopEnd = at + long;
    source.playbackRate.value = 0.5;
    share.gain.value = 0;
    source.connect(share).connect(volume);
    source.start(context.currentTime, at);
    return { source, share };
  };

  const bySpeed = (load) => list.filter((loop) => loop.load === load).sort((a, b) => a.rpm - b.rpm);
  const [slowest] = bySpeed('off');
  const pulling = bySpeed('on');
  return {
    volume,
    treble,
    side,
    idle: startLoop(slowest),
    pull: startLoop(pulling[Math.min(2, pulling.length - 1)]),
    joint: 0, // the last one it went over
  };
}

function stopEngine() {
  if (!engine) {
    return;
  }

  glide(engine.volume.gain, 0, 0.2);
  engine.idle.source.stop(audio.context.currentTime + 1);
  engine.pull.source.stop(audio.context.currentTime + 1);
  engine = null;
}

function setEngine(railcar, distance) {
  const { idle, pull, side, treble, volume } = engine;
  const speed = Math.min(1, railcar.speed / 8);
  const pulls = railcar.isPulling ? 1 : 0;
  // It changes up a gear every few metres per second.
  const inGear = ((railcar.speed / 2.6) % 1) * (railcar.speed < 7.8 ? 1 : 0.6);
  glide(volume.gain, 1 / (1 + (distance / 13) ** 1.6), 0.1);
  glide(treble.frequency, 5200 / (1 + distance / 22), 0.1);
  glide(side.pan, sideOf(railcar, 6, 0.8), 0.1);
  glide(idle.share.gain, 0.42 * (1 - 0.8 * pulls), SLOWLY);
  glide(pull.share.gain, pulls * (0.34 + 0.12 * speed), SLOWLY);
  glide(idle.source.playbackRate, 0.5 + 0.12 * speed, SLOWLY);
  glide(pull.source.playbackRate, 0.42 + 0.2 * inGear, SLOWLY);
}

function tapOnJoints(railcar) {
  const joint = Math.floor(railcar.travelled / RAIL);
  if (railcar.speed > 0.8 && joint !== engine.joint) {
    engine.joint = joint;
    const now = audio.context.currentTime;
    tapOnRail(railcar, now);
    tapOnRail(railcar, now + AXLES / railcar.speed);
  }
}

/** The guard's whistle: a high note with a pea rattling in it. */
function whistle(at) {
  if (!audio.context) {
    return;
  }

  const { context } = audio;
  const start = context.currentTime + 0.02;
  const length = 0.85;
  const out = placeInStreet(at, 0.34);
  const volume = context.createGain();
  const pea = context.createOscillator();
  const onPitch = context.createGain();
  const onVolume = context.createGain();
  volume.connect(out);
  holdNote(volume.gain, 0.3, { start, attack: 0.03, length, release: 0.07 });
  pea.frequency.setValueAtTime(26, start);
  pea.frequency.linearRampToValueAtTime(37, start + 0.2);
  onPitch.gain.value = 120;
  onVolume.gain.value = 0.13;
  pea.connect(onPitch);
  pea.connect(onVolume).connect(volume.gain);
  for (const [frequency, loudness] of [
    [2780, 1],
    [3060, 0.5],
    [5560, 0.12],
  ]) {
    const tone = context.createOscillator();
    const share = context.createGain();
    share.gain.value = loudness;
    tone.frequency.setValueAtTime(frequency * 0.93, start);
    tone.frequency.exponentialRampToValueAtTime(frequency, start + 0.06);
    onPitch.connect(tone.frequency);
    tone.connect(share).connect(volume);
    tone.start(start);
    tone.stop(start + length + 0.1);
  }

  pea.start(start);
  pea.stop(start + length + 0.1);
}

/** The railcar answers the whistle with two deep horns. */
function railwayHorn(at) {
  if (!audio.context) {
    return;
  }

  const { context } = audio;
  const start = context.currentTime + 0.02;
  const out = placeInStreet(at, 0.5);
  const treble = context.createBiquadFilter();
  const volume = context.createGain();
  treble.type = 'lowpass';
  treble.frequency.value = 1500;
  treble.connect(volume).connect(out);
  holdNote(volume.gain, 0.3, { start, attack: 0.05, length: 0.5, release: 0.18 });
  for (const note of [277, 370]) {
    for (const detune of [1, 1.004, 0.997]) {
      const tone = context.createOscillator();
      tone.type = 'sawtooth';
      tone.frequency.setValueAtTime(note * detune * 0.95, start);
      tone.frequency.exponentialRampToValueAtTime(note * detune, start + 0.09);
      const share = context.createGain();
      share.gain.value = 0.3;
      tone.connect(share).connect(treble);
      tone.start(start);
      tone.stop(start + 0.7);
    }
  }
}

function holdNote(gain, loudness, { attack, length, release, start }) {
  gain.setValueAtTime(0, start);
  gain.linearRampToValueAtTime(loudness, start + attack);
  gain.setValueAtTime(loudness, start + length);
  gain.linearRampToValueAtTime(0, start + length + release);
}

export { railwayHorn, train, whistle };
