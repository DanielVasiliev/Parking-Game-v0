// The player's own best runs: what is kept, and what counts as better.

import * as Bests from '../js/game/personal-bests.js';
import { routeMark } from '../js/game/route-mark.js';
import { SCENARIOS } from '../js/town/city.js';

const sc = { id: 'home' };
const rain = { car: 'city65', weather: 'rain', time: 'noon' };
const snow = { ...rain, weather: 'snow' };
let bad = 0;
const ok = (name, yes) => {
  console.log((yes ? 'ok   ' : 'FAIL ') + name);
  if (!yes) {
    bad++;
  }
};

const save = {};
let r = Bests.add(save, sc, rain, { score: 0, time: 10 });
ok(
  'a run without points is not kept',
  !r.fresh && !Bests.get(save, sc, rain) && !Bests.top(save, sc),
);
r = Bests.add(save, sc, rain, { score: 80, time: 60.04 });
ok(
  'the first run is a best',
  r.fresh && r.overall && !r.before && Bests.get(save, sc, rain).time === 60,
);
r = Bests.add(save, sc, rain, { score: 79, time: 40 });
ok('fewer points do not count, however quick', !r.fresh && Bests.get(save, sc, rain).score === 80);
r = Bests.add(save, sc, rain, { score: 80, time: 55 });
ok('the same points in less time do', r.fresh && r.before.time === 60);
r = Bests.add(save, sc, snow, { score: 70, time: 90 });
ok(
  'other weather has its own best',
  r.fresh && !r.overall && Bests.get(save, sc, rain).score === 80,
);
ok(
  'the best of all says where it was driven',
  JSON.stringify(Bests.top(save, sc).pick) === JSON.stringify(rain),
);
ok('it survives being saved', Bests.get(JSON.parse(JSON.stringify(save)), sc, snow).score === 70);
for (const bests of [
  null,
  5,
  'x',
  [],
  { home2: null },
  { home2: 3 },
  { home2: { 'city65 rain noon': 'x' } },
]) {
  const s = { bests };
  ok(
    'damaged data is passed over: ' + JSON.stringify(bests),
    !Bests.get(s, sc, rain) &&
      !Bests.top(s, sc) &&
      Bests.add(s, sc, rain, { score: 50, time: 50 }).fresh &&
      Bests.get(s, sc, rain).score === 50,
  );
}

// Replays in the shared top 10 are hidden when their route changes, and they should stay. Only write
// down new marks here when the route is meant to change.
ok(
  'replays in the top 10 still fit the streets',
  SCENARIOS.map(routeMark).join() === '00c9d3c0,4ce89a8e',
);

console.log(bad ? bad + ' failed' : 'all passed');
process.exit(bad ? 1 : 0);
