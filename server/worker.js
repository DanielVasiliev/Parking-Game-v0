// The score service: a Cloudflare Worker with a D1 database (schema.sql).
//   POST /start  { board, player }                -> { ticket }       when a drive begins
//   POST /score  { ticket, name, parts, time, ... } -> { rank, best, top } when a player posts a result
//   GET  /top?board=home-1                        -> { top }
//   GET  /replay?id=...                           -> { data, car, weather, light } a drive from the top 10
// Secrets: TICKET_KEY signs tickets, TURNSTILE_SECRET checks the human check. Neither belongs in the repository.

// A board is one version of one route. When a route or its scoring changes, add a new board
// (home-2) and point js/game/score-service.js at it, so old scores are not compared with new ones. par
// repeats js/town/city.js. limit: the most seconds a run may take. The game itself stops at 300 since
// version 158; copies from before that go on to 600. fastest: quicker than anybody could drive it, in seconds from green.
// cars: the ones this route is driven with. bonusUntil: the last second in which a car can be parked
// before the parking officer comes; routes without it have no bonus.
const BOARDS = {
  // to the church square, up to version 54
  'home-1': { par: 60, limit: 600, fastest: 32, cars: ['city65', 'saloon66'] },
  // the saloon only in copies older than the van
  'home-2': {
    par: 60,
    limit: 600,
    fastest: 32,
    cars: ['city65', 'saloon66'],
    bonusUntil: 45,
  },
  'delivery-1': { par: 60, limit: 600, fastest: 30, cars: ['van65'] }, // the van, up to version 65
  'delivery-2': { par: 60, limit: 600, fastest: 30, cars: ['truck64'] },
};
const WEATHER = ['clear', 'fog', 'rain', 'snow'];
const LIGHT = ['sunrise', 'noon', 'sunset', 'night'];
const MOST = { park: 40, clean: 30, time: 20, smooth: 10 };
const BONUS = 5;
const DEVICES = ['phone', 'tablet', 'computer'];
const LONGEST_REPLAY = 100000; // characters, about 10 minutes; js/game/recording.js knows it too
const LONGEST_BODY = LONGEST_REPLAY + 5000;
const TICKET_LIFE = 60 * 60 * 1000;
const SLACK = 1; // a drive is posted within the hour; clocks may differ by a second
const RUDE =
  /fuck|shit|cunt|nigg|fagg|bitch|whore|rape|nazi|hitler|porn|penis|vagina|cazzo|puttan|хуй|пизд|бляд/;

class Refusal extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
  }
}
const refuse = (status, code) => {
  throw new Refusal(status, code);
};

const text = new TextEncoder();
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
const unhex = (s) => new Uint8Array(s.match(/../g).map((x) => parseInt(x, 16)));
const key = (env) =>
  crypto.subtle.importKey(
    'raw',
    text.encode(env.TICKET_KEY),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  );

// A ticket says when a player's drive began. It is signed, so the claimed time can be held against
// the real clock.
async function sign(env, board, player, now) {
  const body = `${board}|${player}|${now}`;
  return `${body}|${hex(await crypto.subtle.sign('HMAC', await key(env), text.encode(body)))}`;
}

async function unsign(env, ticket) {
  const m =
    typeof ticket === 'string' &&
    ticket.length < 300 &&
    /^([\w-]+)\|([\w-]+)\|(\d+)\|([0-9a-f]{64})$/.exec(ticket);
  if (
    !m ||
    !(await crypto.subtle.verify(
      'HMAC',
      await key(env),
      unhex(m[4]),
      text.encode(`${m[1]}|${m[2]}|${m[3]}`),
    ))
  ) {
    refuse(400, 'ticket');
  }

  return { board: m[1], player: m[2], began: +m[3] };
}

function cleanName(raw) {
  if (typeof raw !== 'string') {
    return null;
  }

  const name = raw.normalize('NFKC').replace(/\s+/g, ' ').trim();
  if (
    [...name].length < 2 ||
    [...name].length > 16 ||
    !/^[\p{L}\p{M}\p{N} ._'-]+$/u.test(name) ||
    !/[\p{L}\p{N}]/u.test(name) ||
    /\p{M}{3}/u.test(name)
  ) {
    return null;
  }

  const plain = name
    .toLowerCase()
    .replace(/0/g, 'o')
    .replace(/[1!]/g, 'i')
    .replace(/3/g, 'e')
    .replace(/4/g, 'a')
    .replace(/5/g, 's')
    .replace(/[^\p{L}]/gu, '');
  return RUDE.test(plain) ? null : name;
}

// The parts have to be ones js/game/score.js can give, and the time points have to follow from the time.
function checkRun(b, board, elapsed) {
  const p = b.parts;
  const t = b.time;
  if (
    !p ||
    Object.keys(MOST).some((k) => !Number.isInteger(p[k]) || p[k] < 0 || p[k] > MOST[k]) ||
    !p.park
  ) {
    refuse(422, 'run');
  }

  if (
    typeof t !== 'number' ||
    !(t >= board.fastest && t <= board.limit + 1) ||
    t > elapsed + SLACK
  ) {
    refuse(422, 'run');
  }

  const points = 20 * Math.min(1, Math.max(0, 1 - (t - board.par) / 30));
  if (Math.abs(points - p.time) > 0.51) {
    refuse(422, 'run');
  }

  // Copies from before the bonus don't send any.
  const bonus = p.bonus ?? 0;
  if (bonus !== 0 && !(bonus === BONUS && t <= board.bonusUntil)) {
    refuse(422, 'run');
  }

  if (!board.cars.includes(b.car) || !WEATHER.includes(b.weather) || !LIGHT.includes(b.light)) {
    refuse(422, 'run');
  }
}

async function human(env, token) {
  if (typeof token !== 'string' || !token || token.length > 2048) {
    refuse(403, 'human');
  }

  let r;
  try {
    const a = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: token }),
      signal: AbortSignal.timeout(8000),
    });
    r = await a.json();
  } catch {
    refuse(503, 'busy');
  }

  if (
    !r.success ||
    r.action !== 'score' ||
    !origins(env).some((o) => new URL(o).hostname === r.hostname)
  ) {
    refuse(403, 'human');
  }
}

const origins = (env) => env.ORIGINS.split(',');
const top = async (env, board) =>
  (
    await env.DB.prepare(
      `SELECT s.name, s.score, s.time, s.device, r.id AS replay, r.mark FROM scores s
      LEFT JOIN replays r ON r.id = s.replay
      WHERE s.board = ? ORDER BY s.score DESC, s.time, s.at LIMIT 10`,
    )
      .bind(board)
      .all()
  ).results;

async function limit(env, request, what) {
  const { success } = await env.LIMIT.limit({
    key: `${what} ${request.headers.get('CF-Connecting-IP')}`,
  }); // the address is counted for a minute and not stored
  if (!success) {
    refuse(429, 'slow');
  }
}

async function body(request) {
  const raw = await request.text();
  if (raw.length > LONGEST_BODY) {
    refuse(413, 'run');
  }

  try {
    const b = JSON.parse(raw);
    if (b && typeof b === 'object') {
      return b;
    }
  } catch {}

  refuse(400, 'run');
}

// A score counts without a replay too, so one that makes no sense is left out and not refused. What
// is in it is checked by the game that plays it (js/game/recording.js).
function cleanReplay(replay) {
  const { data, mark } = replay && typeof replay === 'object' ? replay : {};
  const isGood =
    typeof data === 'string' &&
    data.length > 0 &&
    data.length <= LONGEST_REPLAY &&
    /^[A-Za-z0-9+/]+={0,2}$/.test(data) &&
    typeof mark === 'string' &&
    /^[0-9a-f]{8}$/.test(mark);
  return isGood ? { id: crypto.randomUUID(), data, mark } : { id: null, data: null, mark: null };
}

async function replayOf(env, id) {
  const found = await env.DB.prepare(
    'SELECT r.data, s.car, s.weather, s.light FROM replays r JOIN scores s ON s.board = r.board AND s.replay = r.id WHERE r.id = ?',
  )
    .bind(id)
    .first();
  return found ?? refuse(404, 'replay');
}

// Each nickname a player uses has its own row. Rows from before version 170 have the player's id alone:
// such a row belongs to the nickname it has, so that nickname goes on in it.
async function rowOf(env, board, player, name) {
  const nickname = name.toLowerCase();
  const older = await env.DB.prepare('SELECT name FROM scores WHERE board = ? AND player = ?')
    .bind(board, player)
    .first();
  return older?.name.toLowerCase() === nickname ? player : `${player}|${nickname}`;
}

async function start(request, env) {
  await limit(env, request, 'start');
  const { board, player } = await body(request);
  if (!Object.hasOwn(BOARDS, board)) {
    refuse(404, 'board');
  }

  if (typeof player !== 'string' || !/^[0-9a-f-]{36}$/.test(player)) {
    refuse(400, 'player');
  }

  return { ticket: await sign(env, board, player, Date.now()) };
}

async function post(request, env) {
  await limit(env, request, 'score');
  const b = await body(request);
  const now = Date.now();
  const { board, player, began } = await unsign(env, b.ticket);
  if (!Object.hasOwn(BOARDS, board)) {
    refuse(404, 'board');
  }

  if (now - began > TICKET_LIFE) {
    refuse(400, 'ticket');
  }

  checkRun(b, BOARDS[board], (now - began) / 1000);
  const name = cleanName(b.name);
  if (!name) {
    refuse(422, 'name');
  }

  await human(env, b.human); // last, because each check can be used only once
  const p = b.parts;
  const score = p.park + p.clean + p.time + p.smooth + (p.bonus ?? 0);
  const time = Math.round(b.time * 100) / 100;
  const replay = cleanReplay(b.replay);
  const device = DEVICES.includes(b.device) ? b.device : null;
  const row = await rowOf(env, board, player, name);
  const results = await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO scores (board, player, name, score, park, clean, quick, smooth, time, car, weather, light, at, device, replay) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14,?15)
      ON CONFLICT (board, player) DO UPDATE SET score = excluded.score, park = excluded.park, clean = excluded.clean, quick = excluded.quick, smooth = excluded.smooth, time = excluded.time, car = excluded.car, weather = excluded.weather, light = excluded.light, at = excluded.at, device = excluded.device, replay = excluded.replay
      WHERE excluded.score > scores.score OR (excluded.score = scores.score AND excluded.time < scores.time)`,
    ).bind(
      board,
      row,
      name,
      score,
      p.park,
      p.clean,
      p.time,
      p.smooth,
      time,
      b.car,
      b.weather,
      b.light,
      now,
      device,
      replay.id,
    ),
    // the spelling, as in "anna" and "Anna", is always the latest
    env.DB.prepare('UPDATE scores SET name = ?3 WHERE board = ?1 AND player = ?2').bind(
      board,
      row,
      name,
    ),
    // The replay is kept only if this run became the nickname's best, and only while it is in the top 10.
    env.DB.prepare(
      'INSERT INTO replays (id, board, mark, data) SELECT ?1, ?2, ?3, ?4 WHERE EXISTS (SELECT 1 FROM scores WHERE board = ?2 AND player = ?5 AND replay = ?1)',
    ).bind(replay.id, board, replay.mark, replay.data, row),
    env.DB.prepare(
      `DELETE FROM replays WHERE board = ?1 AND id NOT IN (SELECT replay FROM
      (SELECT replay FROM scores WHERE board = ?1 ORDER BY score DESC, time, at LIMIT 10) WHERE replay IS NOT NULL)`,
    ).bind(board),
    env.DB.prepare(
      `SELECT m.score, m.time, (SELECT COUNT(*) FROM scores s WHERE s.board = m.board AND (s.score > m.score OR (s.score = m.score AND (s.time < m.time OR (s.time = m.time AND s.at < m.at)))))+1 AS rank
      FROM scores m WHERE m.board = ? AND m.player = ?`,
    ).bind(board, row),
  ]);
  const { rank, ...best } = results.at(-1).results[0];
  return { rank, best, top: await top(env, board) };
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin');
    const known = origins(env).includes(origin);
    const url = new URL(request.url);
    const route = `${request.method} ${url.pathname}`;
    const headers = {
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      Vary: 'Origin',
      ...(known && { 'Access-Control-Allow-Origin': origin }),
    };
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: {
          ...headers,
          ...(known && {
            'Access-Control-Allow-Methods': 'GET, POST',
            'Access-Control-Allow-Headers': 'Content-Type',
            'Access-Control-Max-Age': '86400',
          }),
        },
      });
    }

    try {
      if (request.method === 'POST' && !known) {
        refuse(403, 'origin');
      }

      if (route === 'POST /start') {
        return Response.json(await start(request, env), { headers });
      }

      if (route === 'POST /score') {
        return Response.json(await post(request, env), { headers });
      }

      if (route === 'GET /top') {
        const board = url.searchParams.get('board');
        if (!Object.hasOwn(BOARDS, board)) {
          refuse(404, 'board');
        }

        return Response.json({ top: await top(env, board) }, { headers });
      }

      if (route === 'GET /replay') {
        return Response.json(await replayOf(env, url.searchParams.get('id') ?? ''), { headers });
      }

      refuse(404, 'page');
    } catch (e) {
      if (!(e instanceof Refusal)) {
        console.error(e);
      }

      return Response.json(
        { error: e instanceof Refusal ? e.message : 'busy' },
        { status: e.status || 500, headers },
      );
    }
  },
};
