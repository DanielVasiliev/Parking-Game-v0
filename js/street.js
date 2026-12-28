// What people have put in the street for a while: a hole in the road with everything around it, flags on leaning poles,
// the doors that open when somebody goes in, and what lies about where nobody sweeps.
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

// ---------- direction signs: white enamel with black letters on an iron bracket, chipped and rusty where the screws are (places: js/signs.js)
const BOARD = { wide: 1.36, high: .27, tip: .17, step: .3, low: 2.75 }; let enamel = null;
function faces() { // all boards on one picture: a row for every text and arrow
  if (enamel) return enamel; const W = 1024, H = 204, texts = Object.values(Signs.TEXT), arrows = ['left', 'on', 'right'], c = document.createElement('canvas'); c.width = W; c.height = 2048; const g = c.getContext('2d'), tip = W*BOARD.tip/BOARD.wide; let seed = 7; const rnd = () => (seed = seed*16807%2147483647)/2147483647;
  texts.forEach((text, i) => arrows.forEach((arrow, j) => { const y = (i*3+j)*H, ink = '#24221f', shape = d => { const l = arrow === 'left' ? tip : 0, r = arrow === 'right' ? tip : 0, k = l || r ? d*1.25 : d; g.beginPath(); g.moveTo(l ? k : d, y+H/2); g.lineTo(l||d, y+d); g.lineTo(W-(r||d), y+d); g.lineTo(W-(r ? k : d), y+H/2); g.lineTo(W-(r||d), y+H-d); g.lineTo(l||d, y+H-d); g.closePath(); };
    g.fillStyle = '#e6dfcd'; g.fillRect(0, y, W, H); shape(15); g.strokeStyle = ink; g.lineWidth = 9; g.stroke(); g.fillStyle = ink; g.textBaseline = 'middle'; g.textAlign = 'center'; g.font = '700 112px "Arial Narrow", "Liberation Sans Narrow", "Roboto Condensed", Arial, sans-serif';
    const from = arrow === 'left' ? tip*.8 : arrow === 'on' ? 150 : 64, to = W-(arrow === 'right' ? tip*.8 : 64), room = to-from, w = g.measureText(text).width, k = Math.min(.92, room/w); g.save(); g.translate((from+to)/2, y+H/2+7); g.scale(k, 1); g.fillText(text, 0, 0); g.restore();
    if (arrow === 'on') { const x = 92; g.fillRect(x-10, y+74, 20, 92); g.beginPath(); g.moveTo(x, y+32); g.lineTo(x+40, y+92); g.lineTo(x-40, y+92); g.fill(); }
    for (const x of [W*.27, W*.73]) for (const v of [24, H-24]) { g.fillStyle = '#5a3d28'; g.beginPath(); g.arc(x, y+v, 6, 0, 7); g.fill(); g.fillStyle = '#7b4a2a40'; g.fillRect(x-3, y+v, 6, 20+rnd()*46); } // screws, and what the rain has washed out of them
    for (let n = 0; n < 11; n++) { const x = rnd()*W, v = rnd() < .6 ? (rnd() < .5 ? 3 : H-3) : rnd()*H, r = 3+rnd()*9; g.fillStyle = '#4d3524'; g.beginPath(); for (let a = 0; a < 7; a++) g.lineTo(x+Math.cos(a*.9)*r*(.6+rnd()*.6), y+Math.min(H-1, Math.max(1, v+Math.sin(a*.9)*r*(.6+rnd()*.5)))); g.fill(); } }));
  const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8; return enamel = { map, uv: (text, arrow) => { const y = (texts.indexOf(text)*3+arrows.indexOf(arrow))*H; return [1-(y+H-1)/2048, 1-(y+1)/2048]; } };
}
function signs(list, city, stuff) {
  const { wide, high, tip, step, low } = BOARD, E = faces(), front = { p: [], n: [], t: [], c: [] }, iron = new Parts, M4 = new T.Matrix4; iron.of('metal'); let any = false;
  for (const s of list) { if (!s.boards.length) continue; any = true; const [ox, oz] = s.n, [tx, tz] = s.to, y0 = city.ground(s.x+ox*.6, s.z+oz*.6)+(city.def.signals.some(q => Math.hypot(q.x-s.x, q.z-s.z) < 4) ? 3.6 : low), at = (o, v, f = 0) => [s.x+ox*o+tx*f, y0+v, s.z+oz*o+tz*f], tall = s.boards.length*step; // higher up beside a traffic light. o: out of the wall, f: away from the reader
    const bar = (a, b, r) => { const A = new T.Vector3(...a), d = new T.Vector3(...b).sub(A), g = new T.CylinderGeometry(r, r, d.length(), 6); iron.add(g, '#2f2d2a', M4.clone().compose(A.addScaledVector(d, .5), new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize()), new T.Vector3(1, 1, 1))); };
    for (const o of [.42, wide*.85]) bar(at(o, -.02, .03), at(o, tall+.07, .03), .014); bar(at(-.05, tall+.05, .03), at(wide+.24, tall+.05, .03), .017); bar(at(-.03, tall+.46, .03), at(wide*.85, tall+.05, .03), .01); bar(at(-.05, -.01, .03), at(.42, -.01, .03), .014);
    s.boards.forEach((b, i) => { const v0 = tall-(i+1)*step+.015, v1 = v0+high, vm = (v0+v1)/2, [t0, t1] = E.uv(b.text, b.arrow), tm = (t0+t1)/2, near = .3, away = near+wide, L = b.arrow === 'left' ? tip : 0, R = b.arrow === 'right' ? tip : 0; // seen by the reader the wall is on the right
      const ring = [[0, vm, tm], [L, v0, t0], [wide-R, v0, t0], [wide, vm, tm], [wide-R, v1, t1], [L, v1, t1]], P = ([x, v], f) => at(away-x, v, f);
      for (const [f, side] of [[0, -1], [.014, 1]]) for (let k = 1; k < 5; k++) { const tri = side < 0 ? [ring[0], ring[k], ring[k+1]] : [ring[0], ring[k+1], ring[k]]; for (const q of tri) { front.p.push(...P(q, f)); front.n.push(tx*side, 0, tz*side); front.t.push(side < 0 ? q[0]/wide : .004, side < 0 ? q[2] : t0+.001); const g = side < 0 ? 1 : .32; front.c.push(g, g, g); } } });
  }
  if (!any) return []; const g = new T.BufferGeometry; for (const [k, a, n] of [['position', front.p, 3], ['normal', front.n, 3], ['uv', front.t, 2], ['color', front.c, 3]]) g.setAttribute(k, new T.Float32BufferAttribute(a, n));
  const m = new T.Mesh(g, new T.MeshStandardMaterial({ map: E.map, vertexColors: true, roughness: .42 })); m.material.userData.keep = true; m.userData.shared = true; m.castShadow = true; const q = new T.Mesh(iron.geo(), stuff); q.castShadow = true; return [m, q];
}

// ---------- flags: the pole leans out from the wall, the cloth hangs from it in folds and stirs with the washing
const COLORS = { country: ['#4c7a58', '#e6dfcd', '#ad4a40'], town: ['#7a2f30', '#cf9f42'] };
function flag(city, f, material, rnd) {
  const wall = f.n ? { w: { a: [f.x, f.z], u: [f.n[1], -f.n[0]], n: f.n }, s: 0 } : city.walls.map(w => ({ w, s: (f.x-w.a[0])*w.u[0]+(f.z-w.a[1])*w.u[1], off: Math.abs((f.x-w.a[0])*w.n[0]+(f.z-w.a[1])*w.n[1]) })).filter(q => q.s > 0 && q.s < q.w.len).sort((a, b) => a.off-b.off)[0]; if (!wall) return null; const { w, s } = wall, n = w.n, X = w.a[0]+w.u[0]*s, Z = w.a[1]+w.u[1]*s, g = new T.Group; g.position.set(X, city.ground(X+n[0]*.4, Z+n[1]*.4)+(f.y||4.4), Z); g.rotation.y = Math.atan2(-n[1], n[0]);
  const lean = f.lean||.92, L = 2.15, dx = Math.sin(lean), dy = Math.cos(lean), k = new Parts; k.of('metal').box(.02, 0, 0, .04, .3, .12, '#3a3733'); k.add(new T.CylinderGeometry(.032, .032, .2, 10), '#3a3733', M(dx*.1, dy*.1, 0, 0, 0, -lean)).of('wood'); k.add(new T.CylinderGeometry(.017, .024, L, 9), '#7d6242', M(dx*L/2, dy*L/2, 0, 0, 0, -lean)).of(); k.add(new T.SphereGeometry(.038, 12, 9), '#b8954a', M(dx*L, dy*L, 0)); const pole = new T.Mesh(k.geo(), material); pole.castShadow = true; g.add(pole);
  const hoist = 1.12, from = L-hoist-.06, long = 1.55, nu = 20, nv = 24, p = [], uv = [], c = [], st = [], ix = [], bands = COLORS[f.kind], o = rnd()*6;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const a = i/nu, u = j/nv, d = from+a*hoist, loose = Math.min(1, u*2.2), gather = 1-.24*loose*(1-.35*u), mid = from+hoist*.5, fold = Math.sin(a*15.5+o+u*.8)*.62+Math.sin(a*27+o*2-u*1.1)*.3, x = dx*(mid+(d-mid)*gather), y = dy*d-u*long-.05*loose*Math.sin(a*Math.PI); p.push(x, y, fold*(.012+.075*loose)+.02*Math.sin(u*4+o)); uv.push(a, u*long*.95); const b = new T.Color(bands[Math.min(bands.length-1, Math.floor(u*bands.length-1e-6))]), l = .9+.16*fold; c.push(b.r*l, b.g*l, b.b*l); st.push(5); }
  // a band of colour ends at a seam: the row on the seam is there twice
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const band = Math.floor((j+.5)/nv*bands.length), q = [[j, i], [j+1, i], [j+1, i+1], [j, i+1]].map(([r, e]) => { const v = r*(nu+1)+e, own = Math.min(bands.length-1, Math.floor(r/nv*bands.length-1e-6)); if (own === band || (r === 0 && band === 0)) return v; const b = new T.Color(bands[band]), m = p.length/3; p.push(p[v*3], p[v*3+1], p[v*3+2]); uv.push(uv[v*2], uv[v*2+1]); const l = .97; c.push(b.r*l, b.g*l, b.b*l); st.push(5); return m; }); ix.push(q[0], q[1], q[2], q[0], q[2], q[3]); }
  const cloth = Water.linen(p, uv, c, st, ix); g.add(cloth); return g;
}

// ---------- doors. Shops have a glazed leaf on a hinge. House doors open inwards: a flat piece in the doorway works out for every point
// what one would see through it, the leaf on its hinge as far as it has swung, and the dark hall behind.
const LEAF = `uniform vec3 uTint, uIn, uAlong; uniform float uOpen; uniform vec2 uSize; varying vec3 vAt; varying vec2 vLeaf;
vec3 doorway(out float lit) {
  vec3 ray = vAt-cameraPosition; vec2 d = vec2(dot(ray, uAlong), max(.02, dot(ray, uIn))); float turn = uOpen*1.45, c = cos(turn), s = sin(turn), u = (uSize.x-vLeaf.x)/max(.001, c+s*d.x/d.y), deep = u*s, y = vLeaf.y+ray.y*deep/d.y;
  if (u >= 0. && u <= uSize.x && y > 0. && y < uSize.y) { // the leaf, with three sunk panels
    vec2 p = vec2(abs(u/uSize.x-.5)*2., fract(y/uSize.y*3.)); float edge = max(p.x-.68, abs(p.y-.5)*2.-.78), line = smoothstep(-.02, .03, edge)-smoothstep(.05, .1, edge); lit = mix(.62, .26, smoothstep(0., .5, uOpen))*(1.-.45*line)*(.86+.14*sin(u*190.+sin(y*7.)*2.)*sin(u*83.)); return uTint; }
  float floor_ = -vLeaf.y/min(-.001, ray.y)*d.y; lit = ray.y < 0. && floor_ < 1.6 ? .16*(1.-floor_/1.6) : .012; return vec3(.5, .42, .33); // a bit of floor, then darkness
}`;
function leaf(d, n) {
  const u = { uTint: { value: d.tint ? new T.Color(d.tint.r, d.tint.g, d.tint.b) : new T.Color('#4a3324') }, uIn: { value: new T.Vector3(-n[0], 0, -n[1]) }, uAlong: { value: new T.Vector3(d.u[0], 0, d.u[1]) }, uOpen: { value: 0 }, uSize: { value: new T.Vector2(d.w-.03, d.h-.06) } }, m = new T.MeshStandardMaterial({ roughness: .8, side: T.DoubleSide });
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt; varying vec2 vLeaf; uniform vec2 uSize;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLeaf = position.xy*uSize; vAt = (modelMatrix*vec4(position, 1.)).xyz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n'+LEAF).replace('#include <color_fragment>', 'float lit_; diffuseColor.rgb = doorway(lit_)*lit_;'); }; m.customProgramCacheKey = () => 'doorway'; m.userData.u = u; return m;
}
function doors(root, trade, homes) {
  const leaves = trade.userData.leaves||[], ways = new Map; if (homes[0]) { const warm = new T.Mesh(new T.PlaneGeometry(1, 1), leaf(homes[0], homes[0].n)); warm.visible = false; root.add(warm); } // never seen: the shader is ready before the first door opens
  return { homes, update(places) { for (const q of places) { if (q.open === undefined) continue; if (q.type === 'shop') { q.leaf ??= leaves.find(l => Math.hypot(l.x-q.x, l.z-q.z) < .6)||null; if (q.leaf) q.leaf.hinge.rotation.y = q.leaf.way*1.45*q.open; continue; }
    const id = q.x+','+q.z; let m = ways.get(id); if (!q.open && !m) continue; if (!m) { const d = q.door, k = -.085; m = new T.Mesh(new T.PlaneGeometry(1, 1).translate(.5, .5, 0), leaf(d, q.n)); m.receiveShadow = true; m.position.set(d.mid[0]+q.n[0]*k, d.y, d.mid[1]+q.n[1]*k); m.rotation.y = Math.atan2(-d.u[1], d.u[0]); m.scale.set(d.w-.03, d.h-.06, 1); root.add(m); ways.set(id, m); } m.visible = q.open > .004; m.material.userData.u.uOpen.value = q.open*q.open*(3-2*q.open); } },
    close() { for (const l of leaves) l.hinge.rotation.y = 0; for (const m of ways.values()) m.visible = false; } };
}
// ---------- what nobody sweeps up. The poorer the place (see "wealth" in js/town.js), the more lies along the walls: paper, cabbage leaves, rags, tins, and bricks and plaster that fell off the houses.
// All flat or small enough to drive over without noticing. One mesh for every bit of town, so that hidden streets cost nothing.
function litter(city, stuff) {
  const rnd = city.random(6101), cells = new Map, pick = a => a[Math.floor(rnd()*a.length)], m = new T.Matrix4, e = new T.Euler, q = new T.Quaternion, one = new T.Vector3(1, 1, 1), pos = new T.Vector3;
  const put = (what, geo, color, x, z, up, a = 0, b = 0) => { const id = Math.floor(x/36)+','+Math.floor(z/36); if (!cells.has(id)) cells.set(id, new Parts); cells.get(id).of(what).add(geo, new T.Color(color).multiplyScalar(.8+rnd()*.35), m.compose(pos.set(x, city.ground(x, z)+up, z), q.setFromEuler(e.set(a, rnd()*6.283, b)), one)); };
  for (const w of city.walls) for (let s = .3+rnd(); s < w.len-.3; s += .35+rnd()*1.1) {
    const X = w.a[0]+w.u[0]*s, Z = w.a[1]+w.u[1]*s, poor = Math.min(1, Math.max(0, (.44-city.def.wealth(X, Z))/.3)), kind = rnd(), out = .12+rnd()*rnd()*1.5, x = X+w.n[0]*out, z = Z+w.n[1]*out; if (rnd() > poor*.8 || city.inside(x, z)) continue;
    if (kind < .4) put('paper', new T.PlaneGeometry(.08+rnd()*.16, .06+rnd()*.14).rotateX(-Math.PI/2), pick(['#d8cfb6','#cbbf9f','#b9ab8c','#c7a98a']), x, z, .022, (rnd()-.5)*.16, (rnd()-.5)*.16);
    else if (kind < .54) put('cloth', new T.CircleGeometry(.05+rnd()*.07, 6).rotateX(-Math.PI/2).scale(1, 1, .7), pick(['#6f7a45','#8a8a52','#5d6638']), x, z, .024, (rnd()-.5)*.3, (rnd()-.5)*.3);
    else if (kind < .6) put('metal', new T.CylinderGeometry(.037, .037, .1, 9).rotateZ(Math.PI/2), pick(['#8d8a80','#8a6a50','#7c7f78']), x, z, .036);
    else if (kind < .68) put('cloth', new T.IcosahedronGeometry(.13, 1).scale(1.3, .22, .8), pick(['#6d655a','#7a5f50','#5f6668']), x, z, .015);
    else { // a little heap at the foot of the wall it came from
      const n = 3+Math.floor(rnd()*9), brick = rnd() < .55; for (let i = 0; i < n; i++) { const r = rnd()*.42, a = rnd()*6.283, o = .1+Math.abs(Math.sin(a))*r*.8, S = s+Math.cos(a)*r, bx = w.a[0]+w.u[0]*S+w.n[0]*o, bz = w.a[1]+w.u[1]*S+w.n[1]*o, k = brick && rnd() < .7 ? 1 : .35+rnd()*.5; if (!city.inside(bx, bz)) put('stone', new T.BoxGeometry(.2*k, .055*(k < 1 ? .8 : 1), .1*k), k === 1 || brick ? pick(['#8a6250','#97705c','#7b5745']) : pick(['#b7a687','#a8977c','#c2b293']), bx, bz, .02+(i > 5 ? .05 : 0), (rnd()-.5)*.35, (rnd()-.5)*.35); }
    }
  }
  return [...cells.values()].map(k => { const g = new T.Mesh(k.geo(), stuff); g.receiveShadow = true; return g; });
}
window.Street = { signs, make, lantern, trench, flag, doors, litter };
})();
