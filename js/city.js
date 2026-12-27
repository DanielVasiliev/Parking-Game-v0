// A place is a set of building blocks (polygons seen from above); whatever is left between them is
// road. Ground height, bumps, grip and obstacles come from here for both the physics and the 3D view.
(function (root) {
'use strict';
const Q = root.Quarters||require('./quarters.js').Quarters, { cut, curve } = root.Layout||require('./layout.js').Layout;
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
  const boxes = def.blocks.map(b => [Math.min(...b.map(p => p[0])), Math.max(...b.map(p => p[0])), Math.min(...b.map(p => p[1])), Math.max(...b.map(p => p[1])), b]);
  // A coarse grid that knows which blocks and sidewalks are worth asking about, so a big town costs no more per question than a small one.
  const GRID = 8, [gx, gz] = def.bounds, gw = Math.ceil((def.bounds[2]-gx)/GRID)+2, gh = Math.ceil((def.bounds[3]-gz)/GRID)+2, slot = (x, z) => clamp(Math.floor((x-gx)/GRID)+1, 0, gw-1)+clamp(Math.floor((z-gz)/GRID)+1, 0, gh-1)*gw;
  const sorted = (list, box) => { const out = Array.from({ length: gw*gh }, () => []); for (const q of list) { const [a, b, c, d] = box(q), at = v => clamp(Math.floor((v-gx)/GRID)+1, 0, gw-1), to = v => clamp(Math.floor((v-gz)/GRID)+1, 0, gh-1); for (let j = to(c); j <= to(d); j++) for (let i = at(a); i <= at(b); i++) out[i+j*gw].push(q); } return out; };
  const near = sorted(boxes, b => b);
  // Most squares of that grid are all street or all houses (0 or 1); only those a wall runs through (2) need the exact shape.
  const crosses = (a, b, X, Z) => { let t0 = 0, t1 = 1; for (const [p, d, lo] of [[a[0], b[0]-a[0], X], [a[1], b[1]-a[1], Z]]) { const u = lo-.01, v = lo+GRID+.01; if (Math.abs(d) < 1e-9) { if (p < u || p > v) return false; continue; } const m = (u-p)/d, n = (v-p)/d; t0 = Math.max(t0, Math.min(m, n)); t1 = Math.min(t1, Math.max(m, n)); } return t0 <= t1; };
  const full = near.map((list, k) => { const i = k%gw, j = Math.floor(k/gw), X = gx+(i-1)*GRID, Z = gz+(j-1)*GRID; if (!i || !j || i === gw-1 || j === gh-1) return 2; if (list.some(b => b[4].some((a, n) => crosses(a, b[4][(n+1)%b[4].length], X, Z)))) return 2; return list.some(b => within(b[4], X+GRID/2, Z+GRID/2)) ? 1 : 0; });
  const inside = (x, z) => { const k = slot(x, z); if (full[k] < 2) return full[k] === 1; for (const b of near[k]) if (x >= b[0] && x <= b[1] && z >= b[2] && z <= b[3] && within(b[4], x, z)) return true; return false; };
  const zone = (x, z) => { for (const s of def.surfaces) if (s.r ? Math.hypot((x-s.x)/s.r[0], (z-s.z)/s.r[1]) < 1 : x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1) return s.type; return 'cobble'; };
  const floor = (x, z) => { for (const s of def.surfaces) if (!s.r && x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1) return s.type; return 'cobble'; }; // without the loose gravel lying on top
  // The slope plus unevenness you can see: long dips, shorter waves and patches that have sunk. "rough" scales it all.
  const rough = def.rough, dips = sorted(def.sunk, s => [s[0]-s[2], s[0]+s[2], s[1]-s[3], s[1]+s[3]]), sunk = (x, z) => { let h = 0; for (const s of dips[slot(x, z)]) { const d = Math.hypot((x-s[0])/s[2], (z-s[1])/s[3]); if (d < 1) h += s[4]*(1-d*d)**2; } return h; };
  const slope = (x, z) => { const k = z > -15 ? .5 : 1; return def.base(x, z)+rough*k*(.1*(noise(x*.21+7, z*.21)-.5)+.06*(noise(x*.5, z*.5)-.5))-rough*sunk(x, z); };
  // A street of low, deep steps, in flights with landings between them. "a" is the foot and "b" the top of it.
  const stairs = (def.stairs||[]).map(q => { const long = Math.hypot(q.b[0]-q.a[0], q.b[1]-q.a[1]), u = [(q.b[0]-q.a[0])/long, (q.b[1]-q.a[1])/long], y0 = slope(...q.a), y1 = slope(...q.b), n = Math.round((y1-y0)/q.rise), rise = (y1-y0)/n, END = 3.4, rest = (long-END*2-(n-q.flights)*q.tread)/(q.flights-1), at = []; let s = END; for (let i = 0; i < n; i++) { at.push(s); s += (i+1)%Math.ceil(n/q.flights) ? q.tread : rest; } const r = q.wide/2+.5; return { ...q, long, u, y0, rise, at, x0: Math.min(q.a[0], q.b[0])-r, x1: Math.max(q.a[0], q.b[0])+r, z0: Math.min(q.a[1], q.b[1])-r, z1: Math.max(q.a[1], q.b[1])+r }; });
  const step = (x, z) => { for (const q of stairs) { if (x < q.x0 || x > q.x1 || z < q.z0 || z > q.z1) continue; const X = x-q.a[0], Z = z-q.a[1], s = X*q.u[0]+Z*q.u[1]; if (s < 0 || s > q.long || Math.abs(X*q.u[1]-Z*q.u[0]) > q.wide/2+.4) continue; return { q, s }; } return null; };
  const smooth = (x, z) => { const h = slope(x, z), on = stairs.length ? step(x, z) : null; if (!on) return h; const { q, s } = on; let y = q.y0; for (const p of q.at) { if (s < p) break; y += q.rise*Math.min(1, (s-p)/.06); } return h+(y-h)*ease(Math.min(s, q.long-s), .3, 2); };
  // Raised sidewalks: a strip between a line along the houses and a kerb line.
  const walks = def.walks.map(w => { const poly = [...w.wall, ...w.kerb.slice().reverse()], xs = poly.map(p => p[0]), zs = poly.map(p => p[1]); return { ...w, poly, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) }; });
  const strips = sorted(walks, w => [w.x0, w.x1, w.z0, w.z1]), walkAt = (x, z) => { for (const w of strips[slot(x, z)]) if (x > w.x0 && x < w.x1 && z > w.z0 && z < w.z1 && within(w.poly, x, z)) return w; return null; };
  const kerbGap = (w, x, z) => { let d = 9; for (let i = 1; i < w.kerb.length; i++) { const [a, b] = w.kerb[i-1], [p, q] = w.kerb[i], l = (p-a)**2+(q-b)**2, t = clamp(((x-a)*(p-a)+(z-b)*(q-b))/l, 0, 1); d = Math.min(d, Math.hypot(x-a-(p-a)*t, z-b-(q-b)*t)); } return d; };
  const ground = (x, z) => smooth(x, z)+(walkAt(x, z)?.height||0);
  const holes = def.holes, drains = def.drains, dug = def.trench;
  const lumps = []; // people lying on the road, kept up to date by crash.js: line x0, z0, x1, z1, height, half width
  function height(x, z) {
    const w = walkAt(x, z), t = w ? '' : zone(x, z); let h = smooth(x, z), most = 0;
    if (w) h += w.height*Math.min(1, kerbGap(w, x, z)/.07)+.006*(noise(x*2, z*2)-.5);
    else if (t === 'cobble') h += rough*(.021*(noise(x*2.3+40, z*2.3)-.5)+.012*(noise(x*8.5, z*8.5)-.5)); // hand-laid stones
    else if (t === 'gravel') h += .03*(noise(x*2.1, z*2.1)-.5)+.012*(noise(x*7, z*7)-.5);
    else h += .008*(noise(x*1.4, z*1.4)-.5);
    if (!w) for (const o of holes) { const d = Math.hypot(x-o[0], z-o[1]); if (d < o[2]) h -= o[3]*(1-(d/o[2])**2); }
    if (!w) for (const d of drains) { const r = Math.hypot(x-d[0], z-d[1]); if (r < .36) h -= .022*Math.min(1, (.36-r)/.04); } // iron caps sit a little below the stones
    if (dug && x > dug.x0 && x < dug.x1 && z > dug.z0 && z < dug.z1) h -= .14*Math.min(1, Math.min(x-dug.x0, dug.x1-x, z-dug.z0, dug.z1-z)/.15); // a wheel sinks in, but gets out again
    for (const [a, b, c, d, up, r] of lumps) { const l = (c-a)**2+(d-b)**2, t = l ? clamp(((x-a)*(c-a)+(z-b)*(d-b))/l, 0, 1) : 0, q = Math.hypot(x-a-(c-a)*t, z-b-(d-b)*t)/r; if (q < 1) most = Math.max(most, up*(1-q*q)**2); }
    return h+most;
  }
  const bump = (x, z) => holes.some(o => Math.hypot(x-o[0], z-o[1]) < o[2]*.8) ? 2 : drains.some(d => Math.hypot(x-d[0], z-d[1]) < .34) ? 1 : 0;
  const puddle = (x, z) => weather.name !== 'Snow' && holes.some(o => (o[4] || weather.name === 'Rain') && Math.hypot(x-o[0], z-o[1]) < o[2]*.85); // liquid water under a wheel
  function surface(x, z) {
    if (walkAt(x, z)) return { mu: weather.grip.pavement, type: 'pavement', drag: weather.name === 'Snow' ? .02 : 0 };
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
  const MASS = { scooter: 95, pot: 22, table: 14, chair: 5, crate: 11, board: 7, bicycle: 15, bench: 38, bin: 9, barrier: 13, warning: 8, barrow: 32, tyres: 28, drum: 35, cart: 60 };
  const SIZE = { scooter: [.32,.88], pot: [.24,.24], table: [.42,.42], fountain: [1.25,1.25], bollard: [.14,.14], chair: [.2,.2], crate: [.3,.22], board: [.28,.2], bicycle: [.16,.85], bench: [.75,.22], bin: [.2,.2], basin: [.2,.2], pole: [.09,.09], tree: [.3,.3], bed: [1.6,1.6], barrier: [.62,.17], warning: [.26,.16], barrow: [.3,.62], sand: [.78,.68], stones: [.45,.4], stall: [1.25,.62], tyres: [.34,.34], drum: [.3,.3], timber: [.45,1.3], cart: [.55,.95], pump: [.27,.22] };
  for (const p of def.parked) { const c = root.CARS ? root.CARS[p.type] : require('./cars.js').CARS[p.type]; obstacles.push({ x: p.x, z: p.z, hx: c.width/2, hz: c.length/2, a: p.heading, kind: 'car', parked: p, body: { m: c.mass, I: c.mass*(c.length**2+c.width**2)/12, vx: 0, vz: 0, w: 0, awake: false } }); }
  for (const p of def.props) if (SIZE[p.type]) obstacles.push({ x: p.x, z: p.z, hx: SIZE[p.type][0], hz: SIZE[p.type][1], a: p.heading||0, kind: p.type, mass: MASS[p.type], prop: p });
  return { def, weather: weather.name, stairs, step, inside, zone, floor, base: def.base, smooth, ground, lumps, walks, walkAt, bump, puddle, height, surface, obstacles, walls, random, noise };
}

const arc = (cx, cz, r, a0, a1, n = 9) => Array.from({ length: n }, (_, i) => { const a = a0+(a1-a0)*i/(n-1); return [cx+r*Math.cos(a), cz+r*Math.sin(a)]; });
const E = Math.PI/2, S = Math.PI; // heading east

const uphill = [[1.8,40],[1.8,-8],[1,-13],[.25,-19],[.5,-30],[.65,-36],[.35,-43],[.2,-46],...arc(6.1,-49,5.9,Math.PI,Math.PI*1.5)], eastward = [[15,-54],[25,-53.1],[36,-52.6],[48,-52.7],[70,-53],[78,-55.2],[88,-59],[121,-59]]; // where the way up from the lights leads
// Tables with their chairs and, now and then, a guest. Angles go around the table; a guest is given as a "look". At a table with "toast" the guests have a bottle of Prosecco.
const seats = (x, z, list, table = {}) => { const props = [{ type: 'table', x, z, ...table }], people = []; for (const [a, look] of list) { const r = table.toast ? .62 : .68, p = { x: x+r*Math.sin(a), z: z-r*Math.cos(a) }, face = a+Math.PI; props.push({ type: 'chair', ...p, heading: face }); if (look !== undefined) people.push({ ...p, face, pose: 'sit', look, ...table.toast && { toast: [x, z] } }); } return { props, people }; };
const cafe = [seats(38, -84.4, [[1.73,0],[-1.1]]), seats(40.4, -83.8, [[-1.74,2],[1.6]]), seats(36.4, -83.6, [[2.6],[-1]])];
const patio = [seats(42.7, -100.4, [[-1.57],[1.57],[0]], { cloth: '#b8483c' }), seats(45, -100.5, [[-1.57,4],[1.57,2],[0,7]], { cloth: '#b8483c', toast: true }), seats(47.3, -100.7, [[-1.57],[1.57]], { cloth: '#b8483c' }), seats(51.2, -100.9, [[-1.57,1],[1.57],[0,9]], { cloth: '#b8483c' }), seats(49.6, -98.4, [[-1.57],[1.57,5]], { cloth: '#b8483c' })];
const corner = [seats(138.5, -6.2, [[-.3,3],[2.9]]), seats(138.5, -13.6, [[.2],[-2.8,7]])];
const red = { cloth: '#b8483c' }, green = { cloth: '#5a7a58' }, eating = [seats(210.6, 112.8, [[0,3],[S,1]], { ...red, toast: true }), seats(210.6, 115.4, [[0],[S]], red), seats(210.4, 118, [[0,8],[S]], red), seats(255.8, 134.2, [[0],[S,7]], green), seats(255.8, 137, [[0,4],[S,0]], green), seats(255.6, 140, [[0],[S]], green), seats(255.6, 107.6, [[1.2,9],[-1.6]]), seats(255.8, 111, [[.3]]), seats(199.6, -79.4, [[E,2],[-E,6]], { ...red, toast: true }), seats(201.9, -78.6, [[.3],[S]])]; // tables on the market and the church square
// Ways through the houses of the first quarter: two alleys for people on foot and a staircase, wide enough for a small car. "blocks" below are cut open for them.
const stair = { a: [98,-15.4], b: [87.6,-58.4], wide: 4.4, rise: .13, tread: .85, flights: 4 }, through = list => { for (const [path, wide] of [[curve([[34,-12],[37,4],[31,20],[36,34],[33,47]]), 3.2], [curve([[-2,14],[-20,9],[-34,22],[-56,18]]), 3.2], [[[98.6,-12.9],[86.9,-61.3]], stair.wide]]) list = cut(list, path, wide); return list; };
const alleys = {
  traffic: {
    lines: { // a line along the road; everyone drives on the right
      // Three closed circuits. "avenue" runs up and down the wide street and round the trees at its ends, "round" and "back" go around the whole town, one each way.
      avenue: [[-51,-9.4],[122,-9.4],...arc(131,-10.9,4.9,2.55,-2.55,17),[122,-12.35],[-52,-12.35],...arc(-61,-10.9,4.9,-.59,-5.69,17),[-51,-9.4]],
      round: [...uphill, ...eastward.slice(0, -1),[118,-59],...arc(121.1,-54.8,4.2,-Math.PI/2,0,7),[125.6,-42],[125.9,-35],[125.8,-24],...arc(120.6,-17.4,5.1,0,Math.PI/2,8),[100,-12.35],[-52,-12.35],...arc(-61,-10.9,4.9,-.59,-Math.PI-.7,11),[-62.5,-4.7],[-60.2,-1.2],[-58.7,3],[-58.3,8],[-58.3,36],...arc(-53.8,43.8,4.5,Math.PI,Math.PI/2,7),[-30,48.3],...arc(-2.7,43.8,4.5,Math.PI/2,0,7),[1.8,40]],
      down: [[-.4,-99],[.1,-84],[.6,-77],[.95,-72.5],[.98,-62.5],[1.05,-60.2],...arc(5.2,-59.1,4.1,Math.PI,Math.PI/2),[9,-54.7],...eastward.slice(0, 4)], // joins "round" at its end
      back: [[128.2,-64],[127.9,-78],[128.1,-93.8],...arc(123.9,-93.8,4.2,0,-Math.PI/2,7),[104,-97.6],[86,-92.9],[72,-92.6],[62,-93.1],[54,-93.3],[50,-93.2],...arc(49.6,-88.4,4.8,-Math.PI/2,-Math.PI,7),[44.9,-78],[44.95,-66],[45.1,-59.5],...arc(41,-59.6,4.1,0,Math.PI/2,6).map(p => [p[0]-.2,p[1]+1.2]),[37,-54.08],[31,-54.1],[25,-54.5],[15,-55.6],[7,-56.2],...arc(5,-49.8,6.5,-Math.PI/2,-Math.PI,7),[-1.2,-46],[-.95,-37],[-.75,-28],[-.8,-20],[-1.7,-13],[-1.8,-6],[-1.8,38],...arc(-6,41,4.2,0,Math.PI/2,7),[-30,45.2],...arc(-50.9,41,4.2,Math.PI/2,Math.PI,7),[-55.1,20],...arc(-50.9,-5.2,4.2,Math.PI,Math.PI*1.5,7),[-30,-9.4],[122,-9.4],...arc(131,-10.9,4.9,2.55,-.7,12),[131.2,-19],[129,-24],[128.4,-32],[129,-42],[128.4,-56],[128.2,-64]],
      ...Q.lines
    },
    lights: { avenue: [{ at: [-5.8,-9.4] }, { at: [6.1,-12.35] }], round: [{ at: [1.8,-6.6], own: true }, { at: [6.1,-12.35] }], back: [{ at: [-1.72,-15.2], own: true }, { at: [-5.8,-9.4] }] }, // where they stop for red; "own" is the player's street
    riders: [ // "at" is where they start, "wait" seconds after green, "then" the line they take when theirs ends
      { line: 'avenue', type: 'saloon66', paint: '#7f8d92', at: [-18,-9.4], speed: 8 }, { line: 'avenue', type: 'city65', paint: '#b7a98a', at: [-31,-9.4], speed: 7.5 }, { line: 'avenue', type: 'city65', paint: '#5f7466', at: [-45,-9.4], speed: 8 },
      { line: 'avenue', type: 'city65', paint: '#a24a3a', at: [17,-12.35], speed: 7.5 }, { line: 'avenue', type: 'bike', paint: '#39453f', look: 1, at: [8,-12.35], speed: 3.6 }, { line: 'avenue', type: 'saloon66', paint: '#ded8c6', at: [37,-12.35], speed: 8 },
      { line: 'round', type: 'saloon66', paint: '#4e5f73', at: [1.8,34], speed: 6 }, { line: 'down', then: 'round', type: 'city65', paint: '#c9b26a', at: [-.35,-96], speed: 4.6, wait: 1.5 }, { line: 'back', type: 'scooter', paint: '#9fb4a6', look: 0, at: [87.3,-93.2], speed: 5.4, wait: 1 },
      { line: 'round', type: 'city65', paint: '#8a5a4a', at: [-58.3,20], speed: 6.4 }, { line: 'back', type: 'scooter', paint: '#b5483a', look: 6, at: [128.4,-34], speed: 6 },
      ...Q.riders
    ],
    // In front of the bank: who stands where with what, a ring that the others walk, and what they call. The words on the signs are made up.
    rally: { stand: [{ x: -20.4, z: -24.6, face: Math.PI, look: 5, holds: { kind: 'horn' } }, { x: -22.3, z: -20.6, face: Math.PI, look: 0, holds: { kind: 'banner', text: 'IL CREDITO A CHI LAVORA', side: 0 } }, { x: -18.7, z: -20.6, face: Math.PI, look: 4, holds: { kind: 'banner', side: 1 } }, { x: -23.6, z: -22.3, face: Math.PI-.25, look: 9, holds: { kind: 'flag' } }, { x: -17.3, z: -22.5, face: Math.PI+.2, look: 7, holds: { kind: 'flag' } },
      { x: -21.9, z: -23, face: Math.PI-.1, look: 3, holds: { kind: 'sign', text: 'PANE\nE LAVORO' } }, { x: -19, z: -23.1, face: Math.PI+.12, look: 1, holds: { kind: 'sign', text: 'CASE\nPER TUTTI' } }],
      ring: Array.from({ length: 33 }, (_, i) => { const a = i*Math.PI/16; return [-20.5+Math.sin(a)*4.6, -18.1-Math.cos(a)*1.1]; }), walk: [{ look: 8, holds: { kind: 'sign', text: 'SALARI\nGIUSTI' } }, { look: 2, holds: { kind: 'sign', text: 'PACE' } }, { look: 6, holds: { kind: 'sign', text: 'TERRA\nE LAVORO' } }, { look: 4, holds: { kind: 'sign', text: 'SCUOLE\nNON BANCHE' } }],
      songs: [{ call: 'pane', answer: 'lavoro', times: 4 }, { call: 'pace', answer: 'pace', times: 3 }, { call: 'lavoro', answer: 'diritti', times: 4 }, { call: 'unità', answer: 'unità', times: 3 }] },
    people: [ // "path" is walked back and forth, or once; "when" = [x, z, distance of the player that sets them off]
      { path: [[4.7,-6.5],[-4.8,-6.5],[-5.3,-4],[-5.3,34]], once: true, look: 0, speed: 1.55 }, { path: [[-2.6,-6.75],[4.9,-6.75],[5.3,-4],[5.3,30]], once: true, look: 2, speed: 1.55 },
      { path: [[-5.3,28],[-5.3,-4]], look: 3 }, { path: [[5.3,24],[5.3,6]], look: 6 }, { path: [[9,-14.4],[44,-14.4]], look: 5 }, { path: [[-9,-14.4],[-42,-14.4]], look: 4 }, { path: [[10,-7.2],[46,-7.2]], look: 7 },
      { path: [[2.3,-30],[2.72,-40.5]], look: 9 }, { x: -1.95, z: -39.5, face: 1.9, look: 8 }, { path: [[26.6,-55.28],[26.3,-51.1]], when: [26,-53,19], once: true, look: 7, speed: 1.7 },
      { path: [[48.65,-68],[48.75,-81]], look: 4 }, ...cafe.concat(patio).flatMap(t => t.people), { x: 41.6, z: -82.6, face: 2.6, look: 1 },
      { path: [[43.4,-90],[52.8,-96.4]], when: [46.4,-82,14], once: true, look: 3, speed: 1.7 }, { x: 46.3, z: -97.6, face: -1.2, look: 6 }, { x: -.62, z: -67.7, face: -E, look: 3, act: 'dig' }, { x: -.72, z: -69.9, face: -.5+Math.PI, look: 8, act: 'lean' }, { path: [[62,-94.05],[83,-94.2]], look: 5 },
      { path: [[-52.8,-2],[-52.8,38]], look: 6 }, { path: [[-48,42.8],[-10,42.8]], look: 9 }, { path: [[122.9,-18],[123.6,-34],[122.7,-53]], look: 4 }, { path: [[62,-14.4],[118,-14.4]], look: 2 }, ...corner.flatMap(t => t.people), ...Q.people, ...eating.flatMap(t => t.people)
    ]
  },
  // Someone in uniform rides in from the far street, stops by the parked cars at second "arrive" of the run and writes them up. With at least one ticket
  // given they wait at the "post" until the player is within "near" metres, then ride on to the next stop and work there.
  officer: { line: 'patrol', type: 'scooter', paint: '#46525c', arrive: 28, near: 13, stops: [{ cars: [[165.2,-60.2],[165.2,-56.3]], post: [167.6,-54.6,0] }, { line: 'beat', cars: [[38.6,-94.3],[36.2,-94.5]], beat: [[41.4,-93.4,E],[41,-86.6,E+.6],[48.4,-97,-2.2]] }] },
  trench: { x0: -2.02, z0: -71, x1: -1.02, z1: -66, deep: .62 }, // road works: the paving is up
  station: Q.station,
  landmarks: [...Q.landmarks, { kind: 'office', x: -37.5, z: -29, w: 19, n: [0, 1], step: 1.6 }, { kind: 'bank', x: -20.5, z: -29, w: 15, n: [0, 1], step: 1.6 }],
  flags: [...Q.flags, { x: -41.9, z: -29, y: 7.3, kind: 'country', n: [0, 1] }, { x: -33.1, z: -29, y: 7.3, kind: 'town', n: [0, 1] }, { x: -2.35, z: -19.5, y: 4.5, kind: 'country' }, { x: 33, z: -50.2, y: 4.7, kind: 'town' }, { x: 38.3, z: -101.6, y: 4.5, kind: 'country' }, { x: 40.6, z: -101.8, y: 4.5, kind: 'town' }], // a point on a wall and the height of the bracket
  rough: 1, // 0 is a billiard table, 1.5 is punishing
  sunk: [[.2,-23,1.6,1.3,.05],[-.6,-33.5,1.2,1.8,.055],[1.2,-41.5,1.3,1.2,.05],[9.5,-54.6,1.7,1.2,.05],[20,-54.6,1.5,1.2,.045],[37.5,-52.8,1.8,1.3,.055],[47.4,-61.8,1.3,1.6,.05],[45.6,-80,1.6,1.4,.055],[61.5,-91.8,1.8,1.3,.05],[1.5,-12.5,1.8,1,.035],[-57.5,14,1.6,2,.05],[-35,46.6,2,1.4,.05],[126.6,-46,1.6,1.8,.05],[126,-84,1.6,2,.055],...Q.sunk], // x, z, half-sizes, depth
  zebras: [{ x: .4, z: -6, hx: 4.6, hz: .8 }, ...[-30, 30, 88].map(x => ({ x, z: -10.9, hx: 1.2, hz: 3.2 }))], // painted crossings: middle and half sizes
  tongue: 'it', // the language people call out in, see sounds/
  seed: 77, bounds: [-72, -106, 354, 236],
  base: (x, z) => { const w = ease(x, 134, 172), s = -1.6*ease(z, 52, 112); if (w === 1) return s+hill(z); const h = near(x, z); return s+h+(hill(z)-h)*w;
    function hill(z) { return .6*ease(-z, 9, 24)+3.6*ease(-z, 22, 54)+.7*ease(-z, 80, 96); } // the church stands on a level terrace above the avenue
    function near(x, z) { const far = ease(x, 100, 122), up = 3.9*ease(-z, 12, 52), side = ease(-z, 30, 50), long = ease(-z, 9, 60); return up+(3.9*long-up)*far+2.3*ease(-z, 56, 84)+.016*(x-34*ease(x, 92, 128))*(side+(long-side)*far)-1.5*ease(x, 58, 100)*ease(-z, 68, 86); } }, // the far street climbs more evenly
  stairs: [stair],
  blocks: [...through([
    [[-6,-6.5],[-52,-6.5],[-52,42],[-6,42]],
    [[6,-6.5],[58,-6.5],[58,7],[62,7],[62,5.4],[80,5.4],[80,7],[84,7],[84,-6.5],[122,-6.5],[122,-1],[121.5,20],[120.5,41.2],[100,42.5],[60,43.5],[30,42.5],[6,42]], // with the forecourt of the theatre
    [[-2.6,-15],[-1.8,-35],[-2.5,-52],[-2.9,-75],[-3,-101],[-52,-101],[-52,-21],[-52,-15],[-47,-15],[-47,-29],[-46.95,-29],[-46.95,-27.4],[-28,-27.4],[-13.05,-27.4],[-13.05,-29],[-13,-29],[-13,-15]], // with the square in front of the office and the bank
    [[2.4,-15],[3.1,-35],[2.9,-49.5],[5.2,-52.3],[25,-50.5],[43,-49.8],[70,-50],[90,-56],[122,-56],[123.2,-35],[122,-15]],
    [[2.2,-57.8],[25,-55.6],[42.5,-55],[44.2,-56.8],[43.6,-80],[34,-82],[33.5,-97],[1.5,-97],[1.6,-75]],
    [[49.6,-55.5],[70,-56],[88,-62],[122,-62],[122.4,-78],[122,-94],[105,-94],[85,-88],[58,-88],[51.5,-86.6],[49.2,-83.5],[49,-75]],
    [[-52,-101],[34,-101.2],[56,-103],[58,-94.8],[85,-95],[105,-101],[124.5,-101.3],[150,-101.2],[172,-99.8],[215,-96.8],[262,-99],[300,-95.5],[331,-90.5],[331,-140],[-52,-140]],
    [[-52,-21],[-70,-21],[-90,-21],[-90,-130],[-52,-130]], [[-70,-21],[-70,-3],[-64.5,.5],[-60.4,6],[-60,24],[-60.3,44],[-60,70],[-61,100],[-60.4,124],[-61.4,160],[-60,199],[-90,199],[-90,-21]]
    ]), ...Q.blocks
  ],
  walks: [
    { height: .13, wall: [[6,42],[6,-5.6],[6,-6.5],[6.6,-6.5],[8,-6.5],[58,-6.5]], kerb: [[4.5,43.5],[4.5,-6.3],[4.75,-7.2],[5.3,-7.75],[6.2,-8],[58,-8]] },
    { height: .13, wall: [[84,-6.5],[122,-6.5],[122,-1],[121.5,20],[120.5,41.2],[100,42.5],[60,43.5],[30,42.5],[6,42]], kerb: [[84,-8],[123.3,-8],[123.3,-1],[122.8,20],[121.8,42.6],[100,44],[60,45],[30,44],[4.5,43.5]] }, ...Q.walks,
    { height: .13, wall: [[-52,-6.5],[-8,-6.5],[-6.6,-6.5],[-6,-6.5],[-6,-5.6],[-6,42],[-6,42],[-52,42],[-52,42],[-52,-6.5]], kerb: [[-53.5,-8],[-6.2,-8],[-5.3,-7.75],[-4.75,-7.2],[-4.5,-6.3],[-4.5,42.4],[-5.6,43.5],[-52.4,43.5],[-53.5,42.4],[-53.5,-8]] },
    { height: .13, wall: [[-52,-21],[-52,-15],[-47,-15]], kerb: [[-53.2,-21],[-53.2,-13.8],[-47,-13.8]] }, { height: .13, wall: [[-13,-15],[-2.6,-15]], kerb: [[-13,-13.8],[-3.1,-13.8]] },
    { height: .13, wall: [[2.4,-15],[122,-15],[122,-15],[123.2,-35],[122,-56]], kerb: [[3,-13.8],[122.2,-13.8],[122.9,-14.5],[124.1,-35],[122.9,-56]] },
    { height: .09, wall: [[2.45,-16.4],[3.1,-35],[2.93,-47]], kerb: [[1.72,-16.4],[2.32,-35],[2.2,-47]] },
    { height: .09, wall: [[49.55,-57.5],[49,-75],[49.2,-83.4]], kerb: [[48.7,-57.5],[48.15,-75],[48.35,-82.8]] },
    { height: .1, wall: [[58.5,-94.81],[85,-95]], kerb: [[59.2,-93.6],[84.6,-93.75]] }
  ],
  surfaces: [...Q.surfaces, { type: 'cobble', x0: 28.6, x1: 39.6, z0: -6.4, z1: 41.6 }, { type: 'cobble', x0: -51.8, x1: -6.1, z0: 6, z1: 25 }, { type: 'asphalt', x0: -52, x1: 122, z0: -15, z1: 44 }, { type: 'gravel', x: 24, z: -53, r: [4.6,2.1] }, { type: 'gravel', x: 47.4, z: -72, r: [1.7,3.4] }],
  holes: [[2.3,-10.4,.5,.07],[1.1,-27,.48,.08,1],[12.6,-54.9,.46,.075],[46,-66,.5,.08,1],[-56.6,24,.5,.075],[127.2,-70,.5,.08,1],...Q.holes], // x, z, radius, depth, 1 = holds water in dry weather too
  drains: [[-.6,-11.6],[.95,-20.5],[-.15,-38.5],[17,-53.1],[33,-53.3],[46.1,-76.5],[56,-91.6],[-56.8,4],[-24,46.8],[127,-30],[126,-90],...Q.drains], // sewer caps
  parked: [
    { x: -3.6, z: 6, heading: Math.PI, type: 'city65', paint: '#e8e4d6' }, { x: -3.6, z: 11, heading: Math.PI, type: 'city65', paint: '#8c9a7c' }, { x: 3.7, z: 9, heading: 0, type: 'city65', paint: '#7e8f96' },
    { x: 36.2, z: -94.5, heading: .05, type: 'city65', paint: '#a63e33' }, { x: 38.6, z: -94.3, heading: -.04, type: 'saloon66', paint: '#c9c2b0' }, { x: -1.75, z: -78.5, heading: Math.PI, type: 'city65', paint: '#4d6076' },
    { x: -68.4, z: -18.6, heading: .1, type: 'city65', paint: '#c98f4e' }, { x: 131.2, z: 26, heading: 0, type: 'city65', paint: '#5f7a86' }, { x: 114, z: -100.1, heading: E+.03, type: 'saloon66', paint: '#7d8a74' }, ...Q.parked
  ],
  arches: [{ a: [-1.8,-36.9], b: [3.05,-36.9], deep: 3.3 }], // a room built across the street, from wall to wall
  shops: [ // a point on a house wall, the width of the front and the trade, see shops.js
    { x: -6, z: -1.4, w: 4.2, kind: 'bar' }, { x: -7.6, z: -15, w: 4.4, kind: 'alimentari' }, { x: 8.4, z: -15, w: 4.2, kind: 'fiori' }, { x: -2.2, z: -24.5, w: 4, kind: 'sartoria' }, { x: 2.96, z: -31, w: 4.2, kind: 'libri' },
    { x: 7.2, z: -57.32, w: 4.2, kind: 'frutta' }, { x: 18, z: -51.13, w: 4.2, kind: 'forno' }, { x: 49.15, z: -70, w: 4.2, kind: 'scarpe' }, { x: 38.6, z: -81.04, w: 4.2, kind: 'bar' }, { x: 46.9, z: -102.26, w: 5, kind: 'trattoria' }, { x: 68.6, z: -94.88, w: 4.4, kind: 'vino' },
    { x: 140, z: -10, w: 4.4, kind: 'bar' }, { x: -60.2, z: 15, w: 4.2, kind: 'vino' }, { x: -28, z: 42, w: 4.2, kind: 'alimentari' }, { x: 130.9, z: -35, w: 4.2, kind: 'libri' },
    ...Q.shops
  ],
  props: [
    ...cafe.concat(patio, corner, eating).flatMap(t => t.props), ...Q.props, { type: 'bed', x: 131, z: -10.9 }, { type: 'bed', x: -61, z: -10.9, heading: 2 },
    { type: 'pot', x: 139.4, z: -8 }, { type: 'pot', x: 139.4, z: -12 }, { type: 'bench', x: -69.3, z: -9, heading: E }, { type: 'bench', x: -69.3, z: -13, heading: E }, { type: 'bin', x: -69.5, z: -11 }, { type: 'scooter', x: -52.6, z: 27, heading: 0, paint: '#a8b49a' }, { type: 'bicycle', x: -35, z: 42.4, heading: E, paint: '#54443a' }, { type: 'bicycle', x: 130.4, z: -54, heading: 0, paint: '#3a4f48' }, { type: 'scooter', x: 129.9, z: -72, heading: .03, paint: '#c9bfa2' },
    { type: 'pot', x: -59.6, z: 11.2 }, { type: 'pot', x: -59.6, z: 19 }, { type: 'pot', x: -14, z: 49.2 }, { type: 'pot', x: -15, z: 49.2 }, { type: 'pot', x: 122.8, z: -74 }, { type: 'pot', x: 122.8, z: -75 }, { type: 'pot', x: 130.1, z: -48 }, { type: 'crate', x: -31.2, z: 42.35, fill: '#c8432f' }, { type: 'crate', x: -24.9, z: 42.35, fill: '#7a9a3c' }, { type: 'bench', x: -44, z: 42.5, heading: Math.PI }, { type: 'cat', x: -20, z: 49.4, heading: 1.4 }, { type: 'bin', x: -50, z: 42.4 },
    { type: 'line', a: [-60,30], b: [-52,30.6] }, { type: 'line', a: [-40,42], b: [-39.5,50.1] }, { type: 'line', a: [122.4,-80], b: [130.2,-80.5] }, { type: 'line', a: [122.8,-41], b: [130.8,-40.6] },
    { type: 'pot', x: 41.2, z: -100.6 }, { type: 'pot', x: 41.2, z: -99.4 }, { type: 'pot', x: 52.6, z: -100.4 }, { type: 'pot', x: 41.3, z: -98.3 }, { type: 'board', x: 48.5, z: -100.6, heading: .1 }, { type: 'board', x: -5.35, z: -4.1, heading: 2.5 }, { type: 'board', x: 71.3, z: -94.3, heading: .5 },
    { type: 'crate', x: 5.7, z: -57.12, heading: -.09, fill: '#d98a2c' }, { type: 'crate', x: 6.4, z: -57.07, heading: -.09, fill: '#c8432f' }, { type: 'crate', x: 7.1, z: -57, heading: -.09, fill: '#7a9a3c' }, { type: 'crate', x: 6.6, z: -14.7, fill: '#c8485a', plant: true }, { type: 'crate', x: 7.3, z: -14.7, fill: '#e0b83a', plant: true }, { type: 'crate', x: 8, z: -14.7, fill: '#e8e0d0', plant: true }, { type: 'crate', x: -9.4, z: -14.7, fill: '#e0c04a' }, { type: 'crate', x: 67, z: -94.55, heading: .02, fill: '#4a1a20', bottles: true }, { type: 'crate', x: 19.3, z: -51.4, heading: -.09, fill: '#c08a4c' },
    { type: 'bicycle', x: 4.6, z: -14.72, heading: E, paint: '#3a4f48' }, { type: 'bicycle', x: 48.75, z: -63.4, heading: .02, paint: '#6b2f2a' }, { type: 'bicycle', x: 61.5, z: -94.62, heading: E+.01, paint: '#33404f' }, { type: 'bicycle', x: -10.6, z: -6.85, heading: E, paint: '#4a4036' },
    { type: 'bench', x: 5.55, z: -.4, heading: -E }, { type: 'bench', x: 37, z: -100.9, heading: Math.PI+.08 }, { type: 'bin', x: 5.7, z: -2 }, { type: 'bin', x: 58.9, z: -94.35 }, { type: 'bin', x: 2.72, z: -23.4 }, { type: 'basin', x: 44.05, z: -59.6 }, { type: 'basin', x: 3.1, z: -14.72 }, { type: 'cat', x: 39.6, z: -101.35, heading: 1.2 }, { type: 'cat', x: 2.85, z: -36.8, heading: 0, paint: '#c98a4c' },
    { type: 'scooter', x: -1.72, z: -28, heading: .06, paint: '#b9c8bd' }, { type: 'scooter', x: 2.35, z: -43, heading: Math.PI-.1, paint: '#c0473a' }, { type: 'scooter', x: 34, z: -54.93, heading: E+.02, paint: '#d8cfb4' }, { type: 'scooter', x: 60.2, z: -88.5, heading: E, paint: '#5f7f8c' },
    { type: 'pot', x: -1.75, z: -20 }, { type: 'pot', x: -1.7, z: -21 }, { type: 'pot', x: 9.5, z: -52.4 }, { type: 'pot', x: 44.4, z: -67 }, { type: 'pot', x: 44.4, z: -68 }, { type: 'pot', x: 48.6, z: -66.5 },
    { type: 'pot', x: 2.6, z: -27.2 }, { type: 'pot', x: 2.55, z: -28 }, { type: 'pot', x: 29.4, z: -55 }, { type: 'pot', x: 30.3, z: -55 }, { type: 'pot', x: 64, z: -94.5 }, { type: 'pot', x: 65, z: -94.5 }, { type: 'pot', x: 72, z: -94.5 }, { type: 'pot', x: -2.2, z: -47 },
    { type: 'fountain', x: 44.4, z: -96.5 }, { type: 'tree', x: 54.4, z: -99.6 },
    { type: 'bollard', x: 50.8, z: -88 }, { type: 'bollard', x: 43.2, z: -82.3 }, { type: 'bollard', x: -2, z: -15.6 },
    { type: 'pole', x: 5, z: -7.15 },
    { type: 'barrier', x: -2, z: -62.4, heading: .05, lamp: true }, { type: 'barrier', x: -.82, z: -62.55, heading: -.08 }, { type: 'warning', x: -1.35, z: -61.6, heading: Math.PI-.08 }, { type: 'barrier', x: -.2, z: -64.9, heading: E+.04, lamp: true }, { type: 'barrier', x: -.18, z: -71.2, heading: E-.05 }, { type: 'barrier', x: -.75, z: -73, heading: .06, lamp: true }, { type: 'barrier', x: -2.1, z: -72.9, heading: -.05 },
    { type: 'sand', x: -1.85, z: -64.15 }, { type: 'stones', x: -.78, z: -64.75 }, { type: 'barrow', x: -.72, z: -71.6, heading: 1.35 },
    { type: 'line', a: [-2.2,-21.6], b: [2.6,-21.2] }, { type: 'line', a: [15,-51.4], b: [15.4,-56.5] }, { type: 'line', a: [43.8,-73], b: [49,-73.5] }, { type: 'line', a: [30,-50.3], b: [30.2,-55.4] }
  ],
  bay: { x: 165.2, z: -65.5, heading: S, length: 6.2, width: 2.2 },
  signals: [{ x: 5, z: -7.15 }, { x: .5, z: -14.2, hang: 3.6 }]
};
// Things put down along the walls of the outer quarters: move each one out until it stands clear of the houses.
{ const ROOM = { pot: .36, scooter: .5, bicycle: .3, bench: .42, bin: .34, crate: .34, tyres: .46, drum: .4, timber: .6, cart: .75, basin: .3 };
  for (const p of [...Q.props, ...Q.parked]) { const room = ROOM[p.type]||(Q.parked.includes(p) ? .95 : 0); if (!room || p.x === undefined) continue; let best = null;
    for (const b of alleys.blocks) for (let i = 0; i < b.length; i++) { const [a, c] = b[i], [d, e] = b[(i+1)%b.length], l = Math.hypot(d-a, e-c), t = clamp(((p.x-a)*(d-a)+(p.z-c)*(e-c))/l/l, 0, 1), x = a+(d-a)*t, z = c+(e-c)*t, far = Math.hypot(p.x-x, p.z-z); if (!best || far < best.far) { let n = [(e-c)/l, -(d-a)/l]; if (within(b, a+(d-a)*.5+n[0]*.2, c+(e-c)*.5+n[1]*.2)) n = [-n[0], -n[1]]; best = { far, x, z, n }; } }
    if (best && (best.far < room || alleys.blocks.some(b => within(b, p.x, p.z)))) { p.x = +(best.x+best.n[0]*room).toFixed(2); p.z = +(best.z+best.n[1]*room).toFixed(2); } } }
const SCENARIOS = [{
  id: 'home', title: 'Home from work', brief: 'Wait for green, follow the line through the alleys and up to the church square, and park by the wall.',
  cars: ['city65','saloon66'], car: 'city65', weather: 'clear', time: 'sunset', city: alleys,
  start: { x: 1.8, z: -4.2, heading: 0 }, stopLine: -7.1, bay: alleys.bay,
  path: [[1.8,-4.2],[1.8,-8],[1,-13],[.25,-19],[.5,-30],[.65,-36],[.35,-43],[.2,-46],...arc(5.5,-48.7,5.3,Math.PI,Math.PI*1.5),[15,-53.8],[25,-53.1],[36,-52.55],...arc(40.5,-58.7,6.2,Math.PI/2,0),[46.6,-70],[46.4,-79],...arc(53.2,-84.2,6.9,Math.PI,Math.PI*1.5),[58,-90.9],[64,-90.3],[72,-90.1],[80,-90.2],[88,-91],[96,-93.4],[104,-95.7],[114,-96.7],[126,-96.3],[136,-95.7],[150,-95.4],[160,-94.9],[165,-94.5],...arc(166.3,-88.4,6.1,-E,0),[172.35,-86],[171.6,-82.6],[170.1,-79.3],[168.2,-76.4],[166.6,-73.8],[165.65,-71.2],[165.25,-68.6],[165.2,-66],[165.2,-65.1]],
  par: 60, limit: 600
}];
root.City = { makeCity, SCENARIOS };
})(typeof module === 'undefined' ? window : module.exports);
