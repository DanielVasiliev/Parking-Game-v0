// Runs the real match service on Cloudflare's local runtime and plays rounds in it with two
// pretended phones. "node test/match.js [file]" tests another build of it.
import { Miniflare, convertV4MiniflareOptions } from 'miniflare';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import { SCENARIOS } from '../../js/town/city.js';

const ORIGIN = 'https://danielvasiliev.github.io';
const FASTEST = 25;
const source = fs.readFileSync(process.argv[2] ?? new URL('../match.js', import.meta.url), 'utf8');
// Waiting for real would take minutes, so the test makes the limits shorter.
const shorten = (code, name, value) => {
  const shorter = code.replace(new RegExp(`(\\b${name}\\s?=\\s?)[^;,]+`), `$1${value}`);
  assert.notEqual(shorter, code, `${name} is in the code`);
  return shorter;
};

const limits = { FASTEST: 1, GREEN_AFTER: 0.2, HEAD_START: 100, DROPPED_AFTER: 1500 };
const isBuilt = Boolean(process.argv[2]);
const script = isBuilt
  ? source
  : Object.entries(limits).reduce((code, [name, value]) => shorten(code, name, value), source);

const mf = new Miniflare(
  convertV4MiniflareOptions({
    modules: true,
    script,
    compatibilityDate: '2026-12-01',
    bindings: { ORIGINS: ORIGIN },
    durableObjects: {
      WAITING: { className: 'WaitingRoom', useSQLite: true },
      ROOMS: { className: 'MatchRoom', useSQLite: true },
    },
    ratelimits: { LIMIT: { namespace_id: '1002', simple: { limit: 30, period: 60 } } },
  }),
);

let address = 0;

/** A connection: "next(type)" waits for a message of that type and skips others before it. */
async function connect(path, { origin = ORIGIN, protocol = 2 } = {}) {
  const url = new URL(path, 'http://match.test');
  url.searchParams.set('protocol', protocol);
  const response = await mf.dispatchFetch(url, {
    headers: { Upgrade: 'websocket', Origin: origin, 'CF-Connecting-IP': `10.0.0.${++address}` },
  });
  const { webSocket: socket, status } = response;
  if (!socket) {
    return { status };
  }

  const inbox = [];
  let wake = () => {};
  socket.accept();
  socket.addEventListener('message', ({ data }) => {
    inbox.push(data === 'pong' ? { type: 'pong' } : JSON.parse(data));
    wake();
  });
  const next = async (type) => {
    const end = Date.now() + 6000;
    for (;;) {
      while (inbox.length) {
        const message = inbox.shift();
        if (message.type === type || (type === 'place' && Array.isArray(message))) {
          return message;
        }
      }

      assert(Date.now() < end, `no "${type}" came`);
      await new Promise((resolve) => {
        wake = resolve;
        setTimeout(resolve, 200);
      });
    }
  };

  const say = (message) =>
    socket.send(typeof message === 'string' ? message : JSON.stringify(message));
  return { status, say, next, inbox, close: () => socket.close(1000) };
}

const sleep = (time) => new Promise((resolve) => setTimeout(resolve, time));
const { bay } = SCENARIOS[0];
const inBay = [1, bay.x, bay.z, 0, 0, 0, 0, 0, 0, 1, 0, 0];
let codes = 0;
const newCode = () => `test${String(++codes).padStart(4, '0')}`;
const enter = (code, player) => connect(`/room?code=${code}&player=${player}`);

/** Two phones in a room, both ready: the round is about to begin. */
async function startRound() {
  const code = newCode();
  const players = [randomUUID(), randomUUID()];
  const a = await enter(code, players[0]);
  await a.next('waiting');
  const b = await enter(code, players[1]);
  const conditions = [await a.next('match'), await b.next('match')];
  a.say({ type: 'ready' });
  b.say({ type: 'ready' });
  const starts = [await a.next('go'), await b.next('go')];
  return { a, b, code, players, conditions, starts };
}

try {
  // who is let in
  assert.equal((await connect('/wait', { origin: 'https://example.com' })).status, 403);
  assert.equal((await connect('/room?code=UPPER&player=x')).status, 404);
  assert.equal((await mf.dispatchFetch('http://match.test/wait')).status, 426);
  await (await connect('/wait', { protocol: 1 })).next('old');
  console.log('ok   strangers, bad codes and old copies of the game are turned away');

  // the waiting room
  const first = await connect('/wait');
  await first.next('waiting');
  first.say('ping');
  await first.next('pong');
  const second = await connect('/wait');
  const { code } = await first.next('matched');
  assert.equal((await second.next('matched')).code, code);
  const third = await connect('/wait');
  await third.next('waiting');
  third.close();
  await sleep(100);
  const fourth = await connect('/wait');
  await fourth.next('waiting');
  fourth.close();
  console.log('ok   two who wait are paired, whoever has gone is not');

  // a round
  const round = await startRound();
  const [one, two] = round.conditions;
  assert.deepEqual({ ...one, seat: 0 }, { ...two, seat: 0 });
  assert.deepEqual([one.seat, two.seat], [0, 1]);
  assert.equal(round.starts[0].startsAt, round.starts[1].startsAt);
  await (await enter(round.code, randomUUID())).next('full');
  round.a.say({ type: 'clock', sent: 5 });
  const clock = await round.a.next('clock');
  assert(clock.sent === 5 && Math.abs(clock.now - Date.now()) < 1000);
  console.log('ok   both get the same town and the same start, a third one is refused');

  round.a.say([1, 2, 3, 0, 0, 0, 0, 0, 0, 1, 0, 0]);
  assert.equal((await round.b.next('place'))[2], 3);
  round.a.say('[1,"x"]');
  round.b.say({ type: 'town', tick: 7, people: Array(300).fill([1, 2.5, 3.5, 0, 12]) });
  const town = await round.a.next('town');
  assert(town.tick === 7 && town.people.length === 300);
  round.a.say({ type: 'parked', time: 1.5 });
  await round.a.next('refused');
  if (!isBuilt) {
    await sleep(1400);
    round.a.say({ type: 'parked', time: 1 });
    await round.a.next('refused');
    console.log(
      'ok   places and news of the town are passed on; parking too early or far from the bay is refused',
    );

    round.a.say(inBay);
    round.b.say(inBay);
    await sleep(500); // so that the times below are possible
    round.a.say({ type: 'parked', time: 1.4 });
    await sleep(150);
    round.b.say({ type: 'parked', time: 1.35 });
    const over = await round.a.next('over');
    assert.deepEqual([over.winner, over.why, over.times], [1, 'parked', [1.4, 1.35]]);
    assert.deepEqual(await round.b.next('over'), over);
    console.log('ok   the shorter time wins, even if the message comes second');

    round.a.say({ type: 'again' });
    await round.b.next('again');
    round.b.say({ type: 'again' });
    const again = await round.a.next('match');
    assert.notEqual(again.seed, one.seed);
    round.b.say({ type: 'leave' });
    await round.a.next('left');
    console.log('ok   they can play again, and are told when the other one leaves');

    // alone at the finish
    const { a, b } = await startRound();
    b.say(inBay);
    await sleep(1400);
    b.say(inBay);
    b.say({ type: 'parked', time: 0.01 });
    const alone = await a.next('over');
    assert.equal(alone.winner, 1);
    assert(alone.times[0] === null);
    console.log('ok   whoever parks first wins');

    // connections that break
    const broken = await startRound();
    broken.a.close();
    await sleep(500);
    const back = await enter(broken.code, broken.players[0]);
    await back.next('match');
    assert.equal((await back.next('go')).startsAt, broken.starts[0].startsAt);
    broken.b.close();
    const dropped = await back.next('over');
    assert.deepEqual([dropped.winner, dropped.why], [0, 'dropped']);
    console.log('ok   a phone can come back; if it does not, the other one wins');

    const silent = await startRound();
    const talk = setInterval(() => silent.a.say(inBay), 100);
    const quiet = await silent.a.next('over');
    clearInterval(talk);
    assert.deepEqual([quiet.winner, quiet.why], [0, 'dropped']);
    const quitter = await startRound();
    quitter.a.say({ type: 'leave' });
    const left = await quitter.b.next('over');
    assert.deepEqual([left.winner, left.why], [1, 'left']);
    console.log('ok   so it does when a phone falls silent or its player leaves');

    // an invitation, while the one who sent it is in another app
    const invited = newCode();
    const host = randomUUID();
    const hosting = await enter(invited, host);
    await hosting.next('waiting');
    hosting.close();
    await sleep(100);
    const guest = await enter(invited, randomUUID());
    await guest.next('waiting');
    const returned = await enter(invited, host);
    await returned.next('match');
    await guest.next('match');
    console.log('ok   an invitation waits for whoever sent it');
  }

  const numbers = Object.fromEntries(
    [...source.matchAll(/const (FASTEST|BAY) = ([^;]+);/g)].map(([, name, value]) => [name, value]),
  );
  if (!isBuilt) {
    assert.equal(numbers.BAY, `{ x: ${bay.x}, z: ${bay.z} }`, 'the service knows the bay');
    assert.equal(Number(numbers.FASTEST), FASTEST);
  }

  console.log('all passed');
} finally {
  await mf.dispose();
}
