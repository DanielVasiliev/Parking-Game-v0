// The match service: a Cloudflare Worker that brings two players together and referees their round.
//   GET /wait            a WebSocket to the waiting room, which pairs up whoever comes next
//   GET /room?code=...   a WebSocket to the room of one pair. An invitation is a link to a room.
//
// Each phone runs the whole game; the room only passes on where the other car is, and what the phones
// tell each other about everybody else in town. What it sends is
// listed at "welcome", "startLoading", "go" and "finish", what it understands in "webSocketMessage".
// js/game/match-service.js is the other end. Raise PROTOCOL in both when they change together.

/* global WebSocketPair, WebSocketRequestResponsePair */
import { DurableObject } from 'cloudflare:workers';

const PROTOCOL = '2';
const CODE = /^[a-z0-9]{8}$/;
const PLAYER = /^[0-9a-f-]{36}$/;

// The route that is driven, see js/town/city.js. "fastest": quicker than anybody could drive it.
const BAY = { x: 246.6, z: 83 };
const FASTEST = 25; // seconds from green
const LIMIT = 600;

const GREEN_AFTER = 4; // seconds at the red light
const HEAD_START = 2500; // milliseconds between "go" and the first moment of the round
const LOADING_LIMIT = 120e3; // for building the town
const DROPPED_AFTER = 8e3; // without a word from a phone
const LAST_WORD = 1200; // how long the slower message of a photo finish may take
const EMPTY_AFTER = 15 * 60e3; // an invitation nobody opened
const SLACK = 3; // seconds a phone may lag behind the clock of the room
const NEAR_BAY = 4; // metres
const LONGEST_MESSAGE = 16000; // characters
const MOST_MESSAGES = 300; // a second: a phone that catches up says a lot at once

const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
const WEATHER = ['clear', 'clear', 'clear', 'rain', 'fog', 'snow'];
const LIGHT = ['sunrise', 'noon', 'sunset', 'night'];

const throwDie = (sides) => crypto.getRandomValues(new Uint32Array(1))[0] % sides;
const anyOf = (list) => list[throwDie(list.length)];
const newCode = () => Array.from({ length: 8 }, () => anyOf(ALPHABET)).join('');

const say = (socket, message) => {
  try {
    socket.send(typeof message === 'string' ? message : JSON.stringify(message));
  } catch {
    // it has just closed
  }
};

const hangUp = (socket, reason) => {
  try {
    socket.close(1000, reason);
  } catch {
    // closed already
  }
};

function openSocket() {
  const pair = new WebSocketPair();
  return { theirs: pair[0], ours: pair[1] };
}

const answerWith = (socket) => new Response(null, { status: 101, webSocket: socket });

/** The one waiting room. It sleeps while somebody waits, which costs nothing. */
export class WaitingRoom extends DurableObject {
  constructor(state, env) {
    super(state, env);
    state.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  async fetch() {
    const { ours, theirs } = openSocket();
    const partner = this.ctx.getWebSockets().find((socket) => this.isThere(socket));
    this.ctx.acceptWebSocket(ours);
    ours.serializeAttachment({ since: Date.now() });
    if (partner) {
      const message = { type: 'matched', code: newCode() };
      for (const socket of [partner, ours]) {
        socket.serializeAttachment(null);
        say(socket, message);
        hangUp(socket, 'matched');
      }
    } else {
      say(ours, { type: 'waiting' });
    }

    return answerWith(theirs);
  }

  /** Phones say "ping" every 10 seconds. One that has been silent is gone, so it is let go. */
  isThere(socket) {
    const SILENT = 25e3;
    const since = socket.deserializeAttachment()?.since;
    if (!since) {
      return false; // has an opponent already
    }

    const lastPing = this.ctx.getWebSocketAutoResponseTimestamp(socket)?.getTime() ?? 0;
    if (Date.now() - Math.max(since, lastPing) < SILENT) {
      return true;
    }

    hangUp(socket, 'silent');
    return false;
  }

  webSocketMessage() {}

  webSocketClose(socket) {
    hangUp(socket, '');
  }
}

/**
 * The room of one pair. "phase" goes from 'waiting' (for the second player) to 'loading' (both
 * build the town), 'driving' and 'over', and from there to 'loading' again if both want to.
 */
export class MatchRoom extends DurableObject {
  constructor(state, env) {
    super(state, env);
    state.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    // What can be forgotten when the room is put to sleep:
    this.heardAt = [Date.now(), Date.now()]; // when each phone last said something
    this.places = [null, null]; // where the cars are
    this.counts = [
      { second: 0, messages: 0 },
      { second: 0, messages: 0 },
    ];
    state.blockConcurrencyWhile(async () => {
      this.room = (await state.storage.get('room')) ?? { phase: 'waiting', seats: [] };
    });
  }

  async save() {
    await this.ctx.storage.put('room', this.room);
  }

  socketOf(seat) {
    return this.ctx.getWebSockets(`seat ${seat}`).find((socket) => socket.readyState === 1);
  }

  tell(seat, message) {
    const socket = this.socketOf(seat);
    if (socket) {
      say(socket, message);
    }
  }

  tellBoth(message) {
    this.tell(0, message);
    this.tell(1, message);
  }

  async fetch(request) {
    const { ours, theirs } = openSocket();
    const player = new URL(request.url).searchParams.get('player');
    const { room } = this;
    let seat = room.seats.findIndex(({ id }) => id === player);
    if (seat < 0 && room.seats.length < 2 && room.phase === 'waiting') {
      seat = room.seats.push({ id: player }) - 1;
    }

    if (seat < 0) {
      ours.accept();
      say(ours, { type: 'full' });
      hangUp(ours, 'full');
      return answerWith(theirs);
    }

    const before = this.ctx.getWebSockets(`seat ${seat}`);
    this.ctx.acceptWebSocket(ours, [`seat ${seat}`]);
    ours.serializeAttachment({ seat });
    before.forEach((socket) => hangUp(socket, 'replaced')); // the same phone, back again
    this.heardAt[seat] = Date.now();
    room.seats[seat].goneAt = null;
    await this.welcome(seat);
    return answerWith(theirs);
  }

  /** Tells a phone that has just come in, or come back, how things stand. */
  async welcome(seat) {
    const { room } = this;
    if (room.phase === 'waiting' && this.socketOf(0) && this.socketOf(1)) {
      await this.startLoading();
      return;
    }

    const { conditions, phase, result, startsAt } = room;
    if (phase === 'waiting') {
      this.tell(seat, { type: 'waiting' });
    } else if (phase === 'over') {
      this.tell(seat, result);
    } else {
      this.tell(seat, { type: 'match', seat, ...conditions });
      if (phase === 'driving') {
        this.tell(seat, { type: 'go', startsAt });
      }
    }

    await this.save();
    await this.setAlarm();
  }

  /** The same town for both: "seed" is for its dice, "seat" says on which side of the road. */
  async startLoading() {
    const { room } = this;
    const now = Date.now();
    Object.assign(room, { phase: 'loading', since: now, firstAt: null });
    room.seats = room.seats.map(({ id }) => ({ id }));
    this.heardAt = [now, now];
    this.places = [null, null];
    room.conditions = {
      seed: 1 + throwDie(2147483645),
      green: GREEN_AFTER,
      weather: anyOf(WEATHER),
      time: anyOf(LIGHT),
    };
    room.seats.forEach((_, seat) => this.tell(seat, { type: 'match', seat, ...room.conditions }));
    await this.save();
    await this.setAlarm();
  }

  /** Both towns stand: the round begins at the same moment on both phones. */
  async go() {
    const { room } = this;
    Object.assign(room, { phase: 'driving', startsAt: Date.now() + HEAD_START });
    this.heardAt = [room.startsAt, room.startsAt];
    this.tellBoth({ type: 'go', startsAt: room.startsAt });
    await this.save();
    await this.setAlarm();
  }

  async webSocketMessage(socket, text) {
    const { seat } = socket.deserializeAttachment();
    if (typeof text !== 'string' || text.length > LONGEST_MESSAGE || this.isFlood(seat)) {
      hangUp(socket, 'nonsense');
      return;
    }

    this.heardAt[seat] = Date.now();
    let message;
    try {
      message = JSON.parse(text);
    } catch {
      return;
    }

    if (Array.isArray(message)) {
      await this.passOn(seat, message, text);
      return;
    }

    switch (message?.type) {
      case 'clock': // to set their clocks by ours
        say(socket, { type: 'clock', sent: Number(message.sent), now: Date.now() });
        break;
      case 'ready':
        await this.ready(seat);
        break;
      case 'town': // see js/traffic/same-town.js; the other phone checks what is in it
        if (this.room.phase === 'driving') {
          this.tell(1 - seat, text);
        }

        break;
      case 'parked':
        await this.parked(seat, message.time);
        break;
      case 'again':
        await this.again(seat);
        break;
      case 'leave':
        await this.leave(seat);
        break;
    }
  }

  isFlood(seat) {
    const count = this.counts[seat];
    const second = Math.floor(Date.now() / 1000);
    if (count.second !== second) {
      Object.assign(count, { second, messages: 0 });
    }

    return ++count.messages > MOST_MESSAGES;
  }

  /** Where a car is, for the other phone. The second and third number are its place. */
  async passOn(seat, message, text) {
    if (this.room.phase !== 'driving' || !message.every(Number.isFinite)) {
      return;
    }

    this.places[seat] = { x: message[1], z: message[2] };
    this.tell(1 - seat, text);
    if (Date.now() - this.heardAt[1 - seat] > DROPPED_AFTER) {
      await this.finish(seat, 'dropped');
    }
  }

  async ready(seat) {
    const { room } = this;
    if (room.phase !== 'loading') {
      return;
    }

    room.seats[seat].isReady = true;
    await this.save();
    if (room.seats.every(({ isReady }) => isReady)) {
      await this.go();
    }
  }

  /** The time counts from green, on the clock of the phone, which has to fit ours. */
  async parked(seat, claimed) {
    const { room } = this;
    if (room.phase === 'over' || room.seats[seat]?.time) {
      return; // said twice, or too late
    }

    const green = room.startsAt + GREEN_AFTER * 1000;
    const elapsed = (Date.now() - green) / 1000;
    const place = this.places[seat];
    const isPlausible =
      room.phase === 'driving' &&
      Number.isFinite(claimed) &&
      elapsed >= FASTEST &&
      place &&
      Math.hypot(place.x - BAY.x, place.z - BAY.z) < NEAR_BAY;
    if (!isPlausible) {
      this.tell(seat, { type: 'refused' });
      return;
    }

    const time = Math.min(elapsed, Math.max(claimed, elapsed - SLACK));
    room.seats[seat].time = Math.round(time * 100) / 100;
    if (room.seats[1 - seat].time) {
      await this.compareTimes();
      return;
    }

    room.firstAt = Date.now(); // the other one may have been quicker, on a slower line
    await this.save();
    await this.setAlarm();
  }

  async compareTimes() {
    const [first = Infinity, second = Infinity] = this.room.seats.map(({ time }) => time);
    await this.finish(first === second ? null : first < second ? 0 : 1, 'parked');
  }

  /**
   * "winner" is a seat, or null for a draw. "why" is 'parked', 'dropped' (the other one lost the
   * connection), 'left' or 'time'.
   */
  async finish(winner, why) {
    const { room } = this;
    if (room.phase !== 'driving') {
      return;
    }

    const times = room.seats.map(({ time }) => time ?? null);
    const result = { type: 'over', winner, why, times };
    Object.assign(room, { phase: 'over', since: Date.now(), result });
    this.tellBoth(result);
    await this.save();
    await this.setAlarm();
  }

  async again(seat) {
    const { room } = this;
    if (room.phase !== 'over') {
      return;
    }

    room.seats[seat].wantsMore = true;
    if (!this.socketOf(1 - seat)) {
      this.tell(seat, { type: 'left' });
    } else if (room.seats[1 - seat].wantsMore) {
      await this.startLoading();
    } else {
      this.tell(1 - seat, { type: 'again' });
      await this.save();
    }
  }

  async leave(seat) {
    const { room } = this;
    if (room.phase === 'driving') {
      await this.finish(1 - seat, 'left');
    }

    if (room.seats.length === 2) {
      this.tell(1 - seat, { type: 'left' });
    }

    await this.close();
  }

  async webSocketClose(socket) {
    hangUp(socket, '');
    const { seat } = socket.deserializeAttachment() ?? {};
    const { room } = this;
    if (!room.seats[seat] || this.socketOf(seat)) {
      return; // the room is closed, or they are back already
    }

    room.seats[seat].goneAt = Date.now();
    await this.save();
    await this.setAlarm();
  }

  async webSocketError(socket) {
    await this.webSocketClose(socket);
  }

  /** Everything that can become due, as [time, what to do]. */
  deadlines() {
    const { room } = this;
    const { firstAt, phase, seats, since, startsAt } = room;
    const list = [];
    if (phase === 'waiting' || phase === 'over') {
      const lastSeen = Math.max(since ?? 0, ...seats.map(({ goneAt }) => goneAt ?? 0));
      if (!this.socketOf(0) && !this.socketOf(1)) {
        list.push([lastSeen + EMPTY_AFTER, () => this.close()]);
      }

      if (phase === 'over') {
        seats.forEach(({ goneAt }, seat) => {
          if (goneAt) {
            list.push([goneAt + DROPPED_AFTER, () => this.leave(seat)]);
          }
        });
      }

      return list;
    }

    if (phase === 'loading') {
      const giveUp = async () => {
        this.tellBoth({ type: 'left' });
        await this.close();
      };

      list.push([since + LOADING_LIMIT, giveUp]);
      seats.forEach(({ goneAt }) => goneAt && list.push([goneAt + DROPPED_AFTER, giveUp]));
      return list;
    }

    if (firstAt) {
      list.push([firstAt + LAST_WORD, () => this.compareTimes()]);
    }

    list.push([startsAt + (GREEN_AFTER + LIMIT) * 1000, () => this.finish(null, 'time')]);
    seats.forEach(({ goneAt }, seat) => {
      if (goneAt) {
        list.push([goneAt + DROPPED_AFTER, () => this.finish(1 - seat, 'dropped')]);
      }
    });
    return list;
  }

  async setAlarm() {
    const times = this.deadlines().map(([time]) => time);
    if (times.length) {
      await this.ctx.storage.setAlarm(Math.min(...times));
    } else {
      await this.ctx.storage.deleteAlarm();
    }
  }

  async alarm() {
    const [next] = this.deadlines().sort(([a], [b]) => a - b);
    if (next && next[0] <= Date.now() + 5) {
      await next[1]();
    } else {
      await this.setAlarm();
    }
  }

  /** Forgets everything, so that nothing is left of a match. */
  async close() {
    this.room = { phase: 'closed', seats: [] };
    this.ctx.getWebSockets().forEach((socket) => hangUp(socket, 'closed'));
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const refuse = (status, text) => new Response(text, { status });
    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
      return refuse(426, 'This is for the parking game.');
    }

    if (!env.ORIGINS.split(',').includes(request.headers.get('Origin'))) {
      return refuse(403, 'origin');
    }

    const { success } = await env.LIMIT.limit({
      key: `match ${request.headers.get('CF-Connecting-IP')}`,
    }); // the address is counted for a minute and not stored
    if (!success) {
      return refuse(429, 'slow');
    }

    if (url.searchParams.get('protocol') !== PROTOCOL) {
      const { ours, theirs } = openSocket();
      ours.accept();
      say(ours, { type: 'old' });
      hangUp(ours, 'old');
      return answerWith(theirs);
    }

    if (url.pathname === '/wait') {
      return env.WAITING.getByName('everybody').fetch(request);
    }

    const code = url.searchParams.get('code') ?? '';
    const player = url.searchParams.get('player') ?? '';
    if (url.pathname === '/room' && CODE.test(code) && PLAYER.test(player)) {
      return env.ROOMS.getByName(code).fetch(request);
    }

    return refuse(404, 'page');
  },
};
