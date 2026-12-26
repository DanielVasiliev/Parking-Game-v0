// A place is a set of building blocks (polygons seen from above); whatever is left between them is
// road. Ground height, bumps, grip and obstacles come from here for both the physics and the 3D view.
(function (root) {
'use strict';
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const ease = (x, a, b) => { const t = clamp((x-a)/(b-a), 0, 1); return t*t*(3-2*t); };
function random(seed) { return () => (seed = seed*16807%2147483647)/2147483647; }
function hash(i, j) { let h = (i*374761393+j*668265263)|0; h = Math.imul(h^(h>>>13), 1274126177); return ((h^(h>>>16))>>>0)/4294967296; }
function noise(x, z) { // smooth value noise, 0..1
  const i = Math.floor(x), j = Math.floor(z), f = x-i, g = z-j, u = f*f*(3-2*f), v = g*g*(3-2*g);
  return (hash(i,j)*(1-u)+hash(i+1,j)*u)*(1-v)+(hash(i,j+1)*(1-u)+hash(i+1,j+1)*u)*v;
}
const within = (poly, x, z) => { let c = false; for (let i = 0, j = poly.length-1; i < poly.length; j = i++) { const [a, b] = poly[i], [p, q] = poly[j]; if ((b > z) !== (q > z) && x < (p-a)*(z-b)/(q-b)+a) c = !c; } return c; };

function makeCity(def, weather) {
  const inside = (x, z) => def.blocks.some(b => within(b, x, z));
  const zone = (x, z) => { for (const s of def.surfaces) if (s.r ? Math.hypot((x-s.x)/s.r[0], (z-s.z)/s.r[1]) < 1 : x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1) return s.type; return 'cobble'; };
  const smooth = (x, z) => def.base(x, z)+.034*(noise(x*.55, z*.55)-.5);
  const holes = def.holes, drains = def.drains;
  function height(x, z) {
    const t = zone(x, z);
    let h = smooth(x, z);
    if (t === 'cobble') h += .013*(noise(x*2.3+40, z*2.3)-.5)+.009*(noise(x*8.5, z*8.5)-.5); // hand-laid stones
    else if (t === 'gravel') h += .03*(noise(x*2.1, z*2.1)-.5)+.012*(noise(x*7, z*7)-.5);
    else h += .008*(noise(x*1.4, z*1.4)-.5);
    for (const o of holes) { const d = Math.hypot(x-o[0], z-o[1]); if (d < o[2]) h -= o[3]*(1-(d/o[2])**2); }
    return h;
  }
  function surface(x, z) {
    let type = zone(x, z);
    for (const d of drains) if (Math.hypot(x-d[0], z-d[1]) < .33) type = 'iron';
    return { mu: weather.grip[type], type, drag: (type === 'gravel' ? .035 : 0)+(weather.name === 'Snow' ? .02 : 0) };
  }
  // Outer walls, one thin box per polygon edge that faces a street.
  const obstacles = [], walls = [];
  for (const poly of def.blocks) for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i+1)%poly.length], len = Math.hypot(b[0]-a[0], b[1]-a[1]), u = [(b[0]-a[0])/len, (b[1]-a[1])/len], mx = (a[0]+b[0])/2, mz = (a[1]+b[1])/2;
    let n = [u[1], -u[0]]; if (within(poly, mx+n[0]*.2, mz+n[1]*.2)) n = [-n[0], -n[1]];
    const open = [.1,.5,.9].some(t => { const x = a[0]+(b[0]-a[0])*t+n[0], z = a[1]+(b[1]-a[1])*t+n[1]; return !inside(x, z) && x > def.bounds[0] && x < def.bounds[2] && z > def.bounds[1] && z < def.bounds[3]; });
    if (!open) continue;
    walls.push({ a, b, u, n, len });
    for (let s = 0; s < len; s += 12) { const l = Math.min(12, len-s), c = s+l/2; obstacles.push({ x: a[0]+u[0]*c-n[0]*.3, z: a[1]+u[1]*c-n[1]*.3, hx: l/2, hz: .3, a: Math.atan2(u[1], u[0]), kind: 'wall' }); }
  }
  const MASS = { scooter: 95, pot: 22, table: 12 };
  const SIZE = { scooter: [.32,.88], pot: [.24,.24], table: [.42,.42], fountain: [1.25,1.25], bollard: [.14,.14], pole: [.09,.09], tree: [.3,.3] };
  for (const p of def.parked) { const c = root.CARS ? root.CARS[p.type] : require('./cars.js').CARS[p.type]; obstacles.push({ x: p.x, z: p.z, hx: c.width/2, hz: c.length/2, a: p.heading, kind: 'car' }); }
  for (const p of def.props) if (SIZE[p.type]) obstacles.push({ x: p.x, z: p.z, hx: SIZE[p.type][0], hz: SIZE[p.type][1], a: p.heading||0, kind: p.type, mass: MASS[p.type], prop: p });
  return { def, inside, zone, base: def.base, smooth, height, surface, obstacles, walls, random, noise };
}

const arc = (cx, cz, r, a0, a1, n = 9) => Array.from({ length: n }, (_, i) => { const a = a0+(a1-a0)*i/(n-1); return [cx+r*Math.cos(a), cz+r*Math.sin(a)]; });
const E = Math.PI/2; // heading east

const alleys = {
  seed: 77, bounds: [-52, -106, 122, 42],
  base: (x, z) => 3.9*ease(-z, 12, 52)+2.3*ease(-z, 56, 84)+.016*x*ease(-z, 30, 50)-1.5*ease(x, 58, 100)*ease(-z, 68, 86),
  blocks: [
    [[-4.5,-8],[-52,-8],[-52,42],[-4.5,42]],
    [[4.5,-8],[122,-8],[122,42],[4.5,42]],
    [[-2.6,-15],[-1.8,-35],[-2.5,-52],[-2.9,-75],[-3,-101],[-52,-101],[-52,-15]],
    [[2.4,-15],[3.1,-35],[2.9,-49.5],[5.2,-52.3],[25,-50.5],[43,-49.8],[70,-50],[90,-56],[122,-56],[122,-15]],
    [[2.2,-57.8],[25,-55.6],[42.5,-55],[44.2,-56.8],[43.6,-80],[34,-82],[33.5,-97],[1.5,-97],[1.6,-75]],
    [[49.6,-55.5],[70,-56],[88,-62],[122,-62],[122,-94],[105,-94],[85,-88],[58,-88],[51.5,-86.6],[49.2,-83.5],[49,-75]],
    [[-52,-101],[34,-101.2],[56,-103],[58,-94.8],[85,-95],[105,-101],[122,-101],[122,-130],[-52,-130]],
    [[-70,-20],[-52,-20],[-52,-4],[-70,-4]], [[122,-20],[140,-20],[140,-4],[122,-4]], [[-20,42],[20,42],[20,56],[-20,56]]
  ],
  surfaces: [{ type: 'asphalt', x0: -52, x1: 122, z0: -15, z1: 42 }, { type: 'gravel', x: 24, z: -53, r: [4.6,2.1] }, { type: 'gravel', x: 47.4, z: -72, r: [1.7,3.4] }],
  holes: [[.9,-24,.4,.04],[-.2,-41,.5,.045],[13.5,-54.8,.45,.045],[33.5,-52.1,.5,.05],[46,-64.5,.45,.04],[60.5,-91.4,.45,.04]],
  drains: [[.4,-20.5],[.7,-37],[16.8,-53.6],[46.7,-77.5],[56,-91.2]],
  parked: [
    { x: -3.6, z: 6, heading: Math.PI, type: 'city65', paint: '#e8e4d6' }, { x: -3.6, z: 11, heading: Math.PI, type: 'city65', paint: '#8c9a7c' }, { x: 3.7, z: 9, heading: 0, type: 'city65', paint: '#7e8f96' },
    { x: 75.3, z: -88.95, heading: E, type: 'city65', paint: '#e8dcb8' }, { x: 79.2, z: -88.9, heading: E, type: 'city65', paint: '#6f8f6b' },
    { x: 36.2, z: -94.5, heading: .05, type: 'city65', paint: '#a63e33' }, { x: 38.6, z: -94.3, heading: -.04, type: 'saloon66', paint: '#c9c2b0' }, { x: -1.7, z: -66, heading: Math.PI, type: 'city65', paint: '#4d6076' }
  ],
  props: [
    { type: 'scooter', x: -1.55, z: -28, heading: .12, paint: '#b9c8bd' }, { type: 'scooter', x: 2.35, z: -43, heading: Math.PI-.1, paint: '#c0473a' }, { type: 'scooter', x: 34, z: -54.6, heading: E+.05, paint: '#d8cfb4' }, { type: 'scooter', x: 60.2, z: -88.5, heading: E, paint: '#5f7f8c' },
    { type: 'pot', x: -1.75, z: -20 }, { type: 'pot', x: -1.7, z: -21 }, { type: 'pot', x: 9.5, z: -52.4 }, { type: 'pot', x: 44.4, z: -67 }, { type: 'pot', x: 44.4, z: -68 }, { type: 'pot', x: 48.6, z: -66.5 },
    { type: 'pot', x: 2.6, z: -27.2 }, { type: 'pot', x: 2.55, z: -28 }, { type: 'pot', x: 29.4, z: -55 }, { type: 'pot', x: 30.3, z: -55 }, { type: 'pot', x: 64, z: -94.5 }, { type: 'pot', x: 65, z: -94.5 }, { type: 'pot', x: 72, z: -94.5 }, { type: 'pot', x: -2.2, z: -47 },
    { type: 'table', x: 38, z: -84.4 }, { type: 'table', x: 40.4, z: -83.8 }, { type: 'table', x: 36.6, z: -86.4 }, { type: 'fountain', x: 44.4, z: -96.5 }, { type: 'tree', x: 51.5, z: -99 },
    { type: 'bollard', x: 50.8, z: -88 }, { type: 'bollard', x: 43.2, z: -82.3 }, { type: 'bollard', x: -2, z: -15.6 }, { type: 'bollard', x: 1.95, z: -15.6 },
    { type: 'pole', x: 3.4, z: -8.3 },
    { type: 'line', a: [-1.9,-32], b: [3,-31.5] }, { type: 'line', a: [15,-51.4], b: [15.4,-56.5] }, { type: 'line', a: [43.8,-73], b: [49,-73.5] }, { type: 'line', a: [30,-50.3], b: [30.2,-55.4] }
  ],
  bay: { x: 70, z: -89.2, heading: E, length: 6.2, width: 2.2 },
  signals: [{ x: 3.4, z: -8.3 }, { x: .5, z: -14.2, hang: 3.6 }]
};
const SCENARIOS = [{
  id: 'home', title: 'Home from work', brief: 'Wait for green. Up the alley, right, left, then right across the little square. Park along the wall.',
  cars: ['city65','saloon66'], car: 'city65', weather: 'clear', time: 'sunset', city: alleys,
  start: { x: 1.8, z: -4.2, heading: 0 }, stopLine: -7.1, bay: alleys.bay,
  turns: [{ x: .2, z: -49, text: 'Turn right', dir: 1 }, { x: 40.5, z: -52.5, text: 'Turn left', dir: -1 }, { x: 46.3, z: -84.2, text: 'Turn right', dir: 1 }, { x: 70, z: -89.2, text: 'Park by the wall', dir: 0 }],
  path: [[1.8,-4.2],[1.8,-8],[1,-13],[.25,-19],[.5,-30],[.65,-36],[.35,-43],[.2,-46],...arc(6.1,-49,5.9,Math.PI,Math.PI*1.5),[15,-54],[25,-53.1],[36,-52.55],...arc(40.5,-58.7,6.2,Math.PI/2,0),[46.6,-70],[46.4,-79],...arc(53.2,-84.2,6.9,Math.PI,Math.PI*1.5),[58,-91],[61,-90.6],[64.5,-89.75],[67.5,-89.3],[70,-89.2],[70.4,-89.2]],
  par: 30, limit: 90
}];
root.City = { makeCity, SCENARIOS };
})(typeof module === 'undefined' ? window : module.exports);
