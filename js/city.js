// A place is a set of building blocks (polygons seen from above); whatever is left between them is
// road. Ground height, bumps, grip and obstacles come from here for both the physics and the 3D view.
(function (root) {
'use strict';
const Town = root.Town||require('./town.js').Town, { beside } = root.Layout||require('./layout.js').Layout, Curbs = root.Curbs||require('./curbs.js').Curbs;
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const ease = (x, a, b) => { const t = clamp((x-a)/(b-a), 0, 1); return t*t*(3-2*t); };
function random(seed) { return () => (seed = seed*16807%2147483647)/2147483647; }
function hash(i, j) { let h = (i*374761393+j*668265263)|0; h = Math.imul(h^(h>>>13), 1274126177); return ((h^(h>>>16))>>>0)/4294967296; }
function noise(x, z) { // smooth value noise, 0..1
  const i = Math.floor(x), j = Math.floor(z), f = x-i, g = z-j, u = f*f*(3-2*f), v = g*g*(3-2*g);
  return (hash(i,j)*(1-u)+hash(i+1,j)*u)*(1-v)+(hash(i,j+1)*(1-u)+hash(i+1,j+1)*u)*v;
}
const within = (poly, x, z) => { let c = false; for (let i = 0, j = poly.length-1; i < poly.length; j = i++) { const [a, b] = poly[i], [p, q] = poly[j]; if ((b > z) !== (q > z) && x < (p-a)*(z-b)/(q-b)+a) c = !c; } return c; };

const known = new WeakMap; // what is street and what is house, for each town
function makeCity(def, weather) {
  const boxes = def.blocks.map(b => [Math.min(...b.map(p => p[0])), Math.max(...b.map(p => p[0])), Math.min(...b.map(p => p[1])), Math.max(...b.map(p => p[1])), b]);
  // A coarse grid that knows which blocks and sidewalks are worth asking about, so a big town costs no more per question than a small one.
  const GRID = 8, [gx, gz] = def.bounds, gw = Math.ceil((def.bounds[2]-gx)/GRID)+2, gh = Math.ceil((def.bounds[3]-gz)/GRID)+2, slot = (x, z) => clamp(Math.floor((x-gx)/GRID)+1, 0, gw-1)+clamp(Math.floor((z-gz)/GRID)+1, 0, gh-1)*gw;
  const sorted = (list, box) => { const out = Array.from({ length: gw*gh }, () => []); for (const q of list) { const [a, b, c, d] = box(q), at = v => clamp(Math.floor((v-gx)/GRID)+1, 0, gw-1), to = v => clamp(Math.floor((v-gz)/GRID)+1, 0, gh-1); for (let j = to(c); j <= to(d); j++) for (let i = at(a); i <= at(b); i++) out[i+j*gw].push(q); } return out; };
  const near = sorted(boxes, b => b);
  // Most squares of that grid are all street or all houses (0 or 1); only those a wall runs through (2) need the exact shape.
  const crosses = (a, b, X, Z, SIZE = GRID) => { let t0 = 0, t1 = 1; for (const [p, d, lo] of [[a[0], b[0]-a[0], X], [a[1], b[1]-a[1], Z]]) { const u = lo-.01, v = lo+SIZE+.01; if (Math.abs(d) < 1e-9) { if (p < u || p > v) return false; continue; } const m = (u-p)/d, n = (v-p)/d; t0 = Math.max(t0, Math.min(m, n)); t1 = Math.min(t1, Math.max(m, n)); } return t0 <= t1; };
  const full = near.map((list, k) => { const i = k%gw, j = Math.floor(k/gw), X = gx+(i-1)*GRID, Z = gz+(j-1)*GRID; if (!i || !j || i === gw-1 || j === gh-1) return 2; if (list.some(b => b[4].some((a, n) => crosses(a, b[4][(n+1)%b[4].length], X, Z)))) return 2; return list.some(b => within(b[4], X+GRID/2, Z+GRID/2)) ? 1 : 0; });
  const exact = (k, x, z) => { for (const b of near[k]) if (x >= b[0] && x <= b[1] && z >= b[2] && z <= b[3] && within(b[4], x, z)) return true; return false; };
  // Those squares are looked at again metre by metre, each when somebody first asks: 1 is street, 2 is house, 3 has a wall in it. The answers are kept for the next time this town is made.
  const fw = gw*GRID, fh = gh*GRID, fine = known.get(def.blocks) ?? new Uint8Array(fw*fh); known.set(def.blocks, fine);
  const inside = (x, z) => {
    const k = slot(x, z); if (full[k] < 2) return full[k] === 1; const u = Math.floor(x-gx), v = Math.floor(z-gz); if (u < 0 || v < 0 || u >= fw || v >= fh) return exact(k, x, z);
    const c = u+v*fw; if (!fine[c]) fine[c] = near[k].some(b => b[4].some((a, n) => crosses(a, b[4][(n+1)%b[4].length], gx+u, gz+v, 1))) ? 3 : exact(k, gx+u+.5, gz+v+.5) ? 2 : 1;
    return fine[c] === 3 ? exact(k, x, z) : fine[c] === 2;
  };
  // Tarred streets: a strip along a line, "wide" metres across.
  const tar = def.surfaces.filter(s => s.path).map(s => { const a = beside(s.path, -s.wide/2), b = beside(s.path, s.wide/2); return a.slice(1).map((p, i) => { const poly = [a[i], p, b[i+1], b[i]], xs = poly.map(q => q[0]), zs = poly.map(q => q[1]); return { poly, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) }; }); }).flat();
  const black = tar.length ? sorted(tar, t => [t.x0, t.x1, t.z0, t.z1]) : null, tarred = (x, z) => !!black && black[slot(x, z)].some(t => x >= t.x0 && x <= t.x1 && z >= t.z0 && z <= t.z1 && within(t.poly, x, z));
  const zone = (x, z) => { if (tarred(x, z)) return 'asphalt'; for (const s of def.surfaces) if (!s.path) if (s.r ? Math.hypot((x-s.x)/s.r[0], (z-s.z)/s.r[1]) < 1 : x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1) return s.type; return 'cobble'; };
  const floor = (x, z) => { for (const s of def.surfaces) if (!s.r && !s.path && x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1) return s.type; return 'cobble'; }; // without the loose gravel lying on top
  // The slope plus unevenness you can see: long dips, shorter waves and patches that have sunk. "rough" scales it all.
  const rough = def.rough, dips = sorted(def.sunk, s => [s[0]-s[2], s[0]+s[2], s[1]-s[3], s[1]+s[3]]), sunk = (x, z) => { let h = 0; for (const s of dips[slot(x, z)]) { const d = Math.hypot((x-s[0])/s[2], (z-s[1])/s[3]); if (d < 1) h += s[4]*(1-d*d)**2; } return h; };
  const slope = (x, z) => { const k = def.calm(x, z); return def.base(x, z)+rough*k*(.1*(noise(x*.21+7, z*.21)-.5)+.06*(noise(x*.5, z*.5)-.5))-rough*sunk(x, z); };
  // A street of low, deep steps, in flights with landings between them. "a" is the foot and "b" the top of it.
  const stairs = (def.stairs||[]).map(q => { const long = Math.hypot(q.b[0]-q.a[0], q.b[1]-q.a[1]), u = [(q.b[0]-q.a[0])/long, (q.b[1]-q.a[1])/long], y0 = slope(...q.a), y1 = slope(...q.b), n = Math.round((y1-y0)/q.rise), rise = (y1-y0)/n, END = 3.4, rest = (long-END*2-(n-q.flights)*q.tread)/(q.flights-1), at = []; let s = END; for (let i = 0; i < n; i++) { at.push(s); s += (i+1)%Math.ceil(n/q.flights) ? q.tread : rest; } const r = q.wide/2+.5; return { ...q, long, u, y0, rise, at, x0: Math.min(q.a[0], q.b[0])-r, x1: Math.max(q.a[0], q.b[0])+r, z0: Math.min(q.a[1], q.b[1])-r, z1: Math.max(q.a[1], q.b[1])+r }; });
  const step = (x, z) => { for (const q of stairs) { if (x < q.x0 || x > q.x1 || z < q.z0 || z > q.z1) continue; const X = x-q.a[0], Z = z-q.a[1], s = X*q.u[0]+Z*q.u[1]; if (s < 0 || s > q.long || Math.abs(X*q.u[1]-Z*q.u[0]) > q.wide/2+.4) continue; return { q, s }; } return null; };
  const smooth = (x, z) => { const h = slope(x, z), on = stairs.length ? step(x, z) : null; if (!on) return h; const { q, s } = on; let y = q.y0; for (const p of q.at) { if (s < p) break; y += q.rise*Math.min(1, (s-p)/.06); } return h+(y-h)*ease(Math.min(s, q.long-s), .3, 2); };
  // Raised sidewalks: a strip between a line along the houses and a kerb line.
  const walks = def.walks.map(w => { const poly = [...w.wall, ...w.kerb.slice().reverse()], xs = poly.map(p => p[0]), zs = poly.map(p => p[1]); return { ...w, poly, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) }; });
  const strips = sorted(walks, w => [w.x0, w.x1, w.z0, w.z1]), walkAt = (x, z) => { for (const w of strips[slot(x, z)]) if (x > w.x0 && x < w.x1 && z > w.z0 && z < w.z1 && within(w.poly, x, z)) return w; return null; };
  const kerbGap = (w, x, z) => { let d = 9; for (let i = 1; i < w.kerb.length; i++) { const [a, b] = w.kerb[i-1], [p, q] = w.kerb[i], l = (p-a)**2+(q-b)**2, t = clamp(((x-a)*(p-a)+(z-b)*(q-b))/l, 0, 1); d = Math.min(d, Math.hypot(x-a-(p-a)*t, z-b-(q-b)*t)); } return d; };
  // Places where the kerb has broken away, see js/curbs.js.
  const broken = (def.broken||[]).map(q => Curbs.plan(walks, q, random)), spots = sorted(broken, b => b.box), breaks = (x, z) => { for (const b of spots[slot(x, z)]) if (x > b.box[0] && x < b.box[1] && z > b.box[2] && z < b.box[3]) return b; return null; };
  const ground = (x, z) => { const w = walkAt(x, z); if (!w) return smooth(x, z); const b = breaks(x, z); return smooth(x, z)+(b && b.walk === w ? Curbs.level(b, x, z, w.height) : w.height); };
  const holes = def.holes, drains = def.drains, dug = def.trench;
  const lumps = []; // people lying on the road, kept up to date by crash.js: line x0, z0, x1, z1, height, half width
  function height(x, z) {
    const w = walkAt(x, z), t = w ? '' : zone(x, z), b = breaks(x, z); let h = smooth(x, z), most = 0;
    if (w) h += (b && b.walk === w ? Curbs.level(b, x, z, w.height) : w.height)*Math.min(1, kerbGap(w, x, z)/.07)+.006*(noise(x*2, z*2)-.5);
    else if (t === 'cobble') h += rough*(.021*(noise(x*2.3+40, z*2.3)-.5)+.012*(noise(x*8.5, z*8.5)-.5)); // hand-laid stones
    else if (t === 'gravel') h += .03*(noise(x*2.1, z*2.1)-.5)+.012*(noise(x*7, z*7)-.5);
    else h += .008*(noise(x*1.4, z*1.4)-.5);
    if (b) h += Curbs.rubble(b, x, z);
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
    let n = [u[1], -u[0]]; const near = len < 1.5 ? .03 : .2; if (within(poly, mx+n[0]*near, mz+n[1]*near)) n = [-n[0], -n[1]];
    const sees = far => [.1,.5,.9].some(t => { const x = a[0]+(b[0]-a[0])*t+n[0]*far, z = a[1]+(b[1]-a[1])*t+n[1]*far; return !inside(x, z) && x > def.bounds[0] && x < def.bounds[2] && z > def.bounds[1] && z < def.bounds[3]; });
    const open = sees(1), nook = !open && len < 1.5 && sees(near); // a nook is too narrow to stand in, but one can look into it
    if (!open && !nook) continue;
    walls.push({ a, b, u, n, len, nook });
    for (let s = 0; s < len; s += 12) { const l = Math.min(12, len-s), c = s+l/2; obstacles.push({ x: a[0]+u[0]*c-n[0]*.3, z: a[1]+u[1]*c-n[1]*.3, hx: l/2, hz: .3, a: Math.atan2(u[1], u[0]), kind: 'wall' }); }
  }
  const MASS = { stall: 95, scooter: 170, /* as much as one with a rider, see SIZE in traffic.js: both kinds take a hit the same way */ pot: 22, table: 14, chair: 5, crate: 11, board: 7, bicycle: 15, bench: 38, bin: 9, barrier: 13, warning: 8, barrow: 32, tyres: 28, drum: 35, cart: 60 };
  const SIZE = { scooter: [.33,.88], pot: [.24,.24], table: [.42,.42], fountain: [1.25,1.25], bollard: [.14,.14], chair: [.2,.2], crate: [.3,.22], board: [.28,.2], bicycle: [.16,.85], bench: [.75,.22], bin: [.2,.2], basin: [.2,.2], pole: [.09,.09], tree: [.3,.3], bed: [1.6,1.6], barrier: [.62,.17], warning: [.26,.16], barrow: [.3,.62], sand: [.78,.68], stones: [.45,.4], stall: [1.25,.62], tyres: [.34,.34], drum: [.3,.3], timber: [.45,1.3], cart: [.55,.95], pump: [.27,.22] };
  const BLOCK = { bus: [1.22,4.3], wreck: [.8,2.1], roller: [1.02,2.15], pipes: [1.27,1.1], heap: [.8,.68], tools: [.27,.27] }; // what closes the main street, see js/roadblock.js
  const { Court } = root.Court ? root : require('./court.js'), { Site } = root.Site ? root : require('./site.js'), { Fronts } = root.Fronts ? root : require('./fronts.js'), courts = Court.find(def, walls), sites = Site.find(def, walls);
  Fronts.clear({ def, walls, courts, sites, inside, random }, SIZE);
  for (const p of def.parked) { const c = root.CARS ? root.CARS[p.type] : require('./cars.js').CARS[p.type]; obstacles.push({ x: p.x, z: p.z, hx: c.width/2, hz: c.length/2, a: p.heading, kind: 'car', parked: p, body: { m: c.mass, I: c.mass*(c.length**2+c.width**2)/12, vx: 0, vz: 0, w: 0, awake: false } }); }
  for (const p of def.props) if (SIZE[p.type]) obstacles.push({ x: p.x, z: p.z, hx: SIZE[p.type][0], hz: SIZE[p.type][1], a: p.heading||0, kind: p.type, mass: MASS[p.type], prop: p, ...(p.type === 'stall' ? { firm: .9 } : {}) }); // firm: slower than this, in m/s, it stands like a wall
  for (const q of def.shut||[]) if (BLOCK[q.type]) obstacles.push({ x: q.x, z: q.z, hx: BLOCK[q.type][0]*(q.size||1), hz: BLOCK[q.type][1]*(q.size||1), a: q.heading, kind: q.type });
  for (const q of sites) obstacles.push({ x: q.x+q.n[0]*.75, z: q.z+q.n[1]*.75, hx: .72, hz: q.w/2+.1, a: Math.atan2(q.u[0], -q.u[1]), kind: 'scaffold' });
  return { def, courts, sites, tar, tarred, weather: weather.name, stairs, step, inside, zone, floor, base: def.base, smooth, ground, lumps, walks, broken, walkAt, bump, puddle, height, surface, obstacles, walls, random, noise };
}

const SCENARIOS = [{
  id: 'home', title: 'Home from work', brief: 'Wait for green, follow the line up the winding alley and past the church, and park by the wall on the small square at home.',
  cars: ['city65'], car: 'city65', weather: 'clear', time: 'sunset', city: Town,
  start: { x: 129.55, z: 185.2, heading: 0 }, stopLine: 182.2, bay: Town.bay, path: Town.home, par: 60, limit: 600
}, {
  id: 'delivery', title: 'Morning round', brief: 'Wait for green, follow the line along the main street and round by the wine shop to the market, and pull in at the kerb in front of the grocer.',
  cars: ['truck64'], car: 'truck64', weather: 'clear', time: 'sunrise', city: Town,
  start: { x: 129.55, z: 185.2, heading: 0 }, stopLine: 182.2, bay: Town.shop, path: Town.delivery, par: 60, limit: 600
}];
root.City = { makeCity, SCENARIOS };
})(typeof module === 'undefined' ? window : module.exports);
