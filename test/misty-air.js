// node test/misty-air.js : beams of light hang in the air at night in fog and rain, mist lies on
// the ground in fog, and neither is there in clear weather or on Low graphics.

import { REPOSITORY, launch, openGame, serve } from './support/browser.js';

let failures = 0;

function check(passed, text) {
  if (!passed) {
    failures++;
  }

  console.log((passed ? 'ok   ' : 'FAIL ') + text);
}

/** Builds the town for these conditions, draws one picture and says what hangs in the air. */
async function lookAtAir({ level, time, weather }) {
  const { chooseLevel } = await import('/js/game/graphics.js');
  const { game } = await import('/js/game/state.js');
  window.game.paused = true;
  chooseLevel(level);
  Object.assign(window.game.save.pick, { weather, time });
  window.game.setup();
  window.game.draw(1 / 30);
  const { beams, mist } = game.mistyAir;
  return { beams: beams?.count ?? 0, hasMist: !!mist };
}

async function main() {
  const server = await serve(REPOSITORY);
  const browser = await launch();
  const { page, problems } = await openGame(browser, server.url, {
    viewport: { width: 240, height: 320 },
  });
  const look = (weather, time, level = 'medium') =>
    page.evaluate(lookAtAir, { weather, time, level });

  const foggyNight = await look('fog', 'night');
  check(foggyNight.beams > 2, `a foggy night has beams of light (${foggyNight.beams})`);
  check(foggyNight.hasMist, 'and mist on the ground');
  const rainyNight = await look('rain', 'night');
  check(rainyNight.beams > 2 && !rainyNight.hasMist, 'a rainy night has only the beams');
  const foggyNoon = await look('fog', 'noon');
  check(!foggyNoon.beams && foggyNoon.hasMist, 'a foggy noon has only the mist');
  const clearNight = await look('clear', 'night');
  check(!clearNight.beams && !clearNight.hasMist, 'a clear night has neither');
  const low = await look('fog', 'night', 'low');
  check(!low.beams && !low.hasMist, 'and Low graphics leaves both out');
  check(!problems.length, `no errors on the page ${problems.join(' | ')}`);

  await browser.close();
  server.close();
  console.log(failures ? `${failures} failed` : 'all passed');
  process.exitCode = failures ? 1 : 0;
}

main();
