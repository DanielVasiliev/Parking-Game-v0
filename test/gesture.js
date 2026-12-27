// node test/gesture.js : the hand gesture works in every weather. When it is wet, the window comes down first and goes up again afterwards.
global.THREE = {}; global.window = {}; require('../js/temper.js'); const { Temper } = window, dt = 1/100, car = { heading: 0, p: [0, 0, 0] }, nobody = { people: [], riders: [] };
let bad = 0; const check = (ok, text) => { if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ')+text); };
for (const [name, dry] of [['dry', true], ['wet', false]]) {
  const m = new Temper(dry); for (let t = 0; t < 1; t += dt) m.step(dt, car); const before = m.pane; m.show(car, nobody);
  let from = 0, seen = 0, glass = false; for (let t = 0; t < 6; t += dt) { m.step(dt, car); if (m.w > .5) { from ||= t; seen += dt; } if (m.w > .1 && m.pane < .7) glass = true; }
  check(before === (dry ? 1 : 0) && m.pane === before, `${name}: the window is ${dry ? 'down' : 'shut'} before and after`); check(from < .5 && seen > 1.8 && !glass, `${name}: the hand is out after ${from.toFixed(2)} s for ${seen.toFixed(1)} s, never through the glass`);
}
console.log(bad ? `${bad} failed` : 'all passed'); process.exit(bad ? 1 : 0);
