// node test/signs.js : every direction sign has a place on a wall and its arrows point the way that
// is really shorter.

import { WEATHER } from '../js/driving/cars.js';
import { makeCity, SCENARIOS } from '../js/town/city.js';
import { placeSigns, routeTo } from '../js/town/direction-signs.js';
import { PLACES, placeRoundSigns } from '../js/town/round-signs.js';
import { streetNet } from '../js/town/street-net.js';

const sc = SCENARIOS[0];
const city = makeCity(sc.city, WEATHER.clear);
const list = placeSigns(city);
const { points } = streetNet();
let bad = 0;
const check = (ok, text) => {
  if (!ok) {
    bad++;
  }

  console.log((ok ? 'ok   ' : 'FAIL ') + text);
};

check(
  list.length > 18 && list.every((s) => !s.isLost && s.boards.length),
  `${list.length} signs, each with a wall and something to say`,
);
const count = {};
for (const s of list) {
  for (const b of s.boards) {
    count[b.goal] = (count[b.goal] || 0) + 1;
  }
}

check(
  Object.values(count).length === 3 && Object.values(count).every((n) => n > 7),
  Object.entries(count)
    .map(([k, n]) => `${k} ${n} times`)
    .join(', '),
);
// Of all streets that leave the corner, the one with the shortest way must lie where the arrow
// points.
let wrong = [];
for (const s of list) {
  for (const b of s.boards) {
    const { distance } = routeTo(b.goal);
    const c = s.corner;
    const round = points.filter((n) => {
      const d = Math.hypot(n.x - c.x, n.z - c.z);
      return d > 9 && d < 17;
    });
    const best = round.reduce((p, q) => (distance.get(q) < distance.get(p) ? q : p));
    const r = -(best.x - c.x) * s.to[1] + (best.z - c.z) * s.to[0];
    const f = (best.x - c.x) * s.to[0] + (best.z - c.z) * s.to[1];
    const a = Math.atan2(r, f);
    if (b.arrow === 'left' ? a > -0.3 : b.arrow === 'right' ? a < 0.3 : Math.abs(a) > 0.85) {
      wrong.push(`${s.way} at ${s.other}: ${b.goal} ${b.arrow} but ${(a * 57.3).toFixed(0)}`);
    }
  }
}

check(
  !wrong.length,
  `all arrows point the right way${wrong.length ? ': ' + wrong.join('; ') : ''}`,
);

const rounds = placeRoundSigns(city, [], list);
check(
  rounds.length === PLACES.length,
  `${rounds.length} round signs: ${rounds.map((s) => `${s.kind} in ${s.way} at ${s.x.toFixed(1)}, ${s.z.toFixed(1)}`).join('; ')}`,
);
// The delivery is driven by a pickup. No sign that keeps trucks out may face it on its way.
const { path } = SCENARIOS.find(({ id }) => id === 'delivery');
const forbidden = rounds.filter(
  ({ kind, to, x, z }) =>
    kind === 'noCarts' &&
    path.some(([px, pz], i) => {
      const next = path[i + 1];
      return (
        next &&
        Math.hypot(px - x, pz - z) < 7 &&
        (next[0] - px) * to[0] + (next[1] - pz) * to[1] > 0
      );
    }),
);
check(!forbidden.length, 'the pickup may go everywhere on its way');
console.log(bad ? `${bad} failed` : 'all passed');
process.exit(bad ? 1 : 0);
