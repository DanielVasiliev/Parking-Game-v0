// An online match against a real person: both drive home through the same town at the same time, and
// whoever first stands inside the lines of the bay wins. The cars pass through each other.
//
// Each phone runs the whole town by itself. Both have the same dice and count the same seconds, and
// each puts the other car into its own town (driving/rival-car.js), so people, traffic and loose
// things do the same on both. Where something turns out differently after all, the phone whose car is
// nearest is right (traffic/same-town.js). The service (server/match.js) says when it starts and who has won.

import { reportDamage } from '../driving/damage-report.js';
import { readReport, report } from '../driving/rival-car.js';
import { SameTown } from '../traffic/same-town.js';
import * as Sound from '../sound/sound.js';
import { rebuild } from './build-town.js';
import { isHornPressed } from './controls.js';
import { hideToast, toast } from './dashboard.js';
import { Room, invitation, isOn, linkTo, newCode, secondsSince, wait } from './match-service.js';
import { distanceAlongRoute } from './route.js';
import { bayError } from './score.js';
import { showCard } from './screens.js';
import { showMenu } from './start-menu.js';
import { game } from './state.js';

const CAR = 'city65'; // the same for both, so that it is fair
const REPORT_EVERY = 0.1; // seconds
const MOST_AT_ONCE = 0.2; // seconds of driving in one picture, when this phone has fallen behind
const HONK_EVERY = 1; // seconds
const LEVEL = 4; // metres: closer than this counts as side by side

const $ = (id) => document.getElementById(id);
const card = $('card');
let line = null; // to the waiting room
let room = null;
let gestures = 0; // of our driver, so far
let screenLock = null; // keeps the screen on, a promise

const button = (action, text, kind = '') =>
  `<button class="${kind}" data-match="${action}">${text}</button>`;

function showText(title, text, buttons) {
  card.innerHTML = `<h1>${title}</h1><p role="status">${text}</p><div class="acts">${buttons}</div>`;
  showCard(true);
}

/** A phone whose screen goes dark while it waits would lose its place. */
function keepAwake() {
  screenLock ??= navigator.wakeLock?.request('screen').catch(() => null);
}

function letSleep() {
  screenLock?.then((lock) => lock?.release());
  screenLock = null;
}

// ---------- finding each other
function findOpponent() {
  Sound.start(); // browsers only allow sound right after a tap
  hangUp();
  keepAwake();
  line = wait({ found: enter, old: tellOld, fail: tellUnreachable });
  showText(
    'Looking for an opponent',
    'Same street, same light, same small car. Whoever is first inside the lines of the bay wins. Keep this page open until somebody else taps Multiplayer.',
    button('stop', 'Cancel') + button('invite', 'Invite a friend', 'go'),
  );
}

/** A room of our own, and a link to it. */
function invite() {
  hangUp();
  const code = newCode();
  enter(code);
  showText(
    'Waiting for your friend',
    `Send this link. The race begins when it is opened.<br><b class="link">${linkTo(code)}</b>`,
    button('stop', 'Cancel') + button('share', 'Send the link', 'go'),
  );
  share();
}

async function share() {
  const url = linkTo(room.code);
  const sharing = navigator.share?.({ title: 'Parking game', text: 'Race me home', url });
  try {
    await (sharing ?? navigator.clipboard.writeText(url));
    if (!sharing) {
      toast('Link copied');
    }
  } catch {
    // they closed the list of apps, or this browser can't: the link is on the card
  }
}

/** The page was opened with a link from somebody. Returns whether it was. */
function showInvitation() {
  if (!isOn() || !invitation()) {
    return false;
  }

  showText(
    'You are invited to a multiplayer race',
    'Same street, same light, same small car. Whoever is first inside the lines of the bay wins.',
    button('stop', 'Not now') + button('accept', 'Drive', 'go'),
  );
  return true;
}

function accept() {
  Sound.start();
  enter(invitation());
  showText('One moment', 'Waiting for your opponent.', button('stop', 'Cancel'));
}

function enter(code) {
  line = null;
  keepAwake();
  room = new Room(code, {
    match: load,
    go: begin,
    news: hear,
    town: hearTown,
    over: end,
    again: tellAgain,
    refused: takeBack,
    left: tellLeft,
    full: () => stopWith('This race is taken', 'Somebody else is already driving it.'),
    old: tellOld,
    fail: tellUnreachable,
  });
}

// ---------- the round
/** Builds the same town as the other phone. */
function load({ seat, seed, green, weather, time }) {
  if (game.match?.luck.seed === seed) {
    // the line was down for a moment, and may have swallowed this
    if (game.mode === 'drive') {
      room.send({ type: 'ready' });
    }

    return;
  }

  gestures = 0;
  game.match = {
    seat, // 0 starts on the right, 1 on the left
    pick: { car: CAR, weather, time },
    luck: { seed, green },
    startsAt: null, // on the clock of the service
    driven: 0, // seconds
    reported: 0,
    isParked: false,
    sameTown: null,
    rivalGestures: 0,
    damageTold: null, // the last report about our car, as text
    isRivalHonking: false,
    honkedAt: 0,
  };
  game.mode = 'menu';
  Sound.quiet();
  showText('Opponent found', 'Building the street.', button('stop', 'Leave'));
  const thisRoom = room;
  rebuild(() => {
    if (room !== thisRoom || !game.match) {
      return;
    }

    game.mode = 'drive';
    game.match.sameTown = new SameTown(game.traffic, game.run, (message) => room?.send(message));
    Sound.start();
    Sound.learn(game.city.def.tongue);
    showCard(false);
    toast('Waiting for your opponent', 120);
    room.send({ type: 'ready' });
  });
}

function begin({ startsAt }) {
  const { match, run } = game;
  if (match.startsAt === startsAt) {
    match.damageTold = null; // the line was down: tell it again
    if (match.isParked) {
      room.send({ type: 'parked', time: run.time });
    }
  } else {
    match.startsAt = startsAt;
    toast(`Your opponent is on the ${match.seat ? 'right' : 'left'}`, 4);
  }
}

/**
 * How many seconds to drive for this picture. In a match that does not go by the pictures but by
 * the clock of the service: a phone that has fallen behind catches up.
 */
function secondsToDrive() {
  const { match } = game;
  if (match.startsAt === null) {
    return 0;
  }

  const behind = secondsSince(room, match.startsAt) - match.driven;
  const seconds = Math.min(MOST_AT_ONCE, Math.max(0, behind));
  match.driven += seconds;
  return seconds;
}

/** Once per picture, after driving. */
function updateMatch() {
  const { car, match } = game;
  if (match?.startsAt && match.driven - match.reported >= REPORT_EVERY) {
    match.reported = match.driven;
    sendReport(car);
    sendDamage();
  }
}

function sendReport(car) {
  const { run } = game;
  const time = run.wait + run.time;
  room.send(report(car, { time, isHonking: isHornPressed(), gestures }));
}

/** What our car has been through, when there is something new. */
function sendDamage() {
  const { damage, match } = game;
  const news = reportDamage(damage);
  const text = JSON.stringify(news);
  if (text !== match.damageTold) {
    match.damageTold = text;
    room.send({ type: 'town', damage: news });
  }
}

/** About the town, or about the damage to the other car. */
function hearTown(message) {
  if (message.damage) {
    game.rival?.damage.hear(message.damage);
  } else {
    game.match?.sameTown?.hear(message);
  }
}

/** The other car, from its phone. */
function hear(list) {
  const { match, rival, traffic } = game;
  const news = readReport(list);
  if (!news || !rival || match?.startsAt === null) {
    return;
  }

  rival.car.receive(news);
  match.isRivalHonking = news.isHonking;
  if (news.gestures > match.rivalGestures) {
    match.rivalGestures = news.gestures;
    rival.gestures.show(rival.car, traffic);
  }
}

/** One physics step of the other car. */
function stepRival(dt) {
  const { match, rival, run, traffic } = game;
  rival.car.follow(dt, run.wait + run.time);
  rival.gestures.isHonking = match.isRivalHonking;
  rival.gestures.step(dt, rival.car);
  match.honkedAt -= dt;
  if (match.isRivalHonking && match.honkedAt <= 0) {
    match.honkedAt = HONK_EVERY;
    const [x, , z] = rival.car.position;
    traffic.honk(rival.car);
    traffic.events.push({ type: 'horn', x, z, kind: CAR, style: 'long' });
  }
}

/** After each step of the town. */
const keepTownsAlike = (dt) => game.match?.sameTown?.step(dt);

const noteGesture = () => gestures++;

/** How far ahead of us, or behind, the other car is on the way, in words. */
function gapText() {
  const along = ({ position }) => distanceAlongRoute(position[0], position[2]);
  const gap = Math.round(along(game.rival.car) - along(game.car));
  if (Math.abs(gap) < LEVEL) {
    return 'Side by side';
  }

  return `Opponent ${Math.abs(gap)} m ${gap > 0 ? 'ahead' : 'behind'}`;
}

/** P in the bay. Here all of the car has to be inside the lines. */
function park() {
  const { car, match, run, scenario } = game;
  if (!bayError(car, scenario.bay).inside) {
    run.finished = false;
    toast('Get the whole car inside the lines');
    return;
  }

  if (!match.isParked) {
    match.isParked = true;
    car.hold = true;
    toast('Parked', 5);
    sendReport(car);
    room.send({ type: 'parked', time: run.time });
  }
}

/** The service did not believe it, for example because the line was down. */
function takeBack() {
  if (game.match?.isParked && game.mode === 'drive') {
    Object.assign(game.match, { isParked: false });
    game.run.finished = false;
    toast('That did not get through. Tap P again');
  }
}

// ---------- the end
const WON = {
  parked: 'You were first in the bay.',
  dropped: 'Your opponent lost the connection.',
  left: 'Your opponent gave up.',
};
const LOST = {
  parked: 'Your opponent was first in the bay.',
  dropped: 'Your connection was lost for too long.',
  left: 'You left.',
};

function end({ winner, why, times }) {
  const { match } = game;
  if (!match || game.mode === 'over') {
    return;
  }

  game.mode = 'over';
  Sound.quiet();
  hideToast();
  const isDraw = winner === null;
  const hasWon = winner === match.seat;
  const title = isDraw ? 'A draw' : hasWon ? 'You won' : 'You lost';
  const drawText = why === 'time' ? 'Time is up, and nobody has parked.' : 'Both at the same time.';
  const text = isDraw ? drawText : (hasWon ? WON : LOST)[why];
  const timeText = (time) => (Number.isFinite(time) ? `${time.toFixed(2)} s` : 'not parked');
  card.innerHTML = `
    <h1>${title}</h1>
    <p role="status">${text ?? ''}</p>
    <div class="times">
      <span>You</span><b>${timeText(times[match.seat])}</b>
      <span>Opponent</span><b>${timeText(times[1 - match.seat])}</b>
    </div>
    <div class="acts">
      ${button('stop', 'Back to the start')}
      ${why === 'left' ? button('find', 'Multiplayer', 'go') : button('again', 'Play again', 'go')}
    </div>`;
  showCard(true);
}

function setStatus(text) {
  const status = card.querySelector('[role="status"]');
  if (status) {
    status.textContent = text;
  }
}

function askAgain(pressed) {
  pressed.disabled = true;
  setStatus('Waiting for your opponent to say yes.');
  room.send({ type: 'again' });
}

const tellAgain = () => setStatus('Your opponent wants to play again.');

function tellLeft() {
  if (game.mode === 'over') {
    setStatus('Your opponent has left.');
    const again = card.querySelector('[data-match="again"]');
    again?.replaceWith(
      document.createRange().createContextualFragment(button('find', 'Multiplayer', 'go')),
    );
    hangUp();
  } else {
    stopWith('Your opponent has left', 'The race did not begin.');
  }
}

const tellOld = () =>
  stopWith(
    'This page is out of date',
    'Load it again to get the newest version, then tap Multiplayer.',
  );

const tellUnreachable = () =>
  stopWith('No connection', 'The multiplayer service cannot be reached right now.');

function stopWith(title, text) {
  leaveTown();
  showText(title, text, button('stop', 'Back to the start') + button('find', 'Multiplayer', 'go'));
}

/** Closes the lines. Whoever is in a match gives it up. */
function hangUp() {
  line?.close();
  room?.leave();
  line = null;
  room = null;
  letSleep();
}

function leaveTown() {
  hangUp();
  if (invitation()) {
    history.replaceState(null, '', location.pathname);
  }

  if (!game.match) {
    return;
  }

  game.match = null;
  game.mode = 'menu';
  Sound.quiet();
  hideToast();
  rebuild(); // the player's own choice again
}

/** Back to the start screen, from wherever this is. */
function stop() {
  leaveTown();
  showMenu();
}

const ACTIONS = { accept, again: askAgain, find: findOpponent, invite, share, stop };

card.addEventListener('click', (event) => {
  const pressed = event.target.closest('[data-match]');
  if (pressed) {
    ACTIONS[pressed.dataset.match](pressed);
  }
});

export {
  gapText,
  isOn,
  keepTownsAlike,
  noteGesture,
  park,
  secondsToDrive,
  showInvitation,
  stepRival,
  stop,
  updateMatch,
};
