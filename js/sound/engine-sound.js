// The engine: recordings of a real car at several speeds, pulling and coasting, all playing at once
// and in step (sounds/engine-*, made by tools/engines.py). Each runs faster or slower until it
// turns like the engine does, and the ones that fit best are heard.

import { clamp } from '../numbers.js';
import { audio, fetchRecordings, glide } from './audio.js';

const SOFTLY = 0.03; // how fast the sound follows the engine, see "glide" in audio.js
const RECORDINGS = { 2: 'twin', 4: 'four' }; // by number of cylinders

const recordings = {}; // by kind
let sound = null; // the engine of the player's car

/** The recordings of a kind of engine, { list, sound }. Empty until they are loaded. */
function engineRecordings(kind) {
  if (!recordings[kind]) {
    recordings[kind] = {};
    fetchRecordings(`engine-${kind}`).then((loaded) => Object.assign(recordings[kind], loaded));
  }

  return recordings[kind];
}

/**
 * How loud each loop is at this speed: the two nearest share, by their distance on a scale of
 * ratios.
 */
function shares(speeds, rpm) {
  const last = speeds.length - 1;
  const result = speeds.map(() => 0);
  if (rpm <= speeds[0]) {
    result[0] = 1;
    return result;
  }

  if (rpm >= speeds[last]) {
    result[last] = 1;
    return result;
  }

  const upper = speeds.findIndex((speed) => speed >= rpm);
  const lower = upper - 1;
  const part = Math.log(rpm / speeds[lower]) / Math.log(speeds[upper] / speeds[lower]);
  const angle = (part * Math.PI) / 2;
  result[lower] = Math.cos(angle) ** 1.4;
  result[upper] = Math.sin(angle) ** 1.4;
  return result;
}

class EngineSound {
  constructor(kind, { list, sound: buffer }) {
    const { context, output } = audio;
    const start = context.currentTime + 0.05;
    this.kind = kind;
    this.pull = 0; // 0 coasting to 1 pulling, a little behind the pedal
    this.treble = context.createBiquadFilter();
    this.treble.type = 'lowpass';
    this.treble.frequency.value = 9000;
    this.treble.Q.value = 0.4;
    this.volume = context.createGain();
    this.volume.gain.value = 0;
    this.treble.connect(this.volume).connect(output);
    this.loops = list.map(({ at, load, long, rpm }) => {
      const source = context.createBufferSource();
      const share = context.createGain();
      source.buffer = buffer;
      source.loop = true;
      source.loopStart = at;
      source.loopEnd = at + long;
      share.gain.value = 0;
      source.connect(share).connect(this.treble);
      source.start(start, at);
      return { load, rpm, source, share };
    });
  }

  /** "isInside": heard from the driver's seat. */
  follow({ rpm, spec, throttle }, isInside) {
    const { idle, redline } = spec.engine;
    const time = audio.context.currentTime;
    const high = clamp((rpm - idle) / (redline - idle), 0, 1);
    // It never runs quite evenly, least of all when idling.
    const wobble = Math.sin(time * 7.1) * 0.6 + Math.sin(time * 11.7 + 1) * 0.4;
    const turning = rpm * (1 + 0.012 * (1 - high) * wobble);
    this.pull += (clamp(throttle * 1.5, 0, 1) - this.pull) * 0.18;
    const angle = (this.pull * Math.PI) / 2;
    this.playLoops('off', Math.cos(angle) * 0.62, rpm, turning);
    this.playLoops('on', Math.sin(angle), rpm, turning);
    const loudness = 0.27 + 0.27 * high + 0.1 * this.pull;
    const effort = Math.max(high, this.pull * 0.7);
    glide(this.volume.gain, loudness * (isInside ? 0.8 : 1), SOFTLY * 2);
    glide(
      this.treble.frequency,
      isInside ? 1500 + 1400 * effort : 4200 + 5200 * effort,
      SOFTLY * 2,
    );
  }

  playLoops(load, loudness, rpm, turning) {
    const loops = this.loops.filter((loop) => loop.load === load);
    const speeds = loops.map((loop) => loop.rpm);
    shares(speeds, rpm).forEach((share, i) => {
      glide(loops[i].source.playbackRate, turning / speeds[i], SOFTLY);
      glide(loops[i].share.gain, share * loudness, SOFTLY);
    });
  }

  hush() {
    glide(this.volume.gain, 0);
  }

  stop() {
    this.hush();
    for (const { source } of this.loops) {
      source.stop(audio.context.currentTime + 0.3);
    }
  }
}

/** Every frame. False as long as there is no recording of this engine, or if it is electric. */
function followEngine(car, isInside) {
  const { cylinders, electric } = car.spec.engine;
  const kind = electric ? undefined : RECORDINGS[cylinders];
  if (sound && sound.kind !== kind) {
    sound.stop();
    sound = null;
  }

  const loaded = kind && engineRecordings(kind);
  if (!loaded?.list) {
    return false;
  }

  sound ??= new EngineSound(kind, loaded);
  sound.follow(car, isInside);
  return true;
}

const hushEngine = () => sound?.hush();

export { engineRecordings, followEngine, hushEngine, shares };
