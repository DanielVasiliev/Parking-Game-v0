// The town that stands on the street plan (js/plan.js): what drives, walks, stands and hangs where. Same units everywhere: metres,
// x to the east, z to the south, headings in radians with 0 to the north.
(function (root) {
'use strict';
const { ease, beside, fine, long, part, nearest, join, within } = root.Layout||require('./layout.js').Layout, { J, ways, steps, squares, landmarks, path, on, bounds } = root.Plan||require('./plan.js').Plan, { blocks, shops, walks } = root.Blocks||require('./blocks.js').Blocks, Railway = root.Railway||require('./railway.js').Railway;
const E = Math.PI/2, S = Math.PI, station = landmarks.find(l => l.kind === 'station');

// ---------- the lie of the land: the church stands on a hill, the homes in the north-east on a lower one, the tax office on a level square
function base(x, z) {
  const hill = 4.7*(1-ease(Math.hypot(x-100, z-80), 18, 100)), square = ease(x, 42, 57)*ease(-x, -112, -98)*ease(z, 130, 146);
  return hill+(Math.min(hill, .8)-hill)*square+3*(1-ease(Math.hypot(x-305, z-58), 20, 112))-.8*ease(z, 210, 300);
}

// ---------- traffic. A piece of a way as one drives it, on the right: from one place to another, cut back a little at both ends.
const ONE = new Set(['campana', 'forno', 'monte']); // too narrow for two: everyone goes the same way
function lane(name, from, to, a = 7, b = 7) {
  const w = ways[name], p = path[name], s0 = nearest(p, from), s1 = nearest(p, to), back = s1 < s0, piece = back ? part(p, s1+b, s0-a).reverse() : part(p, s0+a, s1-b), half = s => w.wide/2-(w.walk?.includes(s) ? 1.4 : 0), l = half('l'), r = half('r');
  return beside(piece, name === 'sarti' ? (back ? 2.55 : .95) : ONE.has(name) ? .15 : (r-l)/2*(back ? -1 : 1)+(l+r)/4-.05);
}
const west = [115,92], church = [116,68], old = [79,74], vino = [196,121], fount = [181,134], market = { w: [268,174], n: [293,160], e: [316,177], s: [297,202], sw: [270,199] }, rail = { sw: [296,290], n: [308,288], se: [334,287] };
const round = [[9.4,179.5],[10.6,183.8],[13.6,186.2],[17.5,186.6]], RING = [[276.5,171],[274.8,184],[276,193],[281,197],[292,198.2],[303,197.6],[309.5,193],[311.6,181],[310,169],[304.5,165],[293,165],[283,165.6]], ring = (i, j) => { const out = []; for (let k = i; ; k = (k+1)%RING.length) { out.push(RING[k]); if (k === j) return out; } }; // the market square goes round against the clock
const trench = { x0: 177.35, z0: 87.5, x1: 178.35, z1: 92.5, deep: .62 }; // road works: the paving is up, and whoever comes by squeezes past
const past = p => fine(p, 2).map(([x, z]) => [x+1.05*ease(z, 80.5, 86)*ease(-z, -101, -95), z]);
const lines = {
  centro: join([lane('corso', J.largo, J.books, 11), lane('libri', J.books, J.well), lane('vino', J.well, vino, 7, 1), lane('fontana', fount, J.corner, 1, 8), lane('corso', J.corner, J.largo, 8, 11), [[15.5,175.2],[11.8,176.1]], round], true),
  chiesa: join([lane('campana', J.light, west, 6.5, 1), [[112.8,86.5],[111.6,80],[112.8,74]], lane('nord', church, J.ridge, 1, 7.5), lane('casa', J.ridge, J.well, 7.5), lane('vino', J.well, vino, 7, 1), lane('fontana', fount, J.corner, 1, 8), lane('corso', J.corner, J.light, 8, 7.5)], true),
  colle: join([lane('nord', J.top, church, 5, 1), [[110.6,72.6],[103,70.4],[90,71.2]], lane('mura', old, J.largo, 2, 7.5), round, lane('corso', J.largo, J.books, 11), lane('libri', J.books, J.well, 7, 8), lane('vino', J.well, J.hill, 8), lane('colle', J.hill, J.top)], true),
  mercato: join([lane('corso', J.light, market.w, 7, 2), ring(1, 7), lane('est', market.e, J.line, 1), lane('ferrovia', J.line, rail.se, 7, 1), [[329.5,290.4],[322,291.4],[309,291.6]], lane('scalo', rail.sw, J.south, 1, 9), lane('sarti', J.south, J.light, 9, 7.5)], true),
  giro: join([lane('stazione', rail.n, market.s, 1, 1), ring(5, 9), lane('orto', market.n, J.garden, 1), lane('vino', J.garden, J.hill), lane('colle', J.hill, J.east), lane('ferrovia', J.east, rail.se, 7, 1), [[329,290.2],[322,291.4],[315,291.2]]], true),
  tintori: join([lane('stazione', rail.n, market.s, 1, 1), ring(5, 1), lane('tintori', market.sw, J.wool, 1), lane('sarti', J.wool, J.south, 7.5, 7.5), lane('scalo', J.south, rail.sw, 6.5, 1), [[300,291.8],[305,291.4]]], true),
  officine: join([lane('officine', J.south, J.gate, 6.5), lane('porta', J.gate, J.largo, 5.5, 12), lane('corso', J.largo, J.finanza, 15), lane('fabbri', J.finanza, J.smith, 7), lane('cardatori', J.smith, J.wool), lane('sarti', J.wool, J.south, 7.5, 7.5)], true),
  ponte: join([lane('ponte', J.corner, J.dock, 7), lane('scalo', J.dock, J.south, 7, 7.5), lane('sarti', J.south, J.wool, 7.5, 9), lane('tintori', J.wool, market.sw, 9, 1), ring(3, 11), lane('corso', market.w, J.corner, 2, 7)], true),
  forno: join([past(lane('forno', [180,113], J.north, 1)), lane('nord', J.north, J.ridge, 7, 7.5), lane('casa', J.ridge, J.well, 7.5), lane('vino', J.well, vino, 7, 1), [[190.5,120.6],[185.4,117.6]]], true),
  monte: join([lane('mura', J.bend, J.largo, 5.5, 7.5), round, lane('corso', J.largo, [50,190], 11, 0), [[60.5,183],[63.6,175],[63.8,163]], lane('monte', [64,154], J.bend, 1)], true),
  patrol: join([[[310,169],[304.5,165],[299,164.4]], lane('orto', market.n, J.garden, 1), lane('vino', J.garden, J.well), lane('casa', J.well, [236,79], 5.5, 3), [[242,77],[247.5,75.6],[250.4,75.4]]]),
  beat: join([[[250.2,75.4],[251.2,74.4]], [[249,69.8],[245,69.2]], lane('casa', [236,79], J.well, 1), lane('vino', J.well, vino, 7, 1), [[190,125],[184,129.6]], [[178,130.4],[174.4,129.4]]])
};
// Where they stop for red: "own" is the player's street.
const gates = [{ x: 118.9, z: 177.6, a: E }, { x: 135.4, z: 172.8, a: -E }, { x: 129.5, z: 182.4, a: 0, own: true }], lights = {};
for (const k in lines) for (const g of gates) { const p = lines[k], s = nearest(p, [g.x, g.z]), [[x, z], , ] = part(p, s, s+1), [u, w] = part(p, s, s+1).at(-1); if (Math.hypot(x-g.x, z-g.z) < 1.6 && Math.cos(Math.atan2(u-x, z-w)-g.a) > .7) (lights[k] ??= []).push({ at: [x, z], ...(g.own ? { own: true } : {}) }); }
const along = (k, t) => { const p = lines[k]; return part(p, long(p).at(-1)*t*.999, long(p).at(-1))[0]; };
const riders = [
  ['centro', .163, 'saloon66', '#7f8d92', 7.6], ['centro', .27, 'city65', '#b7a98a', 7], ['centro', .698, 'city65', '#a24a3a', 7], ['centro', .85, 'bike', '#39453f', 3.6, 1],
  ['chiesa', .5, 'saloon66', '#4e5f73', 6], ['chiesa', .74, 'scooter', '#9fb4a6', 5.6, 0], ['colle', .12, 'city65', '#7d8f86', 6], ['colle', .571, 'scooter', '#b5483a', 6, 6], ['colle', .8, 'city65', '#6a4a44', 6],
  ['mercato', .08, 'city65', '#5f7466', 7], ['mercato', .42, 'saloon66', '#74463c', 6.6], ['mercato', .7, 'city65', '#8fa0a6', 7], ['giro', .1, 'city65', '#d8cdb0', 6], ['giro', .55, 'saloon66', '#a59b84', 6.4], ['giro', .8, 'scooter', '#8a3f36', 6, 5],
  ['tintori', .3, 'city65', '#c7b489', 5.8], ['tintori', .5, 'bike', '#3c4a44', 3.8, 2], ['officine', .15, 'saloon66', '#5a6a5c', 6], ['officine', .6, 'city65', '#b98a5a', 6.2],
  ['ponte', .1, 'city65', '#6f7f5e', 6], ['ponte', .6, 'saloon66', '#ded8c6', 6.2], ['forno', .02, 'city65', '#c9b26a', 4.6], ['monte', .3, 'scooter', '#c9bfa2', 5.6, 1], ['monte', .7, 'city65', '#8a5a4a', 5.6]
].map(([line, t, type, paint, speed, look]) => ({ line, type, paint, at: along(line, t), speed, ...(look === undefined ? {} : { look }) }));

// ---------- people
const stroll = (name, t0, t1, off) => { const p = path[name], L = long(p).at(-1), q = beside(part(p, Math.min(t0, t1)*L, Math.max(t0, t1)*L), off); return t1 < t0 ? q.reverse() : q; }, foot = name => part(path[name], 3, long(path[name]).at(-1)-3);
// Tables with their chairs and, now and then, a guest. Angles go around the table; a guest is given as a "look". At a table with "toast" the guests have a bottle of Prosecco.
const seats = (x, z, list, table = {}) => { const props = [{ type: 'table', x, z, ...table }], people = []; for (const [a, look] of list) { const r = table.toast ? .62 : .68, p = { x: x+r*Math.sin(a), z: z-r*Math.cos(a) }, face = a+Math.PI; props.push({ type: 'chair', ...p, heading: face }); if (look !== undefined) people.push({ ...p, face, pose: 'sit', look, ...table.toast && { toast: [x, z] } }); } return { props, people }; };
const red = { cloth: '#b8483c' }, green = { cloth: '#5a7a58' }, eating = [
  seats(195.2, 113.5, [[-1.57,4],[1.57,2],[0,7]], { ...red, toast: true }), seats(193.1, 111.9, [[-1.2],[1.9,5]], red), seats(191, 110.3, [[-1.57,1],[0,9]], { ...red, toast: true }), seats(192.9, 132.2, [[1.2,0],[-1.6]]), seats(195.6, 129.6, [[-.6,2],[2.4]]), // the fountain
  seats(96.8, 98.6, [[1.73,0],[-1.1]]), seats(100.6, 98.2, [[-1.74,2],[1.6]]), seats(103.6, 97.6, [[2.6],[-1]]), // the church
  seats(270, 181.4, [[0,3],[S,1]], { ...red, toast: true }), seats(270, 184.2, [[0],[S]], red), seats(270.2, 187, [[0,8],[S]], red), seats(319, 191.4, [[0],[S,7]], green), seats(319, 194.2, [[0,4],[S,0]], green), seats(319.2, 197.2, [[0],[S]], green), seats(317, 164.2, [[1.2,9],[-1.6]]), seats(317.2, 167.6, [[.3]]) // the market
];
const people = [
  { path: [[131.4,181],[123.4,181],[122.6,184],[123.6,196]], once: true, look: 0, speed: 1.55 }, { path: [[122.8,180.8],[131.6,180.7],[132,184],[132.2,204]], once: true, look: 2, speed: 1.55 },
  { path: stroll('sarti', .32, .1, 4.8), look: 3 }, { path: stroll('sarti', .12, .3, -4.8), look: 6 }, { path: stroll('corso', .5, .64, -4.5), look: 5 }, { path: stroll('corso', .1, .22, 4.5), look: 4 }, { path: stroll('corso', .66, .8, 4.5), look: 7 }, { path: stroll('corso', .72, .88, -4.5), look: 2 },
  { path: stroll('campana', .38, .52, 2.2), look: 9 }, { x: 121.6, z: 124.6, face: 1.9, look: 8 }, { path: [[120.4,92.6],[113.4,97.4]], when: [117,95,20], once: true, look: 7, speed: 1.7 }, { path: [[86,95.4],[106,96.6]], look: 4 }, { path: [[82,84],[92,70]], look: 5 }, { path: [[105,66],[88,68.4]], look: 0 },
  { path: stroll('nord', .3, .5, -2.7), look: 1 }, { path: stroll('nord', .75, .6, 2.7), look: 9 }, { path: [[241,66.4],[251,70]], look: 6 }, { path: stroll('casa', .75, .5, 2.7), look: 3 }, { path: stroll('casa', .15, .35, -2.7), look: 5 },
  { x: 178.9, z: 91.1, face: -E, look: 3, act: 'dig' }, { x: 178.8, z: 88.8, face: -.5+S, look: 8, act: 'lean' }, { path: [[172,118],[181,115],[192,119]], look: 1 }, { path: stroll('fontana', .2, .8, 2.9), look: 7 }, { path: stroll('vino', .1, .3, 3.2), look: 2 }, { path: stroll('vino', .7, .5, 3.2), look: 4 },
  { path: [[271,176],[283,180.6],[305,180.6],[316,180]], look: 3 }, { path: [[291.6,169],[291.6,192]], look: 6 }, { path: [[296.4,192],[296.4,169]], look: 1 }, { x: 285.5, z: 175.5, face: S, look: 5, act: 'talk' }, { x: 302.5, z: 175.5, face: S, look: 4, act: 'talk' }, { x: 289.2, z: 186.7, face: S, look: 7, act: 'talk' }, { path: [[271,203],[290,203.6]], look: 9 }, { path: [[316,157.4],[299,158]], look: 2 },
  { path: [[96,263],[128,263.4]], look: 8 }, { path: stroll('cardatori', .2, .8, -2.7), look: 6 }, { path: stroll('officine', .2, .4, 2.8), look: 3 }, { path: stroll('stazione', .2, .8, 3.8), look: 5 }, { path: stroll('stazione', .8, .3, -3.8), look: 7 }, { path: stroll('ponte', .15, .4, 2.8), look: 0 }, { path: stroll('tintori', .3, .55, -2.6), look: 4 }, { path: stroll('mura', .3, .55, 2.7), look: 9 }, { path: stroll('colle', .4, .2, 2.7), look: 2 },
  ...Object.keys(ways).filter(k => ways[k].foot).map((k, i) => ({ path: foot(k), look: [7, 2, 0, 5, 1, 6][i] })), { path: [[147,185],[162,185.6]], look: 2 }, { path: [[64,170],[70,152]], look: 8 }, ...eating.flatMap(t => t.people),
  // the masons: one with the trowel on the first deck, one mixing mortar, one having a look around from the second deck
  { x: 110.4, z: 60.02, face: .1, look: 3, act: 'trowel', deck: 2.04, day: true }, { x: 106.5, z: 62.15, face: .1, look: 8, act: 'dig', day: true }, { x: 108.5, z: 60.2, face: S+.25, look: 8, deck: 4.04, day: true }
];
// In front of the bank: who stands where with what, a ring that the others walk, and what they call. The words on the signs are made up.
const bank = landmarks.find(l => l.kind === 'bank'), B = (x, z) => [bank.x+x, bank.z+z], crowd = (x, z, face, look, holds) => { const [a, b] = B(x, z); return { x: a, z: b, face, look, holds }; };
const rally = {
  stand: [crowd(.1, 4.4, S, 5, { kind: 'horn' }), crowd(-1.8, 8.4, S, 0, { kind: 'banner', text: 'IL CREDITO A CHI LAVORA', side: 0 }), crowd(1.8, 8.4, S, 4, { kind: 'banner', side: 1 }), crowd(-3.1, 6.7, S-.25, 9, { kind: 'flag' }), crowd(3.2, 6.5, S+.2, 7, { kind: 'flag' }), crowd(-1.4, 6, S-.1, 3, { kind: 'sign', text: 'PANE\nE LAVORO' }), crowd(1.5, 5.9, S+.12, 1, { kind: 'sign', text: 'CASE\nPER TUTTI' })],
  ring: Array.from({ length: 33 }, (_, i) => { const a = i*S/16; return B(Math.sin(a)*4.6, 10.9-Math.cos(a)*1.1); }), walk: [[8, 'SALARI\nGIUSTI'], [2, 'PACE'], [6, 'TERRA\nE LAVORO'], [4, 'SCUOLE\nNON BANCHE']].map(([look, text]) => ({ look, holds: { kind: 'sign', text } })),
  songs: [{ call: 'pane', answer: 'lavoro', times: 4 }, { call: 'pace', answer: 'pace', times: 3 }, { call: 'lavoro', answer: 'diritti', times: 4 }, { call: 'unità', answer: 'unità', times: 3 }]
};

// ---------- things
const row = (type, list, dx = 0, dz = 0) => list.map(([x, z, heading = 0, o]) => ({ type, x: x+dx, z: z+dz, heading, ...o })), car = (x, z, heading, type, paint) => ({ x, z, heading, type, paint });
// Beside a way: "side" l or r, "t" along it. Seats look out into the street, two wheels stand along the wall.
const by = (name, t, side, type, o = {}) => { const k = side === 'r' ? 1 : -1, w = ways[name], p = on(name, t, k*(w.wide/2-.35)); return { type, x: p.x, z: p.z, heading: type === 'bench' ? p.heading-k*E : p.heading, ...o }; };
const pots = (name, side, ...ts) => ts.flatMap(t => [by(name, t, side, 'pot'), by(name, t+.012, side, 'pot')]);
const hung = (name, t) => { const a = on(name, t, -ways[name].wide/2-.1), b = on(name, t+.006, ways[name].wide/2+.1); return { type: 'line', a: [a.x, a.z], b: [b.x, b.z] }; }; // washing across the way
const stalls = []; [[173.8, 0], [177, S], [185, 0], [188.2, S]].forEach(([z, h], r) => [285.4, 289.2, 298.8, 302.6].forEach((x, i) => stalls.push({ type: 'stall', x: x+(r*7%3-1)*.12, z, heading: h+((i*3+r)%5-2)*.012, goods: ['frutta','verdura','formaggi','fiori','pane','pesce','panni','vasi'][(i+r*3)%8], cloth: (i+r*2)%4 }))); // four rows, back to back
const props = [
  ...eating.flatMap(t => t.props), ...stalls,
  // the market
  { type: 'bed', x: 294, z: 181 }, ...row('crate', [[287.3,180.5,.2,{ fill: '#c8432f' }],[287.9,181.2,.5,{ fill: '#7a9a3c' }],[300.8,180.8,1.2,{ fill: '#d98a2c' }],[304.2,180.2,.1,{ fill: '#8a9a5c' }],[283.4,180.4,.6,{ fill: '#d8c98a' }]]), ...row('cart', [[304.6,182.6,.3],[282.6,182.8,2.9]]), ...row('bench', [[294,171,0],[294,191.2,S]]), ...row('bin', [[291.4,171.2],[296.8,191],[268.6,189.6],[318.6,199.4]]), ...row('basin', [[286,157.8,S]]),
  ...row('bicycle', [[288.4,205.9,E,{ paint: '#3a4f48' }],[314,204.2,E,{ paint: '#6b2f2a' }]]), ...row('pot', [[269.4,161],[268.3,178.4],[320,186.6],[320.8,201],[299.6,155.6],[272.6,160.2]]),
  // the fountain
  { type: 'fountain', x: 176.6, z: 123.2 }, { type: 'tree', x: 186.6, z: 135.2 }, ...row('bench', [[172.2,134.6,.74],[167.2,114.4,2.6]]), ...row('bollard', [[166.9,117.6],[165.4,124.8],[198.6,120.4]]), ...row('pot', [[189.8,109.4],[197.6,131.6],[191.4,137.6]]), ...row('crate', [[165.9,113.1,-.5,{ fill: '#d98a2c' }],[166.6,112.8,-.5,{ fill: '#c8432f' }],[170.4,110.7,-.5,{ fill: '#7a9a3c' }]]), ...row('bin', [[188.4,138.6]]), ...row('board', [[194.2,111.9,.9]]), ...row('bicycle', [[175.4,107.9,E-.5,{ paint: '#33404f' }]]),
  // the church square
  { type: 'bed', x: 96.4, z: 82 }, ...row('bench', [[96.4,85,S],[93.6,82,-E],[84.6,95.6,.35],[79.6,69.6,2.4]]), ...row('tree', [[84.6,87],[106.6,89.4]]), ...row('bollard', [[86.8,68.6],[90,67.8],[99,66.4],[102.2,65.9]]), ...row('basin', [[77.2,80,E]]), ...row('pot', [[80.4,93.4],[81.4,95.4],[92.8,100],[106.4,99.6],[121.8,75.6],[122.4,77]]), ...row('bin', [[108.6,99.4]]), ...row('bicycle', [[112.4,98.8,E-.1,{ paint: '#4a4036' }]]), ...row('cat', [[88.6,97.4,1.4]]), ...row('crate', [[76.6,88.6,1.2,{ fill: '#c8485a', plant: true }],[76.9,89.4,1.2,{ fill: '#e0b83a', plant: true }],[79.4,94.6,1.2,{ fill: '#e8e0d0', plant: true }]]),
  // the small square among the homes
  ...row('pot', [[250.4,63.4],[250.9,65],[236.4,66],[240.6,64.9]]), ...row('bench', [[241.6,64.6,S-.28]]), ...row('bin', [[247.8,62.6],[248.5,62.5],[254.5,80.6]]), ...row('cat', [[245.6,63.6,.8]]), { type: 'line', a: [249.6,61.8], b: [237.4,64.4] },
  // the yard between the workshops
  ...row('tyres', [[101.8,266.2,0],[102.8,266.4,1,{ n: 3 }],[102.2,265.2,2,{ n: 2 }],[131.8,250.4,0],[131.8,262.2,.7,{ n: 3 }],[131.1,263.2,2,{ n: 2 }]]), ...row('drum', [[111.1,266.4],[111.8,266.3,1,{ paint: '#7a4434' }],[111.4,265.7,2,{ paint: '#50606a' }],[91.8,248.6],[91.9,249.4,1,{ paint: '#7a4434' }]]), ...row('timber', [[120.2,266.1,E]]), ...row('cart', [[118.6,262.4,.6]]), ...row('crate', [[93.6,266.1,.2,{ fill: '#6a665e' }],[91.9,262,1.4,{ fill: '#5c564c' }]]), ...row('barrow', [[128.4,265.4,2.4]]), ...row('cat', [[109,266.5,1]]), ...row('bicycle', [[91.6,258.2,0,{ paint: '#33404f' }]]),
  by('cardatori', .2, 'r', 'pump', { heading: 0 }), by('cardatori', .42, 'l', 'timber'), by('fabbri', .5, 'r', 'drum'), by('fabbri', .8, 'l', 'tyres'), by('officine', .46, 'r', 'bench'), by('officine', .2, 'l', 'timber'), by('fabbri', .2, 'r', 'crate', { fill: '#6a665e' }), by('cardatori', .75, 'l', 'crate', { fill: '#6a665e' }), by('cardatori', .1, 'l', 'bicycle', { paint: '#54443a' }),
  // the station
  ...[{ type: 'bed', x: 247, z: 206.6 }, ...row('bench', [[250.2,206.8,E],[243.8,206.6,-E]]), ...row('bollard', [[258.6,214.6],[262.6,214.6],[266.6,214.6],[268.6,214.4]]), ...row('bicycle', [[256.2,215.6,E],[255.1,215.7,E+.1],[253.6,215.6,E,{ paint: '#6b2f2a' }]]), ...row('cart', [[244.6,214.4,.5]]), ...row('bin', [[251.6,215.4]]), ...row('tree', [[227.6,232.6],[230.3,234.4],[254.6,233],[257.4,231.4],[269,233]]), ...row('pot', [[269.9,206.4],[270,212.2],[228,208]])].map(p => ({ ...p, x: p.x+65, z: p.z+90.6 })),
  // the small square at the western end, the tax office, the theatre
  { type: 'bed', x: 14.6, z: 180.8 }, ...row('bench', [[4.6,181,E],[21.6,171.8,S-.2]]), ...row('bin', [[5.2,185.6],[60.2,160.4]]), ...row('pot', [[24.6,173.6],[59.6,158.6],[97.2,152],[59,164],[144,190],[164.6,190]]), ...row('bench', [[59.8,168,E],[144.2,186,E],[164.4,184,-E]]), ...row('bicycle', [[96.9,160,0,{ paint: '#4a4036' }],[164.8,187.4,0,{ paint: '#6b2f2a' }]]), ...row('tree', [[93.6,172]]),
  // road works
  ...[{ type: 'barrier', x: -2, z: -62.4, heading: .05, lamp: true }, { type: 'barrier', x: -.82, z: -62.55, heading: -.08 }, { type: 'barrier', x: -.2, z: -64.9, heading: E+.04, lamp: true }, { type: 'barrier', x: -.18, z: -71.2, heading: E-.05 }, { type: 'barrier', x: -.75, z: -73, heading: .06, lamp: true }, { type: 'barrier', x: -2.1, z: -72.9, heading: -.05 }, { type: 'sand', x: -1.85, z: -64.15 }, { type: 'stones', x: -.78, z: -64.75 }, { type: 'barrow', x: -.72, z: -71.6, heading: 1.35 }].map(p => ({ ...p, x: p.x+179.37, z: p.z+158.5 })), { type: 'warning', x: 178, z: 97.4, heading: -.08 },
  // Parked scooters: along a wall or in pairs with the nose to the street, by the bars, the garage, the station and at home, never in front of a door or a shop window.
  ...row('scooter', [[317.64,159.81,-1.45,{ paint: '#c0473a' }],[317.74,160.64,-1.63,{ paint: '#b9c8bd' }],[248.3,166.12,-1.4,{ paint: '#d8cfb4' }],[131.68,259.83,-1.42,{ paint: '#a8b49a' }],[131.71,260.67,-1.55,{ paint: '#5f7f8c' }],[303.19,305.58,.12,{ paint: '#a8b49a' }],[302.35,305.58,.02,{ paint: '#c9bfa2' }],
    [270.86,160.48,-1.73,{ paint: '#b9c8bd' }],[243.44,63.61,-1.8,{ paint: '#5f7f8c' }],[143.44,191.63,3.18,{ paint: '#c9bfa2' }],[134.26,200.15,-.24,{ paint: '#c9bfa2' }],[289.79,109.33,-1.82,{ paint: '#a8b49a' }],[311.93,96.53,-2.83,{ paint: '#c9bfa2' }],[205.41,121.53,1.28,{ paint: '#8fa3a0' }]]),
  // by the lights
  { type: 'pole', x: 131.6, z: 182.7 }, by('sarti', .07, 'r', 'bench'), by('sarti', .105, 'r', 'bin'), by('sarti', .17, 'r', 'bicycle', { paint: '#4a4036' }), ...row('board', [[132,192.4,.4]]), by('sarti', .36, 'l', 'bench'),
  // the main street and the lanes to the church and the fountain
  by('corso', .16, 'l', 'bench'), by('corso', .56, 'l', 'bench'), by('corso', .82, 'r', 'bench'), by('corso', .3, 'r', 'bicycle', { paint: '#3a4f48' }), by('corso', .68, 'l', 'bicycle', { paint: '#6b2f2a' }), by('corso', .6, 'r', 'bin'), by('corso', .49, 'l', 'crate', { fill: '#c8485a', plant: true }), by('corso', .497, 'l', 'crate', { fill: '#e8e0d0', plant: true }), by('corso', .152, 'r', 'crate', { fill: '#7a9a3c' }),
  ...pots('campana', 'l', .16, .62), ...pots('campana', 'r', .5, .86), by('campana', .8, 'l', 'bicycle', { paint: '#6b2f2a' }), ...pots('fontana', 'r', .7), ...pots('libri', 'l', .3, .7), by('vino', .2, 'l', 'bicycle', { paint: '#33404f' }), by('vino', .52, 'l', 'bench'), by('vino', .68, 'l', 'bin'),
  // where people live: bins by the doors, pots, a bicycle here and there
  ...['nord', 'casa', 'colle', 'mura', 'forno', 'porta'].flatMap((n, k) => [.22, .47, .71].flatMap((t, i) => [by(n, t+k*.013, 'rl'[(i+k)%2], 'bin'), ...(i%2 ? [by(n, t+k*.013+.008, 'rl'[(i+k)%2], 'bin')] : []), ...pots(n, 'lr'[(i+k)%2], t+.07)])).filter(p => Math.abs(p.x-179) > 4 || p.z > 100 || p.z < 80), by('nord', .36, 'l', 'bench'), by('casa', .2, 'l', 'bicycle', { paint: '#3a4f48' }), by('mura', .6, 'l', 'bench'), by('porta', .5, 'l', 'bicycle', { paint: '#54443a' }), by('mura', .35, 'r', 'cat'),
  ...pots('tintori', 'r', .2, .7), ...pots('ponte', 'l', .6), by('ponte', .5, 'r', 'bench'), by('tintori', .5, 'l', 'bin'), by('scalo', .4, 'l', 'bench'), by('scalo', .7, 'r', 'bin'), ...pots('scalo', 'r', .3), by('orto', .5, 'l', 'bicycle', { paint: '#6b2f2a' }), by('stazione', .3, 'r', 'bin'), by('ferrovia', .5, 'r', 'bench'), ...pots('vicolo', 'l', .35), ...pots('gatti', 'r', .6), by('gatti', .4, 'l', 'cat'), ...pots('panni', 'l', .5), ...pots('orti', 'r', .45), ...pots('fieno', 'l', .3, .6),
  ...[['campana', .57], ['campana', .9], ['forno', .42], ['forno', .6], ['forno', .78], ['casa', .22], ['nord', .4], ['colle', .62], ['mura', .28], ['mura', .7], ['porta', .35], ['porta', .7], ['monte', .3], ['monte', .62], ['panni', .3], ['panni', .6], ['vicolo', .4], ['vicolo', .7], ['corda', .4], ['gatti', .5], ['orti', .55], ['fieno', .4], ['fieno', .7], ['tintori', .4], ['tintori', .75], ['ponte', .3], ['libri', .5], ['orto', .4], ['fabbri', .3],
    ['officine', .3], ['officine', .36], ['officine', .62], ['officine', .84], ['scalo', .2], ['scalo', .32], ['scalo', .66], ['cardatori', .3], ['cardatori', .62], ['fabbri', .72], ['corda', .2], ['corda', .7], ['orti', .25], ['orti', .8], ['fieno', .2], ['fieno', .86], ['ponte', .62], ['ponte', .86], ['tintori', .56]].map(q => hung(...q)),
  // up the hill: planted pots by the doors
  ...pots('colle', 'l', .12, .34, .58, .86), ...pots('colle', 'r', .2, .44, .78), ...pots('mura', 'r', .56, .78, .9), ...pots('forno', 'l', .3, .66), ...pots('monte', 'r', .24, .7), by('colle', .5, 'l', 'bench'),
  // down in the south: what may still be of use to someone
  by('officine', .27, 'l', 'drum'), by('officine', .282, 'l', 'drum', { paint: '#7a4434' }), by('officine', .55, 'l', 'tyres', { n: 3 }), by('officine', .66, 'l', 'crate', { fill: '#6a665e' }), by('officine', .68, 'l', 'drum', { paint: '#7a4434' }), by('officine', .79, 'l', 'timber'), by('officine', .885, 'l', 'cart'), by('officine', .4, 'r', 'crate', { fill: '#7a6a50' }),
  by('scalo', .24, 'l', 'timber'), by('scalo', .5, 'l', 'drum', { paint: '#50606a' }), by('scalo', .515, 'l', 'crate', { fill: '#6a665e' }), by('scalo', .74, 'l', 'tyres', { n: 2 }), by('scalo', .785, 'l', 'cart'), by('scalo', .6, 'l', 'cat'),
  by('cardatori', .52, 'l', 'drum', { paint: '#7a4434' }), by('cardatori', .87, 'r', 'crate', { fill: '#7a6a50' }), by('porta', .22, 'l', 'timber'), by('porta', .5, 'l', 'drum'), by('ponte', .7, 'l', 'crate', { fill: '#6a665e' }), by('ponte', .84, 'r', 'drum', { paint: '#7a4434' }), by('tintori', .84, 'l', 'crate', { fill: '#7a6a50' }), by('fabbri', .64, 'l', 'timber')
];
const parked = [
  car(252, 81.5, 1.274, 'city65', '#e8dcb8'), car(249.4, 67, 2.88, 'city65', '#262d33'), car(167.2, 129.3, 2.41, 'city65', '#a63e33'), car(170.2, 132.7, 2.43, 'saloon66', '#c9c2b0'), // the first four get tickets
  ...[[.1, 'city65', '#e8e4d6'], [.14, 'city65', '#8c9a7c'], [.42, 'saloon66', '#7e8f96'], [.8, 'city65', '#c98f4e'], [.86, 'city65', '#4d6076']].map(([t, type, paint]) => { const p = on('sarti', t, 3.2); return car(p.x, p.z, p.heading, type, paint); }),
  car(119.4, 82, S+.1, 'saloon66', '#8a8f7c'), car(94.4, 254, .1, 'saloon66', '#8d857a'), car(108, 258.6, S-.12, 'city65', '#a59b8a'), car(127, 257.6, .3, 'city65', '#7a5a4c'), car(116, 251, E+.05, 'saloon66', '#4e5f73'),
  car(313.2, 202.2, E, 'city65', '#8c9a7c'), car(316.6, 172, .02, 'saloon66', '#c9c2b0'), car(279.6, 160.4, E-.2, 'city65', '#a63e33'), car(297.2, 303.8, 0, 'saloon66', '#35473d'), car(300.4, 303.9, .04, 'city65', '#cfc4a6'), car(5.6, 176.2, .1, 'city65', '#5f7a86'), car(95.6, 164.6, .03, 'saloon66', '#7d8a74'), car(95.8, 169.6, -.02, 'city65', '#b7a98a'), car(163.6, 188.6, .04, 'saloon66', '#6d5a4c')
];
// The way home: over the crossing, up the winding alley and under the arch, across the church square, along the ridge and down to the small square, in one line.
const bay = { x: 246.6, z: 83, heading: 1.274, length: 6.2, width: 2.2 }, into = (d, left = 0, b = bay) => [b.x+Math.sin(b.heading)*d-Math.cos(b.heading)*left, b.z-Math.cos(b.heading)*d-Math.sin(b.heading)*left];
const home = join([[[129.55,185.2],[129.5,181]], lane('campana', J.light, west, 8, 1), [[113.6,87.5],[112.8,80.6],[115.4,73.6]], lane('nord', church, J.ridge, 1, 7.5), lane('casa', J.ridge, [234,74.2], 7.5, 1), [[234.6,77.4],[236,80.4]], [into(-6.6, .7), into(-4.8, .4), into(-2.6, .3), into(.3, .25)]]);
// The delivery: right along the main street, up past the bookseller, along the lane of the wine shop and down to the market, to the kerb in front of the grocer.
const shop = { x: 306.2, z: 156.75, heading: E-.03, length: 5.6, width: 2.2 }, there = (d, left) => into(d, left, shop);
const delivery = join([[[129.4,185.2],[129.2,181.2]], lane('corso', J.light, J.books, 10.5, 8), lane('libri', J.books, J.well, 8, 7.5), [[231.2,116],[232.8,114.4],[235.4,114.7]], lane('vino', J.well, J.garden, 13, 11), [[275.6,118.2],[277.6,117.5]], lane('orto', J.garden, [293,160], 9, 3), [there(-12.4, -1.9), there(-10.4, -1.1), there(-8.4, -.3), there(-6.4, .12), there(-3, .06), there(.4, 0)]]);
// Things put down along walls: move each one out until it stands clear of the houses.
{ const ROOM = { pot: .36, scooter: .5, bicycle: .3, bench: .42, bin: .34, crate: .34, tyres: .46, drum: .4, timber: .6, cart: .75, basin: .3, pump: .35 };
  for (const p of [...props, ...parked]) { const room = ROOM[p.type]||(parked.includes(p) ? .95 : 0); if (!room || p.x === undefined || p.z > station.z) continue; let best = null;
    for (const b of blocks) for (let i = 0; i < b.length; i++) { const [a, c] = b[i], [d, e] = b[(i+1)%b.length], l = Math.hypot(d-a, e-c), t = Math.max(0, Math.min(1, ((p.x-a)*(d-a)+(p.z-c)*(e-c))/l/l)), x = a+(d-a)*t, z = c+(e-c)*t, far = Math.hypot(p.x-x, p.z-z); if (!best || far < best.far) { let n = [(e-c)/l, -(d-a)/l]; if (within(b, a+(d-a)*.5+n[0]*.2, c+(e-c)*.5+n[1]*.2)) n = [-n[0], -n[1]]; best = { far, x, z, n }; } }
    if (best.far < room || blocks.some(b => within(b, p.x, p.z))) { p.x = +(best.x+best.n[0]*room).toFixed(2); p.z = +(best.z+best.n[1]*room).toFixed(2); } }
  // Nothing stands where people drive.
  const busy = Object.values(lines).map(l => [l, .7]).concat([[home, 1.05], [delivery, 1.05]]), LOOSE = new Set(['pot', 'bin', 'bench', 'bicycle', 'scooter', 'crate', 'drum', 'tyres', 'timber', 'board']);
  for (let i = props.length-1; i >= 0; i--) { const p = props[i]; if (LOOSE.has(p.type) && busy.some(([l, gap]) => { const s = nearest(l, [p.x, p.z]), [x, z] = part(l, s, s+.01)[0]; return Math.hypot(x-p.x, z-p.z) < gap+.7; })) props.splice(i, 1); } }


const mark = (name, t, off, w, l) => { const p = on(name, t, off); return { x: p.x, z: p.z, a: p.heading, w, l }; }, zebra = (name, t, hx) => { const p = on(name, t); return { x: p.x, z: p.z, a: p.heading, hx, hz: 1.2 }; }, zebras = [{ x: 127, z: 180.9, a: 0, hx: 3.9, hz: .8 }, zebra('corso', .235, 3.6), zebra('corso', .69, 3.6), zebra('corso', .875, 3.6), zebra('stazione', .08, 3)];
const dashes = (name, from, to, off) => { const n = Math.round((to-from)*long(path[name]).at(-1)/4); return Array.from({ length: n }, (_, i) => mark(name, from+(to-from)*(i+.5)/n, off, .12, 2)).filter(m => !zebras.some(q => Math.hypot(m.x-q.x, m.z-q.z) < 3) && Math.hypot(m.x-J.light[0], m.z-J.light[1]) > 9); };
const dip = (name, t, off, a, b, deep) => { const p = on(name, t, off); return [p.x, p.z, a, b, deep]; }, hole = (name, t, off, r, deep, water) => { const p = on(name, t, off); return [+p.x.toFixed(2), +p.z.toFixed(2), r, deep, ...(water ? [1] : [])]; }, cap = (name, t, off = 0) => { const p = on(name, t, off); return [p.x, p.z]; };
const tar = Object.keys(ways).filter(k => ways[k].tar).map(k => { const p = path[k]; return { type: 'asphalt', path: part(p, 13, long(p).at(-1)-3), wide: ways[k].wide-2.8 }; });
const room = on('campana', .42), span = ways.campana.wide/2, vault = k => [room.x-room.u[1]*span*k, room.z+room.u[0]*span*k];

// The outer side of the southern streets: nobody planned what stands there.
const edge = (x, z) => x < 283 && [['officine', 0, 1], ['scalo', .1, 1], ['porta', 0, .62]].some(([k, from, to]) => { const p = path[k], s = nearest(p, [x, z]), L = long(p).at(-1), [a, b] = part(p, s, s+.01)[0]; return s > from*L && s < to*L && Math.hypot(x-a, z-b) < ways[k].wide/2+1.2 && Math.hypot(x-180, z-170) > Math.hypot(a-180, b-170)+1; });

for (const p of props) if (p.type === 'line') p.posts = [p.a, p.b].map(q => edge(...q)); // a shack is too low for a washing line, so a pole holds it there
// Where the stones are gone and nobody puts them back: bare ground.
const bald = [['officine', .16, 1.2, 2.2, 1.5], ['officine', .34, -1.7, 1.5, 2.4], ['officine', .56, .6, 2.4, 1.7], ['officine', .8, -1.4, 1.8, 2.3], ['scalo', .27, -1.5, 2.6, 1.5], ['scalo', .47, 1.2, 1.7, 1.4], ['scalo', .72, -1, 2.4, 1.8], ['cardatori', .3, 1.4, 1.9, 1.3], ['cardatori', .7, -1.3, 2.3, 1.4], ['fabbri', .74, 1.2, 1.4, 2.4], ['porta', .2, -1.3, 1.5, 2.3], ['corda', .5, .3, 1.5, 1.2], ['orti', .35, .2, 1.1, 1.9], ['orti', .7, -.2, 1.4, 1.2], ['fieno', .55, .2, 1.1, 2.1], ['tintori', .8, 1.2, 2, 1.3], ['gatti', .62, 0, 1.8, 1]].map(([n, t, off, a, b]) => { const p = on(n, t, off); return { type: 'gravel', x: p.x, z: p.z, r: [a, b], ragged: true }; });

root.Town = {
  bay, home, shop, delivery,
  traffic: { lines, lights, riders, rally, people, meets: Object.values(path).flatMap(p => [p[0], p.at(-1)]) },
  // Someone in uniform rides in from the market, stops by the parked cars and writes them up. With at least one ticket given they wait at the "post" until
  // the player is within "near" metres, then ride on to the next stop and work there.
  officer: { line: 'patrol', type: 'scooter', paint: '#46525c', arrive: 28, near: 13, stops: [{ cars: [[252,81.5],[249.4,67]], post: [251.4, 78.4, -2.2] }, { line: 'beat', cars: [[167.2,129.3],[170.2,132.7]], beat: [[173.4,128,2.6],[181,117,.4],[186,131,-2]] }] },
  // Which kind of houses stand where, see STYLES in js/fronts.js.
  // The hill in the north is well off, the south is poor, and the main street lies in between.
  wealth: (x, z) => 1-ease(z+9*Math.sin(x*.05), 88, 282),
  district: (x, z) => edge(x, z) ? 'shack' : z > 188 && x < 172 && !(x > 110 && z < 222) ? 'works' : z > 150 && z < 206 || x > 262 && z > 150 && z < 214 ? 'main' : x > 172 && z >= 188 ? 'folk' : x < 142 && z < 158 ? 'hill' : x > 160 && x < 205 && z > 100 && z <= 150 ? 'main' : 'upper',
  // Courtyards: roughly where, and what stands in the archway.
  courts: [[123.1,131,'iron'],[152.3,26.2,'iron'],[202.9,26.6,'wood'],[231.6,52.8,'iron'],[37.8,84.4,'wood'],[322.8,85.6,'iron'],[234,134.3,'none'],[189.8,226,'wood'],[224.3,230.5,'iron'],[347.6,197,'wood'],[31.4,228.2,'none'],[47.1,143.7,'iron'],[286.7,146.7,'wood']].map(([x, z, gate]) => ({ x, z, gate })),
  sites: [{ x: 109.6, z: 59.3, w: 8 }], // houses behind scaffolding, see js/site.js
  trench, station, landmarks, base, bounds, blocks, shops,
  flags: [{ x: 66.6, z: 147, y: 7.3, kind: 'country', n: [0, 1] }, { x: 75.4, z: 147, y: 7.3, kind: 'town', n: [0, 1] }, { x: 143.6, z: 196, y: 4.6, kind: 'country' }, { x: 164.8, z: 196, y: 4.6, kind: 'town' }, { x: 118, z: 97.6, y: 4.5, kind: 'country' }, { x: 189.6, z: 108.2, y: 4.5, kind: 'country' }, { x: 199.8, z: 115.2, y: 4.5, kind: 'town' }, { x: 321.4, z: 185.6, y: 4.6, kind: 'town' }], // a point on a wall and the height of the bracket
  rough: 1, calm: (x, z) => tar.some(t => { const p = t.box ??= [Math.min(...t.path.map(q => q[0])), Math.min(...t.path.map(q => q[1]))-5, Math.max(...t.path.map(q => q[0])), Math.max(...t.path.map(q => q[1]))+5]; return x > p[0] && x < p[2] && z > p[1] && z < p[3]; }) ? .7 : 1, // "rough": 0 is a billiard table, 1.5 is punishing
  sunk: [dip('sarti', .16, 2, 1.8, 1, .035), dip('campana', .2, 0, 1.6, 1.3, .05), dip('campana', .4, .6, 1.2, 1.8, .055), dip('campana', .66, -.4, 1.3, 1.2, .05), [108,84,2,1.6,.05], [117,64,1.7,1.2,.05], dip('nord', .2, 1, 1.5, 1.6, .05), dip('nord', .45, 1.4, 1.8, 1.3, .055), dip('nord', .62, -1, 1.6, 1.4, .05), dip('casa', .8, 1, 1.3, 1.6, .05), dip('casa', .5, 0, 1.5, 1.8, .05), dip('vino', .3, 0, 1.8, 1.4, .05), dip('libri', .5, 0, 1.6, 2, .05), dip('mura', .4, 0, 1.6, 2, .05), dip('mura', .75, 1, 1.5, 1.6, .05), dip('officine', .5, 0, 2, 1.4, .05), dip('fabbri', .6, 0, 1.6, 1.8, .05), dip('ponte', .5, 0, 1.6, 2, .055), dip('scalo', .5, 0, 2, 1.6, .05), dip('ferrovia', .5, 0, 1.6, 2, .05), dip('tintori', .5, 0, 1.6, 1.6, .05), [106,255,2,2,.06], [122,260,1.6,1.4,.06], [282,194,1.6,1.6,.05], [184,126,1.8,1.3,.055]], // x, z, half-sizes, depth
  holes: [hole('sarti', .13, 1.2, .5, .07), hole('campana', .3, -1.3, .48, .08, 1), hole('campana', .8, 1.4, .46, .075), hole('nord', .33, 2.3, .5, .08, 1), hole('nord', .58, .1, .48, .075), hole('officine', .45, -1.5, .5, .075), hole('scalo', .4, 1.4, .5, .08, 1), hole('vino', .55, -.6, .5, .075), hole('forno', .75, 1.2, .48, .08, 1), hole('fontana', .5, .2, .48, .075), [97.6,252,.55,.085,1], [119,255,.5,.08,1], hole('cardatori', .5, 1.6, .5, .075), hole('porta', .45, .2, .5, .08, 1), hole('ponte', .7, 1.8, .5, .08), hole('scalo', .6, .2, .5, .08, 1), hole('ferrovia', .35, .2, .5, .08, 1), hole('tintori', .6, .1, .48, .075), [308.6,186,.5,.075]], // x, z, radius, depth, 1 = holds water in dry weather too
  drains: [cap('corso', .5, -.4), cap('corso', .2, .4), cap('corso', .8, .4), cap('campana', .12, .2), cap('campana', .55, -.2), cap('nord', .1), cap('nord', .5, -.3), cap('nord', .9), cap('casa', .3), cap('vino', .2), cap('vino', .75), cap('libri', .4), cap('mura', .2), cap('mura', .6), cap('sarti', .3, -.4), cap('sarti', .7, .4), cap('ponte', .25), cap('officine', .35), cap('fabbri', .4), cap('stazione', .5), cap('ferrovia', .7), cap('scalo', .25), cap('colle', .7), cap('tintori', .3), [104,75], [184,122]], // sewer caps
  zebras, marks: [mark('sarti', .06, 2.05, 3.6, .35), mark('corso', .463, 1.95, 3.4, .35), mark('corso', .522, -1.95, 3.4, .35), ...dashes('corso', .07, .97, 0), ...dashes('sarti', .09, .97, -.8)].map((m, i) => i ? m : { ...m, x: 129, z: 182.4, a: 0 }),
  tongue: 'it', // the language people call out in, see sounds/
  seed: 77, rows: 168498247 /* the dice that cut every street front into houses, see js/fronts.js */, stairs: [steps], arches: [{ a: vault(-1), b: vault(1), deep: 3.3 }], // a room built across the street, from wall to wall
  walks: [Railway.platform(station), ...walks], surfaces: [...tar, { type: 'gravel', x0: 90, x1: 133.6, z0: 246.4, z1: 268 }, { type: 'gravel', x: 114.4, z: 88.4, r: [2.6,3.4] }, { type: 'gravel', ...(({ x, z }) => ({ x, z }))(on('casa', .62, 1.6)), r: [1.7,3.4] }, ...bald],
  walled: [[253,82.6],[168.2,132.2],[132.3,182.7],[176.9,84.9],[176.6,93.5],[76.2,79.6],[192.2,109.4],[170.1,134.3],[176.9,96.6],[176.7,87.7],[172,136.4],[77.9,68.7],[22.4,171.5],[165.9,184.1],[121.1,183],[87.1,245.2]], // no doors here: something that cannot move stands in front
  parked, props, straight: { x: 180, z: 284 }, // a level, straight stretch to the north from here, for the tests
  signals: [{ x: 131.6, z: 182.7 }, { x: 127, z: 168.4, hang: 3.6 }], through: 171, cross: [129.6, 176]
};
})(typeof module === 'undefined' ? window : module.exports);
