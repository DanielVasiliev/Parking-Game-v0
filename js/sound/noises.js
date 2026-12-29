// Sounds that are made, not recorded: noise for squealing tyres, the road, rain, knocks and
// splashes, and simple tones for an engine without a recording.

import { audio, glide } from './audio.js';

let noises = null; // by name: { volume, filter }
let tones = null;

function startNoises() {
  const { context } = audio;
  const sound = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
  const samples = sound.getChannelData(0);
  for (let i = 0; i < samples.length; i++) {
    samples[i] = Math.random() * 2 - 1;
  }

  tones = startTones();
  noises = {
    squeal: startNoise(sound, 'bandpass', 950, 6),
    road: startNoise(sound, 'lowpass', 210, 0.7),
    rain: startNoise(sound, 'highpass', 2600, 0.3),
    knock: startNoise(sound, 'lowpass', 380, 1),
    scrape: startNoise(sound, 'bandpass', 620, 1.6),
    water: startNoise(sound, 'lowpass', 900, 0.3),
  };
}

/** Endless noise with a colour, silent for now. */
function startNoise(sound, type, frequency, sharpness) {
  const { context, output } = audio;
  const source = context.createBufferSource();
  const filter = context.createBiquadFilter();
  const volume = context.createGain();
  source.buffer = sound;
  source.loop = true;
  filter.type = type;
  filter.frequency.value = frequency;
  filter.Q.value = sharpness;
  volume.gain.value = 0;
  source.connect(filter).connect(volume).connect(output);
  source.start();
  return { volume, filter };
}

function startTones() {
  const { context, output } = audio;
  const filter = context.createBiquadFilter();
  const volume = context.createGain();
  filter.type = 'lowpass';
  filter.frequency.value = 400;
  volume.gain.value = 0;
  filter.connect(volume).connect(output);
  const start = (type, loudness) => {
    const tone = context.createOscillator();
    const share = context.createGain();
    tone.type = type;
    share.gain.value = loudness;
    tone.connect(share);
    tone.start();
    return { tone, share };
  };

  const parts = [start('sawtooth', 0.5), start('square', 0.28), start('sawtooth', 0.2)];
  for (const { share } of parts) {
    share.connect(filter);
  }

  return { filter, volume, parts: parts.map(({ tone }) => tone) };
}

/** The tones of the engine. "isOn": there is no recording of it. */
function setEngineTones(car, isOn) {
  const { cylinders, redline } = car.spec.engine;
  const firing = Math.max(12, ((car.rpm / 60) * (cylinders || 2)) / 2); // times per second
  const [middle, low, high] = tones.parts;
  const loudness = 0.05 + car.throttle * 0.075 + (car.rpm / redline) * 0.03;
  glide(middle.frequency, firing);
  glide(low.frequency, firing / 2);
  glide(high.frequency, firing * 2.01);
  glide(tones.filter.frequency, 220 + car.rpm * 0.13 + car.throttle * 650);
  glide(tones.volume.gain, isOn ? loudness : 0);
}

/** Tyres on the road, and rain on the car. */
function setRoadNoise(car, isWet) {
  const { rain, road, squeal } = noises;
  const slip = Math.max(...car.wheels.map((wheel) => (wheel.ground ? wheel.slip : 0)));
  const isSmooth = car.wheels[0].surface === 'asphalt';
  const rolling = Math.abs(car.speed) * 0.03 * (isSmooth ? 0.35 : 1);
  const squealing = Math.min(0.09, Math.max(0, slip - 1.4) * 0.03);
  glide(squeal.volume.gain, squealing * (isWet ? 0.35 : 1));
  glide(squeal.filter.frequency, 760 + slip * 40);
  glide(road.volume.gain, Math.min(0.32, rolling));
  glide(rain.volume.gain, isWet ? 0.035 : 0);
}

/** The exhaust drags over the stones at so many metres per second: a dull, uneven rasp. */
function scrape(speed) {
  if (noises) {
    const loudness = Math.min(0.075, speed * 0.011) * (0.35 + Math.random() * 0.65);
    glide(noises.scrape.volume.gain, speed ? loudness : 0);
    glide(noises.scrape.filter.frequency, 480 + Math.min(12, speed) * 28 + Math.random() * 90);
  }
}

/** The car or something else was hit. "power" is about how fast, in metres per second. */
function knock(power) {
  if (!noises) {
    return;
  }

  const { gain } = noises.knock.volume;
  const now = audio.context.currentTime;
  gain.cancelScheduledValues(now);
  gain.setValueAtTime(Math.min(0.9, 0.2 + power * 0.18), now);
  gain.exponentialRampToValueAtTime(0.001, now + 0.28);
}

/**
 * A wheel through a puddle: water pushed aside, a soft swell that darkens as the drops fall back. It
 * must not start like a drum.
 */
function splash(power) {
  if (!noises) {
    return;
  }

  const { gain } = noises.water.volume;
  const { frequency } = noises.water.filter;
  const now = audio.context.currentTime;
  const loudest = Math.min(0.09, 0.018 + power * 0.012);
  gain.cancelScheduledValues(now);
  frequency.cancelScheduledValues(now);
  gain.setValueAtTime(Math.max(0.001, gain.value), now);
  gain.linearRampToValueAtTime(loudest, now + 0.11);
  gain.exponentialRampToValueAtTime(loudest * 0.4, now + 0.32);
  gain.exponentialRampToValueAtTime(0.001, now + 0.85);
  frequency.setValueAtTime(1100, now);
  frequency.exponentialRampToValueAtTime(380, now + 0.6);
}

function hushNoises() {
  if (noises) {
    glide(tones.volume.gain, 0);
    glide(noises.squeal.volume.gain, 0);
    glide(noises.road.volume.gain, 0);
    glide(noises.scrape.volume.gain, 0);
  }
}

export { hushNoises, knock, scrape, setEngineTones, setRoadNoise, splash, startNoises };
