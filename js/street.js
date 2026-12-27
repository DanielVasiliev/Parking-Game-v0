// What people have put in the street for a while: a hole in the road with everything around it, flags on leaning poles,
// and the doors that open when somebody goes in.
(function () {
'use strict';
const T = THREE, { Parts } = CarModel, M = Shops.M, RED = '#a63a2e', PALE = '#ddd5c2', WOOD = '#8a6a45';

// ---------- road works. Each function builds one thing around its own middle; world.js puts it in place.
const make = {
  barrier(k) { // a striped board on two trestles
    const L = 1.24, n = 8; k.of('wood'); for (const z of [-.02, .02]) for (let i = 0; i < n; i++) k.add(new T.BoxGeometry(L/n, .17, .022), i%2 ? PALE : RED, M(-L/2+L*(i+.5)/n, .84, z)); k.box(0, .36, 0, L*.86, .05, .03, WOOD);
    for (const x of [-L*.38, L*.38]) for (const s of [-1, 1]) k.add(new T.BoxGeometry(.05, .98, .035), WOOD, M(x, .45, s*.15, s*.33)); k.of(); },
  sand(k, p, leaves, noise) { // tipped off a cart: steep on one side, spread at the foot
    const R = .92, H = .58, N = 34, K = 13, at = (r, a) => { const e = 1+.16*Math.sin(a*2+1)+.09*Math.sin(a*5), h = H*Math.max(0, 1-Math.pow(r, 1.15))*(1+.12*Math.sin(a*3)*r); return [Math.cos(a)*r*R*e, h+(noise(Math.cos(a)*r*5+40, Math.sin(a)*r*5+9)-.5)*.09*Math.min(1, (1-r)*4)-.045, Math.sin(a)*r*R*e*.86]; }, pos = [], ix = [];
    for (let j = 0; j <= K; j++) for (let i = 0; i <= N; i++) pos.push(...at(j/K, i/N*Math.PI*2)); for (let j = 0; j < K; j++) for (let i = 0; i < N; i++) { const a = j*(N+1)+i, b = a+N+1; ix.push(a, a+1, b, a+1, b+1, b); }
    const g = new T.BufferGeometry; g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); k.of('stone').add(g, '#b8986a').of(); },
  stones(k, p, leaves, noise, rnd) { // the cobbles that came out, waiting to go back in
    k.of('stone'); for (let i = 0; i < 74; i++) { const u = i/74, a = rnd()*6.283, r = Math.sqrt(rnd())*.46*(1-u*.72), y = .045+u*.24; k.add(new T.BoxGeometry(.105, .095, .105), ['#55534e','#625e56','#4a4945','#6d675c'][i%4], M(Math.cos(a)*r, y, Math.sin(a)*r*.85, rnd()*2, rnd()*3, rnd()*2)); } for (let i = 0; i < 9; i++) { const a = rnd()*6.283, r = .55+rnd()*.3; k.add(new T.BoxGeometry(.105, .095, .105), '#5b5851', M(Math.cos(a)*r, .045, Math.sin(a)*r, 0, rnd()*3, 0)); } k.of(); },
  barrow(k) { // one iron wheel in front, a dented tray, two handles
    const iron = '#6a6d66'; k.of('metal'); k.add(new T.TorusGeometry(.17, .022, 6, 20).rotateY(Math.PI/2), '#2b2926', M(0, .19, -.62)); k.disc(0, .19, -.62, .035, .09, '#4a4844', 'x', 8); for (let i = 0; i < 3; i++) k.add(new T.BoxGeometry(.012, .32, .02), '#4a4844', M(0, .19, -.62, i*Math.PI/3));
    const top = [[-.31, -.5], [.31, -.5], [.27, .36], [-.27, .36]], low = [[-.17, -.3], [.17, -.3], [.18, .22], [-.18, .22]], P = [], q = (a, b, c, d) => P.push(...a, ...b, ...c, ...a, ...c, ...d), t = i => [top[i%4][0], .62, top[i%4][1]], l = i => [low[i%4][0], .34, low[i%4][1]]; for (let i = 0; i < 4; i++) { q(l(i), t(i), t(i+1), l(i+1)); const s = v => [v[0]*.97, v[1]+.006, v[2]*.97]; q(s(l(i+1)), s(t(i+1)), s(t(i)), s(l(i))); } q(l(0), l(1), l(2), l(3)); q(l(3).map((v, i) => i === 1 ? v+.012 : v), l(2).map((v, i) => i === 1 ? v+.012 : v), l(1).map((v, i) => i === 1 ? v+.012 : v), l(0).map((v, i) => i === 1 ? v+.012 : v));
    const g = new T.BufferGeometry; g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); k.add(g, iron); k.add(new T.SphereGeometry(.26, 14, 6, 0, 6.3, 0, 1.5).scale(.95, .5, 1.35), '#a98b60', M(0, .5, -.05));
    k.of('wood'); for (const s of [-1, 1]) { k.add(new T.CylinderGeometry(.017, .02, 1.42, 7), WOOD, M(s*.22, .43, .12, Math.PI/2-.17, 0, 0)); k.add(new T.BoxGeometry(.03, .36, .03), '#4a4844', M(s*.22, .18, .34, -.1)); } k.of(); },
  warning(k) { // men at work: a red-edged triangle on a stand
    const tri = (r, z, c) => k.add(new T.CylinderGeometry(r, r, .014, 3).rotateX(Math.PI/2).rotateZ(Math.PI), c, M(0, .92, z)); k.of('metal'); tri(.36, 0, '#a5382c'); tri(.235, .009, '#e5ddc8'); tri(.33, -.009, '#77736a');
    const ink = '#24211e', b = (x, y, w, h, r) => k.add(new T.BoxGeometry(w, h, .006), ink, M(x, y, .02, 0, 0, r)); k.add(new T.SphereGeometry(.022, 10, 6).scale(1, 1, .3), ink, M(.005, 1.035, .02)); b(-.012, .965, .032, .1, -.35); b(-.055, .895, .02, .09, -.5); b(.012, .89, .02, .09, .3); b(.035, .955, .08, .014, -.6); b(.07, .895, .012, .1, .5); k.add(new T.SphereGeometry(.045, 10, 5, 0, 6.3, 0, 1.57).scale(1, .8, .15), ink, M(.09, .845, .02));
    for (const [x, z, a, c] of [[-.2, .02, 0, .1], [.2, .02, 0, -.1], [0, -.2, .3, 0]]) k.add(new T.BoxGeometry(.028, .92, .028), '#55524b', M(x, .45, z, a, 0, c)); k.of(); }
};
// A lantern with red glass hangs on the trestles at the corners. It is lit in the dark.
function lantern(dark) { const k = new Parts; k.disc(0, .72, .07, .05, .02, '#2f2c28', 'y', 10).disc(0, .87, .07, .045, .03, '#2f2c28', 'y', 10); for (let i = 0; i < 4; i++) { const a = i*Math.PI/2+.4; k.box(Math.cos(a)*.045, .795, .07+Math.sin(a)*.045, .006, .14, .006, '#2f2c28'); } const g = new T.Group; g.add(new T.Mesh(k.geo(), new T.MeshStandardMaterial({ vertexColors: true, roughness: .6 }))); const glass = new T.Mesh(new T.CylinderGeometry(.036, .036, .125, 10).translate(0, .795, .07), new T.MeshStandardMaterial({ color: '#8c1f16', roughness: .25, emissive: '#ff3a1c', emissiveIntensity: dark ? 2.6 : .12 })); g.add(glass); return g; }

// The trench itself: the paving is cut away over it (see the ground shader), and this is what one sees inside.
function trench(city, material, snow) {
  const t = city.def.trench; if (!t) return null; const sk = new Facade.Skin, N = Math.ceil((t.z1-t.z0)/.35), W = 5, lay = [[0, '#7d7868'], [.13, '#5f5a4e'], [.2, '#86694a'], [.38, '#6b5139'], [1, '#4b3a2a']], col = d => { let i = 1; while (i < 4 && d > lay[i][0]) i++; const a = lay[i-1], b = lay[i]; return new T.Color(a[1]).lerp(new T.Color(b[1]), (d-a[0])/(b[0]-a[0])); }, n = (x, z) => city.noise(x*6+3, z*6)-.5;
  // points across the hole: down one side, along the floor and up the other. Then the two ends.
  const over = .1, y = (x, z, d) => city.smooth(x, z)-(d ? d*t.deep : .014), row = z => { const e0 = t.x0-over, e1 = t.x1+over, p = []; for (const d of [0, .2, .55, 1]) p.push([t.x0+(d ? d*.10+n(d*3, z)*.09 : -over), d, z]); for (let i = 1; i < W; i++) p.push([t.x0+.1+(t.x1-t.x0-.2)*i/W, 1+n(i, z)*.2, z]); for (const d of [1, .55, .2, 0]) p.push([t.x1-(d ? d*.10+n(d*3+9, z)*.09 : -over), d, z]); return p; };
  const quad = (a, b, c, d, nor) => { const P = [a, b, c, d].map(([x, q, z]) => [x, y(x, z, q), z]), k = col(Math.min(1, (a[1]+b[1]+c[1]+d[1])/4)); k.multiplyScalar(3.6-.5*Math.min(1, (a[1]+c[1])/2)); const o = sk.p.length/3; for (const [i, v] of P.entries()) { sk.p.push(...v); sk.n.push(...nor); const f = .85+.35*(n(v[0]*3, v[2]*3)+.5); sk.c.push(k.r*f, k.g*f, k.b*f); sk.s.push(1-.3*Math.min(1, [a, b, c, d][i][1]), 0); sk.t.push((v[0]+v[1])/.9, (v[2])/.9); sk.w.push(3); } sk.i.push(o, o+1, o+2, o, o+2, o+3); };
  const rows = Array.from({ length: N+1 }, (_, i) => row(t.z0+(t.z1-t.z0)*i/N)); for (let i = 0; i < N; i++) for (let j = 0; j+1 < rows[0].length; j++) quad(rows[i][j], rows[i+1][j], rows[i+1][j+1], rows[i][j+1], j < 3 ? [.9, .43, 0] : j > rows[0].length-5 ? [-.9, .43, 0] : [0, 1, 0]);
  for (const [z, s] of [[t.z0, 1], [t.z1, -1]]) for (let i = 0; i < 6; i++) { const a = t.x0-over+(t.x1-t.x0+over*2)*i/6, b = t.x0-over+(t.x1-t.x0+over*2)*(i+1)/6; quad([a, 0, z-s*over], [b, 0, z-s*over], [b, 0, z+s*.01], [a, 0, z+s*.01], [0, 1, 0]); }
  for (const [z, s] of [[t.z0, 1], [t.z1, -1]]) for (let i = 0; i < 6; i++) for (const [d0, d1] of [[0, .3], [.3, 1.05]]) { const a = t.x0+(t.x1-t.x0)*i/6, b = t.x0+(t.x1-t.x0)*(i+1)/6; quad([a, d0, z], [b, d0, z], [b, d1, z+s*.05], [a, d1, z+s*.05], [0, .3, s*.95]); }
  const g = new T.Group, m = sk.mesh(material); m.castShadow = false; g.add(m); const k = new Parts, mid = (t.x0+t.x1)/2, pipe = (x, d, r, c, z0, z1) => { const S = 6, at = z => new T.Vector3(x, city.smooth(x, z)-d, z), curve = new T.CatmullRomCurve3(Array.from({ length: S+1 }, (_, i) => at(z0+(z1-z0)*i/S))); k.add(new T.TubeGeometry(curve, S*2, r, 10), c); }; k.of('metal'); pipe(mid+.12, t.deep*.78, .085, '#7a5a44', t.z0+.06, t.z1-.06); for (const z of [t.z0+1.3, t.z0+3.4]) k.add(new T.TorusGeometry(.094, .02, 6, 16), '#5f5148', M(mid+.12, city.smooth(mid, z)-t.deep*.78, z)); pipe(mid-.2, t.deep*.9, .03, '#4f5a58', t.z0+.06, t.z1-.06); k.of('wood');
  for (const z of [t.z0+1.05, t.z1-1.5]) k.add(new T.BoxGeometry(t.x1-t.x0+.02, .07, .09), WOOD, M(mid, city.smooth(mid, z)-.2, z)); k.of(); // props that keep the sides apart
  { const heap = [], ix = [], S = 26, H = 6; for (let i = 0; i <= S; i++) for (let j = 0; j <= H; j++) { const z = t.z0+.1+(t.z1-t.z0-.2)*i/S, u = j/H, w = .34+.1*n(i*.4, 3), X = t.x0-.02-u*w; heap.push(X, city.smooth(X, z)-.01+Math.sin(u*Math.PI)*(.13+.12*n(z*.5, 9))*Math.min(1, Math.min(i, S-i)/3)+.05*n(X*3, z*3)*(j && j < H ? 1 : 0), z); } for (let i = 0; i < S; i++) for (let j = 0; j < H; j++) { const a = i*(H+1)+j, b = a+H+1; ix.push(a, a+1, b, a+1, b+1, b); } const g = new T.BufferGeometry; g.setAttribute('position', new T.Float32BufferAttribute(heap, 3)); g.setIndex(ix); g.computeVertexNormals(); k.of('stone').add(g, '#6b5438'); // the earth that came out, thrown up along the side
    for (let i = 0; i < 120; i++) { const z = t.z0+.1+(i*.618%1)*(t.z1-t.z0-.2), X = t.x0-.05-(i*7%13)*.032, r = .012+(i*13%9)*.003; k.add(new T.IcosahedronGeometry(r, 0), i%4 ? '#5f4a32' : '#6a675f', M(X, city.smooth(X, z)+.02+.11*Math.sin(Math.min(1, (t.x0-.02-X)/.36)*Math.PI), z, i, i*2, 0)); } k.of(); }
  const x = new T.Mesh(k.geo(), new T.MeshStandardMaterial({ vertexColors: true, roughness: .9 })); x.receiveShadow = true; g.add(x); return g;
}

// ---------- flags: the pole leans out from the wall, the cloth hangs from it in folds and stirs with the washing
const COLORS = { country: ['#4c7a58', '#e6dfcd', '#ad4a40'], town: ['#7a2f30', '#cf9f42'] };
function flag(city, f, material, rnd) {
  const wall = city.walls.map(w => ({ w, s: (f.x-w.a[0])*w.u[0]+(f.z-w.a[1])*w.u[1], off: Math.abs((f.x-w.a[0])*w.n[0]+(f.z-w.a[1])*w.n[1]) })).filter(q => q.s > 0 && q.s < q.w.len).sort((a, b) => a.off-b.off)[0]; if (!wall) return null; const { w, s } = wall, n = w.n, X = w.a[0]+w.u[0]*s, Z = w.a[1]+w.u[1]*s, g = new T.Group; g.position.set(X, city.ground(X+n[0]*.4, Z+n[1]*.4)+(f.y||4.4), Z); g.rotation.y = Math.atan2(-n[1], n[0]);
  const lean = f.lean||.92, L = 2.15, dx = Math.sin(lean), dy = Math.cos(lean), k = new Parts; k.of('metal').box(.02, 0, 0, .04, .3, .12, '#3a3733'); k.add(new T.CylinderGeometry(.032, .032, .2, 10), '#3a3733', M(dx*.1, dy*.1, 0, 0, 0, -lean)).of('wood'); k.add(new T.CylinderGeometry(.017, .024, L, 9), '#7d6242', M(dx*L/2, dy*L/2, 0, 0, 0, -lean)).of(); k.add(new T.SphereGeometry(.038, 12, 9), '#b8954a', M(dx*L, dy*L, 0)); const pole = new T.Mesh(k.geo(), material); pole.castShadow = true; g.add(pole);
  const hoist = 1.12, from = L-hoist-.06, long = 1.55, nu = 20, nv = 24, p = [], uv = [], c = [], st = [], ix = [], bands = COLORS[f.kind], o = rnd()*6;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const a = i/nu, u = j/nv, d = from+a*hoist, loose = Math.min(1, u*2.2), gather = 1-.24*loose*(1-.35*u), mid = from+hoist*.5, fold = Math.sin(a*15.5+o+u*.8)*.62+Math.sin(a*27+o*2-u*1.1)*.3, x = dx*(mid+(d-mid)*gather), y = dy*d-u*long-.05*loose*Math.sin(a*Math.PI); p.push(x, y, fold*(.012+.075*loose)+.02*Math.sin(u*4+o)); uv.push(a, u*long*.95); const b = new T.Color(bands[Math.min(bands.length-1, Math.floor(u*bands.length-1e-6))]), l = .9+.16*fold; c.push(b.r*l, b.g*l, b.b*l); st.push(5); }
  // a band of colour ends at a seam: the row on the seam is there twice
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const band = Math.floor((j+.5)/nv*bands.length), q = [[j, i], [j+1, i], [j+1, i+1], [j, i+1]].map(([r, e]) => { const v = r*(nu+1)+e, own = Math.min(bands.length-1, Math.floor(r/nv*bands.length-1e-6)); if (own === band || (r === 0 && band === 0)) return v; const b = new T.Color(bands[band]), m = p.length/3; p.push(p[v*3], p[v*3+1], p[v*3+2]); uv.push(uv[v*2], uv[v*2+1]); const l = .97; c.push(b.r*l, b.g*l, b.b*l); st.push(5); return m; }); ix.push(q[0], q[1], q[2], q[0], q[2], q[3]); }
  const cloth = Water.linen(p, uv, c, st, ix); g.add(cloth); return g;
}

// ---------- doors. Shops have a glazed leaf on a hinge; house doors open inwards into the dark.
let night = null;
function doors(root, trade, homes) {
  const leaves = trade.userData.leaves||[], dark = new Map; night ??= new T.MeshBasicMaterial({ color: '#14100c', side: T.DoubleSide });
  return { homes, update(places) { for (const q of places) { if (q.open === undefined) continue; if (q.type === 'shop') { q.leaf ??= leaves.find(l => Math.hypot(l.x-q.x, l.z-q.z) < .6)||null; if (q.leaf) q.leaf.hinge.rotation.y = q.leaf.way*1.45*q.open; continue; }
    let m = dark.get(q.x+','+q.z); if (!q.open && !m) continue; if (!m) { m = new T.Mesh(new T.PlaneGeometry(1, 1).translate(.5, .5, 0), night); m.userData.shared = true; const d = q.door, k = -.085; m.position.set(d.mid[0]+q.n[0]*k, d.y, d.mid[1]+q.n[1]*k); m.rotation.y = Math.atan2(-d.u[1], d.u[0]); root.add(m); dark.set(q.x+','+q.z, m); } const W = q.door.w-.03; m.visible = q.open > .02; m.scale.set(W*(1-Math.cos(q.open*1.4)), q.door.h-.06, 1); } },
    close() { for (const l of leaves) l.hinge.rotation.y = 0; for (const m of dark.values()) m.visible = false; } };
}
window.Street = { make, lantern, trench, flag, doors };
})();
