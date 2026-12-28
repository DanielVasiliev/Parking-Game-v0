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
  // Who plays on this device. "best" is the best saved run on each board.
  let me = { player: '', name: '', best: {} };
  let ticket = null;
  let posting = 0;
  let unsaved = null; // the last result, until it is saved or given up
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
    unsaved = null;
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

  const isBetter = (a, b) => a.score > b.score || (a.score === b.score && a.time < b.time);

  /** The place this result would take in the top 10, or null if it would not get in. */
  async function placeOf(board, result) {
    if (me.best[board] && !isBetter(result, me.best[board])) {
      return null;
    }

    const { top } = await ask(`/top?board=${board}`);
    const place = top.filter((entry) => !isBetter(result, entry)).length + 1;
    return place <= 10 ? place : null;
  }

  // Under the result: nickname, Post, and then the list with the player's place.
  function offer(card, id, run) {
    if (!on(id) || !run.total) {
      return;
    }

    const mine = ++posting;
    const board = SERVICE.boards[id];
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
        me.best[board] = { score: a.best.score, time: a.best.time };
        keep();
        unsaved = null;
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
    unsaved = {
      part,
      button: go,
      total: run.total,
      place: placeOf(board, { score: run.total, time: run.time }).catch(() => null),
    };
  }

  /**
   * Called when the player wants to go on from the result. If a top 10 score would be lost, asks
   * first, with the same nickname form as under the result. "goOn" runs once the score is saved or
   * given up, and never if the player closes the question to stay.
   */
  async function leave(goOn) {
    if (!unsaved) {
      goOn();
      return;
    }

    const result = unsaved;
    const tooLong = new Promise((resolve) => setTimeout(resolve, 2000, null));
    const place = await Promise.race([result.place, tooLong]);
    if (result !== unsaved || document.querySelector('dialog[open]')) {
      return; // saved meanwhile, or tapped twice
    }

    if (!place) {
      unsaved = null;
      goOn();
      return;
    }

    askBeforeLeaving(result, place, goOn);
  }

  function askBeforeLeaving({ part, button, total }, place, goOn) {
    const home = el('span'); // marks where the form goes back to if the player stays
    const giveUp = el('button', { textContent: 'Leave without saving' });
    const question = el(
      'dialog',
      { className: 'unsaved' },
      el('h2', { textContent: "Your score isn't saved yet" }),
      el('p', { textContent: `${total} points would be number ${place} in the top 10.` }),
    );
    part.before(home);
    question.append(part, el('div', { className: 'acts' }, giveUp));
    question.setAttribute('aria-label', "Your score isn't saved yet");
    button.textContent = 'Save';

    let going = false;
    giveUp.addEventListener('click', () => {
      going = true;
      unsaved = null;
      question.close();
    });
    question.addEventListener('click', (e) => {
      if (e.target === question) {
        question.close(); // a tap beside the question: stay
      }
    });
    question.addEventListener('close', () => {
      button.textContent = 'Post score';
      home.replaceWith(part);
      question.remove();
      if (going || !unsaved) {
        goOn();
      }
    });
    // Once it is saved, the form shows the list, and there is nothing left to give up.
    new MutationObserver(() => {
      if (!unsaved) {
        giveUp.textContent = 'Continue';
        giveUp.className = 'go';
        question.querySelector('h2').textContent = 'Your score is saved';
        question.querySelector('h2 + p')?.remove();
      }
    }).observe(part, { childList: true });
    document.body.append(question);
    question.showModal();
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

  window.Leaderboard = { on, start, offer, leave, show };
})();
