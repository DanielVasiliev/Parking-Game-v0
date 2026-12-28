// Cuts the houses out of the street plan (js/plan.js) and writes them to js/blocks.js, with the sidewalks and the fronts of the shops.
//
//     node tools/blocks.js        needs polygon-clipping (npm install polygon-clipping, not part of the game)
const fs = require('fs'), path = require('path'), clip = require('polygon-clipping'), { Plan } = require('../js/plan.js'), { beside, fine, within } = require('../js/layout.js').Layout;
const near = (p, q) => Math.hypot(p[0]-q[0], p[1]-q[1]), close = p => [...p, p[0]], shape = p => [close(p)], area = p => p.reduce((s, a, i) => { const b = p[(i+1)%p.length]; return s+a[0]*b[1]-b[0]*a[1]; }, 0)/2;
const disc = ([x, z], r) => Array.from({ length: 14 }, (_, i) => [x+r*Math.cos(i*Math.PI/7+.2), z+r*Math.sin(i*Math.PI/7+.2)]);
const strips = {}; for (const k in Plan.ways) { const p = Plan.path[k], w = Plan.ways[k].wide; strips[k] = clip.union(shape(Plan.ring(p, w)), shape(disc(p[0], w/2-.05)), shape(disc(p.at(-1), w/2-.05))); }
const open = [...Object.values(Plan.squares), Plan.yard].map(shape), stairs = shape(Plan.ring([Plan.steps.a, Plan.steps.b], Plan.steps.wide));
const plinths = Plan.landmarks.map(l => { const [a, b] = l.n, P = (s, o) => [l.x-b*s+a*o, l.z+a*s+b*o], w = l.w/2-.02; return shape([P(-w, -3), P(w, -3), P(w, l.step), P(-w, l.step)]); }); // the steps of the big buildings stand on the street
const street = clip.difference(clip.union(...Object.values(strips), ...open, stairs), ...plinths);
const [x0, z0, x1, z1] = [-90, -40, 410, 370], mid = 150; const land = clip.difference(shape([[x0,z0],[x1,z0],[x1,z1],[x0,z1]]), street);
let blocks = land.flatMap(p => p.length > 1 ? [[x0, mid], [mid, x1]].flatMap(([a, b]) => clip.intersection(p, shape([[a,z0],[b,z0],[b,z1],[a,z1]]))) : [p]).map(p => p[0].slice(0, -1)).filter(p => Math.abs(area(p)) > 60);
const fronts = Plan.landmarks.flatMap(l => { const [a, b] = l.n, P = (s, o) => [l.x-b*s+a*o, l.z+a*s+b*o]; return [-1, 1].flatMap(s => [P(s*l.w/2, 0), P(s*l.w/2, l.step)]); }), fixed = p => fronts.some(q => near(p, q) < .3);
const tidy = p => { let out = p; for (let go = true; go;) { go = false; out = out.filter((a, i) => { if (go) return true; const b = out[(i+1)%out.length], c = out[(i+out.length-1)%out.length], l = near(b, c), off = l ? Math.abs((a[0]-c[0])*(b[1]-c[1])-(a[1]-c[1])*(b[0]-c[0]))/l : 0; if (!fixed(a) && (near(a, b) < 1.2 && !fixed(b) || off < .03)) { go = true; return false; } return true; }); } return out; };
// Corners of houses at a crossing are cut off, more where they are sharp.
const corners = p => { const way = Math.sign(area(p)); return p.flatMap((q, i) => { const a = p[(i+p.length-1)%p.length], b = p[(i+1)%p.length], u = [a[0]-q[0], a[1]-q[1]], v = [b[0]-q[0], b[1]-q[1]], l = Math.hypot(...u), m = Math.hypot(...v), c = (u[0]*v[0]+u[1]*v[1])/l/m, out = (u[0]*v[1]-u[1]*v[0])*way < 0; if (!out || c < -.5 || fixed(q) || [q[0]-x0, q[0]-x1, q[0]-mid, q[1]-z0, q[1]-z1].some(d => Math.abs(d) < .01)) return [q]; const d = Math.min(c > .45 ? 3 : 2.3, l*.45, m*.45); return [[q[0]+u[0]/l*d, q[1]+u[1]/l*d], [q[0]+v[0]/m*d, q[1]+v[1]/m*d]]; }); };
blocks = blocks.map(tidy).map(corners);
const seam = blocks.flat().filter(q => Math.abs(q[0]-mid) < .01); // the two halves of the land meet here: both keep the point where the seam reaches the street
blocks = blocks.map(p => p.flatMap((q, i) => { const b = p[(i+1)%p.length], on = v => Math.abs(v[0]-mid) < .01; if (on(q) === on(b)) return [q]; const far = on(q) ? b : q, lost = seam.find(v => near(v, far) < 1.5 && !p.some(w => near(w, v) < .01)); return lost ? [q, lost] : [q]; }));
for (const d of Plan.dents) blocks = blocks.flatMap(p => { if (!clip.intersection(shape(p), shape(d.shape)).length) return [p]; const first = p[0], cut = clip.difference(shape(p), shape(d.shape)).map(q => q[0].slice(0, -1)); return cut.map(q => { if (area(q)*area(p) < 0) q.reverse(); const k = Math.max(0, q.findIndex(a => near(a, first) < .001)); return [...q.slice(k), ...q.slice(0, k)]; }); }); // yards and alleys among the shacks keep their sharp corners
// A shop needs a straight piece of wall: the bend within its front is taken out.
const shops = [];
for (const t of Plan.trades) {
  const named = typeof t[0] === 'string', [kind, w = 4.2] = named ? t.slice(3) : t.slice(1), at = named ? (o => [o.x, o.z])(Plan.on(t[0], t[1], (t[2] === 'r' ? 1 : -1)*Plan.ways[t[0]].wide/2)) : t[0];
  let best = null; blocks.forEach((p, k) => p.forEach((a, i) => { const b = p[(i+1)%p.length], l = near(a, b), s = Math.max(0, Math.min(l, ((at[0]-a[0])*(b[0]-a[0])+(at[1]-a[1])*(b[1]-a[1]))/l)), q = [a[0]+(b[0]-a[0])*s/l, a[1]+(b[1]-a[1])*s/l], d = near(q, at); if (!best || d < best.d) best = { d, k, i, s, q }; }));
  const p = blocks[best.k], n = p.length, half = w/2+.75, walk = dir => { let i = best.i, left = half, from = best.q; for (;;) { const j = dir > 0 ? (i+1)%n : i, d = near(from, p[j]); if (d >= left) return { i, at: [from[0]+(p[j][0]-from[0])*left/d, from[1]+(p[j][1]-from[1])*left/d] }; left -= d; from = p[j]; i = (i+dir+n)%n; } };
  const A = walk(-1), B = walk(1), gone = new Set; for (let i = A.i; i !== B.i; i = (i+1)%n) gone.add((i+1)%n); if ([...gone].some(i => fixed(p[i]))) console.warn('front of a big building in the way:', t.join(' '));
  const out = []; for (let i = 0; i < n; i++) { if (!gone.has(i)) out.push(p[i]); if (i === A.i) { out.push(A.at, B.at); } } if (A.i !== B.i && gone.has(A.i)) console.warn('odd corner', t.join(' '));
  const L = near(A.at, B.at); if (best.d > 2 || L < w+.9) console.warn('shop does not fit:', t.join(' '), best.d.toFixed(1), L.toFixed(1)); blocks[best.k] = out.filter((a, i) => { const b = out[(i+1)%out.length]; return near(a, b) > .3 || [A.at, B.at].some(q => q === a); }); shops.push({ x: (A.at[0]+B.at[0])/2, z: (A.at[1]+B.at[1])/2, w, kind });
}
// Sidewalks: along the wall, wherever no other way or square opens.
const walks = [], inside = (shapes, q) => shapes.some(m => (Array.isArray(m[0][0][0]) ? m : [m]).some(p => within(p[0], ...q)));
for (const k in Plan.ways) for (const side of Plan.ways[k].walk||'') {
  const dir = side === 'r' ? 1 : -1, wide = 1.4, line = fine(beside(Plan.path[k], dir*(Plan.ways[k].wide/2-wide)), 1), others = [...Object.entries(strips).filter(([n]) => n !== k).map(e => e[1]), ...open]; let run = [];
  const flush = () => { if (run.length > 5) { const kerb = run.filter((_, i) => i === run.length-1 || i%4 === 0 && i < run.length-2); walks.push({ height: .13, kerb, wall: beside(kerb, dir*(wide+.25)) }); } run = []; }; for (const q of line) if (inside(others, q)) flush(); else run.push(q); flush();
}
const say = v => JSON.stringify(v, (_, q) => typeof q === 'number' ? +q.toFixed(2) : q);
fs.writeFileSync(path.join(__dirname, '../js/blocks.js'), `// Written by tools/blocks.js from js/plan.js. Do not change by hand.\n(function (root) {\nroot.Blocks = {\nblocks: [\n${blocks.map(say).join(',\n')}\n],\nshops: ${say(shops)},\nwalks: [\n${walks.map(say).join(',\n')}\n]\n};\n})(typeof module === 'undefined' ? window : module.exports);\n`);
const wall = blocks.reduce((s, p) => s+p.reduce((t, a, i) => { const b = p[(i+1)%p.length]; return t+(a[0] > x0+1 && a[0] < x1-1 && b[0] > x0+1 && b[0] < x1-1 && a[1] > z0+1 && b[1] > z0+1 && a[1] < z1-1 && b[1] < z1-1 ? near(a, b) : 0); }, 0), 0);
console.log(blocks.length, 'blocks,', shops.length, 'shops,', walks.length, 'sidewalks,', Math.round(wall), 'm of walls');
