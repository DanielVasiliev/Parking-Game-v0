// node test/signals.js : cars blink before and during a turn into another street, on the right
// side, and never on a street that only bends.

import { CARS, WEATHER } from '../js/driving/cars.js';
import { makeCity, SCENARIOS } from '../js/town/city.js';
import { Line } from '../js/traffic/line.js';
import { Traffic } from '../js/traffic/traffic.js';
import { SignalHabit, SignalRelay, cornersOf, signalAt } from '../js/traffic/turn-signals.js';

const sc = SCENARIOS[0];
let bad = 0;
const check = (ok, text) => {
  if (!ok) {
    bad++;
  }

  console.log((ok ? 'ok   ' : 'FAIL ') + text);
};

const home = Object.assign(new Line(sc.path), { meets: sc.city.traffic.meets });
check(
  cornersOf(home)
    .map((c) => c.side)
    .join() === '1,-1',
  `the way home: ${cornersOf(home)
    .map((c) => (c.side > 0 ? 'right' : 'left') + ' at ' + c.from + ' m')
    .join(', ')}`,
);
const traffic = new Traffic(makeCity(sc.city, WEATHER.clear), CARS, () => 0.5);
const share = Object.entries(traffic.lines).map(([k, l]) => {
  let on = 0;
  for (let s = 0; s < l.len; s++) {
    if (signalAt(l, s)) {
      on++;
    }
  }

  return [k, on / l.len, cornersOf(l).length];
});
check(
  share.every(([, on, n]) => n > 0 && on < 0.75),
  `share of each line with a signal on: ${share.map(([k, on, n]) => `${k} ${(on * 100).toFixed(0)}% (${n})`).join(', ')}`,
);
const bend = new Line(
  [...Array(60)].map((_, i) => [30 * Math.sin(i / 20), -30 * Math.cos(i / 20)]),
);
check(!cornersOf(bend).length, 'a wide bend of 30 m radius is no turn');
const left = new Line([
  [0, 0],
  [0, -30],
  [-30, -30],
]);
check(
  !signalAt(left, 5) &&
    signalAt(left, 20) === -1 &&
    signalAt(left, 29) === -1 &&
    !signalAt(left, 45),
  'a left turn: nothing far off, left before and during it, nothing after',
);
{
  const h = new SignalHabit(home);
  const car = { position: [1.8, 0, 60], heading: 1.5, speed: 3, steer: 0 };
  const go = (n) => {
    for (let i = 0; i < n; i++) {
      h.step(0.02, car);
    }

    return h.side;
  };

  const a = go(20);
  car.steer = -0.7;
  const b = go(5);
  car.steer = 0;
  const c = go(5);
  const d = go(40);
  check(
    a === 0 && b === -1 && c === -1 && d === 0,
    'off the way home it goes by the steering wheel, and springs back',
  );
}

{
  const r = new SignalRelay();
  let n = 0;
  let most = 0;
  for (let t = 0; t < 10; t += 0.01) {
    if (r.step(0.01, 1)) {
      n++;
    }

    most = Math.max(most, r.brightness[0]);
  }

  check(
    n >= 28 && n <= 30 && most === 0,
    `${n} clicks in ten seconds, only the right side lights up`,
  );
}

console.log(bad ? `${bad} failed` : 'all passed');
process.exit(bad ? 1 : 0);
