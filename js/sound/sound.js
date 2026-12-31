// Everything the rest of the game needs to be heard. The sounds themselves are in the other files of
// this folder.

import { Ambience } from './ambience.js';
import { addEcho, audio, ear, moveEar, openAudio } from './audio.js';
import { followBell, loadBell, silenceBell, strikeBell } from './bell-sound.js';
import { followEngine, hushEngine } from './engine-sound.js';
import { holdHorn, horn, loadHorns, releaseHorn } from './horns.js';
import {
  hushNoises,
  knock,
  scrape,
  setEngineTones,
  setRoadNoise,
  splash,
  startNoises,
} from './noises.js';
import { railwayHorn, train, whistle } from './railway-sounds.js';
import { clink, relay, shatter } from './small-sounds.js';
import { bump, loadThumps } from './thumps.js';
import { Voices } from './voices.js';
import { tramBell, tramRuns } from './tram-sounds.js';

let isOn = true;
let voices = null;
let ambience = null;

/** Browsers only allow this right after a tap. */
function start() {
  if (audio.context) {
    audio.context.resume();
    return;
  }

  try {
    openAudio(isOn);
    startNoises();
    addEcho();
    loadThumps();
    loadHorns();
    loadBell();
    voices = new Voices(audio.context, audio.output);
    ambience = new Ambience(audio.context, voices.cabin, audio.output);
  } catch (error) {
    audio.context = null; // the game goes on in silence
    console.warn('No sound:', error);
  }
}

/** Every frame: where you are. "cabin": 'outside', or in the car with the window 'open' or 'shut'. */
function listen(camera, city, cabin, { time, weather }, car) {
  moveEar(camera);
  voices?.listen(ear, city, cabin, car);
  ambience?.listen(ear, city, time, weather, cabin !== 'outside');
}

/** Every frame: what the car itself makes. "isInside": heard from the driver's seat. */
function update(car, isWet, isInside) {
  if (audio.context) {
    const hasRecording = followEngine(car, isInside);
    setEngineTones(car, !hasRecording);
    setRoadNoise(car, isWet);
  }
}

const say = (mood, sex, event) => voices?.say(mood, sex, event);
const chant = (event, sex) => voices?.chant(event, sex);
const learn = (language) => voices?.learn(language);

/** The drive is over, or stands still. */
function quiet() {
  releaseHorn();
  train();
  tramRuns();
  silenceBell();
  hushEngine();
  ambience?.hush();
  hushNoises();
}

function setOn(value) {
  isOn = value;
  if (audio.context) {
    audio.output.gain.value = isOn ? 1 : 0;
  }
}

export {
  bump,
  chant,
  clink,
  followBell,
  holdHorn,
  horn,
  knock,
  learn,
  listen,
  quiet,
  railwayHorn,
  relay,
  releaseHorn,
  say,
  scrape,
  setOn,
  shatter,
  splash,
  start,
  strikeBell,
  train,
  tramBell,
  tramRuns,
  update,
  whistle,
};
