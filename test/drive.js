// node test/drive.js : checks the physics, then drives every car in every weather.
const { Vehicle } = require('../js/physics.js').Physics, { CARS, WEATHER } = require('../js/cars.js'), { makeCity, SCENARIOS } = require('../js/city.js').City, { score } = require('../js/score.js').Score, { Pilot } = require('../js/pilot.js');
const dt = 1/300; let bad = 0; const check = (ok, text) => { if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ')+text); };
const flat = (slope, mu) => ({ height: (x, z) => -z*slope, surface: () => ({ mu, type: 'asphalt', drag: 0 }), obstacles: [] });
for (const [id, spec] of Object.entries(CARS)) {
  let c = new Vehicle(spec, flat(0, 1), 0, 0, 0), t = 0;
  check(Math.abs(c.wheels.reduce((a, w) => a+w.N, 0)-spec.mass*9.81) < spec.mass*.2, `${id}: wheels carry the car's weight`);
  c.hold = false; c.throttle = 1; while (c.speed < 13.9 && t < 30) { c.step(dt); t += dt; } const zero50 = t;
  c.throttle = 0; c.brake = 1; const p0 = c.p[2], v0 = c.speed; while (c.speed > .05 && t < 60) { c.step(dt); t += dt; } const stop = p0-c.p[2];
  check(zero50 > 1.5 && zero50 < 14 && stop > 8 && stop < 20, `${id}: 0-50 km/h ${zero50.toFixed(1)} s, 50-0 in ${stop.toFixed(1)} m`);
  c = new Vehicle(spec, flat(0, 1), 0, 0, 0); c.hold = false; c.steer = 1; let x0 = 1e9, x1 = -1e9; for (t = 0; t < 25; t += dt) { c.throttle = c.speed < 1.8 ? .15 : 0; c.brake = c.speed > 2.4 ? .15 : 0; c.step(dt); x0 = Math.min(x0, c.p[0]); x1 = Math.max(x1, c.p[0]); }
  check(x1-x0 > 6 && x1-x0 < 12, `${id}: turning circle ${(x1-x0).toFixed(1)} m`);
  c = new Vehicle(spec, flat(.17, .68), 0, 0, 0); c.hold = false; c.brake = 1; const z0 = c.p[2]; for (t = 0; t < 10; t += dt) c.step(dt);
  check(Math.abs(c.p[2]-z0) < .08, `${id}: brakes hold on a wet 17% hill (moved ${(Math.abs(c.p[2]-z0)*100).toFixed(1)} cm)`);
  c = new Vehicle(spec, flat(0, 1), 0, 0, 0); c.hold = false; t = 0; while (c.speed < 12 && t < 20) { c.throttle = .7; c.step(dt); t += dt; } let roll = 0; c.steer = .22; for (t = 0; t < 2; t += dt) { c.step(dt); roll = Math.max(roll, Math.abs(c.wheels[0].disp-c.wheels[1].disp)); }
  check(roll > .015 && roll < .2, `${id}: leans ${(roll*100).toFixed(1)} cm across the front axle in a bend`);
}
for (const sc of SCENARIOS) for (const id of sc.cars) for (const wk of Object.keys(WEATHER)) {
  const wx = WEATHER[wk], city = makeCity(sc.city, wx), car = new Vehicle(CARS[id], city, sc.start.x, sc.start.z, sc.start.heading), pilot = new Pilot(sc), run = { hits: [], rough: 0, time: 0 };
  let done = false, maxDisp = 0; while (!done && run.time < 90) { done = pilot.update(car, dt, wx.grip.cobble*CARS[id].tyreGrip, true); car.step(dt); run.time += dt; if (Math.hypot(car.accel[0], car.accel[2]) > 4.5) run.rough += dt; for (const w of car.wheels) maxDisp = Math.max(maxDisp, w.disp); }
  run.finished = done; run.hits = car.hits; const r = score(run, car, sc);
  check(done && r.total >= 70, `${sc.id} ${id} ${wk}: ${r.total}/100 in ${run.time.toFixed(1)} s ${JSON.stringify(r.parts)} side ${r.error.side.toFixed(2)} along ${r.error.along.toFixed(2)} ang ${r.error.angle.toFixed(1)} bump ${(maxDisp*100).toFixed(0)}cm ${r.notes.join('; ')}`);
}
console.log(bad ? `${bad} failed` : 'all passed'); process.exit(bad ? 1 : 0);
