// House fronts: walls with real openings, windows and doors set back into them, slatted shutters on hinges,
// stone frames, iron grilles, eaves with round tiles, gutters, pipes, lanterns and climbing plants.
// Positions on a front are (s, v, o): metres along the wall, up from the foot of the house, and out towards the street.
(function () {
'use strict';
const T = THREE, CELL = 36;

class Skin { // quads with colour, texture coordinates and a soft shade by height
  constructor() { this.p = []; this.n = []; this.c = []; this.t = []; this.i = []; this.s = []; this.w = []; }
  // Dark where a wall meets the street and under the eaves. foot and top are set by house().
  dim(y) { if (this.foot === undefined) return [1, 0]; const v = y-this.foot, soft = t => { t = Math.min(1, Math.max(0, t)); return t*t*(3-2*t); }; return [(.5+.5*soft(v/1.5))*(.45+.55*soft((this.top-v)/1.3)), Math.max(0, v)]; }
  // n is one normal for the face, or four for a round shape.
  quad(a, b, c, d, n, col, uv = [0, 0, 1, 1]) {
    const o = this.p.length/3, w = col.what ?? (Surface.guess(col)||3), many = Array.isArray(n[0]); this.w.push(w, w, w, w);
    [a, b, c, d].forEach((q, i) => { this.p.push(...q); this.n.push(...(many ? n[i] : n)); this.c.push(col.r, col.g, col.b); this.s.push(...this.dim(q[1])); });
    this.t.push(uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3]); this.i.push(o, o+1, o+2, o, o+2, o+3);
  }
  mesh(mat, shadow = true) {
    const g = new T.BufferGeometry, half = a => { const o = new Uint16Array(a.length); for (let i = 0; i < o.length; i++) o[i] = T.DataUtils.toHalfFloat(a[i]); return o; }, small = new Int8Array(this.n.length); for (let i = 0; i < small.length; i++) small[i] = Math.round(this.n[i]*127); // a whole town of this is a lot of memory, so only places and texture coordinates are kept in full
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.BufferAttribute(small, 3, true)); g.setAttribute('color', new T.Float16BufferAttribute(half(this.c), 3)); g.setAttribute('uv', new T.Float32BufferAttribute(this.t, 2)); g.setAttribute('shade', new T.Float16BufferAttribute(half(this.s), 2));
    if (this.w.length*3 === this.p.length) g.setAttribute('stuff', new T.Uint8BufferAttribute(this.w, 1)); g.setIndex(this.i); const m = new T.Mesh(g, mat); m.castShadow = m.receiveShadow = shadow; return m;
  }
}

const PLASTER = ['#c79a62','#bf8450','#b5745c','#c6ab82','#d6c8a6','#bb8a6c','#ceb47e','#b7a082','#ab9780','#cbb092','#c08e74','#d2b98c'];
const SHUTTER = ['#4d3427','#5d4030','#42302a','#66503c','#4a5746','#3e4a42','#6b5a48'], DOOR = ['#4a3222','#38473c','#573828','#2f3b44','#3d2c22','#5b4632'];
const mixed = (what, c) => { c.what = Surface.WHAT[what]; return c; };

// k: { city, rnd, dark, snow, lit, shops, leaves }. Returns house(edge, from, to, shops) and meshes(materials).
function builder(k) {
  const { city, dark, lit, shops, leaves, doors } = k, cells = new Map;
  const cellAt = (x, z) => { const id = Math.floor(x/CELL)+','+Math.floor(z/CELL); if (!cells.has(id)) cells.set(id, { wall: new Skin, roof: new Skin, trim: new Skin, pane: new Skin, glow: new Skin }); return cells.get(id); };

  function house(e, s0, s1, own = [], lamp = false) {
    // Each house has its own chance, so a change in one never moves the rest of the street.
    let seed = Math.abs(Math.round(e.a[0]*131+e.a[1]*977+s0*57+e.n[0]*31+e.n[1]*17))%99991+7; const rnd = city.random(seed); rnd(); rnd(); rnd();
    const pick = a => a[Math.floor(rnd()*a.length)], col = (h, v = 0) => new T.Color(h).offsetHSL((rnd()-.5)*.014, (rnd()-.5)*.05, (rnd()-.5)*v), tone = (c, m) => { const d = c.clone().multiplyScalar(m); d.what = c.what; return d; };
    const w = s1-s0, mid = (s0+s1)/2, gp = s => [e.a[0]+e.u[0]*s, e.a[1]+e.u[1]*s], gy = s => { const [x, z] = gp(s); return city.ground(x+e.n[0]*.3, z+e.n[1]*.3); };
    const [mx, mz] = gp(mid), { wall, roof, trim, pane, glow } = cellAt(mx, mz), y0 = gy(mid), low = Math.min(gy(s0), gy(s1))-y0-.4;
    const base = 3.45+rnd()*.35, tall = 2.95+rnd()*.3, floors = rnd() < .16 ? 1 : rnd() < .5 ? 2 : 3, H = base+floors*tall+.35;
    for (const sk of [wall, trim, pane]) { sk.foot = y0; sk.top = H; }
    const left = Math.sign(e.u[0]*e.n[1]-e.u[1]*e.n[0]) < 0, at = (s, v, o) => { const [x, z] = gp(s); return [x+e.n[0]*o, y0+v, z+e.n[1]*o]; };
    const N = [e.n[0], 0, e.n[1]], U = [e.u[0], 0, e.u[1]], neg = a => a.map(q => -q), dirn = (s, v, o) => { const l = Math.hypot(s, v, o)||1; return [(U[0]*s+N[0]*o)/l, v/l, (U[2]*s+N[2]*o)/l]; };
    const face = (sk, a, b, c, d, n, q, uv) => left ? sk.quad(b, a, d, c, Array.isArray(n[0]) ? [n[1], n[0], n[3], n[2]] : n, q, uv && [uv[2], uv[1], uv[0], uv[3]]) : sk.quad(a, b, c, d, n, q, uv);
    const hu = rnd()*5, hv = rnd()*5, map = (a, b, v0, v1) => [(a+e.a[0])/6+hu, v0/6+hv, (b+e.a[0])/6+hu, v1/6+hv];
    const front = (sk, a, b, v0, v1, o, q, uv) => face(sk, at(a, v0, o), at(b, v0, o), at(b, v1, o), at(a, v1, o), N, q, uv||map(a, b, v0, v1));
    // sides: which faces to draw, l r t b f
    const box = (a, b, v0, v1, o0, o1, q, sk = trim, sides = 'lrtbf') => {
      if (sides.includes('f')) front(sk, a, b, v0, v1, o1, q); if (sides.includes('t')) face(sk, at(a, v1, o1), at(b, v1, o1), at(b, v1, o0), at(a, v1, o0), [0, 1, 0], q); if (sides.includes('b')) face(sk, at(a, v0, o0), at(b, v0, o0), at(b, v0, o1), at(a, v0, o1), [0, -1, 0], q);
      if (sides.includes('r')) face(sk, at(b, v0, o1), at(b, v0, o0), at(b, v1, o0), at(b, v1, o1), U, q); if (sides.includes('l')) face(sk, at(a, v0, o0), at(a, v0, o1), at(a, v1, o1), at(a, v1, o0), neg(U), q); };
    // a round bar between two points on the front
    const tube = (p, q, r, c, n = 6, sk = trim) => {
      const d = q.map((v, i) => v-p[i]), l = Math.hypot(...d), z = d.map(v => v/l), h = Math.abs(z[1]) > .9 ? [1, 0, 0] : [0, 1, 0], cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]]; let x = cross(h, z); const xl = Math.hypot(...x); x = x.map(v => v/xl); const y = cross(z, x);
      const ring = i => { const a = i/n*Math.PI*2; return [0, 1, 2].map(j => x[j]*Math.cos(a)+y[j]*Math.sin(a)); }, put = (o, m) => at(o[0]+m[0]*r, o[1]+m[1]*r, o[2]+m[2]*r);
      for (let i = 0; i < n; i++) { const a = ring(i), b = ring(i+1); face(sk, put(p, a), put(p, b), put(q, b), put(q, a), [dirn(...a), dirn(...b), dirn(...b), dirn(...a)], c); }
    };
    const knob = (s, v, o, r, q) => { for (let i = 0; i < 8; i++) for (const [r0, o0, r1, o1] of [[1, 0, .72, .7], [.72, .7, 0, 1]]) { const a = i/8*6.283, b = (i+1)/8*6.283, P = (a, k, z) => at(s+Math.cos(a)*r*k, v+Math.sin(a)*r*k, o+z*r), n = (a, k, z) => dirn(Math.cos(a)*k, Math.sin(a)*k, z); face(trim, P(b, r0, o0), P(a, r0, o0), P(a, r1, o1), P(b, r1, o1), [n(b, r0, o0), n(a, r0, o0), n(a, r1, o1+.01), n(b, r1, o1+.01)], q); } };
    // A house number: a small marble plate with the figures cut in and painted dark.
    const FIG = { 0: [[0,0,1,0,1,2,0,2,0,0]], 1: [[.2,1.6,.6,2,.6,0]], 2: [[0,1.6,.3,2,.8,2,1,1.6,1,1.2,0,0,1,0]], 3: [[0,2,1,2,.45,1.2,.9,1,1,.5,.7,0,0,.1]], 4: [[.75,0,.75,2,0,.6,1,.6]], 5: [[1,2,.1,2,0,1.1,.7,1.2,1,.7,.8,.1,0,0]], 6: [[.9,2,.2,1.2,0,.5,.3,0,.8,0,1,.5,.8,1,.1,.8]], 7: [[0,2,1,2,.4,0]], 8: [[.5,1.1,.1,1.5,.3,2,.7,2,.9,1.5,.5,1.1,0,.6,.2,0,.8,0,1,.6,.5,1.1]], 9: [[.1,0,.8,.8,1,1.5,.7,2,.2,2,0,1.5,.2,1,.9,1.2]] };
    const number = (s, v, text) => { const ink = new T.Color('#2b2a2c'), W = .085+text.length*.05; ink.what = 0; box(s-W/2, s+W/2, v-.075, v+.075, 0, .016, mixed('stone', new T.Color('#d9d2c2'))); [...text].forEach((f, i) => { const way = left ? -1 : 1, x = s+way*((i-(text.length-1)/2)*.055-.017); for (const L of FIG[f]) for (let k = 2; k < L.length; k += 2) { const a = [x+way*L[k-2]*.034, v-.04+L[k-1]*.04], b = [x+way*L[k]*.034, v-.04+L[k+1]*.04], d = Math.hypot(b[0]-a[0], b[1]-a[1])||1, u = -(b[1]-a[1])/d*.0048, w = (b[0]-a[0])/d*.0048; face(trim, at(a[0]-u, a[1]-w, .0172), at(b[0]-u, b[1]-w, .0172), at(b[0]+u, b[1]+w, .0172), at(a[0]+u, a[1]+w, .0172), N, ink); face(trim, at(b[0]-u, b[1]-w, .0172), at(a[0]-u, a[1]-w, .0172), at(a[0]+u, a[1]+w, .0172), at(b[0]+u, b[1]+w, .0172), N, ink); } }); };
    // ---------- what this house is made of
    const shade = col(pick(PLASTER), .06), plinth = tone(shade, .74), stone = mixed('stone', col(pick(['#cdc1a8','#c5b79c','#d3cab6']), .05)), grey = mixed('stone', col('#a79c88', .05)), iron = mixed('metal', new T.Color('#2a2826')), wood = mixed('louver', col(pick(SHUTTER), .04)), frame = mixed('wood', col(pick(['#d9d0bc','#cfc4ac','#6a4c36','#8a7a62']), .05)), D = 5;
    const banded = rnd() < .62, framed = rnd() < .7, blocks = rnd() < .3, holes = [];
    for (const o of own) { const y = Math.max(gy(o.a), gy(o.b))+.05; Object.assign(o, { low: y-y0, high: y-y0+Shops.HIGH }); const [x, z] = gp(o.s); shops.push({ kind: o.kind, w: o.w, p: [x, y, z], n: e.n }); lit.push({ p: [x+e.n[0]*1.1, y+1.9, z+e.n[1]*1.1], wall: at(o.s, 2, .02), n: N, shop: true }); holes.push({ a: o.a, b: o.b, v0: o.low, v1: o.high, shop: true }); }
    // The sides and floor of an opening in the wall, down to depth d.
    const reveal = (h, d, sk = wall, q = tone(shade, .86)) => { face(sk, at(h.a, h.v0, 0), at(h.a, h.v0, -d), at(h.a, h.v1, -d), at(h.a, h.v1, 0), U, q, map(0, d, h.v0, h.v1)); face(sk, at(h.b, h.v0, -d), at(h.b, h.v0, 0), at(h.b, h.v1, 0), at(h.b, h.v1, -d), neg(U), q, map(0, d, h.v0, h.v1)); face(sk, at(h.a, h.v0, 0), at(h.b, h.v0, 0), at(h.b, h.v0, -d), at(h.a, h.v0, -d), [0, 1, 0], q, map(h.a, h.b, 0, d)); if (!h.arch) face(sk, at(h.a, h.v1, -d), at(h.b, h.v1, -d), at(h.b, h.v1, 0), at(h.a, h.v1, 0), [0, -1, 0], tone(q, .7), map(h.a, h.b, 0, d)); };
    // Colour of a pane tells the shader: red = lamp is on, green = kind of curtain, blue = its own chance.
    const glass = (a, b, v0, v1, o, on, curtain) => front(pane, a, b, v0, v1, o, new T.Color(on ? 1 : 0, curtain, rnd()), [0, 0, 1, 1]);
    // ---------- windows
    // A shutter on a hinge at s: "way" is the direction from the hinge to its free edge when closed, "open" the angle.
    const shutter = (s, way, sw, v0, v1, open) => {
      const c = Math.cos(open), n = Math.sin(open), th = .035, rest = -.045+(framed ? .1 : .062)*(1-c)/2+th*(1-c)/2, P = (x, o) => [s+way*(x*c-o*n), rest+x*n+o*c]; // x along the leaf, o through its thickness
      const q = [P(0, 0), P(sw, 0), P(sw, th), P(0, th)], put = (i, v) => at(q[i][0], v, q[i][1]), nf = dirn(-way*n, 0, c), ns = dirn(way*c, 0, n), back = neg(nf), uv = [0, 0, 1, 1], edge = tone(wood, .8); edge.what = Surface.WHAT.wood;
      const side = (i, j, m, k2) => { const A = put(i, v0), B = put(j, v0), C = put(j, v1), E = put(i, v1), f = [B[0]-A[0], B[1]-A[1], B[2]-A[2]], g = [E[0]-A[0], E[1]-A[1], E[2]-A[2]], cx = [f[1]*g[2]-f[2]*g[1], f[2]*g[0]-f[0]*g[2], f[0]*g[1]-f[1]*g[0]]; if (cx[0]*m[0]+cx[1]*m[1]+cx[2]*m[2] > 0) trim.quad(A, B, C, E, m, k2, uv); else trim.quad(B, A, E, C, m, k2, [1, 0, 0, 1]); };
      side(3, 2, nf, wood); side(0, 1, back, wood); side(1, 2, ns, edge); { const A = put(0, v1), B = put(1, v1), C = put(2, v1), E = put(3, v1); (B[2]-A[2])*(E[0]-A[0])-(B[0]-A[0])*(E[2]-A[2]) > 0 ? trim.quad(A, B, C, E, [0, 1, 0], edge) : trim.quad(B, A, E, C, [0, 1, 0], edge); }
      for (const v of [v0+.16, v1-.2]) box(s-.03, s+.03, v, v+.035, 0, .03, iron, trim, 'tf');
    };
    const casement = (h, d, on, curtain, bars) => { // wooden frame, middle post and glazing bars around the glass
      const o = -d+.035, f = .05; glass(h.a, h.b, h.v0, h.v1, -d, on, curtain); box(h.a, h.a+f, h.v0, h.v1, -d, o, frame, trim, 'rf'); box(h.b-f, h.b, h.v0, h.v1, -d, o, frame, trim, 'lf'); box(h.a, h.b, h.v0, h.v0+f+.02, -d, o, frame, trim, 'tf'); box(h.a, h.b, h.v1-f, h.v1, -d, o, frame, trim, 'bf');
      const c = (h.a+h.b)/2; box(c-.04, c+.04, h.v0, h.v1, -d, o+.012, frame, trim, 'lrf'); for (let i = 1; i < bars; i++) { const v = h.v0+(h.v1-h.v0)*i/bars; box(h.a, h.b, v-.014, v+.014, -d, o-.008, frame, trim, 'tbf'); } };
    const surround = (h, sw, out, sill = true) => { box(h.a-sw, h.a, h.v0, h.v1, 0, out, stone); box(h.b, h.b+sw, h.v0, h.v1, 0, out, stone); box(h.a-sw, h.b+sw, h.v1, h.v1+sw, 0, out, stone); if (sill) box(h.a-sw-.04, h.b+sw+.04, h.v0-.09, h.v0, 0, .13, stone); };
    const flowers = (h) => { const y = h.v0+.02; box(h.a+.02, h.b-.02, y-.02, y+.16, .0, .2, mixed('stone', col('#a5603f', .05))); for (let i = 0; i < 7; i++) { const p = at(h.a+(h.b-h.a)*(i+.5)/7, y+.22+rnd()*.05, .12+rnd()*.06); leaves.add(p[0], p[1], p[2], .11+rnd()*.05, pick(['#5a7f48','#6b8f55','#4e713f']), 'small', 3); } const f = pick(['#c43d44','#d9727c','#e9ddd2','#c7484a']); if (rnd() < .8) for (let i = 0; i < 6; i++) { const p = at(h.a+(h.b-h.a)*(i+.3+rnd()*.4)/6, y+.26+rnd()*.12, .16+rnd()*.07); leaves.add(p[0], p[1], p[2], .055+rnd()*.03, f, 'bloom', 2); } if (rnd() < .5) for (let i = 0; i < 5; i++) { const p = at(h.a+(h.b-h.a)*(i+.5)/5, y+.02-rnd()*.22, .23); leaves.add(p[0], p[1], p[2], .09, '#5f8450', 'small', 2, new T.Vector3(...N)); } };
    const cols = Math.max(1, Math.floor(w/(2.25+rnd()*.35))), step = w/cols, ww = .88+rnd()*.14, hood = framed && rnd() < .3, two = rnd() < .5 ? 3 : 4, still = rnd() < .3;
    for (let f = 0; f < floors; f++) {
      const last = f === floors-1 && floors > 1 && rnd() < .55, hh = last ? 1.05 : 1.5+(f === 0 ? .1 : 0), v = base+f*tall+(last ? .95 : .72);
      if (banded) { const b = base+f*tall; box(s0, s1, b-.07, b+.05, 0, .055, stone, trim, 'tbf'); if (rnd() < .5) box(s0, s1, v-.13, v-.07, 0, .035, stone, trim, 'tbf'); }
      for (let i = 0; i < cols; i++) {
        const c = s0+step*(i+.5), h = { a: c-ww/2, b: c+ww/2, v0: v, v1: v+hh }, on = rnd() < (dark ? .36 : .05), shut = !on && rnd() < .27; holes.push(h); const balcony = !shut && f === 0 && floors > 1 && w > 5 && i === Math.floor(cols/2) && rnd() < .16; if (balcony) h.v0 = base+f*tall+.12;
        reveal(h, .2, wall, tone(shade, .92)); if (shut) front(trim, h.a, h.b, h.v0, h.v1, -.1, new T.Color('#0c0a08')); else casement(h, .19, on, rnd(), balcony ? two+1 : two);
        if (framed) surround(h, .12, .035, !balcony); else { box(h.a-.05, h.b+.05, h.v0-.07, h.v0, 0, .1, stone); } if (hood && !last) { box(h.a-.2, h.b+.2, h.v1+.2, h.v1+.27, 0, .17, stone); box(h.a-.15, h.b+.15, h.v1+.12, h.v1+.2, 0, .1, stone); }
        const fold = q => Math.PI-(rnd() < .22 ? .5+rnd()*1.15 : .05+rnd()*.13); if (last && rnd() < .3 && !shut) { /* small attic windows often have none */ } else for (const q of [-1, 1]) shutter(q < 0 ? h.a+.004 : h.b-.004, -q, ww/2-.006, h.v0+.015, h.v1-.01, shut ? (still ? 0 : rnd() < .3 ? .12+rnd()*.3 : 0) : fold(q));
        if (balcony) { const a = h.a-.45, b = h.b+.45, y = h.v0-.02, o = .72; box(a, b, y-.14, y, 0, o, stone); for (const x of [a+.12, b-.24]) box(x, x+.12, y-.36, y-.14, 0, .42, stone); for (let x = a+.04; x < b; x += .115) box(x-.007, x+.007, y, y+.92, o-.05, o-.036, iron, trim, 'lrf'); for (const x of [a+.03, b-.045]) for (let q = .1; q < o-.05; q += .115) box(x, x+.014, y, y+.92, q, q+.014, iron, trim, 'lrf'); box(a+.02, b-.02, y+.92, y+.95, o-.06, o-.02, iron); for (const x of [a+.02, b-.055]) box(x, x+.035, y+.92, y+.95, 0, o-.03, iron); box(a+.02, b-.02, y+.08, y+.1, o-.052, o-.032, iron); for (let q = 0; q < 14; q++) { const p = at(a+.15+rnd()*(b-a-.3), y+.12+rnd()*.5, o-.14+rnd()*.16); leaves.add(p[0], p[1], p[2], .12+rnd()*.06, pick(['#58794a','#6b8c56']), 'small', 3); } }
        else if (!shut && !last && rnd() < .3) flowers(h);
      }
    }
    // ---------- ground floor: arched and plain doors, workshop gates, barred windows
    let door = false; for (let i = 0; i < cols; i++) {
      const c = s0+step*(i+.5), g = gy(c)-y0, r = rnd(); if (own.some(o => c+1.05 > o.a && c-1.05 < o.b)) continue;
      if (!door || r < .22) { door = true;
        const arch = rnd() < .62, dw = arch ? .62 : .56, dh = arch ? 1.95 : 2.3, sw = .17, h = { a: c-dw, b: c+dw, v0: g-.35, v1: g+dh+(arch ? dw : 0), arch }, d = .24, q = mixed('wood', col(pick(DOOR), .04)), sg = 14; holes.push(h); { const [x, z] = gp(c+dw/2); doors?.push({ x, z, n: e.n, u: e.u, mid: gp(c+.006), y: y0+g+.05, w: dw, h: dh, arch }); } reveal({ ...h, v1: arch ? g+dh : h.v1 }, d, trim, tone(stone, .8));
        const arc = (R, a) => [c+Math.cos(a)*R, g+dh+Math.sin(a)*R];
        if (arch) for (let k2 = 0; k2 < sg; k2++) { const a0 = Math.PI*k2/sg, a1 = Math.PI*(k2+1)/sg, [x0, z0] = arc(dw, a0), [x1, z1] = arc(dw, a1), [X0, Z0] = arc(dw+sw, a0), [X1, Z1] = arc(dw+sw, a1), blk = tone(stone, blocks ? .88+(Math.floor(k2/2)*37%5)*.05 : 1);
          face(wall, at(x1, z1, 0), at(x0, z0, 0), at(x0, h.v1, 0), at(x1, h.v1, 0), N, shade, [(x1+e.a[0])/6+hu, z1/6+hv, (x0+e.a[0])/6+hu, h.v1/6+hv]); face(trim, at(x1, z1, .045), at(x0, z0, .045), at(X0, Z0, .045), at(X1, Z1, .045), N, blk);
          { const n0 = dirn(Math.cos(a0), Math.sin(a0), 0), n1 = dirn(Math.cos(a1), Math.sin(a1), 0); face(trim, at(X1, Z1, .045), at(X0, Z0, .045), at(X0, Z0, 0), at(X1, Z1, 0), [n1, n0, n0, n1], blk); face(trim, at(x1, z1, -d), at(x0, z0, -d), at(x0, z0, .045), at(x1, z1, .045), [neg(n1), neg(n0), neg(n0), neg(n1)], tone(stone, .72)); }
          face(pane, at(c, g+dh, -d+.02), at(c, g+dh, -d+.02), at(...arc(dw, a0), -d+.02), at(...arc(dw, a1), -d+.02), N, new T.Color(0, .97, .4), [.5, .5, .5, .5]); if (k2%2 === 0 && k2) tube([...arc(.12, a0), -d+.06], [...arc(dw, a0), -d+.06], .011, iron, 4); }
        if (arch) { for (let k2 = 0; k2 < 6; k2++) tube([...arc(.13, Math.PI*k2/6), -d+.06], [...arc(.13, Math.PI*(k2+1)/6), -d+.06], .013, iron, 4); box(h.a, h.b, g+dh-.05, g+dh+.05, -d, -d+.12, q); box(c-.09, c+.09, g+dh+dw-.02, g+dh+dw+sw+.05, 0, .085, stone); }
        for (const m of [-1, 1]) for (let b = 0, v = g-.35; v < g+dh-.01; b++) { const vh = blocks ? Math.min(.34, g+dh-v) : g+dh-v, o = sw+(blocks && b%2 ? .09 : 0), k2 = tone(stone, blocks ? .9+(b*53%5)*.045 : 1); box(m < 0 ? h.a-o : h.b, m < 0 ? h.a : h.b+o, v+(blocks ? .008 : 0), v+vh, 0, .045, k2); v += vh; }
        if (!arch) { box(h.a-sw, h.b+sw, h.v1, h.v1+.2, 0, .05, stone); box(h.a-sw-.06, h.b+sw+.06, h.v1+.2, h.v1+.28, 0, .15, stone); }
        front(trim, h.a, h.b, g-.35, g+dh, -d+.03, tone(q, .78)); for (const m of [-1, 1]) { const x0 = m < 0 ? h.a+.03 : c+.012, x1 = m < 0 ? c-.012 : h.b-.03; box(x0, x1, g+.03, g+dh-.06, -d+.03, -d+.055, q); for (const [a0, a1] of [[.08, .3], [.35, .62], [.67, .94]]) { const A = g+(dh-.06)*a0, B = g+(dh-.06)*a1; box(x0+.075, x1-.075, A, B, -d+.055, -d+.062, tone(q, .55)); box(x0+.105, x1-.105, A+.035, B-.035, -d+.06, -d+.082, tone(q, 1.12)); } }
        { const br = mixed('metal', new T.Color('#9a7c42')); knob(c+.075, g+1.05, -d+.115, .032, br); tube([c+.075, g+1.05, -d+.055], [c+.075, g+1.05, -d+.1], .014, br, 6); box(c+.055, c+.095, g+.93, g+1.12, -d+.055, -d+.06, tone(br, .7), trim, 'f'); if (rnd() < .6) for (const m of [-1, 1]) { knob(c+m*.29, g+1.45, -d+.1, .022, iron); for (let q2 = 0; q2 < 8; q2++) { const a0 = q2/8*6.283, a1 = (q2+1)/8*6.283; tube([c+m*.29+Math.sin(a0)*.045, g+1.4+Math.cos(a0)*.045, -d+.105], [c+m*.29+Math.sin(a1)*.045, g+1.4+Math.cos(a1)*.045, -d+.105], .008, iron, 4); } } else box(c-.38, c-.16, g+1.0, g+1.045, -d+.08, -d+.088, br); }
        box(h.a-sw-.03, h.b+sw+.03, g-.4, g+.05, -d, .17, grey); if (rnd() < .7) { const x = h.b+sw+.16; box(x, x+.13, g+1.35, g+1.55, 0, .02, mixed('metal', new T.Color('#8f7746'))); for (let q2 = 0; q2 < 3; q2++) knob(x+.065, g+1.39+q2*.06, .022, .011, mixed('metal', new T.Color('#d8cfae'))); } if (rnd() < .75) number(h.a-sw-.25, g+2.0, String(1+Math.floor(rnd()*rnd()*96)));
      } else if (r < .42 && w > 5 && step > 2.2) {
        const gw = .95, gh = 2.35, h = { a: c-gw, b: c+gw, v0: g-.35, v1: g+gh }; holes.push(h); reveal(h, .16, trim, tone(grey, .75)); const leaf = mixed('ribs', col(pick(['#55564e','#5c5348','#46514b','#6a6252']), .05)); front(trim, h.a, h.b, h.v0, h.v1, -.14, leaf, [0, 0, 1, gh+.35]); box(h.a, h.b, h.v1-.22, h.v1, -.16, -.03, tone(leaf, .8)); box(c-.09, c+.09, g+.28, g+.31, -.14, -.1, iron); box(h.a-.1, h.b+.1, h.v1, h.v1+.17, 0, .03, grey);
        if (rnd() < .5) { const aw = mixed('cloth', col(pick(['#8a4a3e','#bfae88','#56695a','#7a6a50']), .04)), A = h.a-.12, B = h.b+.12, V = h.v1+.12, O = .8, n = [N[0]*.45, .89, N[2]*.45], m = neg(n); face(trim, at(A, V, .02), at(B, V, .02), at(B, V-.42, O), at(A, V-.42, O), n, aw); face(trim, at(A, V-.42, O), at(B, V-.42, O), at(B, V-.012, .02), at(A, V-.012, .02), m, tone(aw, .7)); for (let q2 = 0; q2 < 9; q2++) { const x = A+(B-A)*q2/9, X = A+(B-A)*(q2+1)/9; face(trim, at(x, V-.6+(q2%2)*.02, O+.005), at(X, V-.6+(q2%2)*.02, O+.005), at(X, V-.42, O), at(x, V-.42, O), N, aw); face(trim, at(X, V-.6+(q2%2)*.02, O), at(x, V-.6+(q2%2)*.02, O), at(x, V-.42, O-.005), at(X, V-.42, O-.005), neg(N), tone(aw, .7)); } for (const x of [A+.02, B-.02]) tube([x, V-.42, O-.01], [x, V-.75, .02], .012, iron, 5); }
      } else {
        const h = { a: c-.38, b: c+.38, v0: g+1.25, v1: g+2.35 }; holes.push(h); reveal(h, .22); casement(h, .2, rnd() < (dark ? .3 : 0), rnd(), 3); surround(h, .11, .04);
        for (let q = 0; q < 6; q++) tube([h.a+.07+q*.124, h.v0-.02, .055], [h.a+.07+q*.124, h.v1+.02, .055], .0095, iron, 5); for (let q = 0; q < 4; q++) { const v = h.v0+.1+q*.3; box(h.a-.02, h.b+.02, v, v+.022, .045, .06, iron); }
      }
    }
    // ---------- the wall itself, in cells around the openings; rows also let the shade change with height
    { const uniq = a => [...new Set(a.map(q => +q.toFixed(4)))].sort((a, b) => a-b), xs = uniq([s0, s1, ...holes.flatMap(h => [h.a, h.b])]), vs = uniq([low, 0, .5, 1.5, base, base+tall, H-1.3, H-.5, H, ...holes.flatMap(h => [h.v0, h.v1])]).filter(v => v >= low-.001 && v <= H+.001);
      for (let j = 0; j+1 < vs.length; j++) { const v = (vs[j]+vs[j+1])/2; let from = null; for (let i = 0; i < xs.length; i++) { const x = (xs[i]+(xs[i+1]??0))/2, solid = i+1 < xs.length && !holes.some(h => x > h.a && x < h.b && v > h.v0 && v < h.v1); if (solid && from === null) from = xs[i]; if (!solid && from !== null) { front(wall, from, xs[i], vs[j], vs[j+1], 0, shade); from = null; } } } }
    /* sides, only above the ground floor: lower down they would cut through shops around the corner */ { // a little inside at the ends of a row, where the house around the corner has its front in the same plane
      const a = s0 < .1 ? s0+.36 : s0, b = s1 > e.len-.1 ? s1-.36 : s1, top = H+1.5; face(wall, at(b, 3.4, 0), at(b, 3.4, -D), at(b, H, -D), at(b, H, 0), U, shade, map(0, D, 3.4, H)); face(wall, at(a, 3.4, -D), at(a, 3.4, 0), at(a, H, 0), at(a, H, -D), neg(U), shade, map(0, D, 3.4, H));
      face(wall, at(b, H, 0), at(b, H, -D), at(b, top-.05, -D), at(b, H+.1, 0), U, shade, map(0, D, H, top)); face(wall, at(a, H, -D), at(a, H, 0), at(a, H+.1, 0), at(a, top-.05, -D), neg(U), shade, map(0, D, H, top)); }
    { const top = .5+rnd()*.6, k2 = rnd() < .45 ? grey : plinth, sk = k2 === grey ? trim : wall; let from = s0+.01; const cut = holes.filter(h => h.v0 < top).sort((a, b) => a.a-b.a).map(h => [h.a-(h.shop ? 0 : .18), h.b+(h.shop ? 0 : .18)]); for (const [a, b] of [...cut, [s1-.01, s1]]) { if (a-from > .05) box(from, a, low, top, 0, .035, k2, sk, 'lrtf'); from = Math.max(from, b); } }
    // The very corner of a row, so that no daylight shows between this front and the one around the corner.
    for (const [on, x] of [[s0 < .1, s0], [s1 > e.len-.1, s1]]) if (on) box(x-.058, x+.058, low, Math.min(H, 4), -.1, .004, shade, wall, 'lrf');
    // ---------- eaves, round tiles, gutter and pipe
    const rise = 1.5, rc = new T.Color().setScalar(.78+rnd()*.3), ov = .5+rnd()*.12, nr = new T.Vector3(e.n[0]*.27, .96, e.n[1]*.27).toArray(), tile = (o) => H-.03+(ov-o)/(ov+D)*(rise+.03);
    face(roof, at(s0-.03, tile(ov), ov), at(s1+.03, tile(ov), ov), at(s1+.03, H+rise, -D), at(s0-.03, H+rise, -D), nr, rc, [s0/3.6, 0, s1/3.6, 1.5]); face(wall, at(s0, H, 0), at(s1, H, 0), at(s1, H+rise, -D), at(s0, H+rise, -D), N, shade);
    { const wide = .215, n = Math.round((s1-s0+.06)/wide), W = (s1-s0+.06)/n, back = -1.15; for (let i = 0; i < n; i++) { const c = s0-.03+W*(i+.5), r = W*.43, clay = rc.clone().multiplyScalar(.82+rnd()*.36), tip = ov+.02+rnd()*.035, P = (a, o, q) => at(c+Math.cos(a)*r*q, tile(o)+Math.sin(a)*r*.9*q, o); for (let j = 0; j < 4; j++) { const a0 = Math.PI*j/4, a1 = Math.PI*(j+1)/4, n0 = dirn(Math.cos(a0), Math.sin(a0), .2), n1 = dirn(Math.cos(a1), Math.sin(a1), .2); face(roof, P(a1, tip, 1.05), P(a0, tip, 1.05), P(a0, back, .9), P(a1, back, .9), [n1, n0, n0, n1], clay, [c/3.6+j*.03, 0, c/3.6+j*.03+.03, .45]); face(roof, P(a1, tip, .72), P(a0, tip, .72), P(a0, tip, 1.05), P(a1, tip, 1.05), N, tone(clay, .7), [c/3.6, .1, c/3.6+.02, .12]); } } }
    if (rnd() < .5) { box(s0, s1, H-.5, H-.41, 0, .07, stone, trim, 'tbf'); box(s0, s1, H-.41, H-.27, 0, .15, stone, trim, 'tbf'); box(s0, s1, H-.27, H-.16, 0, .26, stone, trim, 'tbf'); front(trim, s0, s1, H-.16, H, .3, stone); face(trim, at(s0, H-.16, .26), at(s1, H-.16, .26), at(s1, H-.16, .3), at(s0, H-.16, .3), [0, -1, 0], stone); }
    else { box(s0, s1, H-.3, H-.2, 0, .05, stone, trim, 'tbf'); const beam = mixed('wood', col('#54402f', .04)); for (let s = s0+.18; s < s1-.05; s += .44) box(s-.04, s+.04, H-.19, H-.07, 0, ov-.06, beam, trim, 'lrbf'); }
    face(trim, at(s0-.03, H-.06, 0), at(s1+.03, H-.06, 0), at(s1+.03, tile(ov)-.03, ov), at(s0-.03, tile(ov)-.03, ov), [0, -1, 0], mixed('wood', new T.Color('#6f5540')));
    { const zinc = mixed('metal', col(pick(['#6f6656','#7a6a52','#59584f']), .05)), o = ov+.075, r = .065, y = tile(ov)-.02; for (let j = 0; j < 4; j++) { const a0 = Math.PI+Math.PI*j/4, a1 = Math.PI+Math.PI*(j+1)/4, n0 = dirn(0, Math.sin(a0), Math.cos(a0)), n1 = dirn(0, Math.sin(a1), Math.cos(a1)); face(trim, at(s0-.03, y+Math.sin(a0)*r, o+Math.cos(a0)*r), at(s1+.03, y+Math.sin(a0)*r, o+Math.cos(a0)*r), at(s1+.03, y+Math.sin(a1)*r, o+Math.cos(a1)*r), at(s0-.03, y+Math.sin(a1)*r, o+Math.cos(a1)*r), [n0, n0, n1, n1], zinc); }
      if (rnd() < .75) { const x = s1-.16, blocked = own.some(q => q.b > x-.12); tube([x, y-.05, o], [x, y-.3, o], .042, zinc, 8); tube([x, y-.3, o], [x, y-.78, .075], .042, zinc, 8); if (!blocked) { const foot = gy(x)-y0; tube([x, y-.78, .075], [x, foot+1.6, .075], .042, zinc, 8); tube([x, foot+1.6, .078], [x, foot-.1, .078], .052, iron, 8); for (let v = foot+1.6; v < y-1; v += 1.9) box(x-.065, x+.065, v-.02, v+.02, 0, .13, iron); } else tube([x, y-.78, .075], [x, base-.1, .075], .042, zinc, 8); } }
    if (rnd() < .45) { const c = mid+(rnd()-.5)*w*.4, h = H+1.6+rnd()*.7, br = mixed('stone', tone(shade, .8)); box(c-.32, c+.32, H+.4, h, -2.9, -2.3, br, trim); box(c-.38, c+.38, h, h+.09, -2.96, -2.24, grey); for (const q of [-.17, .17]) box(c+q-.09, c+q+.09, h+.09, h+.33, -2.7, -2.5, mixed('stone', new T.Color('#a8664a'))); }
    // ---------- cables, boxes, posters, weeds
    if (rnd() < .6) { const c = new T.Color('#2f2b26'); c.what = 0; const v = base-.2; let x = s0; while (x < s1-.01) { const X = Math.min(s1, x+1.3+rnd()*1.4), sag = .02+rnd()*.05; tube([x, v, .025], [(x+X)/2, v-sag, .025], .009, c, 4); tube([(x+X)/2, v-sag, .025], [X, v, .025], .009, c, 4); box(X-.025, X+.025, v-.03, v+.03, 0, .04, mixed('stone', new T.Color('#d8d2c4'))); x = X; } if (rnd() < .5) { const X = s0+w*.93; if (!own.some(o => o.b > X-.2)) { tube([X, v, .02], [X, gy(X)-y0+1.75, .02], .009, c, 4); box(X-.11, X+.11, gy(X)-y0+1.35, gy(X)-y0+1.75, 0, .1, mixed('metal', col('#8a867a', .08))); } } }
    const free = (x, r) => !holes.some(h => x+r > h.a-.2 && x-r < h.b+.2 && h.v0 < 2.4);
    { const x = s0+w*(.15+rnd()*.7), g = gy(x)-y0; if (free(x, .35) && rnd() < .6) for (let i = 0; i < 3; i++) { const X = x+(rnd()-.5)*.34, v = g+1.3+rnd()*.25, a = .17+rnd()*.07; front(trim, X-a, X+a, v, v+a*2.7, .006+i*.003, mixed('paper', col(pick(['#c9b27c','#a8685a','#7f9293','#d8cba4','#98a078','#cfc6b2']), .06)), [0, 0, 1, 1]); } }
    for (let s = s0+.2; s < s1; s += .5+rnd()*2.6) if (!holes.some(h => h.v0 < .3 && s > h.a-.25 && s < h.b+.25) && rnd() < .55) { const p = at(s, gy(s)-y0+.05, .07); leaves.add(p[0], p[1], p[2], .06+rnd()*.08, pick(['#7c8a4e','#66794a','#8a9058']), 'grass', 2); }
    // ---------- a climbing plant: stems that wander up and fork, leaves along them, thick at the top and hanging over
    if (rnd() < .18 && !own.length) {
      const bloom = rnd() < .3, out = new T.Vector3(...N), tint = bloom ? ['#6d8f52','#5c7f48','#7c9a5a'] : ['#587f45','#66904f','#4b6f3b','#76975a'], x = rnd() < .5 ? s0+.25 : s1-.45, deep = bloom ? '#35492a' : '#2c4226', W0 = Math.round(w), bark = mixed('bark', new T.Color('#6a5644')), tip = Math.min(H-.6, base+.4+rnd()*tall*1.6), at2 = (s, v, o, r, cell, c, n) => { const p = at(Math.min(s1-.05, Math.max(s0+.05, s)), v, o); leaves.add(p[0], p[1], p[2], r, c, cell, n, out); };
      // Two or three thin stems, then a carpet of leaves that hugs the wall. How far it has spread changes with height, and the rim is thin and ragged.
      const foot = gy(x)-y0, side = x < (s0+s1)/2 ? 1 : -1, seed = rnd()*50, wide = v => { const q = (v-foot-.9)/(tip-foot-.9); return q < 0 ? 0 : (.14+Math.min(1, q*q*1.6)*(.55+w*.27))*(.35+1.15*city.noise(v*.9, seed))*(q > .8 ? Math.sqrt(Math.max(0, 1-(q-.8)*4.2)) : 1); }, lean = v => x+side*Math.max(0, v-foot-1)*.13+(city.noise(v*.5+seed, 3)-.5)*.5;
      const clear = (s, v, m) => holes.every(h => s < h.a+m || s > h.b-m || v < h.v0+m || v > h.v1-m);
      for (let i = 0; i < 3; i++) { let s = x+(i-1)*.07, v = foot; const end = tip*(.95-i*.2); while (v < end) { const V = v+.3, S = lean(V)+(i-1)*(.06+Math.min(.5, (V-foot)*.1))+(rnd()-.5)*.1; tube([s, v, .035], [S, V, .035], (.03-i*.006)*(1-.6*(v-foot)/(tip-foot)), bark, 5); s = S; v = V; } }
      for (let v = foot+.55; v < tip+.35; v += .2) { const W = wide(v), m = lean(v); for (let s = m-W; s <= m+W+.05; s += .24) { const S = s+(rnd()-.5)*.18, V = v+(rnd()-.5)*.16, f = W ? 1-Math.abs(s-m)/(W+.1) : 0; if (rnd() > .35+f*1.3 || !clear(S, V, .1)) continue; at2(S, V, .055, .2+rnd()*.05, 'ivy', deep, 1); at2(S+(rnd()-.5)*.12, V+(rnd()-.5)*.1, .1+f*(.07+rnd()*.13), .2+rnd()*.07, 'ivy', pick(tint), 1); } }
      for (let i = 0; i < 5+W0; i++) { const v = tip-rnd()*(tip-foot-1.6)*.8, W = wide(v), s = lean(v)+(rnd()*2-1)*W; if (clear(s, v-.3, -.05)) at2(s, v-.32, .16+rnd()*.1, .24+rnd()*.12, 'strand', pick(tint), 1); }
      if (bloom) for (let i = 0; i < 34; i++) { const v = tip-rnd()*rnd()*(tip-foot)*.62, W = wide(v)*1.05, s = lean(v)+(rnd()*2-1)*W; if (clear(s, v, .1)) at2(s, v, .2+rnd()*.18, .13+rnd()*.09, 'bloom', pick(['#c2579a','#cf6cab','#b04a8c']), 2); }
    }
    if (lamp) lantern(at, trim, glow, tube, box, s0+step*Math.round(cols/2) > s0+.4 && cols > 1 ? s0+step*Math.round(cols/2) : s0+.3, base-.55, N);
    return { H };
  }
  // A six-sided street lantern on a curled iron bracket.
  function lantern(at, trim, glow, tube, box, s, v, N) {
    const iron = mixed('metal', new T.Color('#201f1c')), O = .72, y = v+.42; box(s-.05, s+.05, y-.42, y+.1, 0, .025, iron); tube([s, y, .02], [s, y+.02, O], .014, iron, 6);
    for (let i = 0, a = Math.PI*.98, p = [s, y-.36, .03]; i < 9; i++) { const q = [s, y-.36+.36*Math.sin(i/8*1.45), .03+.5*(1-Math.cos(i/8*1.5))]; if (i) tube(p, q, .011, iron, 5); p = q; }
    for (let i = 0, p; i < 12; i++) { const a = i*.62, r = .085-.0062*i, q = [s, y-.1+Math.sin(a)*r, .17+Math.cos(a)*r]; if (i) tube(p, q, .008, iron, 4); p = q; }
    const ring = (r, i) => { const a = i/6*Math.PI*2+.52; return [Math.cos(a)*r, Math.sin(a)*r]; }, shell = (r0, v0, r1, v1, sk, c, lift = .4) => { for (let i = 0; i < 6; i++) { const [a, b] = ring(r0, i), [c1, d] = ring(r0, i+1), [e1, f] = ring(r1, i+1), [g, h] = ring(r1, i), m = (i+.5)/6*Math.PI*2+.52, n = Math.hypot(Math.cos(m), lift, Math.sin(m)), A = at(s+a, v0, O+b), B = at(s+c1, v0, O+d), C = at(s+e1, v1, O+f), E = at(s+g, v1, O+h), o = at(s+Math.cos(m), 0, Math.sin(m)), z = at(s, 0, 0), nn = [(o[0]-z[0])/n, lift/n, (o[2]-z[2])/n]; const u = [B[0]-A[0], B[1]-A[1], B[2]-A[2]], w = [E[0]-A[0], E[1]-A[1], E[2]-A[2]], x = u[1]*w[2]-u[2]*w[1], q = u[2]*w[0]-u[0]*w[2], t = u[0]*w[1]-u[1]*w[0]; if (x*nn[0]+q*nn[1]+t*nn[2] > 0) sk.quad(A, B, C, E, nn, c); else sk.quad(B, A, E, C, nn, c); } };
    const b = y-.52; shell(.085, b, .135, b+.33, glow, new T.Color(k.dark ? '#ffcf85' : '#d8cfb4'), -.1); shell(.16, b+.33, .05, b+.44, trim, iron, 1.2); shell(.05, b+.44, .035, b+.5, trim, iron, .5); shell(.03, b-.05, .09, b, trim, iron, -.8); for (let i = 0; i < 6; i++) { const [a, c] = ring(.09, i), [d, f] = ring(.14, i); tube([s+a, b, O+c], [s+d, b+.33, O+f], .008, iron, 4); } tube([s, b+.48, O], [s, y+.02, O], .009, iron, 4);
    const p = at(s, b+.12, O); lit.push({ p, wall: at(s, v, .02), n: N });
  }
  // One piece of town is finished before the next is begun, so the long lists behind it can go.
  const cellOf = (e, s0, s1) => { const s = (s0+s1)/2; return Math.floor((e.a[0]+e.u[0]*s)/CELL)+','+Math.floor((e.a[1]+e.u[1]*s)/CELL); };
  function* all(list, mats) { const by = new Map; for (const h of list) { const id = cellOf(...h); if (!by.has(id)) by.set(id, []); by.get(id).push(h); } for (const l of by.values()) { for (const h of l) house(...h); yield* meshes(mats); cells.clear(); } }
  const meshes = mats => [...cells.values()].flatMap(c => Object.entries(c).filter(([, sk]) => sk.i.length).map(([n, sk]) => sk.mesh(mats[n], n !== 'pane' && n !== 'glow')));
  return { all };
}
window.Facade = { builder, Skin };
})();
