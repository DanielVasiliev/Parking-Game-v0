// Builds a car body from a few numbers in cars.js: a skin stretched over cross-sections, with real wheel arches.
(function () {
'use strict';
const T = THREE, lerp = (a, b, t) => a+(b-a)*t, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const soft = t => t*t*(3-2*t);

class Parts { // collects simple shapes into one mesh
  constructor() { this.p = []; this.n = []; this.c = []; this.i = []; this.s = []; this.what = undefined; }
  of(what) { this.what = what === undefined ? undefined : Surface.WHAT[what]||0; return this; } // what the next shapes are made of, see surface.js
  add(geo, color, m) {
    const g = geo.index ? geo : geo, o = this.p.length/3, k = new T.Color(color); if (m) g.applyMatrix4(m);
    this.p.push(...g.attributes.position.array); this.n.push(...g.attributes.normal.array);
    for (let i = 0; i < g.attributes.position.count; i++) this.c.push(k.r, k.g, k.b); { const w = this.what ?? (/Sphere|Icosa/.test(geo.type) ? 0 : Surface.guess(k)); for (let i = 0; i < g.attributes.position.count; i++) this.s.push(w); }
    if (g.index) for (const i of g.index.array) this.i.push(i+o); else for (let i = 0; i < g.attributes.position.count; i++) this.i.push(i+o);
    return this;
  }
  box(x, y, z, w, h, d, color, ry = 0) { return this.add(new T.BoxGeometry(w, h, d), color, new T.Matrix4().makeRotationY(ry).setPosition(x, y, z)); }
  disc(x, y, z, r, d, color, axis = 'z', seg = 18) { const m = new T.Matrix4(); if (axis === 'z') m.makeRotationX(Math.PI/2); else if (axis === 'x') m.makeRotationZ(Math.PI/2); return this.add(new T.CylinderGeometry(r, r, d, seg), color, m.setPosition(x, y, z)); }
  join(geo, tint) { // a finished shape with its own colours, multiplied by a tint
    const o = this.p.length/3, k = new T.Color(tint||'#fff'), C = geo.attributes.color, n = C.count; for (const v of geo.attributes.position.array) this.p.push(v); for (const v of geo.attributes.normal.array) this.n.push(v);
    for (let i = 0; i < n; i++) { this.c.push(C.getX(i)*k.r, C.getY(i)*k.g, C.getZ(i)*k.b); this.s.push(0); } for (const i of geo.index.array) this.i.push(i+o); return this;
  }
  // Every point needs a "stuff" value: a phone skips the whole part if the list is short. Points added without one are plain (0).
  even() { while (this.s.length < this.p.length/3) this.s.push(0); return this; }
  geo() { this.even(); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); g.setAttribute('stuff', new T.Uint8BufferAttribute(this.s, 1)); g.setIndex(this.i); return g; }
}

// What shows through the windows: dashboard, front seats and a bench, for bodies that come without them.
const place = s => { const k = s.look, zf = -s.wheelbase*(1-s.frontWeight); if (k.bars) return { bars: [.27, .035, .085], lean: .42, upright: true, x: 0, y: .955, wheel: zf+.13, hip: zf+.60, eye: zf+.70, seat: .60, sill: [.60, .985] }; const small = k.model === 'fiat500', z = k.ws[0]+(k.reach ?? (small ? .42 : .48)); return { upright: k.upright, x: s.width*.2, y: k.hood, wheel: z, hip: z+(small ? .27 : .36), eye: z+(small ? .45 : .47), seat: k.roof-.98, sill: k.sill ? k.sill : k.model === 'saloon' ? [.7, 1.025] : k.model ? [.575, .905] : [s.width*.43, k.hood+.08] }; }; // sill: where an elbow rests in the open window
function dashboard(p, s) { const k = s.look; p.box(0, k.hood-.12, place(s).wheel-.26, s.width*.74, .16, .3, '#3a332c').box(0, k.hood-.2+(k.model ? .06 : 0), k.ws[0]+.18, s.width*.8, .4+(k.model ? .12 : 0), .03, '#1f1b17'); return p; }
function seating(p, s, wheel) {
  const { x, y, wheel: zw, hip, seat } = place(s), w = s.width*.32, hide = '#6b4a38', tip = a => new T.Matrix4().makeRotationX(a), at = (m, x, y, z) => m.setPosition(x, y, z), back = Math.min(s.look.rw[1]-.12, hip+.62);
  for (const q of [-x, x]) { p.box(q, seat-.1, hip-.1, w, .15, .46, hide); p.add(new T.BoxGeometry(w*.96, .5, .1), hide, at(tip(.22), q, seat+.17, hip+.19)); }
  p.box(0, seat-.08, back-.2, s.width*.68, .14, .34, hide); p.add(new T.BoxGeometry(s.width*.68, .36, .1), hide, at(tip(.3), 0, seat+.12, back));
  if (wheel) p.add(new T.TorusGeometry(.19, .012, 5, 18), '#1b1714', at(tip(-.45), -x, y, zw));
  return p;
}

function shell(s) {
  const L = s.length, W = s.width/2, k = s.look, zf = -s.wheelbase*(1-s.frontWeight), zr = s.wheelbase*s.frontWeight;
  const over = (L-s.wheelbase)/2, z0 = zf-over*.98, z1 = z0+L, R = s.radius*1.2, sill = s.radius*.72;
  const deckAt = z => { // height of bonnet, waist and boot
    const a = clamp((z-z0)/.55, 0, 1), b = clamp((z1-z)/.5, 0, 1), mid = lerp(k.hood, k.deck, clamp((z-k.ws[0])/(k.rw[1]-k.ws[0]), 0, 1));
    const drop = k.square ? .35 : 1;
    return mid-(k.hood-k.nose)*(1-Math.sqrt(1-(1-a)**2))*drop*1.6-(k.deck-k.tail)*(1-Math.sqrt(1-(1-b)**2))*drop*1.6;
  };
  const cabin = z => z < k.ws[0] || z > k.rw[1] ? 0 : z < k.ws[1] ? Math.sin((z-k.ws[0])/(k.ws[1]-k.ws[0])*Math.PI/2) : z > k.rw[0] ? Math.cos((z-k.rw[0])/(k.rw[1]-k.rw[0])*Math.PI/2) : 1;
  const plan = z => { const a = clamp((z-z0)/.6, 0, 1), b = clamp((z1-z)/.6, 0, 1), r = k.square ? .13 : .24; return W*(1-r*(1-a)**2.2-r*(1-b)**2.2); };
  const n = Math.round(L/.055), pos = [], rows = [], P = 10;
  for (let i = 0; i <= n; i++) {
    const z = lerp(z0, z1, i/n), w = plan(z), d = deckAt(z), f = cabin(z), roof = lerp(d+.02, k.roof, f), end = Math.min(i, n-i)/n*L, low = sill+.1*(1-soft(clamp(end/.3, 0, 1)));
    let arch = 0; for (const c of [zf, zr]) if (Math.abs(z-c) < R) arch = s.radius*.96+Math.sqrt(R*R-(z-c)**2)*.97;
    const bulge = .55, g = s.width*.5*.76, rw = lerp(w*.8, Math.min(g, w*.8), f), belt = k.square ? .95 : .9;
    const prof = [[w*.9, low], [w*.985, low+.1], [w, lerp(low, d, bulge)], [w*.985, d-.07], [w*belt, d-.005],
      [lerp(w*.82, rw*1.02, f), lerp(d+.008, roof-.13, f)], [lerp(w*.66, rw*.93, f), lerp(d+.014, roof-.045, f)], [lerp(w*.45, rw*.68, f), lerp(d+.018, roof-.008, f)], [lerp(w*.2, rw*.3, f), lerp(d+.02, roof, f)], [0, lerp(d+.021, roof+.004, f)]];
    for (const q of prof) pos.push(q[0], Math.max(q[1], q[0] > w*.8 && q[1] < d-.02 ? Math.min(arch, d-.05) : 0), z);
    rows.push({ z, f });
  }
  const paint = [], glass = [], half = (n+1)*P;
  for (let i = 0; i < half; i++) pos.push(-pos[i*3], pos[i*3+1], pos[i*3+2]);
  for (let i = 0; i < n; i++) for (let j = 0; j < P-1; j++) {
    const a = i*P+j, b = a+1, c = a+P, d = c+1, z = (rows[i].z+rows[i+1].z)/2, f = (rows[i].f+rows[i+1].f)/2;
    const screen = z < k.ws[1] || z > k.rw[0], doorPost = Math.abs(z-lerp(k.ws[1], k.rw[0], .62)) < .045;
    const isGlass = j === 4 ? !screen && f > .9 && !doorPost && z > k.ws[1]+.06 && z < k.rw[0]-.05 : j > 5 && screen && f > (z > k.rw[0] ? .42 : .14) && f < .93;
    const t = isGlass ? glass : paint; t.push(a, b, c, b, d, c); const h = half; t.push(a+h, c+h, b+h, b+h, c+h, d+h);
  }
  for (const [r, flip] of [[0, false], [n, true]]) for (let j = 0; j < P-1; j++) { const a = r*P+j, b = a+1, c = a+half, d = b+half; flip ? paint.push(a, b, c, b, d, c) : paint.push(a, c, b, b, c, d); }
  const mk = idx => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g; };
  const whole = mk(paint.concat(glass)); whole.computeVertexNormals();
  const out = [paint, glass].map(i => { const g = mk(i); g.setAttribute('normal', whole.attributes.normal); return g; });
  return { paint: out[0], glass: out[1], z0, z1, zf, zr, deckAt, plan, W };
}

// Detailed bodies made by tools/cars.mjs. A car whose "look" names a model uses it once loaded, otherwise the drawn shape below.
const models = {};
async function load(progress) {
  const names = [...new Set(Object.values(CARS).map(s => s.look.model).filter(Boolean)), 'scooter']; let done = 0;
  await Promise.all(names.map(async name => { try { models[name] = unpack(await packed(name)); } catch (e) { console.warn('Car model missing:', name, e); } progress?.(++done/names.length); }));
}
// Models travel as text (see tools/pack.py).
async function packed(name) { const r = await fetch(fresh(`models/${name}.json`)); if (!r.ok) throw new Error(r.status); const s = atob((await r.json()).base64), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b.buffer; }
function unpack(data) {
  const n = new DataView(data).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, n))), from = 4+n, levels = [{}, {}];
  for (const [part, list] of Object.entries(head.parts)) list.forEach((m, level) => { const g = new T.BufferGeometry, P = new Float32Array(m.vertices*3), N = new Float32Array(m.vertices*3), C = new Float32Array(m.vertices*3), p = new Int16Array(data, from+m.p, m.vertices*3), q = new Int8Array(data, from+m.n, m.vertices*4), c = new Uint8Array(data, from+m.c, m.vertices*4), k = new T.Color;
    for (let i = 0; i < m.vertices; i++) { for (let j = 0; j < 3; j++) { P[i*3+j] = p[i*3+j]/8000; N[i*3+j] = q[i*4+j]/127; } k.setRGB(c[i*4]/255, c[i*4+1]/255, c[i*4+2]/255, T.SRGBColorSpace).toArray(C, i*3); }
    g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('color', new T.BufferAttribute(C, 3)); g.setIndex(new T.BufferAttribute(m.vertices > 65535 ? new Uint32Array(data, from+m.i, m.indices) : new Uint16Array(data, from+m.i, m.indices), 1)); levels[level][part] = g; });
  return levels;
}
const merged = (a, geo) => { const o = a.p.length/3; for (const v of geo.attributes.position.array) a.p.push(v); for (const v of geo.attributes.normal.array) a.n.push(v); for (const v of geo.attributes.color.array) a.c.push(v); for (const i of geo.index.array) a.i.push(i+o); return a.even(); };
function fromModel(s, level) {
  const zf = -s.wheelbase*(1-s.frontWeight), zr = s.wheelbase*s.frontWeight, m = models[s.look.model][level], g = {}; for (const k in m) if (k !== 'wheel') g[k] = m[k].clone().translate(0, 0, zf);
  if (s.look.bars) { g.trim = merged(new Parts, g.trim).geo(); g.seats = merged(new Parts, g.seats).geo(); g.paint.computeBoundingBox(); return { ...g, z0: g.paint.boundingBox.min.z, z1: g.paint.boundingBox.max.z, zf, zr }; } // complete as it is
  g.paint.computeBoundingBox(); const b = g.paint.boundingBox, tub = new Parts, sill = s.radius*.72; // dark panels hide the road through the wheel arches
  tub.box(0, sill+.17, (zf+zr)/2, s.width*.8, .2, s.length*.8, '#141311'); for (const z of [zf, zr]) tub.box(0, s.radius+.12, z, s.width*.66, s.radius*1.2, s.radius*2.2, '#0e0d0c');
  if (level) dashboard(tub, s); g.trim = merged(tub, g.trim).geo(); if (g.seats) g.seats.translate(0, 0, place(s).hip+.05); else g.seats = seating(new Parts, s, level > 0).geo(); // the model's own seats go under the driver
  return { ...g, z0: b.min.z, z1: b.max.z, zf, zr };
}
// The hub cap faces out, so wheels on the right are turned round.
const wheelOf = (s, level = 0, x = -1) => { if (!models[s.look.model]) return wheel(s); const g = models[s.look.model][level].wheel.clone(); return x > 0 ? g.rotateY(Math.PI) : g; };
const PARTS = ['paint', 'glass', 'chrome', 'trim', 'head', 'tail', 'seats'], THROWS = { paint: 1, glass: 1, trim: 1 };

function build(s, level = 0) {
  if (models[s.look.model]) return fromModel(s, level);
  const b = shell(s), k = s.look, trim = new Parts, head = new Parts, tail = new Parts, W = b.W, metal = k.chrome ? '#c9ccd0' : '#24262a', sill = s.radius*.72;
  // Dark tub so nobody sees through the arches.
  trim.box(0, sill+.22, (b.z0+b.z1)/2, s.width*.66, .34, s.length*.9, '#141416');
  for (const z of [b.zf, b.zr]) trim.box(0, s.radius+.12, z, s.width*.8, s.radius*1.2, s.radius*1.5, '#0d0d0f');
  const by = sill+.14;
  for (const [z, e] of [[b.z0, -1], [b.z1, 1]]) {
    const w = b.plan(z)*2; trim.box(0, by, z+e*.045, w*1.02, .075, .07, metal); for (const x of [-1, 1]) trim.box(x*w*.28, by+.02, z+e*.075, .05, .16, .05, metal);
    trim.box(0, by+(e < 0 ? .13 : .16), z+e*.03, .36, .1, .02, e < 0 ? '#15161a' : '#e9e6da');
  }
  const hy = (b.deckAt(b.z0+.12)+by)/2+.1, lx = b.plan(b.z0+.05)*.74, r = Math.min(.1, s.width*.062);
  for (const x of [-lx, lx]) {
    if (k.lamps === 'round') { trim.disc(x, hy, b.z0+.03, r*1.2, .12, metal); head.disc(x, hy, b.z0-.035, r, .03, '#fff'); }
    else head.box(x, hy, b.z0, .26, k.lamps === 'slim' ? .06 : .13, .06, '#fff');
    tail.box(x*1.08, hy+.02, b.z1-.005, k.lamps === 'round' ? .08 : .2, .13, .05, '#fff');
  }
  if (k.square) { trim.box(0, hy, b.z0-.004, lx*1.35, .13, .03, '#17181b'); for (let i = -4; i < 5; i++) trim.box(i*lx*.15, hy, b.z0-.022, .012, .13, .012, metal); }
  else trim.box(0, hy-.02, b.z0-.002, .2, .022, .03, metal);
  if (s.engine.cylinders === 2) { const zl = b.z1-.012; for (let i = 0; i < 5; i++) trim.box(0, by+.36+i*.028, zl-.012*i, lx*.95, .01, .02, '#3a3a38'); trim.box(0, by+.27, zl+.012, .16, .035, .03, metal); }
  else { trim.box(0, by+.36, b.z1-.03, lx*1.5, .012, .02, metal); trim.box(0, by+.27, b.z1+.004, .13, .03, .02, metal); }
  const waist = (k.hood+k.deck)/2-.13;
  for (const x of [-1, 1]) {
    trim.box(x*(W+.002), waist, (k.ws[0]+k.rw[0])/2, .012, .014, s.length*.42, metal);
    trim.box(x*W*1.005, waist+.045, lerp(k.ws[1], k.rw[0], .5), .02, .02, .13, metal);
    if (x < 0 || !k.chrome) trim.box(x*(W+.06), waist+.17, k.ws[0]+.25, .12, .075, .03, metal);
    for (const z of [k.ws[0]+.12, lerp(k.ws[1], k.rw[0], .62)]) trim.box(x*(W+.0005), waist-.12, z, .004, .42, .009, '#1a1a1c');
  }
  if (level) dashboard(trim, s);
  return { ...b, seats: seating(new Parts, s, level > 0).geo(), trim: trim.geo(), head: head.geo(), tail: tail.geo() };
}

// Number plates: black with pale digits. Where they sit on each model: centre, size, how far they lean back, one line or two.
const SIGNS = { truck: [[0, .455, 2.445, .30, .085, 0, 1, 1]], saloon: [[0, .63, 3.321, .32, .10, 0, 1, 1], [0, .40, -.880, .29, .075, 0, -1, 1]], fiat500: [[0, .526, 2.337, .235, .165, .42, 1, 2]] };
let digits = null, signMat = null;
function signs(s, n) {
  const list = SIGNS[models[s.look.model] && s.look.model]; if (!list) return null; const ALL = 16;
  if (!digits) { const c = document.createElement('canvas'); c.width = 512; c.height = 1024; const g = c.getContext('2d'); g.fillStyle = '#121211'; g.fillRect(0, 0, 512, 1024); g.fillStyle = '#dcd8c8'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let i = 0; i < ALL; i++) { const no = String(214037+i*48611%700000).padStart(6, '0'), y = i*64+34; g.font = '700 50px "Helvetica Neue", Arial, sans-serif'; g.fillText(no.slice(0, 2)+' '+no.slice(2), 160, y, 280); g.font = '700 31px "Helvetica Neue", Arial, sans-serif'; g.fillText(no.slice(0, 2), 416, y-17); g.fillText(no.slice(2), 416, y+14, 92); }
    digits = new T.CanvasTexture(c); digits.colorSpace = T.SRGBColorSpace; digits.anisotropy = 4; signMat = Surface.shade(new T.MeshStandardMaterial({ map: digits, roughness: .55 })); }
  const g = new T.BufferGeometry, p = [], q = [], u = [], ix = [], zf = -s.wheelbase*(1-s.frontWeight), v = 1-(n%ALL+1)/ALL, h = 1/ALL;
  for (const [x, y, z, w, t, lean, dir, rows] of list) { const o = p.length/3, sn = Math.sin(lean), cs = Math.cos(lean), [u0, u1] = rows === 2 ? [.70, .925] : [.03, .595]; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.push(x+a*dir*w/2, y+b*t/2*cs, zf+z-b*t/2*sn*dir); q.push(0, sn, cs*dir); u.push(a < 0 ? u0 : u1, v+h*(b < 0 ? .03 : .97)); } ix.push(o, o+1, o+2, o, o+2, o+3); }
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(q, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setIndex(ix); const m = new T.Mesh(g, signMat); m.userData.shared = true; return m;
}

// Two wipers on the slope of the windscreen. They rest flat at its foot and sweep together in rain and snow.
let swept = 0, wiping = false;
function tick(dt, weather) { const on = weather === 'rain' || weather === 'snow', pace = weather === 'snow' ? .75 : 1.1; if (on) { swept += dt*pace; wiping = true; } else { swept = 0; wiping = false; } }
const sweep = shift => wiping ? (1-Math.cos((swept+shift)*Math.PI*2))/2*1.75 : 0;
function wipers(s, glass, shape) {
  const P = glass.attributes.position, N = glass.attributes.normal, used = new Set(glass.index.array), at = []; for (const i of used) if (N.getZ(i) < -.25 && P.getZ(i) < .1 && Math.abs(P.getX(i)) < s.width*(s.look.bars ? .1 : .3)) at.push([P.getY(i), P.getZ(i)]);
  if (at.length < 3) return null; const my = at.reduce((a, q) => a+q[0], 0)/at.length, mz = at.reduce((a, q) => a+q[1], 0)/at.length, b = at.reduce((a, q) => a+(q[0]-my)*(q[1]-mz), 0)/Math.max(1e-6, at.reduce((a, q) => a+(q[0]-my)**2, 0)), low = Math.min(...at.map(q => q[0])), high = Math.max(...at.map(q => q[0]));
  const long = Math.min((high-low)*Math.hypot(1, b)*.86, s.width*.27), g = new T.Group, k = new Parts; k.box(long*.45, 0, 0, long*.9, .009, .006, '#8f9294').box(long*.62, 0, .012, long*.72, .012, .014, '#15130f').disc(0, 0, 0, .016, .02, '#55585a', 'z', 10);
  const plane = new T.Group; plane.rotation.x = Math.atan(b); plane.position.set(0, low+.012, mz+(low+.012-my)*b-(s.look.bars ? .03 : .022)); g.add(plane); const geo = k.geo(), arms = (s.look.bars ? [-.1] : [-.25, .03]).map(x => { const a = new T.Mesh(geo, shape); a.position.x = x*s.width; plane.add(a); return a; });
  return { g, set(shift) { const a = .06+sweep(shift); for (const x of arms) x.rotation.z = a; } };
}

function wheel(s) {
  const w = new Parts, r = s.radius, t = s.width*.095, k = s.look;
  w.disc(0, 0, 0, r, t, '#151517', 'x', 26); w.disc(0, 0, 0, r*.66, t*1.05, k.chrome ? '#d8d6cc' : '#8d9196', 'x', 22); w.disc(0, 0, 0, r*.36, t*1.2, k.chrome ? '#d5d8dc' : '#5c6066', 'x', 16);
  for (let i = 0; i < 6; i++) { const a = i*Math.PI/3; for (const x of [-1, 1]) w.box(x*t*.53, Math.cos(a)*r*.5, Math.sin(a)*r*.5, .008, .035, .035, '#26272a'); }
  return w.geo();
}

const mats = () => { const m = {
  paint: new T.MeshStandardMaterial({ roughness: .32, metalness: .15, envMapIntensity: .9, side: T.DoubleSide }),
  glass: new T.MeshStandardMaterial({ color: '#2a3a38', roughness: Surface.gloss(.06, .03), metalness: Surface.gloss(.1, .25), envMapIntensity: Surface.gloss(1.6, 2.6), transparent: true, opacity: .2, depthWrite: false }),
  chrome: new T.MeshStandardMaterial({ color: '#d8d6cf', roughness: Surface.gloss(.16, .11), metalness: 1, envMapIntensity: Surface.gloss(1.25, 1.75) }),
  trim: new T.MeshStandardMaterial({ vertexColors: true, roughness: .38, metalness: .35 }),
  seats: new T.MeshStandardMaterial({ vertexColors: true, roughness: .8 }),
  head: new T.MeshStandardMaterial({ color: '#fff7dc', emissive: '#ffe9b0', emissiveIntensity: 0 }),
  tail: new T.MeshStandardMaterial({ color: '#7d1512', emissive: '#ff2a18', emissiveIntensity: 0 })
}; for (const k of ['paint', 'glass', 'chrome', 'trim', 'seats']) { Surface.shade(m[k], 'car', { dust: k === 'paint' }); m[k].userData.shiny = k !== 'seats'; } lined(m.paint); clear(m.glass); return m; };
// Seen from inside, the body is lined with dark cloth. Glass is clearest when you look straight at it and shows the sky at a slant.
const also = (m, key, from, to) => { const first = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { first(s, r); s.fragmentShader = s.fragmentShader.replace(from, to); }; const was = m.customProgramCacheKey; m.customProgramCacheKey = () => was()+key; return m; };
const lined = m => also(m, 'lined', '#include <color_fragment>', '#include <color_fragment>\nif (!gl_FrontFacing) diffuseColor.rgb = vec3(.13, .1, .075);');
const clear = m => also(m, 'clear', '#include <opaque_fragment>', `{ float slant = pow(1.-abs(dot(normalize(normal), normalize(vViewPosition))), 3.), shine = dot(reflectedLight.directSpecular+reflectedLight.indirectSpecular, vec3(.33)); diffuseColor.a = clamp(mix(opacity, .75, slant)+shine*${Surface.gloss(.5, .85).toFixed(3)}, 0., .93); }
#include <opaque_fragment>`);

// The face of the speedometer, and the angle of its hand at each speed.
function clockface(top = 120) { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#1b1d1c'; x.fillRect(0, 0, 256, 256); x.translate(128, 128); x.fillStyle = '#e6dfc8'; x.strokeStyle = '#e6dfc8'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '600 25px Georgia, serif'; const A = v => (-130+v/top*260)*Math.PI/180; for (let v = 0; v <= top; v += 5) { const a = A(v), big = v%20 === 0; x.lineWidth = big ? 5 : 2.4; x.beginPath(); x.moveTo(Math.sin(a)*118, -Math.cos(a)*118); x.lineTo(Math.sin(a)*(big ? 98 : 106), -Math.cos(a)*(big ? 98 : 106)); x.stroke(); if (big) x.fillText(v, Math.sin(a)*76, -Math.cos(a)*76); } x.font = '15px Georgia, serif'; x.fillText('km/h', 0, 48); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return { t, A }; }
// Handlebars on a column, with a dial in the middle, a lever at each grip and a light that blinks along. "turn" follows the front wheel.
function headset(s, m) {
  const k = place(s), [w, up, out] = k.bars, g = new T.Group, lean = new T.Group, turn = new T.Group, steel = new T.MeshStandardMaterial({ color: new T.Color(s.look.paint).multiplyScalar(.86), roughness: .36, metalness: .1 }), bar = (pts, r, mat, seg = 10) => { const x = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), 24, r, seg), mat); x.castShadow = true; turn.add(x); };
  lean.position.set(0, k.y, k.wheel); lean.rotation.x = k.lean; g.add(lean); lean.add(turn); const rubber = new T.MeshStandardMaterial({ color: '#1b1917', roughness: .85 });
  lean.add(new T.Mesh(new T.CylinderGeometry(.026, .032, .62, 16).translate(0, -.36, 0), steel));
  for (const q of [-1, 1]) { const end = [q*w, up, out], n = [q*(w-.1), up+.004, out-.028]; bar([[q*.03, 0, 0], [q*.1, .012, .004], n, end], .0125, m.chrome); bar([n, [q*(w-.04), up+.002, out-.012], [q*(w+.035), up, out+.012]], .0185, rubber, 14); bar([[q*(w-.11), up+.004, out-.045], [q*(w-.07), up+.002, out-.062], [q*(w+.03), up-.006, out-.038]], .0052, m.chrome, 8); }
  const pod = new T.Mesh(new T.SphereGeometry(1, 28, 18).scale(.088, .05, .082).translate(0, .012, -.008), steel); pod.castShadow = true; turn.add(pod);
  const { t, A } = clockface(80), face = new T.Group; face.position.set(0, .052, .012); face.rotation.x = -1.05; turn.add(face);
  face.add(new T.Mesh(new T.CircleGeometry(.047, 40), new T.MeshStandardMaterial({ map: t, roughness: .5, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: .35 })), new T.Mesh(new T.TorusGeometry(.049, .0045, 8, 40), m.chrome), new T.Mesh(new T.CylinderGeometry(.05, .058, .03, 28).rotateX(Math.PI/2).translate(0, 0, -.017), steel));
  const hand = new T.Mesh(new T.BoxGeometry(.0028, .038, .0015).translate(0, .013, 0), new T.MeshBasicMaterial({ color: '#d8502c' })); hand.position.z = .003; face.add(hand); let now = 0; const eye = new T.Mesh(new T.SphereGeometry(.0065, 14, 8).translate(.064, .038, .03), new T.MeshStandardMaterial({ color: '#12331c', emissive: '#37d060', emissiveIntensity: 0, roughness: .25 })); turn.add(eye);
  // A shelf under the windscreen, with the morning's list on it, and a small mirror above.
  const zf = k.wheel-.13, wall = x => zf-.455+.26*Math.abs(x/.5)**2.5, edge = new T.Shape; edge.moveTo(-.50, .06); for (let i = 0; i <= 20; i++) { const x = -.44+i*.044; edge.lineTo(x, -wall(x)+zf-.004); } edge.lineTo(.50, .06); edge.quadraticCurveTo(.46, .02, .36, .03); edge.quadraticCurveTo(0, .09, -.36, .03); edge.quadraticCurveTo(-.46, .02, -.50, .06);
  const shelf = new T.Mesh(new T.ExtrudeGeometry(edge, { depth: .008, bevelEnabled: true, bevelThickness: .005, bevelSize: .005, bevelSegments: 3, curveSegments: 16 }).rotateX(-Math.PI/2).translate(0, .945, zf), steel); shelf.receiveShadow = shelf.castShadow = true; g.add(shelf);
  const list = document.createElement('canvas'); list.width = 128; list.height = 180; const c = list.getContext('2d'); c.fillStyle = '#e6dcc0'; c.fillRect(0, 0, 128, 180); c.strokeStyle = '#a8b0b4'; for (let y = 34; y < 176; y += 14) { c.beginPath(); c.moveTo(0, y); c.lineTo(128, y); c.stroke(); } c.fillStyle = '#2c3a66'; c.font = 'italic 15px Georgia, serif'; ['Consegne', 'arance  2', 'insalata', 'vino  24', 'olio  6', 'pane', 'sapone'].forEach((x, i) => c.fillText(x, i ? 16 : 30, 24+i*20));
  const paper = new T.CanvasTexture(list); paper.colorSpace = T.SRGBColorSpace; const note = new T.Mesh(new T.PlaneGeometry(.10, .14).rotateX(-Math.PI/2), new T.MeshStandardMaterial({ map: paper, roughness: .9 })); note.position.set(.2, .9605, zf-.16); note.rotation.y = -.25; note.receiveShadow = true; g.add(note);
  const glass = new T.Group; glass.position.set(0, 1.455, zf-.10); glass.rotation.x = .12; glass.add(new T.Mesh(new T.SphereGeometry(1, 20, 12).scale(.085, .026, .012), rubber), new T.Mesh(new T.CircleGeometry(1, 28).scale(.078, .021, 1).translate(0, 0, .0125), m.chrome), new T.Mesh(new T.CylinderGeometry(.004, .004, .06, 6).translate(0, .045, -.004), m.chrome)); g.add(glass);
  return { g, turn, blink(v) { eye.material.emissiveIntensity = v*1.5; }, set(v) { now += (v-now)*.12; hand.rotation.z = -A(Math.min(80, now)); } };
}
// The dashboard of the player's car: a painted steel panel with a rolled top, one round dial, a chrome strip, knobs and a glovebox.
function panel(s, m) {
  const k = s.look, g = new T.Group, w = s.width*.74, y = k.hood, z = place(s).wheel-.11, X = -s.width*.2, steel = new T.MeshStandardMaterial({ color: new T.Color(k.paint).multiplyScalar(.82), roughness: .38, metalness: .1, side: T.DoubleSide }), dark = new Parts, top = [[-.36, -.03], [-.06, -.028], [-.015, -.034], [.012, -.055], [.018, -.085], [.012, -.2], [-.03, -.225]], p = [], ix = [];
  for (const [a, b] of top) for (const q of [-1, 1]) p.push(q*w/2, y+b, z+a); for (let i = 0; i+1 < top.length; i++) ix.push(i*2, i*2+2, i*2+1, i*2+1, i*2+2, i*2+3); const geo = new T.BufferGeometry; geo.setAttribute('position', new T.Float32BufferAttribute(p, 3)); geo.setIndex(ix); geo.computeVertexNormals(); const sheet = new T.Mesh(geo, steel); sheet.receiveShadow = true; g.add(sheet);
  dark.box(0, y-.33+(k.model ? .06 : 0), k.ws[0]+.18, s.width*.8, .3, .03, '#1f1b17').add(new T.CylinderGeometry(.018, .022, .3, 12).rotateX(Math.PI/2-.45).translate(X, y-.074, z-.044), '#26221e'); for (const [x, r] of [[.02, .013], [.075, .013], [.13, .013]]) dark.disc(x, y-.13, z+.028, r, .03, '#1c1916', 'z', 14); g.add(new T.Mesh(dark.geo(), m.trim));
  const shine = [new T.TorusGeometry(.07, .006, 8, 40).translate(X, y-.105, z+.03), new T.CylinderGeometry(.0035, .0035, w*.94, 6).rotateZ(Math.PI/2).translate(0, y-.178, z+.018)]; for (const q of shine) g.add(new T.Mesh(q, m.chrome)); { const e = [], a = .045, b = w/2-.05, c = y-.165, d = y-.075; for (const [u, v, U, V] of [[a+.13,c,b,c],[b,c,b,d],[b,d,a+.13,d],[a+.13,d,a+.13,c]]) e.push(new T.CylinderGeometry(.0022, .0022, Math.hypot(U-u, V-v), 5).rotateZ(U !== u ? Math.PI/2 : 0).translate((u+U)/2, (v+V)/2, z+.0165)); for (const q of e) g.add(new T.Mesh(q, m.seats)); }
  const { t, A } = clockface();
  const dial = new T.Mesh(new T.CircleGeometry(.068, 40).translate(X, y-.105, z+.026), new T.MeshStandardMaterial({ map: t, roughness: .5, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: .35 })), hand = new T.Mesh(new T.BoxGeometry(.0035, .056, .002).translate(0, .02, 0), new T.MeshBasicMaterial({ color: '#d8502c' })); hand.position.set(X, y-.105, z+.03); g.add(dial, hand); let now = 0; const eye = new T.Mesh(new T.SphereGeometry(.0075, 14, 8).scale(1, 1, .5).translate(X+.092, y-.078, z+.0175), new T.MeshStandardMaterial({ color: '#12331c', emissive: '#37d060', emissiveIntensity: 0, roughness: .25 })); g.add(eye); // the green eye that blinks along
  return { g, blink(v) { eye.material.emissiveIntensity = v*1.5; }, set(v) { now += (v-now)*.12; hand.rotation.z = -A(Math.min(120, now)); } };
}
// The driver's side window apart from the rest of the glass, so that it can be wound down.
function doorGlass(geo) {
  const P = geo.attributes.position, N = geo.attributes.normal, I = geo.index?.array; if (!I) return null; const door = [], rest = [];
  for (let i = 0; i < I.length; i += 3) { const t = [I[i], I[i+1], I[i+2]], mean = f => (f(t[0])+f(t[1])+f(t[2]))/3; (mean(k => N.getX(k)) < -.6 && mean(k => P.getX(k)) < 0 && Math.max(...t.map(k => P.getZ(k))) < .24 ? door : rest).push(...t); }
  const part = list => { const g = new T.BufferGeometry; for (const a in geo.attributes) g.setAttribute(a, geo.attributes[a]); g.setIndex(list); return g; }; return door.length ? { door: part(door), rest: part(rest) } : null;
}
// The orange lenses are part of the bodywork. A second skin just above them lights up when that side blinks.
const amber = new T.MeshStandardMaterial({ color: '#d9782e', emissive: '#ff5206', emissiveIntensity: 0, roughness: .5 });
function lenses(geo) {
  const P = geo.attributes.position, N = geo.attributes.normal, C = geo.attributes.color, I = geo.index.array, isLens = i => C.getX(i) > .5 && C.getY(i) > .1 && C.getY(i) < .36 && C.getZ(i) < .08;
  return [-1, 1].map(side => { const p = [], n = []; for (let i = 0; i < I.length; i += 3) { const t = [I[i], I[i+1], I[i+2]]; if (t.every(k => isLens(k) && P.getX(k)*side > 0)) for (const k of t) { p.push(P.getX(k)+N.getX(k)*.003, P.getY(k)+N.getY(k)*.003, P.getZ(k)+N.getZ(k)*.003); n.push(N.getX(k), N.getY(k), N.getZ(k)); } }
    if (!p.length) return null; const g = new T.BufferGeometry; g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); return g; });
}
// The shine in the air in front of a pair of lamps, as strong as they burn.
const HAZE = { head: ['#ffdf9c', .62, .5, 2.2], tail: ['#ff2a12', .42, .5, 1.1] };
function shines(parent, geo, kind, mat) {
  if (!geo) return () => {}; const P = geo.attributes.position, [color, size, strong, full] = HAZE[kind], dir = kind === 'head' ? -1 : 1, m = new T.SpriteMaterial({ map: haze(true), color, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0 }), all = [];
  geo.computeBoundingBox(); const b = geo.boundingBox, one = b.max.x-b.min.x < .4; // a single lamp in the middle
  for (const q of one ? [0] : [-1, 1]) { let n = 0, x = 0, y = 0, end = -1e9; for (let i = 0; i < P.count; i++) if (one || P.getX(i)*q > 0) { x += P.getX(i); y += P.getY(i); end = Math.max(end, P.getZ(i)*dir); n++; } if (!n) continue; const s = new T.Sprite(m); s.position.set(x/n, y/n, dir*(end+.05)); s.scale.setScalar(size); parent.add(s); all.push(s); }
  return (off = false) => { const v = off ? 0 : Math.min(1, mat.emissiveIntensity/full)*strong; m.opacity = v; for (const s of all) s.visible = v > .01; };
}
let halo = null, pale = null; // the haze around a lit bulb
const haze = white => white ? pale ??= ball('255,255,255') : halo ??= ball('255,125,35'), ball = tone => (() => { const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 64; const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, `rgba(${tone},1)`); g.addColorStop(.25, `rgba(${tone},.36)`); g.addColorStop(1, `rgba(${tone},0)`); x.fillStyle = g; x.fillRect(0, 0, 64, 64); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; })();
function blinkers(parent, geos) {
  const glows = geos.map((g, i) => { if (!g) return []; g.computeBoundingBox(); const P = g.attributes.position, b = g.boundingBox, m = new T.SpriteMaterial({ map: haze(), transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0 }); return [[b.min.z, -1], [b.max.z, 1]].map(([end, dir]) => { let n = 0, x = 0, y = 0; for (let k = 0; k < P.count; k++) if (Math.abs(P.getZ(k)-end) < .1) { x += P.getX(k); y += P.getY(k); n++; } const q = new T.Sprite(m); q.position.set(x/n, y/n, end+dir*.05); q.scale.setScalar(.34); q.visible = false; parent.add(q); return q; }); });
  const relay = new Signals.Relay, all = geos.map(g => { if (!g) return null; const x = new T.Mesh(g, amber.clone()); x.userData.shared = true; x.visible = false; parent.add(x); return x; });
  return { relay, step(dt, side) { const click = relay.step(dt, side); all.forEach((x, i) => { if (!x) return; x.visible = relay.lit[i] > 0; x.material.emissiveIntensity = relay.lit[i]*2.2; for (const q of glows[i]) { q.visible = x.visible; q.material.opacity = relay.lit[i]*.55; } }); return click; } };
}
// The player's car: body moves on its springs, wheels steer, spin and follow the road.
// Painted by hand on both sides of the bed.
function lettering(s) {
  if (!s.look.words) return null; const [name, trade] = s.look.words, c = document.createElement('canvas'); c.width = 1024; c.height = 200; const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#6e2a22'; g.font = 'italic 700 104px Georgia, "Noto Serif", serif'; g.fillText(name, 512, 58, 940); g.font = '700 66px "Gill Sans", "Trebuchet MS", "Liberation Sans", Arial, sans-serif'; g.fillText(trade, 512, 156, 900);
  g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 700; i++) { g.globalAlpha = .25+(i*37%50)/100; g.fillRect((i*379)%1024, (i*i*13+i*71)%200, 1+i%6, 1+i%2); } // worn
  const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8; const m = Surface.shade(new T.MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: .5, polygonOffset: true, polygonOffsetFactor: -2 }), 'car'), zf = -s.wheelbase*(1-s.frontWeight), both = new T.Group;
  for (const q of [-1, 1]) { const x = new T.Mesh(new T.PlaneGeometry(1.2, .234).rotateY(q*Math.PI/2), m); x.position.set(q*.639, .695, zf+1.70); both.add(x); } return both; // on the ribs, see tools/truck.py
}
function player(s) {
  const g = build(s), m = mats(), root = new T.Group, body = new T.Group; m.paint.color.set(s.look.paint);
  for (const n of PARTS) { if (!g[n]) continue; const x = new T.Mesh(g[n], m[n]); x.castShadow = !!THROWS[n]; x.receiveShadow = n === 'paint'; x.name = n; body.add(x); }
  if (s.look.model === 'saloon') for (const q of [-1, 1]) { // the bodywork stops short of the windscreen's lower corners
    const edge = [[.71, 1.045], [.66, 1.03], [.61, 1.012], [.55, .992], [.47, .97], [.47, .85], [.71, .85]], n = new T.ShapeGeometry(new T.Shape(edge.map(([x, y]) => new T.Vector2(x*q, y)))), x = new T.Mesh(n, m.paint); x.position.z = s.look.ws[0]-.012; x.name = 'corner'; x.visible = false; body.add(x); }
  const pane = doorGlass(g.glass), glazing = body.children.find(c => c.name === 'glass'); if (pane && glazing) { glazing.geometry = pane.rest; const x = new T.Mesh(pane.door, m.glass); x.name = 'window'; glazing.add(x); }
  const cloth = new T.MeshStandardMaterial({ color: '#1a1511', roughness: 1, side: T.DoubleSide }), lining = new T.Group, bars = s.look.bars; lining.visible = false; body.add(lining);
  if (!bars) { const k = s.look, wall = new T.Mesh(new T.PlaneGeometry(s.width*.9, k.hood-.2), cloth); wall.position.set(0, (k.hood+.2)/2-.02, k.ws[0]+.1); lining.add(wall);
    g.head.computeBoundingBox(); const b = g.head.boundingBox, h = b.max.y-.2+.04, nose = new T.Mesh(new T.PlaneGeometry(s.width*.86, h), cloth), shelf = new T.Mesh(new T.PlaneGeometry(s.width*.97, .55).rotateX(-Math.PI/2), cloth); nose.position.set(0, .2+h/2, b.min.z+.17); shelf.position.set(0, k.hood-.09, k.ws[0]-.12); lining.add(nose, shelf); } // behind the lamps, and under the foot of the windscreen
  const y = s.look.hood; const gauge = bars ? headset(s, m) : panel(s, m); body.add(gauge.g); const seat = place(s), stick = new T.Group, rod = new Parts; rod.add(new T.CylinderGeometry(.008, .01, .3, 7).translate(0, .15, 0), '#8d8f90').add(new T.SphereGeometry(.024, 10, 8).translate(0, .3, 0), '#17130f').add(new T.CylinderGeometry(.03, .055, .07, 9).translate(0, .02, 0), '#1d1a17');
  if (!bars) stick.add(new T.Mesh(rod.geo(), m.trim)); /* with handlebars the gears are in the left grip */ stick.position.set(.01, seat.seat-.17, seat.wheel+.2); body.add(stick); const who = Crowd.driver(1, seat, stick); if (who) body.add(who.g); let inside = false; const jolt = new Jolt, back = new T.Quaternion, local = v => new T.Vector3(...v).applyQuaternion(back).toArray();
  const rim = new T.Group, ring = new T.Mesh(new T.TorusGeometry(.19, .0115, 12, 64), new T.MeshStandardMaterial({ color: s.look.model === 'saloon' ? '#cfc5aa' : '#1b1714', roughness: .32 })), bar = new T.Mesh(new T.CylinderGeometry(.007, .007, .37, 8).rotateZ(Math.PI/2).translate(0, -.012, -.006), m.chrome), post = new T.Mesh(new T.CylinderGeometry(.034, .04, .03, 24).rotateX(Math.PI/2), ring.material); post.position.set(0, -.012, 0); { const horn = new T.Mesh(new T.CylinderGeometry(.02, .02, .008, 20).rotateX(Math.PI/2).translate(0, -.012, .017), ring.material), collar = new T.Mesh(new T.TorusGeometry(.0225, .0022, 8, 28).translate(0, -.012, .0165), m.chrome), low = new T.Mesh(new T.CylinderGeometry(.007, .007, .18, 8).translate(0, -.1, -.006), m.chrome); rim.add(horn, collar, low); }
  rim.add(ring, bar, post); const tilt = new T.Group; tilt.add(rim); tilt.position.set(-seat.x, y, seat.wheel); tilt.rotation.x = -.45; if (!bars) body.add(tilt);
  const front = shines(body, g.head, 'head', m.head), rear = shines(body, g.tail, 'tail', m.tail), blink = blinkers(body, lenses(g.trim)), wipe = wipers(s, g.glass, m.trim); if (wipe) body.add(wipe.g); { const x = signs(s, 3); if (x) body.add(x); } { const x = lettering(s); if (x) body.add(x); }
  const sides = [wheelOf(s), wheelOf(s, 0, 1)], wheels = [0,1,2,3].map(i => { const h = new T.Group, w = new T.Mesh(sides[i%2], m.trim); w.castShadow = true; h.add(w); body.add(h); if (s.single && i === 1) h.visible = false; return { h, w }; });
  const load = window.Cargo ? Cargo.show(s, m) : null; if (load) body.add(load.g);
  { const u = Surface.under(s.width*1.5, s.length*1.2, .05-s.cgHeight), blob = new T.Mesh(u.geo, u.mat); blob.position.z = (g.z0+g.z1)/2; root.add(blob); }
  body.position.y = -s.cgHeight; root.add(body);
  return { root, body, wheels, mats: m, eye: seat.eye, side: -seat.x, rim, spec: s, tail: g, jolt, nod: who?.nod,
    // From the driver's seat the glass goes, and the lamps turn dark: they fill the round openings in the nose, through which the road would show.
    cockpit(on) { inside = on; for (const c of body.children) { if (c.name === 'glass') c.visible = !on; if (c.name === 'corner') c.visible = on; if (c.name === 'head') c.material = on ? cloth : m.head; } lining.visible = on; },
    signal(dt, side) { const click = blink.step(dt, side); gauge.blink(Math.max(...blink.relay.lit)); return click; },
    update(car, dt = 0, gear = 'D', mood = null) { const pane = glazing?.children[0]; if (pane) { const down = mood?.pane||0; pane.visible = down < 1; pane.position.y = -.42*down; } gauge.set(Math.abs(car.speed)*3.6);
      root.position.set(...car.p); root.quaternion.set(...car.q);
      car.wheels.forEach((w, i) => { const v = wheels[i]; v.h.position.set(w.x, s.radius+Math.max(w.disp, -Physics.ARCH.down), w.z); v.h.rotation.y = -w.steer; v.w.rotation.x = -w.turn; });
      const wheel = car.steer*s.lockTurns*Math.PI/180; if (bars) gauge.turn.rotation.y = -car.steer*s.maxSteer; else rim.rotation.z = -wheel; load?.follow(car.cargo, root); wipe?.set(0); back.copy(root.quaternion).invert(); jolt.step(dt, car.v, -car.w[1], local); who?.update(dt, wheel, gear === 'R' ? 'R' : gear === 'P' ? 'N' : car.gear, car.steer, inside, jolt, mood);
      m.tail.emissiveIntensity = car.brake > .05 ? 1.6 : this.lights ? .6 : 0; front(inside); rear(inside);
    } };
}

// Parked cars: one draw call per part, however many there are.
function parked(list, specs, city) {
  const group = new T.Group, m = mats(), kinds = [];
  for (const type of new Set(list.map(p => p.type))) {
    const s = specs[type], g = build(s, 1), mine = list.filter(p => p.type === type), all = Object.fromEntries(PARTS.filter(n => g[n]).map(n => [n, g[n]])), sides = { '-1': wheelOf(s, 1), 1: wheelOf(s, 1, 1) };
    const w = new Parts; for (const z of [g.zf, g.zr]) for (const x of [-1, 1]) { const q = sides[x].clone(); q.translate(x*s.track/2, s.radius, z); const o = w.p.length/3; w.p.push(...q.attributes.position.array); w.n.push(...q.attributes.normal.array); w.c.push(...q.attributes.color.array); for (const i of q.index.array) w.i.push(i+o); }
    all.wheels = w.geo();
    const place = p => { const e = .8, c = Math.cos(p.heading), n = Math.sin(p.heading), y = city.ground(p.x, p.z), a = (city.smooth(p.x+n*e, p.z-c*e)-city.smooth(p.x-n*e, p.z+c*e))/(2*e), b = (city.smooth(p.x+c*.5, p.z+n*.5)-city.smooth(p.x-c*.5, p.z-n*.5)); return new T.Matrix4().makeRotationFromEuler(new T.Euler(Math.atan(a), -p.heading, Math.atan(b), 'YXZ')).setPosition(p.x, y, p.z); }, mats4 = mine.map(place), meshes = [];
    for (const [n, geo] of Object.entries(all)) { const im = new T.InstancedMesh(geo, m[n === 'wheels' ? 'trim' : n], mine.length); mats4.forEach((q, i) => { im.setMatrixAt(i, q); if (n === 'paint') im.setColorAt(i, new T.Color(mine[i].paint)); }); im.castShadow = n === 'paint' || n === 'wheels'; im.receiveShadow = true; im.frustumCulled = false; meshes.push(im); group.add(im); }
    { const u = Surface.under(s.width*1.45, s.length*1.16), im = new T.InstancedMesh(u.geo.translate(0, 0, (g.z0+g.z1)/2), u.mat, mine.length); mats4.forEach((q, i) => im.setMatrixAt(i, q)); im.frustumCulled = false; meshes.push(im); group.add(im); }
    const tags = mine.map((p, i) => { const x = signs(s, 1+i*3+kinds.length*2); if (x) { x.matrixAutoUpdate = false; x.matrix.copy(mats4[i]); group.add(x); } return x; });
    kinds.push({ mine, place, meshes, tags, at: mats4, tint: mine.map(p => new T.Color(p.paint)), shown: '' });
  }
  // Follow the physics: "now" is the city whose obstacles hold each car's current place.
  group.follow = (now, all) => { for (const k of kinds) { let any = false; k.mine.forEach((p, i) => { const o = now.obstacles.find(o => o.parked === p); if (!all && !(o.moved || o.body.awake)) return; o.moved = false; any = true; const q = o.pose ? new T.Matrix4().compose(new T.Vector3(...o.pose.p), new T.Quaternion(...o.pose.q), new T.Vector3(1, 1, 1)) : k.place({ x: o.x, z: o.z, heading: o.a }); k.at[i] = q; if (k.tags[i]) { k.tags[i].matrix.copy(q); k.tags[i].matrixWorldNeedsUpdate = true; } }); if (any) k.shown = ''; } };
  // Only the cars in sight are handed to the graphics card: they are moved to the front of the list.
  group.show = (sees, eye) => { for (const k of kinds) { const on = k.at.map((_, i) => i).filter(i => { const e = k.at[i].elements, ok = Math.hypot(e[12]-eye.x, e[14]-eye.z) < 150 && sees(e[12], e[14]); if (k.tags[i]) k.tags[i].visible = ok; return ok; }), id = 'x'+on.join(); if (id === k.shown) continue; k.shown = id; for (const im of k.meshes) { on.forEach((i, n) => { im.setMatrixAt(n, k.at[i]); if (im.instanceColor) im.setColorAt(n, k.tint[i]); }); im.count = on.length; im.visible = on.length > 0; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; } } };
  // A slip of paper under the wiper of one of them.
  group.ticket = o => { for (const k of kinds) { const i = k.mine.indexOf(o.parked); if (i < 0) continue; const s = specs[k.mine[i].type], w = wipers(s, build(s, 1).glass, m.trim); if (!w) return; const plane = w.g.children[0], slip = new T.Mesh(new T.PlaneGeometry(.1, .15), paper); slip.position.set(-s.width*.14, .085, .012); slip.rotation.z = .12; for (const c of [...plane.children]) plane.remove(c); plane.add(slip); w.g.userData.slip = true; w.g.matrixAutoUpdate = true; const hold = k.tags[i] ??= (() => { const g = new T.Group; g.matrixAutoUpdate = false; g.matrix.copy(k.at[i]); group.add(g); return g; })(); hold.add(w.g); } };
  group.clear = () => { for (const k of kinds) for (const t of k.tags) if (t) for (const c of [...t.children]) if (c.userData.slip) t.remove(c); };
  return group;
}
const paper = new T.MeshStandardMaterial({ color: '#efe8d6', roughness: .9, side: T.DoubleSide });
// A car driven by someone else: shared shapes, own paint, turning axles.
const made = {};
function mover(s, paint, dark, look = 0) {
  const kit = made[s.name] ??= (() => { const g = build(s, 1), axle = new Parts; for (const x of [-1, 1]) { const q = wheelOf(s, 1, x); q.translate(x*s.track/2, 0, 0); const o = axle.p.length/3; axle.p.push(...q.attributes.position.array); axle.n.push(...q.attributes.normal.array); axle.c.push(...q.attributes.color.array); for (const i of q.index.array) axle.i.push(i+o); } return { g, axle: axle.geo(), front: [-1, 1].map(x => wheelOf(s, 1, x)), lens: lenses(g.trim), m: mats(), under: Surface.under(s.width*1.45, s.length*1.16) }; })();
  const g = new T.Group, p = Surface.shade(kit.m.paint.clone(), 'car', { dust: true }); p.color.set(paint); const head = kit.m.head.clone(), tail = kit.m.tail.clone(); head.emissiveIntensity = dark ? 2 : 0; tail.emissiveIntensity = dark ? .7 : 0; if (dark) { shines(g, kit.g.head, 'head', head)(); shines(g, kit.g.tail, 'tail', tail)(); }
  for (const n of PARTS) { if (!kit.g[n]) continue; const m = { ...kit.m, paint: p, head, tail }[n], x = new T.Mesh(kit.g[n], m); x.userData.shared = true; x.castShadow = n === 'paint'; x.receiveShadow = true; g.add(x); }
  const wipe = wipers(s, kit.g.glass, kit.m.trim), shift = look*.37; if (wipe) g.add(wipe.g);
  const who = look === null ? null : Crowd.driver(look, place(s), null, 1), jolt = new Jolt, back = new T.Quaternion, local = v => new T.Vector3(...v).applyQuaternion(back).toArray(); if (who) { g.add(who.g); who.update(0, 0, 'N', 0, false, jolt); } { const x = signs(s, 5+look*3); if (x) g.add(x); }
  { const x = new T.Mesh(kit.under.geo, kit.under.mat); x.userData.shared = true; x.position.z = (kit.g.z0+kit.g.z1)/2; g.add(x); }
  const axles = [[kit.front[0], -s.track/2, kit.g.zf], [kit.front[1], s.track/2, kit.g.zf], [kit.axle, 0, kit.g.zr]].map(([geo, at, z]) => { const x = new T.Mesh(geo, kit.m.trim); x.userData.shared = true; x.position.set(at, s.radius, z); x.rotation.order = 'YXZ'; x.castShadow = true; g.add(x); return x; }); // the front wheels steer one by one
  const blink = blinkers(g, kit.lens); return { g, signal: (dt, side) => blink.step(dt, side), update(city, o, turn, dt = 0, near = false, steer = 0) { const n = Math.sin(o.a), c = Math.cos(o.a), f = s.wheelbase/2, y1 = city.ground(o.x+n*f, o.z-c*f), y0 = city.ground(o.x-n*f, o.z+c*f), side = city.smooth(o.x+c*.5, o.z+n*.5)-city.smooth(o.x-c*.5, o.z-n*.5); if (o.pose) { g.position.set(...o.pose.p); g.quaternion.set(...o.pose.q); } else { g.position.set(o.x, (y0+y1)/2, o.z); g.rotation.set(Math.atan2(y1-y0, s.wheelbase), -o.a, Math.atan(side), 'YXZ'); } if (near && who) { back.copy(g.quaternion).invert(); jolt.step(dt, [o.body?.vx||0, 0, o.body?.vz||0], o.body?.w||0, local); who.update(dt, steer*6, 'N', steer*1.6, false, jolt); } else jolt.v = null; wipe?.set(shift); for (const a of axles) a.rotation.x = -turn/s.radius; axles[0].rotation.y = axles[1].rotation.y = -steer; } };
}
// Where the exhaust pipe ends, in the car's own space on the ground.
const pipe = s => s.look.pipe || [-s.width*.2, s.radius*.72+.02, s.wheelbase*s.frontWeight+(s.length-s.wheelbase)/2+.03];
const scooter = level => models.scooter?.[level];
window.CarModel = { scooter, packed, load, tick, pipe, player, parked, mover, Parts };
})();
