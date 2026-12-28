// The shared top 10: asks for a nickname after a drive and talks to the score service in server/.
(function () {
  'use strict';
  // Public addresses, not secrets. With "url" empty the game runs without a leaderboard and shows
  // nothing of it. The service answers only to "site", so other copies of the game hide the
  // leaderboard too. "board" is this version of the route. Change it here and in server/worker.js
  // when the route or the scoring changes.
  const SERVICE = {
    site: 'danielvasiliev.github.io',
    url: 'https://parking-scores.parking-game-v0.workers.dev',
    sitekey: '0x4AAAAAAHEIVdYJOtSJ1Bci',
    boards: { home: 'home-2', delivery: 'delivery-2' },
    ...window.SCORE_SERVICE,
  };
  const SAY = {
    name: 'Use 2 to 16 letters or numbers for the nickname, and keep it friendly.',
    human: 'The check that you are a person did not go through. Try again.',
    ticket: 'This drive is too old to post. Drive again and post right after.',
    run: 'This result was not accepted.',
    slow: 'Too many tries. Wait a minute and try again.',
  };
  let me = { player: '', name: '' };
  let ticket = null;
  let posting = 0;
  try {
    me = { ...me, ...JSON.parse(localStorage.getItem('parking-board') || '{}') };
  } catch {}

  const keep = () => {
    try {
      localStorage.setItem('parking-board', JSON.stringify(me));
    } catch {}
  };

  const el = (tag, set = {}, ...inside) => {
    const e = Object.assign(document.createElement(tag), set);
    e.append(...inside);
    return e;
  }; // nicknames only ever go in as text

  const on = (id) => !!(SERVICE.url && SERVICE.site === location.hostname && SERVICE.boards[id]);

  async function ask(path, body) {
    let r;
    let a;
    try {
      r = await fetch(SERVICE.url + path, {
        method: body ? 'POST' : 'GET',
        body: body && JSON.stringify(body),
        signal: AbortSignal.timeout(12000),
      });
      a = await r.json();
    } catch {
      throw new Error('away');
    }

    if (!r.ok) {
      throw new Error(a.error);
    }

    return a;
  }

  const said = (e) =>
    SAY[e.message] || 'The leaderboard cannot be reached right now. Try again in a moment.';

  function list(top, rank) {
    if (!top.length) {
      return el('p', {
        className: 'note',
        textContent: 'No scores yet. Yours could be the first.',
      });
    }

    const head = el(
      'div',
      { className: 'heads' },
      ...['', 'Name', 'Time', 'Score'].map((t) => el('span', { textContent: t })),
    );
    head.setAttribute('aria-hidden', 'true');
    return el(
      'div',
      { className: 'top' },
      head,
      el(
        'ol',
        {},
        ...top.map((r, i) =>
          el(
            'li',
            { className: i + 1 === rank ? 'me' : '' },
            el('span', { textContent: i + 1 }),
            el('b', { textContent: r.name }),
            el('span', { textContent: `${r.time.toFixed(1)} s` }),
            el('strong', { textContent: r.score }),
          ),
        ),
      ),
    );
  }

  // When a drive begins the service hands out a signed start time, which it checks when the result
  // is posted.
  function start(id) {
    ticket = null;
    if (!on(id)) {
      return;
    }

    if (!me.player) {
      me.player = crypto.randomUUID();
      keep();
    }

    ticket = ask('/start', { board: SERVICE.boards[id], player: me.player }).then((a) => a.ticket);
    ticket.catch(() => {});
  }

  let script;
  const checker = () =>
    (script ??= new Promise((yes, no) => {
      const s = el('script', {
        src: 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit',
        onload: () => yes(window.turnstile),
        onerror: () => {
          script = null;
          s.remove();
          no(new Error('away'));
        },
      });
      document.head.append(s);
    }));

  async function human(box) {
    const t = await checker();
    box.replaceChildren();
    const spot = el('div');
    box.append(spot);
    return new Promise((yes, no) =>
      t.render(spot, {
        sitekey: SERVICE.sitekey,
        action: 'score',
        theme: 'dark',
        size: 'flexible',
        appearance: 'interaction-only',
        callback: yes,
        'error-callback': () => {
          no(new Error('human'));
          return true;
        },
        'timeout-callback': () => no(new Error('human')),
        'unsupported-callback': () => no(new Error('human')),
      }),
    );
  }

  // Under the result: nickname, Post, and then the list with the player's place.
  function offer(card, id, run) {
    if (!on(id) || !run.total) {
      return;
    }

    const mine = ++posting;
    const drive = ticket;
    const name = el('input', {
      type: 'text',
      value: me.name,
      maxLength: 16,
      autocomplete: 'nickname',
      placeholder: 'Your nickname',
      enterKeyHint: 'send',
    });
    const go = el('button', { type: 'submit', textContent: 'Post score' });
    const note = el('p', { className: 'note' });
    const check = el('div', { className: 'check' });
    const form = el('form', { className: 'post' }, name, go);
    const part = el(
      'section',
      { className: 'board' },
      el('p', { className: 'call', textContent: 'Join the top 10' }),
      form,
      check,
      note,
    );
    name.setAttribute('aria-label', 'Nickname for the top 10');
    note.setAttribute('role', 'status');
    note.textContent = 'Everyone can see the nickname, so leave out your real name.';
    // the card would take any other button as Drive
    part.addEventListener('click', (e) => e.stopPropagation());
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (go.disabled) {
        return;
      }

      const nick = name.value.trim();
      if (nick.length < 2) {
        note.textContent = SAY.name;
        name.focus();
        return;
      }

      name.blur();
      go.disabled = true;
      note.textContent = 'Posting…';
      try {
        const pass = await drive;
        const a = await ask('/score', {
          ticket: pass,
          name: nick,
          parts: run.parts,
          time: run.time,
          car: run.car,
          weather: run.weather,
          light: run.light,
          human: await human(check),
        });
        if (mine !== posting) {
          return;
        }

        me.name = nick;
        keep();
        part.replaceChildren(
          el('p', {
            textContent:
              a.best.score > run.total
                ? `You are number ${a.rank} with your best score, ${a.best.score}.`
                : `You are number ${a.rank}.`,
          }),
          list(a.top, a.rank),
        );
      } catch (x) {
        check.replaceChildren();
        note.textContent = said(x);
        go.disabled = false;
      }
    });
    card.querySelector('.acts').before(part);
  }

  // The top 10 by itself, opened from the start screen.
  async function show(card, id, title) {
    const spot = el('div', {}, el('p', { className: 'note', textContent: 'Loading…' }));
    const back = el('button', { textContent: 'Back' });
    back.dataset.do = 'menu';
    card.replaceChildren(
      el('h1', { textContent: 'Top 10' }),
      el('p', { textContent: title || '' }),
      spot,
      el('div', { className: 'acts' }, back),
    );
    try {
      spot.replaceChildren(list((await ask('/top?board=' + SERVICE.boards[id])).top));
    } catch (x) {
      spot.replaceChildren(el('p', { textContent: said(x) }));
    }
  }

  window.Leaderboard = { on, start, offer, show };
})();
