// The city in the background: a soft, even hum, like a highway far away, and when it rains the
// drops in the street, or on the roof for who sits in the car. More sounds are ready but switched
// off, see SWITCHED_ON. Recordings: sounds/street-*, see tools/ambience.py.

import { hearing, landmarkLevel, openness } from './hearing.js';

const MARGIN = 0.25; // seconds at both ends of a file that are not part of the loop
const EVERY = 0.12; // seconds between two looks at where you are
const FADE = 0.7;

// What is heard. To add a sound, add its name: swifts, crickets, dogs (everywhere), or market,
// tavern, workshop, fountain (from where they are). Recordings that are off are never loaded.
const SWITCHED_ON = ['hum', 'rain'];
// How loud all of it is together: the one number to change when it is too much or too little.
const LOUDNESS = 0.36;

// Sounds from everywhere, by time of day. 1 is as loud as the background gets.
const BACKGROUND = {
  hum: { sunrise: 0.8, noon: 1, sunset: 1, night: 0.7 },
  rain: { sunrise: 1, noon: 1, sunset: 1, night: 1 },
  swifts: { sunrise: 0.8, noon: 0.4, sunset: 1, night: 0 },
  crickets: { sunrise: 0, noon: 0, sunset: 0, night: 0.8 },
  dogs: { sunrise: 0, noon: 0, sunset: 0, night: 0.35 },
};
const BACKGROUND_LOUDNESS = 0.19;
const RAIN_LOUDNESS = 0.3; // in the street
const ROOF_LOUDNESS = 0.3; // rain on the roof, from the driver's seat
// What the weather leaves of them. Birds and crickets sit out the rain, snow swallows sound.
const WEATHER = {
  clear: { hum: 1, rain: 0, swifts: 1, crickets: 1, dogs: 1, places: 1 },
  fog: { hum: 0.7, rain: 0, swifts: 0.3, crickets: 0.5, dogs: 1, places: 0.8 },
  rain: { hum: 0.6, rain: 1, swifts: 0, crickets: 0, dogs: 0.3, places: 0.5 },
  snow: { hum: 0.4, rain: 0, swifts: 0, crickets: 0, dogs: 0.6, places: 0.45 },
};

// Sounds with a place: loudness, and how busy it is there at each time of day.
const PLACES = {
  market: { loudness: 0.85, sunrise: 0.8, noon: 1, sunset: 0.6, night: 0 },
  tavern: { loudness: 0.42, sunrise: 0.25, noon: 0.9, sunset: 1, night: 0.8 },
  workshop: { loudness: 0.75, sunrise: 0.7, noon: 1, sunset: 0.4, night: 0 },
  fountain: { loudness: 0.5, sunrise: 1, noon: 1, sunset: 1, night: 1 },
};
const SHOPS = {
  trattoria: 'tavern',
  osteria: 'tavern',
  bar: 'tavern',
  officina: 'workshop',
  fabbro: 'workshop',
  garage: 'workshop',
};

/** Where in this town each kind of sound comes from: { market: [{ x, z }], ... } */
function findPlaces(def) {
  const places = { market: [], tavern: [], workshop: [], fountain: [] };
  for (const { kind, x, z } of def.shops || []) {
    places[SHOPS[kind]]?.push({ x, z });
  }

  const stalls = (def.props || []).filter((prop) => prop.type === 'stall');
  if (stalls.length) {
    const middle = (axis) => stalls.reduce((sum, stall) => sum + stall[axis], 0) / stalls.length;
    places.market.push({ x: middle('x'), z: middle('z') });
  }

  for (const { type, x, z } of def.props || []) {
    if (type === 'fountain') {
      places.fountain.push({ x, z });
    }
  }

  return places;
}

/** How loud the sounds from everywhere are, 0 to 1. "open" is 0 in an alley, 1 on a square. */
function backgroundLevels(time, weather, open, names = SWITCHED_ON) {
  const reach = 0.75 + 0.25 * open; // between high walls the city is further off
  const levels = {};
  for (const name of names.filter((n) => n in BACKGROUND)) {
    levels[name] = BACKGROUND[name][time] * WEATHER[weather][name] * reach;
  }

  return levels;
}

/** The nearest place of a kind and what arrives from it, or null when it is too far away. */
function nearestSound(name, places, ear, time, weather, city) {
  const { loudness, [time]: busy } = PLACES[name];
  const distanceTo = (place) => Math.hypot(place.x - ear.x, place.z - ear.z);
  const [nearest] = [...places].sort((a, b) => distanceTo(a) - distanceTo(b));
  if (!nearest || !busy || !landmarkLevel(distanceTo(nearest))) {
    return null;
  }

  const heard = hearing(ear, nearest, city);
  const near = landmarkLevel(distanceTo(nearest));
  // Many voices or a whole workshop fill the street, so their echo is part of the recording.
  const level = (heard.direct + heard.echo) * loudness * busy * WEATHER[weather].places * near;
  return { level, treble: heard.treble, side: heard.side };
}

class Ambience {
  /** "street": what is heard from outside goes there, "cabin": what is heard inside the car. */
  constructor(context, street, cabin) {
    this.context = context;
    this.street = this.addOutput(street);
    this.cabin = this.addOutput(cabin);
    this.loops = {}; // by name
    this.next = 0;
  }

  addOutput(output) {
    const volume = this.context.createGain();
    volume.gain.value = LOUDNESS;
    volume.connect(output);
    return volume;
  }

  /**
   * Every frame while driving. "time" and "weather" are the choices of the start screen,
   * "isInside": heard from the driver's seat.
   */
  listen(ear, city, time, weather, isInside) {
    const now = this.context.currentTime;
    if (now < this.next) {
      return;
    }

    this.next = now + EVERY;
    if (this.city !== city) {
      this.city = city;
      this.places = findPlaces(city.def);
    }

    const levels = backgroundLevels(time, weather, openness(city, ear.x, ear.z));
    for (const name in levels) {
      const loudness = name === 'rain' ? RAIN_LOUDNESS : BACKGROUND_LOUDNESS;
      this.set(name, levels[name] * loudness, 14000, 0);
    }

    this.set('roof', isInside && weather === 'rain' ? ROOF_LOUDNESS : 0, 14000, 0);

    for (const name of SWITCHED_ON.filter((n) => n in PLACES)) {
      const sound = nearestSound(name, this.places[name], ear, time, weather, city);
      this.set(name, sound?.level || 0, sound?.treble || 2000, sound?.side || 0);
    }
  }

  set(name, level, treble, side) {
    const now = this.context.currentTime;
    let loop = this.loops[name];
    if (!loop) {
      if (level < 0.002) {
        return; // not worth loading yet
      }

      loop = this.loops[name] = this.start(name);
    }

    loop.gain.gain.setTargetAtTime(level, now, FADE);
    loop.treble.frequency.setTargetAtTime(treble, now, FADE / 2);
    loop.side.pan.setTargetAtTime(side, now, FADE / 2);
  }

  start(name) {
    const { context } = this;
    const loop = {
      treble: context.createBiquadFilter(),
      gain: context.createGain(),
      side: context.createStereoPanner(),
    };
    loop.treble.type = 'lowpass';
    loop.treble.Q.value = 0.3;
    loop.gain.gain.value = 0;
    loop.treble
      .connect(loop.gain)
      .connect(loop.side)
      .connect(name === 'roof' ? this.cabin : this.street);
    this.fill(loop, name);
    return loop;
  }

  async fill(loop, name) {
    try {
      const file = await fetch(window.fresh(`sounds/street-${name}.mp3`));
      const sound = await this.context.decodeAudioData(await file.arrayBuffer());
      const source = this.context.createBufferSource();
      source.buffer = sound;
      source.loop = true;
      source.loopStart = MARGIN;
      const seconds = Math.floor(sound.duration - 2 * MARGIN); // loops last whole seconds
      source.loopEnd = MARGIN + seconds;
      source.connect(loop.treble);
      source.start(0, MARGIN + Math.random() * seconds);
    } catch (x) {
      console.warn('No street sound:', x);
    }
  }

  /** Not while the map or the start screen is open. */
  hush() {
    const now = this.context.currentTime;
    this.next = 0;
    for (const { gain } of Object.values(this.loops)) {
      gain.gain.setTargetAtTime(0, now, 0.2);
    }
  }
}

export { Ambience, BACKGROUND, backgroundLevels, findPlaces, nearestSound, PLACES, SWITCHED_ON };
