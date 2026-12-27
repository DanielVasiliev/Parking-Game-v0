// node test/motor.js : the engine recordings. Loops cover every speed the cars reach, hold whole engine cycles, and the fade between them has no holes.
const { shares } = require('../js/motor.js').Motor, { CARS } = require('../js/cars.js'), fs = require('fs'); let bad = 0; const check = (ok, text) => { if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ')+text); };
for (const [kind, id] of [['twin', 'city65'], ['four', 'saloon66']]) {
  const list = JSON.parse(fs.readFileSync(`${__dirname}/../sounds/engine-${kind}.json`)), e = CARS[id].engine;
  check(list.every(l => { const n = l.long*l.rpm/120; return Math.abs(n-Math.round(n)) < .01; }), `${kind}: every loop holds whole engine cycles, so they stay in step`); check(list.every((l, i) => !i || l.at > list[i-1].at+list[i-1].long+.15), `${kind}: no loop runs into the next`);
  for (const load of ['off', 'on']) { const speeds = list.filter(l => l.load === load).map(l => l.rpm); check(speeds.every((v, i) => !i || v > speeds[i-1]), `${kind} ${load}: ${speeds.map(v => v.toFixed(0)).join(', ')} rpm`); let least = 9, most = 0, jump = 0, last = null, far = 0;
    for (let rpm = e.idle*.8; rpm < e.redline*1.05; rpm += 5) { const w = shares(speeds, rpm), p = w.reduce((a, b) => a+b, 0); least = Math.min(least, p); most = Math.max(most, p); if (last) jump = Math.max(jump, ...w.map((v, i) => Math.abs(v-last[i]))); last = w; if (rpm >= e.idle) w.forEach((v, i) => { if (v > .3) far = Math.max(far, Math.abs(Math.log2(rpm/speeds[i]))); }); }
    check(least > .95 && most < 1.35 && jump < .05, `${kind} ${load}: the fade is even (${least.toFixed(2)} to ${most.toFixed(2)})`); check(far < 1, `${kind} ${load}: no loop is bent by more than a factor ${(2**far).toFixed(2)}`); }
}
console.log(bad ? `${bad} failed` : 'all passed'); process.exit(bad ? 1 : 0);
