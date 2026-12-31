// Runs the real worker on Cloudflare's local runtime with an empty database. Only the human check
// is played by the test.
import { Miniflare, Response, convertV4MiniflareOptions } from 'miniflare';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHmac, randomUUID } from 'node:crypto';
import * as Score from '../../js/game/score.js';
import { SCENARIOS } from '../../js/town/city.js';

const read = (f) => fs.readFileSync(new URL(f, import.meta.url), 'utf8');
const ORIGIN = 'https://danielvasiliev.github.io';
const KEY = 'test key';
let used = new Set();
let verify = (t) => ({
  success: t.startsWith('ok') && !used.has(t) && !!used.add(t),
  action: 'score',
  hostname: 'danielvasiliev.github.io',
});
const mf = new Miniflare(
  convertV4MiniflareOptions({
    modules: true,
    script: read('../worker.js'),
    compatibilityDate: '2026-12-01',
    d1Databases: ['DB'],
    bindings: { ORIGINS: ORIGIN, TICKET_KEY: KEY, TURNSTILE_SECRET: 'x' },
    ratelimits: { LIMIT: { namespace_id: '1001', simple: { limit: 20, period: 60 } } },
    outboundService: async (r) => {
      assert.equal(r.url, 'https://challenges.cloudflare.com/turnstile/v0/siteverify');
      return Response.json(verify(new URLSearchParams(await r.text()).get('response')));
    },
  }),
);
const db = await mf.getD1Database('DB');
for (const s of read('../schema.sql').replace(/--.*$/gm, '').split(';')) {
  if (s.trim()) {
    await db.prepare(s).run();
  }
}

let ip = 0;
let tokens = 0;
const call = async (path, body, { origin = ORIGIN, from = `10.0.0.${++ip}` } = {}) => {
  const r = await mf.dispatchFetch('https://scores.test' + path, {
    method: body ? 'POST' : 'GET',
    headers: { Origin: origin, 'CF-Connecting-IP': from },
    body: body && (typeof body === 'string' ? body : JSON.stringify(body)),
  });
  return { status: r.status, headers: r.headers, ...(await r.json()) };
};

const ticket = (player, ago = 90, board = 'home-1', key = KEY) => {
  const b = `${board}|${player}|${Date.now() - ago * 1000}`;
  return `${b}|${createHmac('sha256', key).update(b).digest('hex')}`;
};

const run = (player, extra = {}) => ({
  ticket: ticket(player),
  name: 'Anna',
  parts: { park: 38, clean: 30, time: 20, smooth: 9 },
  time: 58.4,
  car: 'city65',
  weather: 'clear',
  light: 'sunset',
  human: `ok${++tokens}`,
  ...extra,
});
const refused = async (what, body, status, code, o) => {
  const r = await call('/score', body, o);
  assert.deepEqual([r.status, r.error], [status, code], what);
};

const A = randomUUID();
const B = randomUUID();
try {
  // a ticket from the service itself, and the order of the list
  const s = await call('/start', { board: 'home-1', player: A });
  assert.equal(s.status, 200);
  assert.equal(s.headers.get('access-control-allow-origin'), ORIGIN);
  await refused('faster than the real clock', run(A, { ticket: s.ticket }), 422, 'run');
  let r = await call('/score', run(A));
  assert.deepEqual([r.status, r.rank, r.best], [200, 1, { score: 97, time: 58.4 }]);
  r = await call('/score', run(B, { name: '  Bjørn  O. ', time: 57 }));
  assert.equal(r.rank, 1);
  assert.deepEqual(
    r.top.map((x) => x.name),
    ['Bjørn O.', 'Anna'],
  );
  assert.ok(!JSON.stringify(r.top).includes(B), 'player ids stay private');
  // a worse run keeps the best score, a better one replaces it
  r = await call(
    '/score',
    run(A, { name: 'ANNA', parts: { park: 20, clean: 10, time: 20, smooth: 5 } }),
  );
  assert.deepEqual([r.best.score, r.rank, r.top[1].name, r.top.length], [97, 2, 'ANNA', 2]);
  r = await call('/score', run(A, { parts: { park: 40, clean: 30, time: 20, smooth: 10 } }));
  assert.deepEqual([r.best.score, r.rank], [100, 1]);
  // another nickname on the same device gets a line of its own, with its own best run
  r = await call('/score', run(A, { name: 'Steering', time: 59 }));
  assert.deepEqual([r.best, r.rank, r.top.length], [{ score: 97, time: 59 }, 3, 3]);
  assert.deepEqual(
    r.top.map((x) => x.name),
    ['Anna', 'Bjørn O.', 'Steering'],
  );
  r = await call('/score', run(A, { name: 'STEERING', time: 58 }));
  assert.deepEqual(
    [r.best.time, r.top.length, r.top[2].name],
    [58, 3, 'STEERING'],
    'same nickname',
  );
  assert.ok(!JSON.stringify(r).includes(A), 'player ids stay private');
  // a row from before version 170, which has the player's id alone
  const old = randomUUID();
  await db
    .prepare(
      `INSERT INTO scores (board, player, name, score, park, clean, quick, smooth, time, car, weather, light, at, replay)
      VALUES ('delivery-1', ?, 'Danny', 82, 23, 30, 20, 9, 50, 'van65', 'clear', 'noon', 1, 'old')`,
    )
    .bind(old)
    .run();
  await db.prepare("INSERT INTO replays VALUES ('old', 'delivery-1', '0123abcd', 'QUJD')").run();
  const rounds = (name, time) =>
    call('/score', run(old, { ticket: ticket(old, 90, 'delivery-1'), car: 'van65', name, time }));
  r = await rounds('Other', 55);
  assert.deepEqual(
    r.top.map((x) => [x.name, x.score, x.replay]),
    [
      ['Other', 97, null],
      ['Danny', 82, 'old'],
    ],
    'the old row stays as it was',
  );
  r = await rounds('danny', 54);
  assert.deepEqual(
    r.top.map((x) => [x.name, x.score, x.time]),
    [
      ['danny', 97, 54],
      ['Other', 97, 55],
    ],
    'its own nickname goes on in it',
  );
  // things that must be turned away
  await refused('another key', run(A, { ticket: ticket(A, 90, 'home-1', 'guess') }), 400, 'ticket');
  await refused('changed ticket', run(A, { ticket: ticket(A).replace(A, B) }), 400, 'ticket');
  await refused('old ticket', run(A, { ticket: ticket(A, 3700) }), 400, 'ticket');
  await refused('no ticket', run(A, { ticket: null }), 400, 'ticket');
  await refused('unknown board', run(A, { ticket: ticket(A, 90, 'constructor') }), 404, 'board');
  await refused('impossible time', run(A, { time: 5 }), 422, 'run');
  await refused('time points that do not fit', run(A, { time: 80 }), 422, 'run');
  for (const parts of [
    { park: 41, clean: 30, time: 20, smooth: 9 },
    { park: 0, clean: 30, time: 20, smooth: 9 },
    { park: 30.5, clean: 30, time: 20, smooth: 9 },
    { park: 30, clean: 30, time: 20 },
    null,
  ]) {
    await refused('parts', run(A, { parts }), 422, 'run');
  }

  for (const car of ['tank', 'ev23']) {
    await refused(`car ${car}`, run(A, { car }), 422, 'run');
  }

  for (const name of ['', 'x', 'a'.repeat(17), '<b>hi</b>', 'a\u202Eb', '...', 'sh1t', null]) {
    await refused(`name ${name}`, run(A, { name }), 422, 'name');
  }

  await refused('no human check', run(A, { human: '' }), 403, 'human');
  await refused('failed human check', run(A, { human: 'bad' }), 403, 'human');
  await refused('human check used twice', run(A, { human: 'ok2' }), 403, 'human');
  const good = verify;
  verify = () => ({ success: true, action: 'score', hostname: 'elsewhere.example' });
  await refused('human check from another site', run(A), 403, 'human');
  verify = good;
  await refused('another website', run(A), 403, 'origin', { origin: 'https://elsewhere.example' });
  await refused('not JSON', '{', 400, 'run');
  await refused('too long', '"' + 'x'.repeat(200000), 413, 'run');
  // each version of the route has its own list
  r = await call('/score', run(A, { ticket: ticket(A, 90, 'home-2'), name: 'Fresh' }));
  assert.deepEqual([r.status, r.rank, r.top.length], [200, 1, 1]);
  assert.ok(!(await call('/top?board=home-1')).top.some((x) => x.name === 'Fresh'));
  // a replay and the device come with the score, and the replay goes when a better run takes its place
  const C = randomUUID();
  const watched = (mark, data = 'QUJD') => ({
    ticket: ticket(C, 90, 'home-2'),
    replay: { mark, data },
  });
  const mineOf = (answer) => answer.top.find((x) => x.name === 'Anna');
  r = await call('/score', run(C, { ...watched('0123abcd'), device: 'phone', weather: 'rain' }));
  const first = mineOf(r);
  assert.deepEqual([first.device, first.mark], ['phone', '0123abcd']);
  let shown = await call(`/replay?id=${first.replay}`);
  assert.deepEqual(
    [shown.data, shown.car, shown.weather, shown.light],
    ['QUJD', 'city65', 'rain', 'sunset'],
  );
  assert.equal(r.top.find((x) => x.name === 'Fresh').replay, null, 'older scores have no replay');
  const worse = { park: 20, clean: 10, time: 20, smooth: 5 };
  r = await call('/score', run(C, { ...watched('ffffffff'), parts: worse, device: 'computer' }));
  assert.deepEqual([mineOf(r).replay, mineOf(r).device], [first.replay, 'phone'], 'a worse run');
  const perfect = { park: 40, clean: 30, time: 20, smooth: 10 };
  r = await call(
    '/score',
    run(C, { ...watched('abcd0123', 'REVG'), parts: perfect, device: 'toaster' }),
  );
  assert.deepEqual([mineOf(r).mark, mineOf(r).device], ['abcd0123', null]);
  assert.equal((await call(`/replay?id=${first.replay}`)).status, 404, 'the old one is gone');
  assert.equal((await call(`/replay?id=${mineOf(r).replay}`)).data, 'REVG');
  assert.equal((await call('/replay')).status, 404);
  for (const replay of [
    'x',
    { mark: '0123abcd', data: '<b>' },
    { mark: 'x', data: 'QUJD' },
    { data: 'A'.repeat(100001), mark: '0123abcd' },
  ]) {
    const player = randomUUID();
    r = await call(
      '/score',
      run(player, { ticket: ticket(player, 90, 'home-2'), name: 'Bad', time: 40, replay }),
    );
    assert.deepEqual(
      [r.status, r.top.find((x) => x.name === 'Bad').replay],
      [200, null],
      'a bad replay is left out',
    );
  }

  // the list stops at ten
  for (let i = 0; i < 12; i++) {
    await call(
      '/score',
      run(randomUUID(), {
        name: `P${i}x`,
        parts: { park: 10 + i, clean: 30, time: 20, smooth: 9 },
      }),
    );
  }

  r = await call('/top?board=home-1');
  assert.equal(r.top.length, 10);
  // whoever drops out of the ten loses the replay
  const low = randomUUID();
  const lowest = { park: 1, clean: 0, time: 20, smooth: 0 };
  await call('/score', run(low, { parts: lowest, replay: { mark: '0123abcd', data: 'QUJD' } }));
  assert.equal(
    (await db.prepare("SELECT COUNT(*) AS n FROM replays WHERE board = 'home-1'").first()).n,
    0,
  );
  assert.ok(r.top.every((x, i) => !i || x.score <= r.top[i - 1].score));
  assert.equal((await call('/top?board=nope')).status, 404);
  // one address cannot flood it
  let last;
  for (let i = 0; i < 25; i++) {
    last = await call('/start', { board: 'home-1', player: A }, { from: '10.9.9.9' });
  }

  assert.equal(last.status, 429);
  // the service accepts what the game can give: every scenario, on the board js/game/score-service.js
  // names, with each of its cars
  const boards = Object.fromEntries(
    [
      .../boards: \{([^}]*)\}/
        .exec(read('../../js/game/score-service.js'))[1]
        .matchAll(/(\w+): '([\w-]+)'/g),
    ].map((m) => [m[1], m[2]]),
  );
  for (const sc of SCENARIOS) {
    const board = boards[sc.id];
    const at = { x: sc.bay.x, z: sc.bay.z };
    const car = {
      heading: sc.bay.heading,
      corners: () => [
        [at.x, at.z],
        [at.x, at.z],
        [at.x, at.z],
        [at.x, at.z],
      ],
    };
    assert.ok(board, `a board for ${sc.id}`);
    for (const id of sc.cars) {
      for (const time of [
        sc.par * 0.75,
        sc.par + 0.1,
        sc.par + 7.77,
        sc.par + 14.25,
        sc.par + 29.9,
        sc.par + 50,
        sc.limit - 1,
      ]) {
        const g = Score.score(
          {
            finished: true,
            hits: [],
            rough: 0,
            walkTime: 0,
            struck: 0,
            time,
            isBeforeOfficer: true,
          },
          car,
          sc,
        );
        const q = await call(
          '/score',
          run(randomUUID(), {
            parts: g.parts,
            time,
            car: id,
            ticket: ticket(A, sc.limit + 100, board),
          }),
        );
        assert.equal(q.status, 200, `the game's own result on ${board} with ${id} at ${time} s`);
      }
    }
  }

  // the bonus for parking before the officer comes: on top of the score, only at home and in time
  const early = (board, time, bonus) =>
    run(randomUUID(), {
      ticket: ticket(randomUUID(), 90, board),
      car: board === 'home-2' ? 'city65' : 'truck64',
      parts: { park: 40, clean: 30, time: 20, smooth: 10, bonus },
      time,
    });
  r = await call('/score', early('home-2', 34, 5));
  assert.deepEqual([r.status, r.best], [200, { score: 105, time: 34 }]);
  r = await call('/score', early('home-2', 45, 5));
  assert.equal(r.status, 200);
  await refused('a bonus too late', early('home-2', 45.1, 5), 422, 'run');
  await refused('a bonus of another size', early('home-2', 34, 6), 422, 'run');
  await refused('a bonus as text', early('home-2', 34, '5'), 422, 'run');
  await refused('a bonus where no officer comes', early('delivery-2', 34, 5), 422, 'run');

  console.log('Score service: all checks passed');
} finally {
  await mf.dispose();
}
