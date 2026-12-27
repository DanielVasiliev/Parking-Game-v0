// Turns a city plan into a 3D street: ground, houses, lamps, washing lines, sky and weather.
(function () {
'use strict';
const T = THREE, Parts = CarModel.Parts;
const canvas = (n, draw) => { const c = document.createElement('canvas'); c.width = c.height = n; draw(c.getContext('2d'), n); return c; };
const tex = (c, color = true) => { const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; if (color) t.colorSpace = T.SRGBColorSpace; return t; };

class Skin { // quads with colour and texture coordinates
  constructor() { this.p = []; this.n = []; this.c = []; this.t = []; this.i = []; this.s = []; this.w = []; }
  // Soft shade for upright surfaces: dark where a wall meets the street and under the eaves. Set by house().
  dim(y) { if (this.foot === undefined) return [1, 0]; const v = y-this.foot, soft = t => { t = Math.min(1, Math.max(0, t)); return t*t*(3-2*t); }; return [(.5+.5*soft(v/1.5))*(.38+.62*soft((this.top-v)/1.7)), Math.max(0, v)]; }
  quad(a, b, c, d, n, col, uv = [0,0,1,1]) { const o = this.p.length/3, w = col.what ?? (Surface.guess(col)||3); this.w.push(w, w, w, w); for (const q of [a, b, c, d]) { this.p.push(...q); this.n.push(...n); this.c.push(col.r, col.g, col.b); this.s.push(...this.dim(q[1])); } this.t.push(uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3]); this.i.push(o, o+1, o+2, o, o+2, o+3); }
  mesh(mat, shadow = true) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(this.t, 2)); g.setAttribute('shade', new T.Float32BufferAttribute(this.s, 2)); if (this.w.length*3 === this.p.length) g.setAttribute('stuff', new T.Uint8BufferAttribute(this.w, 1)); g.setIndex(this.i); const m = new T.Mesh(g, mat); m.castShadow = m.receiveShadow = shadow; return m; }
}

function scooter(k, p) { k.disc(0, .2, -.6, .2, .09, '#18181a', 'x').disc(0, .2, .55, .2, .1, '#18181a', 'x').box(0, .3, 0, .3, .06, .75, p.paint).box(0, .6, -.42, .42, .62, .05, p.paint).box(0, .48, .5, .4, .4, .62, p.paint).box(0, .74, .42, .27, .1, .62, '#3a2a20').box(0, .98, -.42, .6, .035, .035, '#b9bcc0').disc(0, .96, -.48, .08, .08, '#e8e2cc').box(0, .33, -.6, .16, .16, .34, p.paint); }

function build(city, weather, time, wkey) {
  const root = new T.Group, def = city.def, rnd = city.random(def.seed), snow = wkey === 'snow', wet = wkey === 'rain', dark = !!time.dark;
  const made = (what, c) => { c.what = Surface.WHAT[what]; return c; }, darker = (c, k) => { const d = c.clone().multiplyScalar(k); d.what = c.what; return d; }; const pick = a => a[Math.floor(rnd()*a.length)], col = (h, v = 0) => new T.Color(h).offsetHSL((rnd()-.5)*.012, 0, (rnd()-.5)*v);
  const lit = [], anim = [], props = [], shops = [];

  // ---------- ground
  Surface.survey(city); Surface.sharpen();
  const M = Surface.maps, relief = Surface.quality.relief, surface = (name, kind, o, tilt = 1, flags = {}) => Surface.shade(new T.MeshStandardMaterial({ vertexColors: true, map: M[name], normalMap: relief ? M[name+'Relief'] : null, normalScale: new T.Vector2(tilt, tilt), ...o }), kind, { skin: true, snow, wet, ...flags });
  const SIZE = { cobble: 2.7, asphalt: 3.2, gravel: 1.6 }; // metres covered by one texture
  const ground = {
    cobble: surface('cobble', 'ground', { color: new T.Color(3.1, 2.95, 2.65), roughness: .78 }, 1.35, { floor: true }),
    asphalt: surface('asphalt', 'ground', { color: new T.Color(.62, .6, .57), roughness: .9 }, 1.2, { floor: true }),
    gravel: surface('gravel', 'ground', { color: new T.Color(.72, .62, .46), roughness: 1 }, 1.2, { floor: true })
  };
  const [x0, z0, x1, z1] = def.bounds, G = {}; for (const k in ground) G[k] = new Skin;
  const white = new T.Color('#fff'), up = (x, z) => { const e = .5, a = (city.smooth(x+e, z)-city.smooth(x-e, z))/(2*e), b = (city.smooth(x, z+e)-city.smooth(x, z-e))/(2*e), l = Math.hypot(a, 1, b); return [-a/l, 1/l, -b/l]; };
  const patch = (skin, a, b, c, d, lift = 0, size = SIZE.cobble) => { const at = ([x, z]) => [x, city.smooth(x, z)+lift, z], o = skin.p.length/3; for (const q of [a, b, c, d]) { skin.p.push(...at(q)); skin.n.push(...up(...q)); skin.c.push(1, 1, 1); skin.s.push(1, 0); skin.t.push(q[0]/size, q[1]/size); } skin.i.push(o, o+1, o+2, o, o+2, o+3); };
  for (let x = x0; x < x1; x++) for (let z = z0; z < z1; z++) {
    if ([[-1,-1],[2,-1],[2,2],[-1,2]].every(([i, j]) => city.inside(x+i, z+j))) continue;
    const kind = z >= -15 ? 'asphalt' : 'cobble'; patch(G[kind], [x, z], [x, z+1], [x+1, z+1], [x+1, z], 0, SIZE[kind]);
  }
  for (const s of def.surfaces) if (s.r) { const n = 26, ring = [0,.5,.8,1].map((f, k) => Array.from({ length: n }, (_, i) => { const a = i/n*Math.PI*2, w = f*(k === 3 ? .9+.18*city.noise(Math.cos(a)*3+9, Math.sin(a)*3+s.x) : 1); return [s.x+Math.cos(a)*s.r[0]*w, s.z+Math.sin(a)*s.r[1]*w]; })); for (let k = 0; k < 3; k++) for (let i = 0; i < n; i++) patch(G.gravel, ring[k][i], ring[k][(i+1)%n], ring[k+1][(i+1)%n], ring[k+1][i], .018, SIZE.gravel); }
  for (const k in ground) { const m = G[k].mesh(ground[k]); m.castShadow = false; root.add(m); }

  // ---------- sidewalks: worn slabs with a stone kerb
  const slab = new Skin, kerb = new Skin, kc = [col('#b9ae98'), col('#978c78')];
  for (const w of city.walks) {
    const mix = (a, b, t) => [a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t], lift = (p, h) => [p[0], city.smooth(p[0], p[1])+h, p[1]]; let run = 0;
    const side = (a, b, h, k) => { const l = Math.hypot(b[0]-a[0], b[1]-a[1])||1, n = [-(b[1]-a[1])/l, 0, (b[0]-a[0])/l]; kerb.quad(lift(a, -.06), lift(b, -.06), lift(b, h), lift(a, h), n, k); };
    for (let i = 1; i < w.kerb.length; i++) {
      const len = Math.hypot(w.kerb[i][0]-w.kerb[i-1][0], w.kerb[i][1]-w.kerb[i-1][1]), n = Math.max(1, Math.round(len));
      for (let k = 0; k < n; k++) {
        const o0 = mix(w.kerb[i-1], w.kerb[i], k/n), o1 = mix(w.kerb[i-1], w.kerb[i], (k+1)/n), i0 = mix(w.wall[i-1], w.wall[i], k/n), i1 = mix(w.wall[i-1], w.wall[i], (k+1)/n);
        const d0 = Math.hypot(i0[0]-o0[0], i0[1]-o0[1]), d1 = Math.hypot(i1[0]-o1[0], i1[1]-o1[1]), m0 = mix(o0, i0, .17/d0), m1 = mix(o1, i1, .17/d1), u0 = run/2, u1 = (run+len/n)/2; run += len/n;
        slab.quad(lift(m0, w.height), lift(m1, w.height), lift(i1, w.height), lift(i0, w.height), up(...m0), white, [u0, 0, u1, d0/2]);
        kerb.quad(lift(o0, w.height), lift(o1, w.height), lift(m1, w.height), lift(m0, w.height), up(...o0), kc[Math.floor(run)%2]); side(o0, o1, w.height, kc[1]);
      }
    }
    side(w.wall[0], w.kerb[0], w.height, kc[1]); side(w.kerb.at(-1), w.wall.at(-1), w.height, kc[1]);
  }
  for (const [s, m] of [[slab, surface('slab', 'ground', { color: new T.Color(1.6, 1.5, 1.32), roughness: .84, side: T.DoubleSide }, 1.3, { floor: true })], [kerb, Surface.shade(new T.MeshStandardMaterial({ vertexColors: true, roughness: .8, side: T.DoubleSide }), 'plain', { skin: true, floor: true, snow, wet })]]) { const q = s.mesh(m); q.castShadow = false; root.add(q); }

  // flat shapes painted on the ground
  const paint = new Skin, flat = (x, z, w, l, a, color, lift = .02) => { const c = Math.cos(a), s = Math.sin(a), k = col(color), n = Math.max(1, Math.ceil(l)); for (let i = 0; i < n; i++) { const f0 = -l/2+l*i/n, f1 = f0+l/n, q = [[-w/2,f0],[w/2,f0],[w/2,f1],[-w/2,f1]].map(([u, f]) => { const X = x+u*c+f*s, Z = z+u*s-f*c; return [X, city.smooth(X, Z)+lift, Z]; }); paint.quad(...q, up(x, z), k); } };
  const mark = snow ? '#aeb4ba' : '#d9d5c8';
  flat(2.3, -7.1, 3.6, .35, 0, mark); flat(-5.6, -9.4, .35, 2.7, 0, mark); flat(5.9, -12.35, .35, 2.7, 0, mark); for (let z = 8; z < 40; z += 4) flat(0, z, .12, 2, 0, mark); for (let x = -46; x < 118; x += 4) Math.abs(x) > 5 && flat(x, -10.9, .12, 2, Math.PI/2, mark);
  for (let x = -3.6; x < 4.5; x += 1) flat(x, -6, .5, 1.4, 0, mark);
  // sewer caps and potholes, drawn as textured patches that follow the slope
  const cap = canvas(256, (c, n) => { c.translate(128, 128); const disc = (r, k) => { c.fillStyle = k; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); };
    disc(126, snow ? '#c3c7ca' : '#a59a86'); disc(108, '#12100e'); disc(104, '#6b6660'); disc(94, '#2b2825'); disc(91, '#5b5650');
    c.save(); c.beginPath(); c.arc(0, 0, 88, 0, 7); c.clip(); for (let y = -96; y < 96; y += 16) for (let x = -96; x < 96; x += 16) { const o = (y/16&1)*8; c.fillStyle = '#26231f'; c.fillRect(x+o, y, 14, 14); c.fillStyle = '#8b847a'; c.fillRect(x+o+1, y+1, 11, 10); } c.restore();
    disc(27, '#26231f'); disc(24, '#77716a'); c.fillStyle = '#1b1917'; for (const x of [-60, 60]) c.fillRect(x-9, -4, 18, 8); if (snow) { c.fillStyle = '#f2f5f755'; c.beginPath(); c.arc(10, 8, 100, 0, 7); c.fill(); } });
  const pit = canvas(256, (c, n) => { const edge = (f, dx = 0, dy = 0) => { c.beginPath(); for (let i = 0; i <= 40; i++) { const a = i/40*Math.PI*2, r = f*(98+16*Math.sin(a*3+1)+9*Math.sin(a*5)+6*Math.sin(a*9)); c.lineTo(128+dx+Math.cos(a)*r, 128+dy+Math.sin(a)*r); } c.closePath(); };
    edge(1.08); c.fillStyle = snow ? '#8f949880' : '#2a221a90'; c.fill(); edge(1); c.fillStyle = '#15100c'; c.fill(); c.save(); edge(1); c.clip(); edge(.9, 9, 11); c.fillStyle = wet ? '#6f7d84' : snow ? '#9a9890' : '#7a6448'; c.fill(); edge(.62, 13, 15); c.fillStyle = wet ? '#8b9aa1' : snow ? '#aba89f' : '#8d7654'; c.fill();
    if (!wet) for (let i = 0; i < 260; i++) { c.fillStyle = ['#5a4733','#a08a68','#3b2e22','#6d5a42'][i%4]; const r = 1.5+rnd()*5; c.fillRect(40+rnd()*176, 44+rnd()*170, r, r); } c.restore(); });
  const decal = (list, image, rough, metal) => { const sk = new Skin; for (const [x, z, r] of list) for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) { const q = [[i,k],[i,k+1],[i+1,k+1],[i+1,k]].map(([a, b]) => { const X = x+(a/2-1)*r, Z = z+(b/2-1)*r; return [X, city.smooth(X, Z)+.03, Z]; }); const o = sk.p.length/3; q.forEach((p, m) => { sk.p.push(...p); sk.n.push(...up(p[0], p[2])); sk.c.push(1, 1, 1); sk.s.push(1, 0); const [a, b] = [[i,k],[i,k+1],[i+1,k+1],[i+1,k]][m]; sk.t.push(a/4, 1-b/4); }); sk.i.push(o, o+1, o+2, o, o+2, o+3); }
    const t = tex(image); t.wrapS = t.wrapT = T.ClampToEdgeWrapping; const m = sk.mesh(new T.MeshStandardMaterial({ map: t, transparent: true, roughness: rough, metalness: metal, depthWrite: false })); m.castShadow = false; m.renderOrder = 1; root.add(m); };
  decal(def.drains.map(d => [...d, .42]), cap, wet ? .25 : .5, .35); decal(def.holes.map(h => [h[0], h[1], h[2]*1.25]), pit, wet ? .12 : .95, 0);
  { const k = new Parts; for (const h of def.holes) for (let i = 0; i < 13; i++) { const a = rnd()*6.3, r = h[2]*(1.05+rnd()*.35), x = h[0]+Math.cos(a)*r, z = h[1]+Math.sin(a)*r, w = .05+rnd()*.055; k.box(x, city.smooth(x, z)+w*.3, z, w, w*.8, w, snow ? '#b9bcbd' : pick(['#5c5a58','#6d675e','#4b4744']), rnd()*3); } const m = new T.Mesh(k.geo(), new T.MeshStandardMaterial({ vertexColors: true, roughness: .9 })); m.castShadow = m.receiveShadow = true; root.add(m); }
  const pm = paint.mesh(new T.MeshStandardMaterial({ vertexColors: true, roughness: wet ? .35 : .85, side: T.DoubleSide })); pm.castShadow = false; root.add(pm);

  // ---------- houses
  const wall = new Skin, roof = new Skin, trim = new Skin, glow = new Skin, pane = new Skin, green = new Leaves(rnd, snow);
  const PLASTER = ['#c99a5b','#c08348','#b5735a','#c4a679','#d8c8a2','#b98468','#d2b574','#b59c78','#a8937a','#cdb08c'], SHUTTER = ['#5b3d2b','#6d4a33','#4a3427','#75553c','#4c5a4a'], STONE = '#cfc2a6';
  function house(e, s0, s1, own = []) {
    const w = s1-s0, mid = (s0+s1)/2, gp = s => [e.a[0]+e.u[0]*s, e.a[1]+e.u[1]*s], gy = s => { const [x, z] = gp(s); return city.ground(x+e.n[0]*.3, z+e.n[1]*.3); };
    const y0 = gy(mid), H = 7.6+rnd()*5.6; for (const sk of [wall, trim, pane]) { sk.foot = y0; sk.top = H; } const left = Math.sign(e.u[0]*e.n[1]-e.u[1]*e.n[0]) < 0; // keep faces turned outward
    const at = (s, v, o) => { const [x, z] = gp(s); return [x+e.n[0]*o, y0+v, z+e.n[1]*o]; };
    const N = [e.n[0], 0, e.n[1]], U = [e.u[0], 0, e.u[1]], neg = a => a.map(k => -k);
    const face = (sk, a, b, c, d, n, k, uv) => left ? sk.quad(b, a, d, c, n, k, uv && [uv[2], uv[1], uv[0], uv[3]]) : sk.quad(a, b, c, d, n, k, uv);
    const front = (sk, a, b, v0, v1, o, k) => face(sk, at(a, v0, o), at(b, v0, o), at(b, v1, o), at(a, v1, o), N, k, [(a+e.a[0])/6+hu, v0/6+hv, (b+e.a[0])/6+hu, v1/6+hv]);
    const box = (a, b, v0, v1, o0, o1, k, sk = trim) => { front(sk, a, b, v0, v1, o1, k); face(sk, at(a, v1, o1), at(b, v1, o1), at(b, v1, o0), at(a, v1, o0), [0,1,0], k); face(sk, at(a, v0, o0), at(b, v0, o0), at(b, v0, o1), at(a, v0, o1), [0,-1,0], k); face(sk, at(b, v0, o1), at(b, v0, o0), at(b, v1, o0), at(b, v1, o1), U, k); face(sk, at(a, v0, o0), at(a, v0, o1), at(a, v1, o1), at(a, v1, o0), neg(U), k); };
    for (const o of own) { const y = Math.max(gy(o.a), gy(o.b))+.05; Object.assign(o, { low: y-y0, high: y-y0+Shops.HIGH }); const [x, z] = gp(o.s); shops.push({ kind: o.kind, w: o.w, p: [x, y, z], n: e.n }); lit.push({ p: [x+e.n[0]*1.1, y+1.9, z+e.n[1]*1.1], wall: at(o.s, 2, .02), n: N, shop: true }); }
    const shade = col(pick(PLASTER), .05), dim = shade.clone().multiplyScalar(.8), stone = col(STONE, .08), D = 5, shut = made('boards', col(pick(SHUTTER), .05)), hu = Math.abs(e.a[0]*1.37+e.a[1]*.71+s0*.73)%5, hv = Math.abs(e.a[1]*.93+s0*.41)%5;
    for (const [v0, v1] of [[-2, 0], [0, .5], [.5, 1.5], [1.5, H-1.7], [H-1.7, H-.7], [H-.7, H]]) { // with an opening for each shop
      let from = s0; for (const o of own) { front(wall, from, o.a, v0, v1, 0, shade); if (v0 < o.low) front(wall, o.a, o.b, v0, Math.min(v1, o.low), 0, shade); if (v1 > o.high) front(wall, o.a, o.b, Math.max(v0, o.high), v1, 0, shade); from = o.b; } front(wall, from, s1, v0, v1, 0, shade); } // rows, so the shade can change with height
    /* sides, only above the ground floor: lower down they would cut through shops around the corner */ face(wall, at(s1, 3.4, 0), at(s1, 3.4, -D), at(s1, H, -D), at(s1, H, 0), U, shade); face(wall, at(s0, 3.4, -D), at(s0, 3.4, 0), at(s0, H, 0), at(s0, H, -D), neg(U), shade);
    { const top = .45+rnd()*.6, k = rnd() < .4 ? stone : dim; let from = s0+.02; for (const o of own) { box(from, o.a, -2, top, 0, .03, k, wall); from = o.b; } box(from, s1-.02, -2, top, 0, .03, k, wall); }
    // roof: overhanging eave, then rising tiles
    const rise = 1.5, rc = new T.Color().setScalar(.8+rnd()*.3), ov = .42;
    { const a = at(s0-.03, H-.05, ov), b = at(s1+.03, H-.05, ov), c = at(s1+.03, H+rise, -D), d = at(s0-.03, H+rise, -D), n = new T.Vector3(e.n[0]*.27, .96, e.n[1]*.27).toArray(); face(roof, a, b, c, d, n, rc, [s0/3.6, 0, s1/3.6, 1.5]); face(trim, at(s0-.03, H-.07, 0), at(s1+.03, H-.07, 0), b.map((v, i) => i === 1 ? v-.02 : v), a.map((v, i) => i === 1 ? v-.02 : v), [0,-1,0], dim);
      box(s0-.03, s1+.03, H-.16, H-.04, ov-.05, ov, col('#8a5a42')); face(wall, at(s0, H, 0), at(s1, H, 0), at(s1, H+rise, -D), at(s0, H+rise, -D), N, shade); }
    if (rnd() < .5) box(mid+.6, mid+1.2, H+.4, H+2.1, -3, -2.4, dim);
    box(s0, s1, H-.42, H-.26, 0, .1, stone);
    // windows
    const cols = Math.max(1, Math.floor(w/2.35)), step = w/cols, win = (c, v, ww, hh, floor) => {
      const isLit = rnd() < (dark ? .42 : .12); front(isLit ? glow : pane, c-ww/2, c+ww/2, v, v+hh, .012, isLit ? col('#ffc06a', .15) : new T.Color('#27333a'));
      box(c-ww/2-.09, c+ww/2+.09, v-.12, v-.03, 0, .13, stone); box(c-ww/2-.08, c+ww/2+.08, v+hh, v+hh+.1, 0, .05, stone); box(c-.02, c+.02, v, v+hh, .01, .035, stone); 
      if (!floor) { for (let i = -2; i < 3; i++) box(c+i*ww/5-.012, c+i*ww/5+.012, v, v+hh, .05, .075, new T.Color('#2b2724')); return; }
      const closed = !isLit && rnd() < .3; for (const q of [-1, 1]) { const m = closed ? c+q*ww/4 : c+q*(ww/2+ww/4+.02), h = ww/4-.01; box(m-h, m+h, v, v+hh, .02, closed ? .05 : .075, shut); for (let i = 1; i < 6; i++) box(m-h+.04, m+h-.04, v+hh*i/6-.015, v+hh*i/6+.015, .05, closed ? .06 : .085, darker(shut, .72)); }
      if (rnd() < .28) { box(c-ww/2, c+ww/2, v-.03, v+.13, .02, .22, col('#a5583c')); for (let i = 0; i < 5; i++) { const p = at(c-ww/2+ww*(i+.5)/5, v+.2, .15); green.add(p[0], p[1], p[2], .15, '#5f8a50', 'broad', 3); if (rnd() < .75) green.add(p[0]+N[0]*.04, p[1]+.05, p[2]+N[2]*.04, .1, pick(['#d0404a','#e07a80','#efe6df']), 'bloom', 2); } }
    };
    for (let f = 0; 3.45+f*2.95+1.9 < H; f++) for (let i = 0; i < cols; i++) win(s0+step*(i+.5), 3.45+f*2.95, .92, 1.5, true);
    // ground floor: arched doors, shops, barred windows
    for (let i = 0; i < cols; i++) {
      const c = s0+step*(i+.5), g = gy(c)-y0, r = rnd(); if (own.some(o => c+.98 > o.a && c-.98 < o.b)) continue;
      if (i === 0 || r < .28) { const dw = .56, dh = 1.75, k = made('boards', col(pick(['#4a3222','#3d4a3a','#5a3a28','#2f3b44']), .04)); box(c-dw-.14, c-dw, g-.3, g+dh, 0, .07, stone); box(c+dw, c+dw+.14, g-.3, g+dh, 0, .07, stone); front(trim, c-dw, c+dw, g-.3, g+dh, .04, k); box(c-.01, c+.01, g, g+dh, .04, .05, darker(k, .5));
        for (let q = 0; q < 8; q++) { const a0 = Math.PI*q/8, a1 = Math.PI*(q+1)/8, P = (a, R, o) => at(c+Math.cos(a)*R, g+dh+Math.sin(a)*R, o); face(trim, P(a1, 0, .04), P(a0, 0, .04), P(a0, dw, .04), P(a1, dw, .04), N, k); face(trim, P(a1, dw, .07), P(a0, dw, .07), P(a0, dw+.14, .07), P(a1, dw+.14, .07), N, stone); }
        box(c-dw-.1, c+dw+.1, g-.4, g+.07, 0, .2, stone);
      } else if (r < .5 && w > 5) { front(trim, c-.85, c+.85, g, g+2.35, .04, made('metal', col('#5d5a50', .08))); for (let q = 1; q < 9; q++) box(c-.85, c+.85, g+q*.26-.012, g+q*.26+.012, .04, .055, made('metal', col('#47443c'))); const aw = made('cloth', col(pick(['#8d3b30','#c9b88e','#3f5a48']))); face(trim, at(c-1, g+2.5, .02), at(c+1, g+2.5, .02), at(c+1, g+2.28, .62), at(c-1, g+2.28, .62), [N[0]*.4,.9,N[2]*.4], aw); face(trim, at(c-1, g+2.28, .62), at(c+1, g+2.28, .62), at(c+1, g+2.48, .02), at(c-1, g+2.48, .02), [0,-1,0], aw); front(trim, c-1, c+1, g+2.12, g+2.28, .62, aw); }
      else win(c, g+1.25, .7, .85, 0);
    }
    if (rnd() < .6) { box(s1-.2, s1-.11, -1, H-.1, .01, .1, made('metal', col('#7d6a54'))); }
    // a cable along the wall, a meter box, torn posters
    if (rnd() < .6) box(s0, s1, 3.3, 3.315, .0, .025, new T.Color('#3a352e'));
    if (!own.length && rnd() < .4) { const c = s0+w*(cols > 1 ? .5 : .85), g = gy(c)-y0; if (cols%2 === 0) for (let i = 0; i < 2; i++) box(c-.2+i*.02, c+.2+i*.02, g+1.25-i*.05, g+1.82-i*.09, .004+i*.004, .012+i*.004, col(pick(['#c9b27c','#a8584a','#6f8a8c','#d8cba4','#8a9468']), .06)); }
    if (rnd() < .34 && !own.length) { const bloom = rnd() < .3; const out = new T.Vector3(...N); for (let i = 0; i < 74; i++) { const v = rnd()**1.4*(H*.75), p = at(s0+.3+rnd()*(.6+v*.16), v+.2, .05+rnd()*.12), flower = bloom && v > H*.25 && rnd() < .55; green.add(p[0], p[1], p[2], .2+rnd()*.17, flower ? pick(['#cf5a98','#dd78ac']) : pick(['#5f8a4c','#6d9a56','#527a42','#7d9f58']), flower ? 'bloom' : 'ivy', 3, out); } }
    return { at, y0, box, N, H };
  }
  let sinceLamp = 9;
  for (const e of city.walls) {
    if (e.a[1] > 41 && e.b[1] > 41 && e.len > 50) continue;
    let s = .05; const end = e.len-.05, own = (def.shops||[]).map(q => ({ ...q, s: (q.x-e.a[0])*e.u[0]+(q.z-e.a[1])*e.u[1], off: Math.abs((q.x-e.a[0])*e.n[0]+(q.z-e.a[1])*e.n[1]) })).filter(q => q.off < .5 && q.s > q.w/2 && q.s < e.len-q.w/2).map(q => ({ ...q, a: q.s-q.w/2, b: q.s+q.w/2 })).sort((a, b) => a.s-b.s);
    while (end-s > .4) { let w = 4.6+rnd()*3.4; for (const o of own) if (o.a-.35 < s+w && o.b+.35 > s+w) w = o.b+.4-s; if (end-s-w < 3.6) w = end-s; const h = house(e, s, s+w, own.filter(o => o.s > s && o.s < s+w)); sinceLamp += w;
      if (sinceLamp > 13 && w > 3) { sinceLamp = 0; const c = s+w*.5+1.17*(w > 4.7 ? 0 : 1), v = 3.05, k = new T.Color('#25231f'); h.box(c-.02, c+.02, v+.35, v+.39, 0, .62, k); h.box(c-.12, c+.12, v+.26, v+.35, .48, .72, k); h.box(c-.09, c+.09, v, v+.26, .51, .69, new T.Color('#ffcf85'), glow); const p = h.at(c, v+.1, .62); lit.push({ p, wall: h.at(c, v, .02), n: h.N }); }
      s += w; }
  }
  if (shops.length) root.add(Shops.build(shops, dark, city.random));
  const std = o => new T.MeshStandardMaterial({ vertexColors: true, roughness: .92, ...o });
  root.add(wall.mesh(surface('plaster', 'wall', { roughness: .93 }, 1.5)), roof.mesh(surface('roof', 'ground', { color: new T.Color(.86, .8, .74), roughness: .85, side: T.DoubleSide }, 1)), trim.mesh(Surface.shade(std({ roughness: .8 }), 'plain', { skin: true, snow, wet })));
  root.add(pane.mesh(Surface.shade(std({ roughness: .12, metalness: .3 }), 'car', { skin: true }), false));
  const gm = glow.mesh(new T.MeshBasicMaterial({ vertexColors: true, color: dark ? '#ffffff' : '#9a8a78' }), false); root.add(gm);

  // ---------- loose things: scooters, pots, tables. They can be knocked over.
  const stuff = Surface.shade(new T.MeshStandardMaterial({ vertexColors: true, roughness: .7 }), 'plain');
  const make = {
    scooter,
    pot(k, p, leaves) { k.of('stone').add(new T.CylinderGeometry(.24, .17, .42, 14), '#b0623f', new T.Matrix4().setPosition(0, .21, 0)).add(new T.CylinderGeometry(.255, .25, .06, 14), '#b86a46', new T.Matrix4().setPosition(0, .4, 0)).of(); const flower = rnd() < .4; for (let i = 0; i < 15; i++) leaves.add((rnd()-.5)*.36, .52+rnd()*.5, (rnd()-.5)*.36, .15+rnd()*.09, pick(['#5f8f4e','#6f9d58','#507d44']), 'broad', 3); if (flower) for (let i = 0; i < 7; i++) leaves.add((rnd()-.5)*.44, .7+rnd()*.42, (rnd()-.5)*.44, .08, '#d8505a', 'bloom', 2); },
    table(k, p) { Shops.table(k, 0, 0, p.cloth||null, .74); if (p.cloth) Shops.laid(k, 0, 0); else k.disc(-.12, .765, .05, .055, .012, '#f2ede0', 'y', 10).disc(-.12, .79, .05, .032, .05, '#f2ede0', 'y', 8).disc(.16, .79, -.1, .03, .1, '#c9863a', 'y', 8);
      k.disc(0, 1.35, 0, .024, 2.5, '#8a6a48', 'y', 8).of('cloth'); const c = snow ? '#eef0ee' : '#e9dcbb', R = 1.18, y = 2.2, top = 2.62; for (let i = 0; i < 4; i++) { const a = i*Math.PI/2, q = [[-R, -R], [R, -R]].map(([x, z]) => [x*Math.cos(a)-z*Math.sin(a), y, x*Math.sin(a)+z*Math.cos(a)]), g = new T.BufferGeometry, [A, B] = q, dn = v => [v[0], v[1]-.13, v[2]], tri = [[0, top, 0], B, A, A, B, dn(B), A, dn(B), dn(A)]; g.setAttribute('position', new T.Float32BufferAttribute([...tri, ...tri.map((_, n) => tri[n-n%3+[0, 2, 1][n%3]].map((v, m) => m === 1 ? v-.012 : v))].flat(), 3)); g.computeVertexNormals(); k.add(g, c); k.add(new T.BoxGeometry(.018, .018, R*1.38), '#8a6a48', new T.Matrix4().makeRotationFromEuler(new T.Euler(Math.atan2(top-y, R*1.414), a+Math.PI/4, 0, 'YXZ')).setPosition(Math.sin(a+Math.PI/4)*R*.7, (top+y)/2-.05, Math.cos(a+Math.PI/4)*R*.7)); } k.of(); k.disc(0, 2.66, 0, .035, .09, '#8a6a48', 'y', 8); },
    chair(k) { Shops.chair(k, 0, 0, 0, '#84592f'); },
    crate(k, p) { k.box(0, .1, 0, .58, .03, .42, '#8a6a42'); for (const s of [-1, 1]) for (const y of [.12, .24]) k.box(0, y, s*.2, .6, .09, .02, '#a8834f').box(s*.29, y, 0, .02, .09, .42, '#a8834f'); for (let i = 0; i < 12; i++) { const x = (i%4-1.5)*.13, z = (Math.floor(i/4)-1)*.12; if (p.bottles) Shops.bottle(k, x, .12, z, i%3 ? p.fill : '#3a4f2c', .3); else if (p.plant) { Shops.ball(k, x, .3+rnd()*.12, z, .07, '#55753f'); Shops.ball(k, x+.02, .42+rnd()*.12, z, .05, p.fill); } else Shops.ball(k, x, .29+rnd()*.03, z, .065, p.fill, 1, 1, 1, 1); } },
    board(k) { for (const s of [-1, 1]) { k.add(new T.BoxGeometry(.52, .86, .025), '#6b4a2e', Shops.M(0, .43, s*.13, -s*.28)); k.add(new T.BoxGeometry(.44, .7, .03), '#262a28', Shops.M(0, .46, s*.132, -s*.28)); for (let i = 0; i < 5; i++) k.add(new T.BoxGeometry(.2+(i*7%3)*.06, .018, .034), '#cfcab8', Shops.M(-.03, .68-i*.1, s*(.066+i*.03), -s*.28)); } },
    bicycle(k, p) { for (const z of [-.54, .54]) { k.add(new T.TorusGeometry(.32, .017, 6, 24), '#201e1c', new T.Matrix4().makeRotationY(Math.PI/2).setPosition(0, .34, z)); for (let i = 0; i < 6; i++) k.add(new T.BoxGeometry(.005, .62, .005), '#a8a8a2', Shops.M(0, .34, z, i*Math.PI/6)); k.disc(0, .34, z, .03, .08, '#8f8f88', 'x', 8); } const bar = (y0, z0, y1, z1) => k.add(new T.CylinderGeometry(.016, .016, Math.hypot(y1-y0, z1-z0), 6), p.paint, Shops.M(0, (y0+y1)/2, (z0+z1)/2, Math.atan2(z1-z0, y1-y0))); bar(.34, -.54, .9, -.38); bar(.86, -.4, .32, .06); bar(.82, -.38, .82, .22); bar(.32, .06, .92, .26); bar(.34, .54, .32, .06); bar(.34, .54, .82, .22); k.box(0, .96, .27, .15, .06, .25, '#4a2c1c').box(0, .98, -.38, .5, .025, .025, '#a8a8a2').box(.24, .98, -.32, .03, .03, .12, '#2a211c').box(-.24, .98, -.32, .03, .03, .12, '#2a211c').disc(.04, .32, .06, .09, .02, '#77766f', 'x', 12); },
    bench(k) { for (let i = 0; i < 3; i++) k.box(0, .45, -.14+i*.13, 1.5, .035, .11, '#7d5a36').box(0, .62+i*.13, .2+i*.02, 1.5, .1, .03, '#7d5a36'); for (const x of [-.6, .6]) k.box(x, .22, -.12, .05, .44, .05, '#2f302c').box(x, .45, .2, .05, .9, .05, '#2f302c'); },
    bin(k) { k.add(new T.CylinderGeometry(.2, .16, .66, 12), '#77807a', Shops.M(0, .35, 0)); k.disc(0, .69, 0, .215, .04, '#8d958e', 'y', 12).disc(0, .74, 0, .03, .06, '#5d645f', 'y', 6); },
    basin(k) { k.disc(0, .5, 0, .17, 1, '#4a5049', 'y', 12).disc(0, 1.03, 0, .2, .06, '#4a5049', 'y', 12).add(new T.SphereGeometry(.16, 12, 6, 0, 6.3, 0, 1.6), '#4a5049', Shops.M(0, 1.05, 0)); k.add(new T.CylinderGeometry(.018, .018, .2, 6), '#8d8264', Shops.M(0, .84, .24, 1.2)); k.disc(0, .02, .3, .24, .06, '#a0957f', 'y', 14).disc(0, .055, .3, .15, .01, '#4b5a5c', 'y', 12); },
    cat(k, p) { const c = p.paint||'#4a4640', b = (x, y, z, r, sx, sy, sz) => Shops.ball(k, x, y, z, r, c, sx, sy, sz, 2); b(0, .1, .02, .12, .9, .8, 1.6); b(0, .16, -.2, .068, 1, 1, 1); for (const s of [-1, 1]) { k.add(new T.ConeGeometry(.022, .05, 4), c, Shops.M(s*.035, .235, -.2)); b(s*.05, .035, -.15, .03, 1, .8, 2.4); } b(.1, .035, .17, .022, 1.2, 1, 5); },
    fountain(k) { k.of('stone').disc(0, .22, 0, 1.25, .5, '#b9ac93', 'y', 28).disc(0, .485, 0, 1.08, .02, '#4f7077', 'y', 28).disc(0, .8, 0, .2, 1, '#c4b79d', 'y').disc(0, 1.3, 0, .52, .12, '#c4b79d', 'y', 22).disc(0, 1.37, 0, .44, .02, '#5d8088', 'y', 22).disc(0, 1.55, 0, .1, .4, '#c4b79d', 'y'); },
    bollard(k) { k.of('stone').disc(0, .4, 0, .13, .8, '#b7ab93', 'y', 12).add(new T.SphereGeometry(.14, 12, 8), '#b7ab93', new T.Matrix4().setPosition(0, .82, 0)); },
    tree(k, p, leaves) { k.of('bark').add(new T.CylinderGeometry(.13, .2, 4.6, 12), '#8a705a', new T.Matrix4().setPosition(0, 2.2, 0)); for (let i = 0; i < 6; i++) { const a = i*1.05; k.add(new T.CylinderGeometry(.03, .07, 1.7, 7), '#8a705a', Shops.M(Math.cos(a)*.5, 4.75, Math.sin(a)*.5, Math.sin(a)*.9, 0, -Math.cos(a)*.9)); } k.of(); for (let i = 0; i < 95; i++) { const a = rnd()*6.3, r = Math.sqrt(rnd())*2.6; leaves.add(Math.cos(a)*r, 4.95+rnd()*.95-r*.12, Math.sin(a)*r, .5+rnd()*.3, pick(['#5a7d46','#6a8d50','#4d6e3d']), 'tree', 4); } }
  };
  for (const p of def.props) {
    if (p.type === 'line') { // washing across the alley
      const y = city.smooth(p.a[0], p.a[1])+5.4, L = Math.hypot(p.b[0]-p.a[0], p.b[1]-p.a[1]), g = new T.Group; g.position.set(p.a[0], y, p.a[1]); g.rotation.y = -Math.atan2(p.b[1]-p.a[1], p.b[0]-p.a[0]);
      const k = new Parts; k.box(L/2, 0, 0, L, .015, .015, '#d8d2c4'); g.add(new T.Mesh(k.geo(), stuff));
      if (!wet && !snow) for (let s = .5; s < L-.6;) { const w = .4+rnd()*.5, h = .5+rnd()*.6, q = new Parts; q.box(0, -h/2, 0, w, h, .012, pick(['#f1ece0','#e9e4d8','#c96f5c','#8ba6b5','#e2c88f','#f5f1e8'])); const m = new T.Mesh(q.geo(), stuff); m.position.x = s+w/2; m.castShadow = true; g.add(m); const o = rnd()*6; anim.push(t => m.rotation.x = Math.sin(t*1.3+o+s)*.13); s += w+.1; }
      root.add(g); continue;
    }
    if (!make[p.type]) continue; const k = new Parts, leaves = new Leaves(rnd, snow); make[p.type](k, p, leaves); const m = new T.Mesh(k.geo(), stuff); { const l = leaves.mesh(); if (l) m.add(l); } if (p.type === 'bicycle') m.geometry.rotateZ(.11); m.position.set(p.x, city.ground(p.x, p.z), p.z); m.rotation.y = -(p.heading||0); m.castShadow = m.receiveShadow = true; root.add(m); props.push({ p, m, o: city.obstacles.find(o => o.prop === p) });
  }
  root.add(green.mesh());

  // ---------- traffic lights
  const lamps = { red: [], amber: [], green: [] };
  for (const s of def.signals) { const g = new T.Group, k = new Parts, y = city.ground(s.x, s.z); if (s.hang) k.box(0, 3.24, 0, 11, .02, .02, '#2a2826'); else k.disc(0, 1.3, 0, .055, 2.6, '#6a675f', 'y', 10); k.box(0, 2.75, 0, .3, .88, .24, '#33403a'); g.add(new T.Mesh(k.geo(), stuff)); ['red', 'amber', 'green'].forEach((n, i) => { const m = new T.Mesh(new T.CircleGeometry(.105, 18), new T.MeshBasicMaterial({ color: '#111' })); m.position.set(0, 3.03-i*.28, .125); g.add(m); lamps[n].push(m); }); g.position.set(s.x, y+(s.hang ? s.hang-2.75 : 0), s.z); g.rotation.y = s.hang ? 0 : -.12; root.add(g); }
  const COL = { red: ['#ff3b28', '#3a100c'], amber: ['#ffb52e', '#3a2a0c'], green: ['#3dffa0', '#0c3320'] };
  const signal = on => { for (const n in lamps) for (const m of lamps[n]) m.material.color.set(COL[n][on === n ? 0 : 1]); };

  // ---------- the parking bay
  const sketch = new Skin, B = def.bay, line = (u, f, w, l, a) => { const c = Math.cos(B.heading), s = Math.sin(B.heading), x = B.x+u*c+f*s, z = B.z+u*s-f*c, n = up(x, z), A = B.heading+a, C = Math.cos(A), S = Math.sin(A), q = [[-w/2,-l/2],[w/2,-l/2],[w/2,l/2],[-w/2,l/2]].map(([i, j]) => { const X = x+i*C+j*S, Z = z+i*S-j*C; return [X, city.smooth(X, Z)+.035, Z]; }); sketch.quad(...q, n, white); };
  for (let f = -B.length/2+.35; f < B.length/2; f += .78) for (const u of [-B.width/2, B.width/2]) line(u, f, .09, .5, 0);
  for (let u = -B.width/2+.2; u < B.width/2; u += .6) for (const f of [-B.length/2, B.length/2]) line(u, f, .09, .4, Math.PI/2);
  const bayMat = new T.MeshBasicMaterial({ color: '#ffe08a', transparent: true, side: T.DoubleSide }), bay = sketch.mesh(bayMat, false); root.add(bay);
  const fill = new Skin; { const c = Math.cos(B.heading), s = Math.sin(B.heading); for (let i = 0; i < 6; i++) { const q = [[-1,i],[1,i],[1,i+1],[-1,i+1]].map(([u, k]) => { const U = u*B.width/2, f = -B.length/2+B.length*k/6, X = B.x+U*c+f*s, Z = B.z+U*s-f*c; return [X, city.smooth(X, Z)+.03, Z]; }); fill.quad(...q, [0,1,0], white); } }
  const fillMat = new T.MeshBasicMaterial({ color: '#ffd76a', transparent: true, opacity: .15, side: T.DoubleSide, depthWrite: false }); root.add(fill.mesh(fillMat, false));

  // ---------- light and sky
  const grey = { clear: 0, fog: .75, rain: .8, snow: .6 }[wkey], haze = dark ? '#1a2032' : { fog: '#c9c6bf', rain: '#8d959c', snow: '#d5dae0', clear: time.low }[wkey];
  const top = new T.Color(time.sky).lerp(new T.Color(dark ? '#141a2a' : haze), grey), low = new T.Color(time.low).lerp(new T.Color(haze), grey ? 1 : 0), sunDir = new T.Vector3(...time.sun).normalize();
  const dome = new T.Mesh(new T.SphereGeometry(400, 24, 16), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: top }, low: { value: low }, sun: { value: sunDir }, tint: { value: new T.Color(time.light) }, clear: { value: (1-grey)*(dark ? .25 : 1) }, stars: { value: dark ? 1-grey : 0 } },
    vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform vec3 top,low,sun,tint;uniform float clear,stars;float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(low,top,pow(y,.55));float s=max(dot(v,sun),0.);c+=tint*(pow(s,8.)*.28+pow(s,900.)*2.)*clear;vec2 q=v.xz/(y+.12)*1.3;float k=n(q)*.55+n(q*2.3)*.3+n(q*5.)*.15;c=mix(c,mix(low,tint,.5)*1.08,smoothstep(.52,.85,k)*.6*clear*smoothstep(.02,.25,y));c+=step(.9985,h(floor(v.xz/(y+.3)*160.)))*stars*.7;gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
    }` })); dome.renderOrder = -1; root.add(dome);
  const hemi = new T.HemisphereLight(top.clone().lerp(new T.Color('#fff'), dark ? .05 : .45), new T.Color(time.ground), time.ambient*(dark ? 1.7 : 1.7)); root.add(hemi);
  Surface.uniforms.uBounce.value.set(dark ? '#7d7a80' : '#bdb3a4').lerp(new T.Color(grey ? '#a8a196' : '#cba67a'), dark ? .1 : .6); // light the walls hand on
  const sun = new T.DirectionalLight(time.light, time.power*(1-grey*.9)); sun.castShadow = true; sun.shadow.mapSize.setScalar(Surface.quality.shadow); Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 160 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .04; root.add(sun, sun.target);
  const spots = [];
  if (dark) {
    const g = canvas(128, (c, n) => { const q = c.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, '#ffffffff'); q.addColorStop(.35, '#ffffff66'); q.addColorStop(1, '#ffffff00'); c.fillStyle = q; c.fillRect(0, 0, n, n); }), gt = tex(g), add = { map: gt, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: true };
    for (const l of lit) if (!l.shop) { const h = new T.Sprite(new T.SpriteMaterial({ ...add, color: '#ffb45a', opacity: .75 })); h.position.set(...l.p); h.scale.setScalar(1.7); root.add(h); }
    for (let i = 0; i < 4; i++) { const p = new T.PointLight('#ffb866', 26, 17, 1.7); root.add(p); spots.push(p); }
  }

  // ---------- rain and snow around the camera
  let fallers = null; const R = 11;
  if (wet || snow) {
    const n = wet ? 1100 : 1300, pos = new Float32Array(n*(wet ? 6 : 3)), g = new T.BufferGeometry, seeds = Array.from({ length: n }, () => [rnd()*R*2, rnd()*12, rnd()*R*2, .7+rnd()*.6]); g.setAttribute('position', new T.BufferAttribute(pos, 3));
    const o = wet ? new T.LineSegments(g, new T.LineBasicMaterial({ color: dark ? '#8c9ab0' : '#dfe6ea', transparent: true, opacity: .38 })) : new T.Points(g, new T.PointsMaterial({ color: '#fff', size: .06, transparent: true, opacity: .9 })); o.frustumCulled = false; root.add(o);
    const wrap = (v, m) => ((v%m)+m)%m;
    fallers = (t, cam) => { for (let i = 0; i < n; i++) { const s = seeds[i], x = cam.x-R+wrap(s[0]-cam.x+(snow ? Math.sin(t*.9+i)*.4 : 0), R*2), y = cam.y-5+wrap(s[1]-t*(wet ? 15 : 1.5)*s[3]-cam.y, 12), z = cam.z-R+wrap(s[2]-cam.z, R*2); if (wet) pos.set([x, y, z, x+.02, y+.42, z], i*6); else pos.set([x, y, z], i*3); } g.attributes.position.needsUpdate = true; };
  }
  signal('red');
  return { root, signal, dome, sun, haze: new T.Color(haze).lerp(low, wkey === 'clear' ? 1 : .1), density: weather.fog, dark, bayMat, fillMat,
    update(t, dt, focus, cam) {
      for (const f of anim) f(t); dome.position.copy(cam);
      sun.target.position.copy(focus); sun.position.copy(focus).addScaledVector(sunDir, 80); fallers?.(t, cam);
      if (spots.length) { const near = lit.map(l => [Math.hypot(l.p[0]-focus.x, l.p[2]-focus.z), l]).sort((a, b) => a[0]-b[0]); spots.forEach((s, i) => { const l = near[i][1]; s.position.set(...l.p); s.position.x += l.n[0]*.25; s.position.z += l.n[2]*.25; s.intensity = 26*Math.min(1, Math.max(0, (34-near[i][0])/10)); }); }
      for (const q of props) if (q.o?.pose) { q.m.position.set(...q.o.pose.p); q.m.quaternion.set(...q.o.pose.q); } else if (q.o?.gone && !city.loose) { const k = q.o.gone; k.t += dt; const e = Math.exp(-k.t*3.2); q.m.position.x += k.vx*e*dt*.8; q.m.position.z += k.vz*e*dt*.8; if (!city.inside(q.m.position.x, q.m.position.z)) q.m.position.y = city.smooth(q.m.position.x, q.m.position.z)+.18*Math.min(1, k.t*4); else { q.m.position.x -= k.vx*e*dt*.8; q.m.position.z -= k.vz*e*dt*.8; } const a = Math.min(1.5, k.t*5), v = Math.hypot(k.vx, k.vz)||1; q.m.setRotationFromAxisAngle(new T.Vector3(k.vz/v, 0, -k.vx/v), a); }
    },
    dispose() { const shared = new Set(Object.values(Surface.maps)); root.traverse(o => { o.geometry?.dispose(); if (o.material) { if (!shared.has(o.material.map) && !o.userData.shared) o.material.map?.dispose(); o.material.dispose(); } }); sun.shadow.map?.dispose(); } };
}
window.World = { build, scooter };
})();
