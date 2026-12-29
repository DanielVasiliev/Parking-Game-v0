// What people call out, in the language of the place: "drivers" shout, "people" on foot talk and
// mutter. Frightened by the car, people on foot cry out without words. Each file is many short
// recordings in a row: sounds/<language>-<who> and sounds/cries, see sounds/SOURCES.md,
// tools/voices.py and tools/cries.py.

import { chatLevel, directLevel, hearing, streetEcho } from './hearing.js';

const LOUDNESS = { drivers: 0.4, people: 0.23 };
const MOOD_LOUDNESS = { warn: 1.35, shock: 1.35, angry: 1.1 };
// The cries only add some colour too: seldom, and never louder than from this far away.
const CRIES = ['warn', 'shock', 'slow'];
const CRY_LOUDNESS = 1;
const CRY_DISTANCE = 8; // metres
const CRY_PAUSE = 8; // seconds from one cry to the next, at least
// What people say among themselves only adds a little colour: very quiet, and lost a few metres on.
const CHATS = ['talk', 'hello', 'near', 'toast', 'merry'];
const CHAT_LOUDNESS = 0.6;
// Somebody who is frightened or furious doesn't wait until others have finished their chat.
const URGENT = ['shock', 'warn', 'angry'];
const PAUSE = 0.9; // seconds from one start to the next, at least
const REMEMBERED = 6; // a phrase comes again only after this many others

// How much treble gets into the car, in Hz.
const CABIN = { outside: 20000, open: 5200, shut: 1300 };

class Voices {
  constructor(context, output) {
    this.context = context;
    this.language = '';
    this.sets = {}; // by who speaks: { list, sound, past }
    this.speaking = [];
    this.lastStart = -9;
    this.lastCry = -9;
    this.busyUntil = -9;
    this.ear = { x: 0, z: 0, a: 0 };
    this.car = this.ear; // chats fade with the distance to the car, wherever the camera is
    this.city = null;

    this.cabin = context.createBiquadFilter();
    this.cabin.type = 'lowpass';
    this.cabin.frequency.value = CABIN.outside;
    this.cabin.connect(output);
    this.echo = context.createConvolver();
    this.echo.normalize = false;
    this.echo.buffer = streetEcho(context);
    // Low notes would pile up between the walls and boom like a cellar.
    const boom = context.createBiquadFilter();
    boom.type = 'highpass';
    boom.frequency.value = 320;
    boom.connect(this.echo).connect(this.cabin);
    this.echoInput = boom;
  }

  async learn(language) {
    if (!language || language === this.language) {
      return;
    }

    this.language = language;
    const sets = {};
    const files = { drivers: `${language}-drivers`, people: `${language}-people`, cries: 'cries' };
    await Promise.all(
      Object.entries(files).map(async ([who, name]) => {
        try {
          const file = `sounds/${name}`;
          const list = await (await fetch(window.fresh(file + '.json'))).json();
          const sound = await this.context.decodeAudioData(
            await (await fetch(window.fresh(file + '.mp3'))).arrayBuffer(),
          );
          list.forEach((piece) => (piece.sound = sound));
          sets[who] = { list, past: [] };
        } catch (x) {
          console.warn('No voices:', x);
        }
      }),
    );
    if (this.language === language) {
      this.sets = sets;
    }
  }

  /** "event" has the place, who speaks ("on"), "look" of the person, and "soft" for loudness. */
  say(mood, sex, event) {
    const isCry = event.on === 'people' && CRIES.includes(mood);
    const set = this.sets[isCry ? 'cries' : event.on];
    const now = this.context.currentTime;
    const isUrgent = URGENT.includes(mood);
    const isChat = event.on === 'people' && CHATS.includes(mood);
    if ((isChat && !this.chatLevel(event)) || (isCry && now - this.lastCry < CRY_PAUSE)) {
      return;
    }

    if (!set || now - this.lastStart < PAUSE || (!isUrgent && now < this.busyUntil)) {
      return;
    }

    const piece = choosePiece(set, mood, sex);
    if (!piece) {
      return;
    }

    if (isCry) {
      this.lastCry = now;
    }

    set.past = [piece.word, ...set.past].slice(0, isCry ? 1 : REMEMBERED); // there are few cries
    this.lastStart = now;
    this.busyUntil = now + piece.long + 0.25;
    const part = isChat ? CHAT_LOUDNESS : MOOD_LOUDNESS[mood] || 1;
    const loudness = isCry ? CRY_LOUDNESS : LOUDNESS[event.on] * part * (event.soft || 1);
    // The same person always speaks a little higher or lower than others.
    const height = (((event.look || 0) * 7) % 11) / 10;
    // There are few cries, so there people differ more.
    const tune = isCry ? 0.9 + height * 0.2 : 0.95 + height * 0.1;
    this.play(piece, this.place(event, loudness, { isChat, isCry }), now, tune);
  }

  chatLevel(at) {
    return chatLevel(Math.hypot(at.x - this.car.x, at.z - this.car.z));
  }

  /** A word called by one, or by a crowd: every recording of it, each late in a way of its own. */
  chant(event, sex) {
    const set = this.sets.people;
    const all = set?.list.filter((w) => w.word === event.word && w.mood.includes('chant')) || [];
    if (!all.length) {
      return;
    }

    const now = this.context.currentTime;
    this.lastStart = Math.max(this.lastStart, now - 0.2);
    if (!event.many) {
      const one = all.find((w) => w.sex === sex) || all[0];
      this.play(one, this.place(event, 0.2), now, 0.97);
      return;
    }

    const crowd = [...all, ...all, ...all];
    const spot = this.place(event, 0.5 / Math.sqrt(crowd.length));
    crowd.forEach((piece, i) => {
      const tune = 0.9 + (((i * 7) % crowd.length) / crowd.length) * 0.17;
      this.play(piece, spot, now + Math.random() * 0.11, tune);
    });
  }

  play(piece, spot, start, tune) {
    const source = this.context.createBufferSource();
    source.buffer = piece.sound;
    source.playbackRate.value = tune;
    source.connect(spot.input);
    source.start(start, piece.at, piece.long);
    spot.until = Math.max(spot.until, start + piece.long / tune + 0.1);
  }

  /** Somewhere in the street for a voice to come from. */
  place(at, loudness, { isChat, isCry } = {}) {
    const { context } = this;
    const spot = {
      x: at.x,
      z: at.z,
      loudness,
      isChat,
      isCry,
      until: 0,
      input: context.createGain(),
      treble: context.createBiquadFilter(),
      direct: context.createGain(),
      side: context.createStereoPanner(),
      echo: context.createGain(),
    };
    spot.treble.type = 'lowpass';
    spot.treble.Q.value = 0.3;
    spot.input.connect(spot.treble);
    spot.treble.connect(spot.direct).connect(spot.side).connect(this.cabin);
    spot.treble.connect(spot.echo).connect(this.echoInput);
    this.hear(spot, true);
    this.speaking.push(spot);
    return spot;
  }

  hear(spot, atOnce) {
    const h = hearing(this.ear, spot, this.city);
    const now = this.context.currentTime;
    const metres = Math.hypot(spot.x - this.ear.x, spot.z - this.ear.z);
    const loudness =
      spot.loudness *
      (spot.isChat ? this.chatLevel(spot) : 1) *
      (spot.isCry ? Math.min(1, directLevel(CRY_DISTANCE) / directLevel(metres)) : 1);
    for (const [parameter, value] of [
      [spot.direct.gain, h.direct * loudness],
      [spot.echo.gain, h.echo * loudness],
      [spot.treble.frequency, h.treble],
      [spot.side.pan, h.side],
    ]) {
      if (atOnce) {
        parameter.value = value;
      } else {
        parameter.setTargetAtTime(value, now, 0.06);
      }
    }
  }

  /** Every frame: you drive past while somebody is still talking. */
  listen(ear, city, cabin, car = ear) {
    this.ear = ear;
    this.car = car;
    this.city = city;
    const now = this.context.currentTime;
    if (cabin !== this.cabinState) {
      this.cabinState = cabin;
      this.cabin.frequency.setTargetAtTime(CABIN[cabin], now, 0.08);
    }

    this.speaking = this.speaking.filter((spot) => {
      if (now < spot.until) {
        this.hear(spot, false);
        return true;
      }

      spot.input.disconnect();
      spot.treble.disconnect();
      spot.direct.disconnect();
      spot.side.disconnect();
      spot.echo.disconnect();
      return false;
    });
  }
}

function choosePiece(set, mood, sex) {
  const all = set.list.filter((w) => w.mood.includes(mood));
  const fitting = all.filter((w) => w.sex === sex);
  const possible = fitting.length ? fitting : all;
  const fresh = possible.filter((w) => !set.past.includes(w.word));
  const from = fresh.length ? fresh : possible;
  return from[Math.floor(Math.random() * from.length)];
}

export { CABIN, choosePiece, Voices };
