// The tram: the hum of its motors, which rises with its speed, its wheels on the rails, and the
// gong under the driver's foot. All made here, nothing is recorded but the thumps on the joints.

import { audio, distanceTo, glide, placeInStreet, ring, sideOf } from './audio.js';
import { tapOnRail } from './thumps.js';

const REACH = 90; // metres
const JOINT = 9; // metres of rail
const BOGIES = 6.2; // metres apart
const TONES = [
  [1, 0.5, 'triangle'],
  [2.02, 0.22, 'sawtooth'],
  [5.1, 0.07, 'sawtooth'], // the teeth of the gears
];
const GONG = [
  [830, 1],
  [1310, 0.42],
  [2240, 0.3],
  [3420, 0.14],
];

let motor = null; // while it moves nearby

/** "tram" is { x, z, speed, isPulling, travelled } (see traffic/tram.js), or nothing. */
function tramRuns(tram) {
  if (!audio.context) {
    return;
  }

  const distance = tram?.speed ? distanceTo(tram) : Infinity;
  if (distance > REACH) {
    stopMotor();
    return;
  }

  motor ??= startMotor();
  const { hum, roll, rollTone, side, tones, treble, volume } = motor;
  const speed = Math.min(1, tram.speed / 6);
  glide(volume.gain, 0.5 / (1 + (distance / 12) ** 1.6), 0.1);
  glide(treble.frequency, 3200 / (1 + distance / 25), 0.1);
  glide(side.pan, sideOf(tram, 6, 0.8), 0.1);
  glide(hum.gain, (tram.isPulling ? 0.16 : 0.05) * (0.3 + 0.7 * speed), 0.2);
  glide(roll.gain, 0.3 * speed, 0.15);
  glide(rollTone.frequency, 160 + 260 * speed, 0.15);
  tones.forEach((tone, i) => glide(tone.frequency, TONES[i][0] * (48 + 150 * speed), 0.12));
  tapOnJoints(tram);
}

function startMotor() {
  const { context, echo, output } = audio;
  const volume = context.createGain();
  const treble = context.createBiquadFilter();
  const side = context.createStereoPanner();
  const toEcho = context.createGain();
  const hum = context.createGain();
  volume.gain.value = hum.gain.value = 0;
  treble.type = 'lowpass';
  toEcho.gain.value = 0.3;
  volume.connect(treble).connect(side).connect(output);
  treble.connect(toEcho).connect(echo);
  hum.connect(volume);
  const tones = TONES.map(([, loudness, type]) => {
    const tone = context.createOscillator();
    const share = context.createGain();
    tone.type = type;
    share.gain.value = loudness;
    tone.connect(share).connect(hum);
    tone.start();
    return tone;
  });

  const noise = context.createBufferSource();
  const rollTone = context.createBiquadFilter();
  const roll = context.createGain();
  noise.buffer = whiteNoise(context);
  noise.loop = true;
  rollTone.type = 'lowpass';
  roll.gain.value = 0;
  noise.connect(rollTone).connect(roll).connect(volume);
  noise.start();
  return { volume, treble, side, hum, tones, noise, roll, rollTone, joint: null };
}

function whiteNoise(context) {
  const buffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) {
    samples[i] = Math.random() * 2 - 1;
  }

  return buffer;
}

function stopMotor() {
  if (!motor) {
    return;
  }

  const { noise, tones, volume } = motor;
  glide(volume.gain, 0, 0.15);
  for (const source of [noise, ...tones]) {
    source.stop(audio.context.currentTime + 1);
  }

  motor = null;
}

function tapOnJoints(tram) {
  const joint = Math.floor(tram.travelled / JOINT);
  const isNew = motor.joint !== null && joint !== motor.joint;
  motor.joint = joint;
  if (isNew && tram.speed > 0.8) {
    const now = audio.context.currentTime;
    tapOnRail(tram, now);
    tapOnRail(tram, now + BOGIES / tram.speed);
  }
}

/** The gong, a few times. */
function tramBell({ times, x, z }) {
  if (!audio.context) {
    return;
  }

  const out = placeInStreet({ x, z }, 0.3);
  for (let i = 0; i < times; i++) {
    const start = audio.context.currentTime + 0.02 + i * 0.34;
    for (const [frequency, loudness] of GONG) {
      ring(out, {
        ...{ attack: 0.003, frequency, length: 1.1, loudness: 0.3 * loudness },
        ...{ quiet: 0.0004, start },
      });
    }
  }
}

export { tramBell, tramRuns };
