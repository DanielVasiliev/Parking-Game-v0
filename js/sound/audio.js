// What all sounds share: the way to the loudspeaker, the echo of the street, your ear, and how
// recordings are loaded. Everything here needs "openAudio" first, which browsers only allow right
// after a tap; until then audio.context is null and the game is silent.

import { clamp } from '../numbers.js';

const audio = {
  context: null,
  output: null, // everything that is heard goes through this node
  echo: null, // what goes in here comes back from the walls
};

/** Where you listen from, and "a" the way you face. */
const ear = { x: 0, z: 0, a: 0 };

function openAudio(isOn) {
  audio.context = new AudioContext();
  audio.output = audio.context.createGain();
  audio.output.gain.value = isOn ? 1 : 0;
  audio.output.connect(audio.context.destination);
}

// The first walls that throw a sound back: seconds, and how loud.
const FIRST_ECHOES = [
  [0.017, 0.7],
  [0.031, 0.5],
  [0.049, 0.4],
  [0.078, 0.25],
];

function addEcho() {
  const { context } = audio;
  const rate = context.sampleRate;
  const echo = context.createBuffer(2, rate * 0.9, rate);
  for (let channel = 0; channel < 2; channel++) {
    const samples = echo.getChannelData(channel);
    for (let i = 0; i < samples.length; i++) {
      const time = i / rate;
      samples[i] = time < 0.012 ? 0 : (Math.random() * 2 - 1) * Math.exp(-time * 7) * 0.5;
    }

    for (const [time, strength] of FIRST_ECHOES) {
      samples[Math.floor((time + channel * 0.003) * rate)] += strength;
    }
  }

  audio.echo = context.createConvolver();
  audio.echo.buffer = echo;
  const loudness = context.createGain();
  loudness.gain.value = 0.8;
  audio.echo.connect(loudness).connect(audio.output);
}

function moveEar(camera) {
  const matrix = camera.matrixWorld.elements;
  ear.x = matrix[12];
  ear.z = matrix[14];
  ear.a = Math.atan2(-matrix[8], matrix[10]);
}

const distanceTo = ({ x, z }) => Math.hypot(x - ear.x, z - ear.z);

/** From which side a sound comes, -most (left) to most. "near": closer than this it is in the middle. */
function sideOf({ x, z }, near, most, distance = distanceTo({ x, z })) {
  const right = (x - ear.x) * Math.cos(ear.a) + (z - ear.z) * Math.sin(ear.a);
  return clamp(right / (distance + near), -most, most);
}

/**
 * A place in the street for a short sound: it fades with distance, loses treble, comes from its
 * side and echoes. Returns the node to send the sound to.
 */
function placeInStreet(at, loudness) {
  const { context, echo, output } = audio;
  const distance = distanceTo(at);
  const input = context.createGain();
  const treble = context.createBiquadFilter();
  const side = context.createStereoPanner();
  const toEcho = context.createGain();
  input.gain.value = loudness / (1 + (distance / 7) ** 1.5);
  treble.type = 'lowpass';
  treble.frequency.value = 9000 / (1 + distance / 14);
  side.pan.value = sideOf(at, 2.5, 0.85);
  toEcho.gain.value = 0.25 + Math.min(0.5, distance / 50);
  input.connect(treble).connect(side).connect(output);
  treble.connect(toEcho).connect(echo);
  return input;
}

/** Moves a setting of a node softly to a value, within about three times "time" seconds. */
const glide = (parameter, value, time = 0.035) =>
  parameter.setTargetAtTime(value, audio.context.currentTime, time);

/** A tone that starts at once and rings out, like a small bell or a glass. */
function ring(out, { attack, end = 0.02, frequency, length, loudness, quiet, start }) {
  const { context } = audio;
  const tone = context.createOscillator();
  const volume = context.createGain();
  tone.frequency.value = frequency;
  volume.gain.setValueAtTime(0, start);
  volume.gain.linearRampToValueAtTime(loudness, start + attack);
  volume.gain.exponentialRampToValueAtTime(quiet, start + length);
  tone.connect(volume).connect(out);
  tone.start(start);
  tone.stop(start + length + end);
}

const fetchFile = (file) => fetch(window.fresh(`sounds/${file}`));

const fetchSound = async (name) =>
  audio.context.decodeAudioData(await (await fetchFile(`${name}.mp3`)).arrayBuffer());

/**
 * Many short recordings in one file: { list, sound }. The list says where each one is, in seconds.
 * Null when it can't be loaded, the game goes on without it.
 */
async function fetchRecordings(name) {
  try {
    const list = await (await fetchFile(`${name}.json`)).json();
    return { list, sound: await fetchSound(name) };
  } catch (error) {
    console.warn(`No sound "${name}":`, error);
    return null;
  }
}

export {
  addEcho,
  audio,
  distanceTo,
  ear,
  fetchRecordings,
  fetchSound,
  glide,
  moveEar,
  openAudio,
  placeInStreet,
  ring,
  sideOf,
};
