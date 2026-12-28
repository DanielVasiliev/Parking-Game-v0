// What closes the main street where it leaves the town: road works at one end, at the other a bus and a car that ran into each other.
// Where it all stands is in "shut" in js/town.js. Everything here is built around its own middle, with the front to the north (-z).
(function () {
'use strict';
const T = THREE, { Parts } = CarModel, M = Shops.M;
const tube = (r0, r1, l) => new T.LatheGeometry([[r1, -l/2], [r1, l/2], [r0, l/2], [r0, -l/2], [r1, -l/2]].map(([x, y]) => new T.Vector2(x, y)), 28).toNonIndexed();
const flat = g => { g.computeVertexNormals(); return g; };

// ---------- road works
function roller(k) { // a three-wheeled steamroller's younger sister, with a diesel under the bonnet and a tin roof
  const paint = '#b07a2c', dull = '#8f6426', iron = '#4b4844', roll = '#7b766d', dark = '#26231f'; k.of('metal');
  const drum = (x, z, r, w) => { k.add(new T.CylinderGeometry(r, r, w, 36, 1, true).rotateZ(Math.PI/2), roll, M(x, r, z)); for (const q of [-1, 1]) { k.add(new T.RingGeometry(r*.84, r, 36).rotateY(q*Math.PI/2), iron, M(x+q*w/2, r, z)); k.add(new T.CircleGeometry(r*.84, 32).rotateY(q*Math.PI/2), dull, M(x+q*(w/2-.05), r, z)); for (let i = 0; i < 6; i++) k.add(new T.BoxGeometry(.03, r*1.5, .06), dull, M(x+q*(w/2-.035), r, z, i*Math.PI/6)); k.disc(x+q*(w/2+.01), r, z, .1, .07, iron, 'x', 14); } };
  drum(0, -1.62, .56, 1.1); for (const q of [-1, 1]) drum(q*.76, 1.05, .74, .44); k.disc(0, .74, 1.05, .07, 1.9, iron, 'x', 12);
  for (const q of [-1, 1]) k.box(q*.66, .72, -1.62, .07, .5, .22, paint); k.box(0, 1.23, -1.62, 1.4, .1, .3, paint).disc(0, 1.35, -1.55, .12, .3, iron, 'y', 14); // the fork that steers
  k.box(0, .98, -.2, .5, .22, 2.9, dull); k.box(0, 1.32, -.42, .82, .62, 1.55, paint); k.add(new T.CylinderGeometry(.41, .41, 1.55, 20, 1, false, 0, Math.PI).rotateZ(Math.PI/2).rotateY(Math.PI/2), paint, M(0, 1.6, -.42)); // engine
  for (let i = 0; i < 9; i++) k.box(0, 1.12+i*.055, -1.205, .6, .022, .03, dark); for (const q of [-1, 1]) for (let i = 0; i < 6; i++) k.box(q*.415, 1.32, -.95+i*.13, .012, .34, .05, dark);
  k.disc(.2, 2.25, -.55, .035, .75, iron, 'y', 10).disc(.2, 2.66, -.55, .05, .1, dark, 'y', 10).disc(-.12, 2.05, -.8, .06, .1, iron, 'y', 12);
  k.box(0, .86, 1.15, 1.02, .06, 1.35, iron); k.box(0, 1.22, 1.5, .5, .08, .42, '#3a2b20').box(0, 1.45, 1.72, .5, .42, .06, '#3a2b20').box(0, 1.03, 1.5, .12, .34, .2, iron); // platform and seat
  k.add(new T.CylinderGeometry(.018, .018, .7, 8), iron, M(0, 1.5, .72, .45)); k.add(new T.TorusGeometry(.2, .014, 8, 26).rotateX(Math.PI/2), dark, M(0, 1.82, .87, .45)); for (const x of [-.24, .27]) { k.add(new T.CylinderGeometry(.011, .011, .6, 6), iron, M(x, 1.2, .62, -.2)); k.add(new T.SphereGeometry(.028, 8, 6), dark, M(x, 1.5, .56)); }
  for (const x of [-.6, .6]) for (const z of [.15, 1.95]) k.box(x, 1.75, z, .04, 1.8, .04, iron); const n = 14; for (let i = 0; i < n; i++) k.box(-.8+1.6*(i+.5)/n, 2.68+(i%2)*.018, 1.05, 1.6/n+.004, .02, 2.2, i%2 ? '#8d8a7c' : '#807c6e'); k.box(0, 2.64, -.04, 1.6, .05, .03, iron).box(0, 2.64, 2.14, 1.6, .05, .03, iron);
  for (const q of [-1, 1]) { k.disc(q*.33, 1.5, -1.23, .085, .08, iron, 'z', 16).disc(q*.33, 1.5, -1.275, .07, .02, '#d8d2bc', 'z', 16); } k.box(0, .3, 1.9, .3, .16, .12, iron).of();
}
function pipes(k) { // drains of cement, two on the ground and one on top, held by wedges
  const g = '#a29b8d'; k.of('stone'); for (const [z, y, c, x] of [[-.52, .5, g, 0], [.52, .5, '#979082', .06], [0, 1.4, '#aaa394', -.05]]) { k.add(tube(.39, .5, 2.5).rotateZ(Math.PI/2), c, M(x, y, z)); k.add(tube(.5, .565, .22).rotateZ(Math.PI/2), c, M(x+1.14, y, z)); } k.of('wood'); for (const x of [-.8, .8]) for (const q of [-1, 1]) k.box(x, .07, q*1.08, .16, .14, .22, '#7a5a36'); k.of(); }
function tools(k) { // a shovel and a pick against the pile, a brazier for the tar
  k.of('metal').add(new T.CylinderGeometry(.26, .2, .5, 14, 1, true), '#3a332c', M(0, .5, 0)).disc(0, .3, 0, .2, .04, '#241d18', 'y', 14).disc(0, .72, 0, .23, .03, '#17130f', 'y', 14); for (let i = 0; i < 3; i++) { const a = i*2.1; k.box(Math.cos(a)*.17, .15, Math.sin(a)*.17, .03, .32, .03, '#3a332c'); } k.of(); }

// ---------- the bus. A town bus with a round face: dark green below, pale green above.
const L = 8.6, W = 2.44, LOW = .4, TOP = 2.86, WAIST = 1.34;
function bus(dark, crumple, dents) {
  const g = new T.Group, body = new Parts, ring = (z, inset, drop) => { // the outline of the body, cut across
    const w = W/2-inset, top = TOP-drop, r = .42, low = LOW+drop*.35, out = [[w-.05, low]]; for (const y of [.55, .8, 1.05, WAIST-.03, WAIST, WAIST+.05, WAIST+.055, 1.7, 2.05]) out.push([w-(y > WAIST+.06 ? (y-WAIST)*.05 : 0), y]); for (let i = 0; i <= 6; i++) { const a = i/6*Math.PI/2; out.push([w-.06-r+Math.cos(a)*r, top-r*.8+Math.sin(a)*r*.8]); } out.push([(w-.06-r)*.5, top+.02]); const half = out; return [...half, [0, top+.035], ...half.slice().reverse().map(([x, y]) => [-x, y])].map(([x, y]) => [x, y, z]); };
  const st = []; for (let i = 0; i <= 8; i++) { const a = i/8*Math.PI/2, R = .43; st.push([-L/2+R*.8*(1-Math.sin(a)), R*(1-Math.cos(a)), .2*(1-Math.cos(a))]); } st.sort((a, b) => a[0]-b[0]); for (let z = -L/2+.7; z < L/2-.5; z += .42) st.push([z, 0, 0]); for (let i = 0; i <= 6; i++) { const a = i/6*Math.PI/2, R = .4; st.push([L/2-R*.6+R*.6*Math.sin(a), R*(1-Math.cos(a)), .18*(1-Math.cos(a))]); }
  const rings = st.map(q => ring(...q)), pos = [], col = [], lower = new T.Color('#3f5c43'), line = new T.Color('#d9d2b4'), upper = new T.Color('#93a883'), roof = new T.Color('#a9b79a'), put = (y, ...v) => { const c = y < WAIST-.01 ? lower : y < WAIST+.055 ? line : y < TOP-.36 ? upper : roof; for (const p of v) { pos.push(...p); col.push(c.r, c.g, c.b); } };
  for (let i = 1; i < rings.length; i++) for (let j = 1; j < rings[0].length; j++) { const a = rings[i-1][j-1], b = rings[i-1][j], c = rings[i][j], d = rings[i][j-1]; const y = (a[1]+b[1]+c[1]+d[1])/4; put(y, a, c, b); put(y, a, d, c); }
  for (const [r, back] of [[rings[0], false], [rings.at(-1), true]]) { const n = r.length; for (let j = 1; j < n; j++) { const a = r[j-1], b = r[j], m = n-1-j, c = r[m], d = r[m+1]; if (j > (n-1)/2) break; const f = back ? [a, b, c, d] : [d, c, b, a]; const y = (a[1]+b[1])/2; put(y, f[0], f[1], f[2]); put(y, f[0], f[2], f[3]); } } // both faces
  let geo = new T.BufferGeometry; geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new T.Float32BufferAttribute(col, 3)); smooth(geo);
  const paint = Surface.shade(new T.MeshStandardMaterial({ vertexColors: true, roughness: .38, metalness: .12, side: T.DoubleSide }), 'plain'), skin = new T.Mesh(geo, paint); crumple(skin, dents); skin.castShadow = skin.receiveShadow = true; g.add(skin);
  // everything that is not painted metal. A side is given as z and y, "q" says which one.
  const k = body, chrome = '#a9a89f', rub = '#1d1b19', side = y => W/2-(y > WAIST+.06 ? (y-WAIST)*.05 : 0), glass = [], pane = (q, z0, z1, y0, y1) => { const x = y => q*(side(y)+.012), P = [[x(y0), y0, z0], [x(y0), y0, z1], [x(y1), y1, z1], [x(y1), y1, z0]]; glass.push(q > 0 ? P.reverse() : P); const m = (y0+y1)/2; for (const z of [z0, z1]) k.box(q*(side(m)+.012), m, z, .02, y1-y0+.05, .035, rub); for (const y of [y0, y1]) k.box(q*(side(y)+.012), y, (z0+z1)/2, .02, .035, z1-z0+.03, rub); if (y1-y0 > .5 && z1-z0 > .5 && y0 > 1.3) k.box(q*(side(y1-.24)+.018), y1-.24, (z0+z1)/2, .014, .022, z1-z0, chrome); };
  k.of('metal'); const doors = [[-3.42, -2.62], [.35, 1.35], [3.05, 3.85]]; // on the right-hand side
  for (const q of [-1, 1]) { let z = -3.42; const cuts = q > 0 ? [[-2.5, -1.62], [-1.54, -.66], [-.58, .24], [1.47, 2.2], [2.28, 2.96]] : [[-3.5, -2.76], [-2.66, -1.78], [-1.7, -.82], [-.74, .14], [.22, 1.1], [1.18, 2.06], [2.14, 3.02], [3.1, 3.84]]; for (const [a, b] of cuts) pane(q, a, b, 1.5, 2.3); }
  for (const [a, b] of doors) { const m = (a+b)/2; for (const [c, d] of [[a, m-.01], [m+.01, b]]) { pane(1, c+.07, d-.07, 1.36, 2.26); pane(1, c+.07, d-.07, .72, 1.22); } for (const z of [a, m, b]) k.box(side(1.4)+.008, 1.42, z, .018, 1.9, .022, rub); k.box(side(.45)-.02, .4, m, .12, .05, b-a, rub); }
  for (const q of [-1, 1]) { k.box(q*(W/2+.012), .62, 0, .02, .035, L-1.3, chrome); for (const z of [-2.05, 2.72-.35]) { k.add(new T.CircleGeometry(.6, 26, 0, Math.PI).rotateY(q*Math.PI/2), '#0d0c0b', M(q*(W/2+.004), .47, z)); k.add(new T.TorusGeometry(.6, .022, 6, 24, Math.PI).rotateY(Math.PI/2), '#31493a', M(q*(W/2+.006), .47, z)); k.disc(q*(W/2-.15), .47, z, .47, .28, rub, 'x', 28).disc(q*(W/2-.005), .47, z, .27, .03, '#8c8778', 'x', 24).disc(q*(W/2+.015), .47, z, .1, .06, '#5d5a50', 'x', 14); for (let i = 0; i < 8; i++) { const a = i*Math.PI/4; k.disc(q*(W/2+.012), .47+Math.sin(a)*.18, z+Math.cos(a)*.18, .018, .03, '#3c3a35', 'x', 8); } } }
  // the face: two panes with a post between them, the number above, round lamps and a grille with bars
  const F = -L/2-.012, B = L/2+.012, front = (x0, x1, y0, y1, lean = 0) => { glass.push([[x1, y0, F], [x0, y0, F], [x0, y1, F+lean], [x1, y1, F+lean]]); for (const x of [x0, x1]) k.box(x, (y0+y1)/2, F, .035, y1-y0+.05, .02, rub); for (const y of [y0, y1]) k.box((x0+x1)/2, y, F, x1-x0+.03, .035, .02, rub); };
  front(-.73, -.02, 1.46, 2.16); front(.02, .73, 1.46, 2.16); k.box(0, 2.36, F+.02, 1.1, .24, .06, rub); for (const x of [-.52, .52]) { k.disc(x, .92, F-.01, .125, .07, chrome, 'z', 22).disc(x, .92, F-.05, .1, .02, '#e4dfcc', 'z', 22).disc(x*1.17, 1.17, F, .045, .05, '#b8742e', 'z', 14); }
  for (let i = 0; i < 6; i++) k.box(0, .74+i*.07, F-.008, .62, .022, .03, chrome); k.box(0, .92, F, .7, .46, .012, '#20241f'); k.box(0, .47, F-.05, 1.5, .13, .09, chrome); for (const q of [-1, 1]) k.add(new T.BoxGeometry(.36, .13, .09), chrome, M(q*.9, .47, F+.05, 0, q*-.6)); k.box(0, .47, B+.03, 1.8, .12, .08, chrome);
  for (const x of [-.36, .36]) k.box(x-.1, 1.7, F-.02, .012, .46, .012, rub); for (const q of [-1, 1]) { k.add(new T.CylinderGeometry(.01, .01, .34, 6), chrome, M(q*1.12, 2.0, F+.1, .5, 0, q*-.9)); k.box(q*1.3, 1.92, F+.02, .12, .24, .03, rub); }
  { glass.push([[-.7, 1.5, B], [.7, 1.5, B], [.68, 2.12, B], [-.68, 2.12, B]]); for (const y of [1.5, 2.12]) k.box(0, y, B, 1.42, .035, .02, rub); for (const x of [-.7, .7]) k.box(x, 1.81, B, .035, .64, .02, rub); for (const x of [-.74, .74]) k.disc(x, .82, B, .055, .04, '#7d1f17', 'z', 14).disc(x, .97, B, .04, .04, '#b8742e', 'z', 14); for (let i = 0; i < 7; i++) k.box(0, .7+i*.07, B, .9, .025, .02, '#2b3a2e'); k.disc(-.95, .36, L/2-.05, .035, .3, '#3a3733', 'z', 10); }
  k.of(); const rest = new T.Mesh(k.geo(), Surface.shade(new T.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .1, side: T.DoubleSide }), 'plain')); rest.castShadow = true; g.add(rest);
  { const p = []; for (const [a, b, c, d] of glass) p.push(...a, ...c, ...b, ...a, ...d, ...c); const q = new T.BufferGeometry; q.setAttribute('position', new T.Float32BufferAttribute(p, 3)); q.computeVertexNormals(); g.add(new T.Mesh(q, new T.MeshStandardMaterial({ color: dark ? '#14161a' : '#2f3a3c', roughness: .12, metalness: .35, side: T.DoubleSide }))); }
  const sign = (text, w, h, x, y, z, turn, ink = '#efe6c8', back = '#17150f') => { const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512*h/w); const q = c.getContext('2d'); q.fillStyle = back; q.fillRect(0, 0, c.width, c.height); q.fillStyle = ink; q.font = `700 ${Math.round(c.height*.74)}px "Gill Sans", "Trebuchet MS", "Liberation Sans", Arial, sans-serif`; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(text, c.width/2, c.height*.54, c.width*.92); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map: t, roughness: .6, ...(dark ? { emissive: '#ffffff', emissiveMap: t, emissiveIntensity: .35 } : {}) })); m.position.set(x, y, z); m.rotation.y = turn; g.add(m); };
  sign('12   MERCATO', 1.02, .19, 0, 2.36, F-.018, Math.PI); sign('12', .3, .2, W/2+.014-.03, 2.42, -1.1, Math.PI/2); return g;
}
// Soft where the metal is round, sharp where it bends.
function smooth(g) { const P = g.attributes.position, n = P.count, sum = new Map, key = i => Math.round(P.getX(i)*500)+','+Math.round(P.getY(i)*500)+','+Math.round(P.getZ(i)*500), a = new T.Vector3, b = new T.Vector3, c = new T.Vector3, F = [], N = new Float32Array(n*3); for (let i = 0; i < n; i += 3) { a.fromBufferAttribute(P, i); b.fromBufferAttribute(P, i+1).sub(a); c.fromBufferAttribute(P, i+2).sub(a); b.cross(c); F.push(b.clone().normalize()); for (let j = 0; j < 3; j++) { const s = key(i+j); if (!sum.has(s)) sum.set(s, new T.Vector3); sum.get(s).add(b); } } for (let i = 0; i < n; i++) { const f = F[i/3|0], v = a.copy(sum.get(key(i))).normalize(), o = v.dot(f) > .6 ? v : f; N.set([o.x, o.y, o.z], i*3); } g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); }

// The car that hit it: nobody inside, its nose pushed in.
function wreck(q, dark, crumple) {
  const s = CARS[q.car], { g } = CarModel.mover(s, q.paint, false, null), z = -s.length/2, D = [[-.45, .55, .5], [.1, .6, .62], [.5, .62, .55], [-.2, .85, .4], [.35, .9, .42], [.62, .5, .5], [-.62, .6, .32]].map(([x, y, deep]) => ({ p: [x*s.width*.8, y, z+.05], d: [-.12*x, .12, 1], deep: deep*.62 }));
  for (const m of g.children) if (m.isMesh && m.userData.shared && m.geometry.attributes.normal && m.geometry.attributes.position.count > 200) { m.geometry = m.geometry.clone(); m.userData.shared = false; crumple(m, D); } return g; }
// Splinters of glass, a bent bumper and what ran out of the radiator.
function mess(k, q, rnd) { k.of('metal'); for (let i = 0; i < 70; i++) { const a = rnd()*6.283, r = Math.sqrt(rnd())*1.5, w = .012+rnd()*.03; k.add(new T.BoxGeometry(w, .006, w*(.5+rnd())), i%4 ? '#b9c4bd' : '#8c1f16', M(Math.cos(a)*r, .012, Math.sin(a)*r, rnd()*.3, rnd()*3, rnd()*.3)); } k.add(new T.CylinderGeometry(.035, .035, 1.05, 8).rotateZ(Math.PI/2), '#a3a29a', M(.95, .05, .75, 0, .7)).add(new T.TorusGeometry(.12, .014, 6, 20).rotateX(Math.PI/2), '#a3a29a', M(-1.1, .02, .5)).of(); }

// Puts it all in place: a list of objects.
function build(city, { dark, stuff, crumple, rnd, noise }) {
  const out = [], put = (g, q, lift = 0) => { const s = Math.sin(q.heading), c = Math.cos(q.heading), e = q.reach||.6, y = (z, x = 0) => city.ground(q.x-z*s+x*c, q.z+z*c+x*s), a = y(-e), b = y(e), l = y(0, -.6), r = y(0, .6); g.position.set(q.x, (a+b)/2+lift, q.z); g.rotation.set(Math.atan2(a-b, 2*e), -q.heading, Math.atan2(r-l, 1.2), 'YXZ'); out.push(g); };
  const solid = f => { const k = new Parts; f(k); const m = new T.Mesh(k.geo(), stuff); m.castShadow = m.receiveShadow = true; return m; };
  for (const q of city.def.shut||[]) {
    if (q.type === 'bus') { const g = bus(dark, crumple, q.dents||[]); put(g, { ...q, reach: 2.2 }); }
    else if (q.type === 'wreck') put(wreck(q, dark, crumple), { ...q, reach: 1 });
    else if (q.type === 'heap') { const m = solid(k => Street.make.sand(k, q, null, noise)); m.scale.set(q.size, q.size*1.15, q.size); put(m, q); }
    else put(solid(k => ({ roller, pipes, tools, mess })[q.type](k, q, rnd)), { ...q, reach: q.type === 'roller' ? 1.4 : .5 });
    if (['bus', 'roller'].includes(q.type)) { const [w, l] = q.type === 'bus' ? [3.3, 9.6] : [2.6, 5], u = Surface.under(w, l), m = new T.Mesh(u.geo, u.mat); out.at(-1).add(m); }
  }
  return out;
}
window.Roadblock = { build };
})();
