// node test/alleys.js : the alleys between the shacks are for people. No car gets in, and one that tries gets out again.
const { Physics } = require('../js/physics.js'), { CARS, WEATHER } = require('../js/cars.js'), { makeCity, SCENARIOS } = require('../js/city.js').City, { Plan } = require('../js/plan.js'), dt = 1/300;
let bad = 0; const check = (ok, text) => { if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ')+text); };
for (const id of ['city65', 'truck64']) { let deep = -9, stuck = [], n = 0;
  for (const d of Plan.dents.filter(d => d.kind === 'alley')) for (const lean of [-.35, 0, .35]) { n++;
    const city = makeCity(SCENARIOS[0].city, WEATHER.clear); for (const o of city.obstacles) if (o.kind !== 'wall') o.x = 900;
    const [x, z] = d.at(0, -3.6), [X, Z] = d.at(0, 2), h = Math.atan2(X-x, z-Z)+lean, car = new Physics.Vehicle(CARS[id], city, x, z, h), L = CARS[id].length/2, nose = () => { const a = car.heading, fx = car.p[0]+Math.sin(a)*L, fz = car.p[2]-Math.cos(a)*L, [ax, az] = d.at(0, 0), [bx, bz] = d.at(0, 1); return (fx-ax)*(bx-ax)+(fz-az)*(bz-az); };
    car.hold = false; for (let t = 0; t < 4; t += dt) { car.throttle = .8; car.step(dt); deep = Math.max(deep, nose()); }
    const from = [car.p[0], car.p[2]]; car.throttle = 0; car.brake = 1; for (let t = 0; t < 1; t += dt) car.step(dt); car.brake = 0; car.select(-1); for (let t = 0; t < 4; t += dt) { car.throttle = .8; car.step(dt); } if (Math.hypot(car.p[0]-from[0], car.p[2]-from[1]) < .8) stuck.push(d.way+' '+d.t+' '+lean); }
  check(deep < .9, `${id}: ${n} tries, the nose gets at most ${deep.toFixed(2)} m into an alley`); check(!stuck.length, `${id}: backs out again every time ${stuck.join('; ')}`); }
if (bad) { console.log(bad+' failed'); process.exit(1); } console.log('all passed');
