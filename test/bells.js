// node test/bells.js : the church bell strikes the hour once in a drive, when you come up to the
// church, and the scaffolding beside it is in nobody's way.

import { TIMES, WEATHER } from '../js/driving/cars.js';
import { HourBell, INTERVAL } from '../js/sound/church-bells.js';
import { landmarkLevel } from '../js/sound/hearing.js';
import { makeCity, SCENARIOS } from '../js/town/city.js';

const sc = SCENARIOS[0];
const city = makeCity(sc.city, WEATHER.clear);
let bad = 0;
const check = (ok, text) => {
  if (!ok) {
    bad++;
  }

  console.log((ok ? 'ok   ' : 'FAIL ') + text);
};

{
  const long = [0];
  for (let i = 1; i < sc.path.length; i++) {
    long.push(
      long[i - 1] +
        Math.hypot(sc.path[i][0] - sc.path[i - 1][0], sc.path[i][1] - sc.path[i - 1][1]),
    );
  }

  const at = (s) => {
    let i = 1;
    while (i < long.length - 1 && long[i] < s) {
      i++;
    }

    const f = Math.min(1, (s - long[i - 1]) / (long[i] - long[i - 1]));
    return sc.path[i - 1].map((v, k) => v + (sc.path[i][k] - v) * f);
  };

  const [churchX, churchZ] = Object.values(new HourBell(sc.city, 'noon').place);
  const dt = 1 / 60;
  for (const time in TIMES) {
    const bell = new HourBell(sc.city, time);
    const strokes = [];
    let start = Infinity;
    let wide = 0;
    let jump = 0;
    let last = 0;
    for (let t = 0; t < 200; t += dt) {
      // Home, back again and home once more.
      const s = t < 60 ? t * 6 : (t - 100) * 6;
      const [x, z] = at(Math.max(0, Math.min(long.at(-1), s)));
      if (Math.hypot(x - churchX, z - churchZ) < 40) {
        start = Math.min(start, t);
      }

      if (bell.step(dt, x, z)) {
        strokes.push(t);
      }

      wide = Math.max(wide, Math.abs(bell.angle));
      jump = Math.max(jump, Math.abs(bell.angle - last));
      last = bell.angle;
    }

    const gaps = strokes.slice(1).map((t, i) => t - strokes[i]);
    const isEven = gaps.every((gap) => Math.abs(gap - INTERVAL) < 0.03);
    check(
      strokes.length === { sunrise: 6, noon: 12, sunset: 6, night: 10 }[time] && isEven,
      `${time}: ${strokes.length} strokes in the whole drive, one every ${INTERVAL} s`,
    );
    check(strokes[0] > start && strokes[0] - start < 1, 'the first when you are 40 m away');
    check(
      wide > 0.5 && wide < 1 && jump < 0.05,
      `the bell swings out ${(wide * 57.3).toFixed(0)} degrees without a jerk`,
    );
  }

  const far = new HourBell(sc.city, 'noon');
  const heard = Array.from({ length: 6000 }, () => far.step(dt, churchX + 41, churchZ));
  check(!heard.some(Boolean), 'it does not strike for somebody who never comes that close');
}

check(
  [0, 10, 20, 30, 39].every((d) => landmarkLevel(d) > landmarkLevel(d + 1)) &&
    landmarkLevel(40) === 0 &&
    landmarkLevel(200) === 0,
  'a landmark gets softer with every metre and is silent from 40 m',
);

{
  const lines = [sc.path, ...Object.values(sc.city.traffic.lines)];
  for (const q of city.sites) {
    const o = city.obstacles.find(
      (o) => o.kind === 'scaffold' && Math.hypot(o.x - q.x, o.z - q.z) < 1,
    );
    const s = Math.sin(o.a);
    const c = Math.cos(o.a);
    let near = 99;
    for (const l of lines) {
      for (const [x, z] of l) {
        const a = x - o.x;
        const b = z - o.z;
        near = Math.min(
          near,
          Math.hypot(
            Math.max(0, Math.abs(a * c + b * s) - o.hx),
            Math.max(0, Math.abs(a * s - b * c) - o.hz),
          ),
        );
      }
    }

    check(
      near > 2,
      `the scaffolding stays ${near.toFixed(1)} m clear of the way home and of all traffic`,
    );
  }
}

console.log(bad ? `${bad} failed` : 'all passed');
process.exit(bad ? 1 : 0);
