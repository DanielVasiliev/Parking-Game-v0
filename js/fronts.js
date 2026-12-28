// Which houses stand along every street, and where people go in: the doors, gates and shop entrances of the whole town,
// and what may stand near them. No graphics here, so that the tests can look at it too. js/facade.js builds the houses.
(function (root) {
'use strict';
// How people build and live in each part of town. Shares are chances from 0 to 1; "tall" is how likely houses with one, two and three floors above the ground floor are.
const STYLES = {
  main: { tall: [.04, .3], high: 3.1, framed: .92, banded: .8, hood: .5, rail: .2, bars: 0, wash: 0, flowers: .22, climb: .07, gates: .1, moulded: .75, bare: 0 }, // the streets with the shops: tall and proper, narrow railings in front of long windows
  hill: { tall: [.2, .8], high: 2.9, framed: .5, banded: .4, hood: .1, rail: .07, bars: .16, wash: .1, flowers: .4, climb: .34, gates: .04, moulded: .3, bare: .05, plaster: ['#c79a62','#d6c8a6','#ceb47e','#cbb092','#d2b98c','#c6ab82'], shutter: ['#4d3427','#5d4030','#4a5746','#66503c'] }, // around the church: old, low and overgrown, iron bars downstairs
  upper: { tall: [.08, .55], high: 2.95, framed: .6, banded: .55, hood: .16, rail: .13, bars: .05, wash: .2, flowers: .45, climb: .24, gates: .04, moulded: .45, bare: 0 }, // where families live
  folk: { tall: [.05, .3], high: 2.75, framed: .28, banded: .3, hood: .04, rail: .1, bars: .1, wash: .34, flowers: .22, climb: .1, gates: .14, moulded: .15, bare: .1, plaster: ['#b5745c','#bf8450','#c08e74','#bb8a6c','#c79a62','#b7a082','#b0654c'], shutter: ['#4a5746','#3e4a42','#4d3427','#6b5a48'] }, // behind the market: many floors, little plaster work, washing at every other window
  site: { tall: [0, 1], high: 2.95, framed: 0, banded: 0, hood: 0, rail: 0, bars: 0, wash: 0, flowers: 0, climb: 0, gates: 0, moulded: 1, bare: 1, site: true, plaster: ['#cdb48a'] }, // under repair: shutters taken off, old plaster knocked away
  works: { tall: [.55, .95], high: 2.8, framed: .08, banded: .2, hood: 0, rail: 0, bars: .5, wash: .07, flowers: .05, climb: .06, gates: .42, moulded: .05, bare: .6, plaster: ['#ab9780','#b7a082','#a8957a','#b08a6c','#9f927e'], shutter: ['#42302a','#4a5746','#5b5a52'] }, // workshops: low, plain, bars instead of shutters, wide gates
  shack: { hut: true, tall: [1, 1], high: 2.8, framed: 0, banded: 0, hood: 0, rail: 0, bars: 0, wash: 0, flowers: 0, climb: 0, gates: .16, moulded: 0, bare: 1, plaster: ['#a08f78','#9a8d7a','#ab9474'], shutter: ['#5b5a52'] } // built overnight along the southern edge: loose blocks, boards and roofing sheets
};
// What money does to a house, whatever its kind. A town says how well off each place is, from 0 to 1 ("wealth"); between the ends rich and poor houses stand side by side.
const RICH = { framed: .97, banded: .9, hood: .45, rail: .3, bars: .02, wash: 0, flowers: .55, climb: .12, moulded: .95, bare: 0 }, POOR = { framed: .06, banded: .08, hood: 0, rail: .03, bars: .2, wash: .55, flowers: .06, climb: .03, moulded: .03, bare: .3 };
const NEAT = { plaster: ['#e2d2ac','#d9b98a','#d8a986','#e6dcc6','#d3b083','#cf9c80','#d5cdb8','#dcc9a8','#c9b79c'], shutter: ['#40584a','#56685c','#66553f','#4a5a54'] }, WORN = { plaster: ['#a8957a','#9f8a70','#a67f62','#9c8f7c','#ad8a66','#978671','#a47660'], shutter: ['#4d4036','#59584c','#4b5148','#6b5f50'] };
const soft = t => { t = Math.min(1, Math.max(0, t)); return t*t*(3-2*t); }, mix = (a, b, t) => a+(b-a)*t;
// How far a house stands to either side: { rich, poor } from 0 to 1, and "lot", its own luck.
function means(city, e, s0, s1) { const [x, z] = point(e, (s0+s1)/2), w = city.def.wealth?.(x, z) ?? .5, k = Math.sin(e.a[0]*12.9+e.a[1]*78.2+s0*37.7)*43758.5, lot = k-Math.floor(k); return { lot, rich: soft((w-.56)/.36+(lot-.5)*.35*(w > .56)), poor: soft((.46-w)/.36+(lot-.5)*.35*(w < .46)) }; }
const seed = (e, s0) => Math.abs(Math.round(e.a[0]*131+e.a[1]*977+s0*57+e.n[0]*31+e.n[1]*17))%99991+7;
const point = (e, s) => [e.a[0]+e.u[0]*s, e.a[1]+e.u[1]*s];
function style(city, e, s0, s1, own) {
  if (own.some(o => o.kind === 'site')) return { ...STYLES.site, rich: 0, poor: 0 }; const [x, z] = point(e, (s0+s1)/2), kind = city.def.district?.(x, z), m = means(city, e, s0, s1); if (kind === 'shack' && !own.some(o => o.kind === 'court' || o.kind === 'osteria') && !(m.lot < .17 && s1-s0 > 4.4 && !own.length)) return { ...STYLES.shack, rich: 0, poor: 1 };
  const K = STYLES[kind === 'shack' ? 'works' : kind]||STYLES.main, side = m.rich > 0 ? RICH : POOR, t = Math.max(m.rich, m.poor), out = { ...K, rich: m.rich, poor: m.poor, ...(kind === 'shack' ? { tall: [1, 1] } : {}) }; for (const k in side) out[k] = mix(K[k], side[k], t*.9); if (t > .15+m.lot*.6) Object.assign(out, m.rich > 0 ? NEAT : WORN); return out;
}

// Every front that faces a street, cut into houses: [wall, from, to, what belongs to it, has a lantern].
function plan(city) {
  const def = city.def, fixed = def.rows, list = []; let since = 9, street = city.random(fixed.start);
  const taken = (def.landmarks||[]).map(l => { const [a, b] = l.n, on = (x, z) => Math.abs((x-l.x)*b-(z-l.z)*a) < l.w/2+.3 && Math.abs((x-l.x)*a+(z-l.z)*b) < l.step+.4; return e => on(...e.a) && on(...e.b); });
  for (const e of city.walls) { if (taken.some(f => f(e))) continue; // the church and the theatre stand here
    if (e.nook || e.len <= .5) { const last = list.at(-1); if (e.len > .11) list.push([e, .05, e.len-.05, [], false, last && Math.hypot(last[0].b[0]-e.a[0], last[0].b[1]-e.a[1]) < .02 ? { like: last } : undefined]); continue; } // a bare bit of wall that closes a corner
    for (const [x, z, dice, lamp] of fixed.again) if (Math.hypot(e.a[0]-x, e.a[1]-z) < .02) { street = city.random(dice); since = lamp; }
    const shacks = def.district?.(...point(e, e.len/2)) === 'shack', rnd = shacks ? city.random(seed(e, 0)*29+11) : street; if (shacks) { rnd(); rnd(); rnd(); }
    let s = .05; const end = e.len-.05, own = [...(def.shops||[]), ...city.courts, ...city.sites].map(q => ({ ...q, s: (q.x-e.a[0])*e.u[0]+(q.z-e.a[1])*e.u[1], off: Math.abs((q.x-e.a[0])*e.n[0]+(q.z-e.a[1])*e.n[1]) })).filter(q => q.off < .5 && q.s > q.w/2 && q.s < e.len-q.w/2).map(q => ({ ...q, a: q.s-q.w/2, b: q.s+q.w/2 })).sort((a, b) => a.s-b.s);
    while (end-s > .4) { let w = shacks ? 3.3+rnd()*rnd()*6 : 4.6+rnd()*3.4; for (const o of own) if (o.a-.35 < s+w && o.b+.35 > s+w) w = o.b+.4-s; if (end-s-w < (shacks ? 2.6 : 3.6)) w = end-s; const lamp = since+w > 13 && w > 3; list.push([e, s, s+w, own.filter(o => o.s > s && o.s < s+w), lamp]); since = lamp ? 0 : since+w; s += w; }
  }
  return list;
}

const NARROW = 1.75; // a wall narrower than a door with its stone frame has no openings at all
// The ground floor of one house, from left to right: a door, a workshop gate or a barred window. Null where a shop or a yard is.
function entrances(city, [e, s0, s1, own = []]) {
  const rnd = city.random(seed(e, s0)*17+5), w = s1-s0, K = style(city, e, s0, s1, own); rnd(); rnd(); rnd(); if (w < (K.hut ? 2.2 : NARROW)) return { cols: 1, step: w, ways: [null] }; // a bit of wall
  const cols = Math.max(1, Math.floor(w/(2.25+rnd()*.35))), step = w/cols, ways = []; let door = false;
  for (let i = 0; i < cols; i++) { const c = s0+step*(i+.5), r = rnd(), arch = rnd() < .62 && !K.hut; if (own.some(o => o.kind !== 'site' && c+1.05 > o.a && c-1.05 < o.b)) { ways.push(null); continue; }
    const shut = (city.def.walled||[]).some(q => Math.hypot(q[0]-e.a[0]-e.u[0]*c, q[1]-e.a[1]-e.u[1]*c) < 1.3), kind = shut ? 'window' : !door || r < .22 ? 'door' : r < .22+K.gates && w > 5 && step > 2.2 ? 'gate' : 'window'; if (kind === 'door') door = true; ways.push({ c, kind, arch, half: kind === 'gate' ? .95 : arch ? .62 : .56 }); }
  return { cols, step, ways };
}

const WIDE = new Set(['officina', 'gommista', 'falegname', 'fabbro']); // workshops, open over their whole width
// The ways into the big buildings: metres to the right of the middle, and half the width.
const HALLS = { church: [[0, 1.05]], office: [[-3.35, .98], [0, .98], [3.35, .98]], bank: [[0, 1.05]], theatre: [[-4.4, 1.15], [0, 1.15], [4.4, 1.15]], palazzo: [[0, 1.2]], station: [[-18.5, .72], [-14.6, .72], [-10.7, .72]], convent: [[-1, .95], [6.7, 1.15]], mostra: [] };
// Everything people go in by: { x, z } the middle of the opening on the wall, n the way out of it, u along the wall, half its width.
function doors(city) {
  const def = city.def, out = [], walls = city.walls, on = (q, kind, half, more) => out.push({ kind, half, ...q, ...more });
  for (const [e, s0, s1, own] of plan(city)) for (const q of entrances(city, [e, s0, s1, own]).ways) if (q && q.kind !== 'window') { const [x, z] = point(e, q.c); on({ x, z, n: e.n, u: e.u }, q.kind, q.half); }
  for (const s of def.shops||[]) { const e = walls.find(w => { const a = (s.x-w.a[0])*w.u[0]+(s.z-w.a[1])*w.u[1]; return Math.abs((s.x-w.a[0])*w.n[0]+(s.z-w.a[1])*w.n[1]) < .5 && a > 0 && a < w.len; }); if (!e) continue; const m = WIDE.has(s.kind) ? 0 : s.w/2-.57; on({ x: s.x+e.n[1]*m, z: s.z-e.n[0]*m, n: e.n, u: e.u }, 'shop', WIDE.has(s.kind) ? s.w/2-.3 : .45, { shop: s }); }
  for (const c of city.courts) on({ x: c.x, z: c.z, n: c.n, u: c.u }, 'yard', 1.3);
  for (const l of def.landmarks||[]) for (const [a, half] of HALLS[l.kind]) { const u = [l.n[1], -l.n[0]]; on({ x: l.x+u[0]*a, z: l.z+u[1]*a, n: l.n, u }, l.kind, half); }
  return out;
}
// Does something at x, z stand in front of this door? hx and hz are half its size, a its heading.
const FREE = 1.25; // metres to keep clear in front of a door
function blocks(d, { x, z, hx, hz, a = 0 }, more = 0) {
  const X = x-d.x, Z = z-d.z, c = Math.cos(a), s = Math.sin(a), reach = (u, w) => Math.abs(u*c+w*s)*hx+Math.abs(-u*s+w*c)*hz, along = Math.abs(X*d.u[0]+Z*d.u[1]), out = X*d.n[0]+Z*d.n[1];
  return out > -.8 && out-reach(...d.n) < FREE+more && along < d.half+reach(...d.u)+more;
}
// Whatever people put down in front of a door goes along the wall to the nearest free place, or away if there is none.
const LOOSE = new Set(['pot', 'bin', 'bench', 'bicycle', 'scooter', 'crate', 'drum', 'tyres', 'timber', 'board', 'pump', 'table', 'chair']), cleared = new WeakSet;
function clear(city, SIZE) {
  const { def, inside } = city; if (cleared.has(def)) return; cleared.add(def); const all = doors(city), near = (a, b, r) => Math.abs(a.x-b.x) < r && Math.abs(a.z-b.z) < r;
  const box = (p, x = p.x, z = p.z) => ({ x, z, hx: SIZE[p.type][0], hz: SIZE[p.type][1], a: p.heading||0 }), lanes = [...Object.values(def.traffic.lines), def.home, def.delivery];
  const driven = (x, z) => lanes.some(l => { for (let i = 1; i < l.length; i++) { const [a, b] = l[i-1], [c, d] = l[i], w = (c-a)**2+(d-b)**2||1, t = Math.max(0, Math.min(1, ((x-a)*(c-a)+(z-b)*(d-b))/w)); if (Math.hypot(x-a-(c-a)*t, z-b-(d-b)*t) < 1.75) return true; } return false; });
  for (let i = def.props.length-1; i >= 0; i--) { const p = def.props[i]; if (!LOOSE.has(p.type)) continue; const mine = all.filter(d => near(d, p, 6)), d = mine.find(d => blocks(d, box(p))); if (!d) continue;
    const others = def.props.filter(q => q !== p && SIZE[q.type] && near(q, p, 9)).map(q => box(q)).concat(def.parked.filter(q => near(q, p, 9)).map(q => ({ x: q.x, z: q.z, hx: .8, hz: 2.1, a: q.heading }))), rows = all.filter(q => near(q, p, 9)), me = box(p), c = Math.cos(me.a), s = Math.sin(me.a);
    const fits = (x, z) => { const b = box(p, x, z), out = (x-d.x)*d.n[0]+(z-d.z)*d.n[1], back = [x-d.n[0]*(out+.25), z-d.n[1]*(out+.25)];
      if (!inside(...back) || [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]].some(([u, w]) => inside(x+u*me.hx*c-w*me.hz*s, z+u*me.hx*s+w*me.hz*c)) || rows.some(q => blocks(q, b, .06)) || driven(x, z)) return false;
      if (others.some(o => { const X = Math.abs((x-o.x)*c+(z-o.z)*s), Z = Math.abs((z-o.z)*c-(x-o.x)*s), t = o.a-me.a, C = Math.abs(Math.cos(t)), S = Math.abs(Math.sin(t)); return X < me.hx+o.hx*C+o.hz*S+.04 && Z < me.hz+o.hx*S+o.hz*C+.04; })) return false;
      return p.type === 'crate' || p.type === 'pot' || !(def.shops||[]).some(q => Math.hypot(q.x-x, q.z-z) < q.w/2+.3); };
    let found = null; for (let k = 1; k <= 80 && !found; k++) for (const m of [k*.1, -k*.1]) { const x = p.x+d.u[0]*m, z = p.z+d.u[1]*m; if (fits(x, z)) { found = [x, z]; break; } }
    if (found) [p.x, p.z] = found.map(v => +v.toFixed(2)); else def.props.splice(i, 1); }
}
root.Fronts = { NARROW, clear, LOOSE, blocks, STYLES, seed, style, plan, entrances, doors, means };
})(typeof module === 'undefined' ? window : module.exports);
