// The church bell, one recorded stroke (sounds/bells.mp3, see tools/bells.py). church-bells.js says
// when it strikes. All strokes go through "tower", which follows you: the further away, the softer,
// and nothing at all from 40 metres.

import { audio, fetchSound, glide, sideOf } from './audio.js';
import { landmarkLevel } from './hearing.js';

const LOUDNESS = 1.4;

let recording = null;
let tower = null;

async function loadBell() {
  try {
    recording = await fetchSound('bells');
  } catch (error) {
    console.warn('No bells', error);
  }
}

function buildTower() {
  const { context, echo, output } = audio;
  const built = {
    place: null,
    strokes: [], // those that still ring
    input: context.createGain(),
    treble: context.createBiquadFilter(),
    side: context.createStereoPanner(),
    echo: context.createGain(),
  };
  built.treble.type = 'lowpass';
  built.echo.gain.value = 0.3;
  built.input.connect(built.treble).connect(built.side).connect(output);
  built.treble.connect(built.echo).connect(echo);
  return built;
}

/** "place" is where the bell hangs, "distance" how far your car is from it. */
function strikeBell(place, distance) {
  if (!recording) {
    return;
  }

  tower ??= buildTower();
  tower.place = place;
  followBell(distance);
  const { input, strokes } = tower;
  const stroke = audio.context.createBufferSource();
  stroke.buffer = recording;
  stroke.connect(input);
  stroke.start();
  stroke.onended = () => strokes.splice(strokes.indexOf(stroke), 1);
  strokes.push(stroke);
}

/** Every frame, so that a stroke that still rings fades as you drive away. */
function followBell(distance) {
  if (!tower) {
    return;
  }

  const { input, place, side, strokes, treble } = tower;
  const now = audio.context.currentTime;
  for (const [parameter, value] of [
    [input.gain, LOUDNESS * landmarkLevel(distance)],
    [treble.frequency, 7500 / (1 + distance / 70)],
    [side.pan, sideOf(place, 14, 0.6, distance)],
  ]) {
    if (strokes.length) {
      glide(parameter, value, 0.08);
    } else {
      parameter.cancelScheduledValues(now);
      parameter.setValueAtTime(value, now);
    }
  }
}

function silenceBell() {
  tower?.strokes.forEach((stroke) => stroke.stop());
}

export { followBell, loadBell, silenceBell, strikeBell };
