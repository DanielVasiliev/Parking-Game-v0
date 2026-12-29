// How the street changes a sound on its way from where it is made to where you are: walls in
// between take the treble, houses on both sides throw it back, distance does both.

import { clamp } from '../numbers.js';

const AROUND = 12; // directions to look for walls in
const LANDMARK_REACH = 40; // metres; a landmark is not heard from further away
const CHAT_REACH = 10; // metres; the same for people chatting
const FAR = 14; // metres; further walls don't count

/** How much of a landmark's sound is left: 1 beside it, less with every metre, 0 at 40 metres. */
const landmarkLevel = (distance) => clamp(1 - distance / LANDMARK_REACH, 0, 1);

/** The same for people chatting: 0 at 10 metres. */
const chatLevel = (distance) => clamp(1 - distance / CHAT_REACH, 0, 1);

/** What comes straight from something, if nothing is in between. */
const directLevel = (distance) => 1 / (1 + (distance / 7) ** 1.5);

/** How open the place is: 0 in a narrow alley, 1 on a wide square. */
function openness(city, x, z) {
  let sum = 0;
  for (let i = 0; i < AROUND; i++) {
    const angle = (i / AROUND) * 2 * Math.PI;
    let free = 1;
    while (free < FAR && !city.inside(x + Math.sin(angle) * free, z + Math.cos(angle) * free)) {
      free += 1;
    }

    sum += free / FAR;
  }

  return clamp((sum / AROUND - 0.25) / 0.6, 0, 1);
}

/** Metres of house on the straight line between two places. */
function housesBetween(city, a, b) {
  const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z));
  let metres = 0;
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    if (city.inside(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)) {
      metres++;
    }
  }

  return metres;
}

/**
 * What arrives of a sound made at "at". The ear is { x, z, a }, "a" the way it faces.
 * direct: straight from the source, echo: thrown back by the houses, both 0 to 1.
 * treble: everything above this many Hz is lost. side: -1 left to 1 right.
 */
function hearing(ear, at, city) {
  const dx = at.x - ear.x;
  const dz = at.z - ear.z;
  const distance = Math.hypot(dx, dz);
  const metres = city ? housesBetween(city, ear, at) : 0;
  const behind = clamp(metres / 4, 0, 1); // 1 when it only comes round the corner
  const open = city ? openness(city, at.x, at.z) : 0.5;
  const right = dx * Math.cos(ear.a) + dz * Math.sin(ear.a);
  return {
    direct: (1 - 0.75 * behind) * directLevel(distance),
    // An echo fades much less with distance, so what is far away is mostly echo.
    echo: ((0.42 - 0.26 * open) * (1 - 0.35 * behind)) / (1 + (distance / 20) ** 1.7),
    treble: (13000 / (1 + distance / 16)) * (1 - 0.88 * behind),
    side: clamp(right / (distance + 2.5), -0.85, 0.85) * (1 - 0.4 * behind),
  };
}

/**
 * The echo of a street of stone houses, for a ConvolverNode: first single walls, near ones before
 * far ones, then more and more of them until they run together. Every bounce loses treble. There is
 * no roof, so it is thin and soon over, unlike the echo of a room.
 */
function streetEcho(context) {
  const rate = context.sampleRate;
  const length = Math.round(rate * 0.9);
  const buffer = context.createBuffer(2, length, rate);
  for (let channel = 0; channel < 2; channel++) {
    const samples = buffer.getChannelData(channel);
    let time = 0.014; // the wall across the lane, some 5 metres there and back
    while (time < 0.85) {
      const strength = 0.55 * Math.exp(-time * 7.5) * (0.5 + Math.random() * 0.5);
      const sign = Math.random() < 0.5 ? -1 : 1;
      const blur = 0.00006 + time * 0.0004; // seconds; rough plaster smears each bounce
      const from = Math.round(time * rate);
      for (let i = 0; i < blur * rate * 5 && from + i < length; i++) {
        samples[from + i] +=
          (sign * strength * Math.exp(-i / (blur * rate))) / (blur * rate) ** 0.5;
      }

      time += (0.004 + Math.random() * 0.016) / (1 + time * 9);
    }

    const energy = Math.sqrt(samples.reduce((sum, v) => sum + v * v, 0));
    samples.forEach((v, i) => (samples[i] = v / energy)); // as loud as what goes in
  }

  return buffer;
}

export {
  CHAT_REACH,
  chatLevel,
  directLevel,
  hearing,
  LANDMARK_REACH,
  landmarkLevel,
  housesBetween,
  openness,
  streetEcho,
};
