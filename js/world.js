// Turns a city plan into a 3D street: ground, houses, lamps, washing lines, sky and weather.
(function () {
'use strict';
const T = THREE, Parts = CarModel.Parts;
const canvas = (n, draw) => { const c = document.createElement('canvas'); c.width = c.height = n; draw(c.getContext('2d'), n); return c; };
const tex = (c, color = true) => { const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; if (color) t.colorSpace = T.SRGBColorSpace; return t; };

function speckle(c, n, rnd, count, colors, max = 2) { for (let i = 0; i < count; i++) { c.fillStyle = colors[Math.floor(rnd()*colors.length)]; const r = .5+rnd()*max; c.fillRect(rnd()*n, rnd()*n, r, r); } }
// Small square black-grey stones laid on the diagonal.
function stones(rnd, snow) {
  const N = 12, S = 768, cell = S/N, list = [];
  for (let j = 0; j < N*2; j++) for (let i = 0; i < N; i++) list.push([(i+(j%2)/2)*cell, j/2*cell, rnd(), rnd()]);
  const each = (c, f) => { for (const [x, y, a, b] of list) for (const dx of [0, S]) for (const dy of [0, S]) { const X = x+(dx && x < cell ? S : 0), Y = y+(dy && y < cell ? S : 0); if ((dx && X === x) || (dy && Y === y)) continue; c.save(); c.translate(X+(a-.5)*4, Y+(b-.5)*4); c.rotate(Math.PI/4+(a-.5)*.14); f(c, a, b, cell*.665); c.restore(); } };
  const color = canvas(S, c => {
    c.fillStyle = snow ? '#c9ced4' : '#5d554a'; c.fillRect(0, 0, S, S); speckle(c, S, rnd, 5000, snow ? ['#dfe4e8','#b9bfc6'] : ['#6f6656','#4a443b','#7a705f']);
    each(c, (c, a, b, w) => { const l = 34+a*13, h = b < .25 ? 28 : 215; c.fillStyle = `hsl(${h} ${b < .25 ? 8 : 5}% ${snow ? 62+a*14 : l}%)`; c.beginPath(); c.roundRect(-w/2, -w/2, w, w, w*.2); c.fill(); c.fillStyle = '#ffffff12'; c.beginPath(); c.roundRect(-w*.36, -w*.36, w*.6, w*.6, w*.2); c.fill(); });
    if (snow) for (let i = 0; i < 26; i++) { const x = rnd()*S, y = rnd()*S, r = 40+rnd()*110, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, '#f4f7fad0'); g.addColorStop(1, '#f4f7fa00'); c.fillStyle = g; c.fillRect(0, 0, S, S); }
  });
  const bump = canvas(S, c => { c.fillStyle = '#000'; c.fillRect(0, 0, S, S); each(c, (c, a, b, w) => { const g = c.createRadialGradient(0, 0, 0, 0, 0, w*.62); const t = 190+a*65|0; g.addColorStop(0, `rgb(${t},${t},${t})`); g.addColorStop(.7, `rgb(${t*.85|0},${t*.85|0},${t*.85|0})`); g.addColorStop(1, '#333'); c.fillStyle = g; c.beginPath(); c.roundRect(-w/2, -w/2, w, w, w*.22); c.fill(); }); });
  return [color, bump];
}

class Skin { // quads with colour and texture coordinates
  constructor() { this.p = []; this.n = []; this.c = []; this.t = []; this.i = []; }
  quad(a, b, c, d, n, col, uv = [0,0,1,1]) { const o = this.p.length/3; for (const q of [a, b, c, d]) { this.p.push(...q); this.n.push(...n); this.c.push(col.r, col.g, col.b); } this.t.push(uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3]); this.i.push(o, o+1, o+2, o, o+2, o+3); }
  mesh(mat, shadow = true) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(this.t, 2)); g.setIndex(this.i); const m = new T.Mesh(g, mat); m.castShadow = m.receiveShadow = shadow; return m; }
}

function scooter(k, p) { k.disc(0, .2, -.6, .2, .09, '#18181a', 'x').disc(0, .2, .55, .2, .1, '#18181a', 'x').box(0, .3, 0, .3, .06, .75, p.paint).box(0, .6, -.42, .42, .62, .05, p.paint).box(0, .48, .5, .4, .4, .62, p.paint).box(0, .74, .42, .27, .1, .62, '#3a2a20').box(0, .98, -.42, .6, .035, .035, '#b9bcc0').disc(0, .96, -.48, .08, .08, '#e8e2cc').box(0, .33, -.6, .16, .16, .34, p.paint); }

function build(city, weather, time, wkey) {
  const root = new T.Group, def = city.def, rnd = city.random(def.seed), snow = wkey === 'snow', wet = wkey === 'rain', dark = !!time.dark;
  const pick = a => a[Math.floor(rnd()*a.length)], col = (h, v = 0) => new T.Color(h).offsetHSL((rnd()-.5)*.012, 0, (rnd()-.5)*v);
  const lit = [], anim = [], props = [];

  // ---------- ground
  const [sc, sb] = stones(rnd, snow), TILE = 1.55;
  const ground = {
    cobble: new T.MeshStandardMaterial({ map: tex(sc), bumpMap: tex(sb, false), bumpScale: snow ? 1.2 : 2.6, roughness: wet ? .3 : .82, metalness: wet ? .12 : 0 }),
    asphalt: new T.MeshStandardMaterial({ map: tex(canvas(512, (c, n) => { c.fillStyle = snow ? '#c5cbd1' : '#5a5856'; c.fillRect(0, 0, n, n); speckle(c, n, rnd, 16000, snow ? ['#dfe5ea','#aab1b8','#eef2f5'] : ['#6c6a67','#494745','#77736e','#53504e']); c.strokeStyle = '#3f3d3b66'; c.lineWidth = 2; for (let i = 0; i < 4; i++) { c.beginPath(); let x = rnd()*n, y = rnd()*n; c.moveTo(x, y); for (let k = 0; k < 14; k++) c.lineTo(x += (rnd()-.4)*40, y += (rnd()-.5)*50); c.stroke(); } })), roughness: wet ? .34 : .92 }),
    gravel: new T.MeshStandardMaterial({ map: tex(canvas(512, (c, n) => { c.fillStyle = snow ? '#d3d5d6' : '#948468'; c.fillRect(0, 0, n, n); speckle(c, n, rnd, 9000, snow ? ['#eef0f2','#b5b3ae'] : ['#b0a084','#7a6b52','#c2b498','#685b47'], 7); })), roughness: 1 })
  };
  const [x0, z0, x1, z1] = def.bounds, G = {}; for (const k in ground) G[k] = new Skin;
  const white = new T.Color('#fff'), up = (x, z) => { const e = .5, a = (city.smooth(x+e, z)-city.smooth(x-e, z))/(2*e), b = (city.smooth(x, z+e)-city.smooth(x, z-e))/(2*e), l = Math.hypot(a, 1, b); return [-a/l, 1/l, -b/l]; };
  const patch = (skin, a, b, c, d, lift = 0) => { const at = ([x, z]) => [x, city.smooth(x, z)+lift, z], o = skin.p.length/3; for (const q of [a, b, c, d]) { skin.p.push(...at(q)); skin.n.push(...up(...q)); skin.c.push(1, 1, 1); skin.t.push(q[0]/TILE, q[1]/TILE); } skin.i.push(o, o+1, o+2, o, o+2, o+3); };
  for (let x = x0; x < x1; x++) for (let z = z0; z < z1; z++) {
    if ([[-1,-1],[2,-1],[2,2],[-1,2]].every(([i, j]) => city.inside(x+i, z+j))) continue;
    patch(G[z >= -15 ? 'asphalt' : 'cobble'], [x, z], [x, z+1], [x+1, z+1], [x+1, z]);
  }
  for (const s of def.surfaces) if (s.r) { const n = 26, ring = [0,.5,.8,1].map((f, k) => Array.from({ length: n }, (_, i) => { const a = i/n*Math.PI*2, w = f*(k === 3 ? .9+.18*city.noise(Math.cos(a)*3+9, Math.sin(a)*3+s.x) : 1); return [s.x+Math.cos(a)*s.r[0]*w, s.z+Math.sin(a)*s.r[1]*w]; })); for (let k = 0; k < 3; k++) for (let i = 0; i < n; i++) patch(G.gravel, ring[k][i], ring[k][(i+1)%n], ring[k+1][(i+1)%n], ring[k+1][i], .018); }
  for (const k in ground) { const m = G[k].mesh(ground[k]); m.castShadow = false; root.add(m); }

  // ---------- sidewalks: worn slabs with a stone kerb
  const slabs = tex(canvas(512, (c, n) => { c.fillStyle = snow ? '#b9bfc4' : '#6a6154'; c.fillRect(0, 0, n, n); for (let j = 0; j < 4; j++) for (let i = -1; i < 3; i++) { const l = snow ? 84+rnd()*9 : 56+rnd()*11; c.fillStyle = `hsl(38 ${snow ? 4 : 11}% ${l}%)`; c.fillRect(i*256+(j%2)*128+2, j*128+2, 252, 124); } speckle(c, n, rnd, 9000, ['#ffffff16','#00000018','#3a2f2016'], 3); }));
  const slab = new Skin, kerb = new Skin, kc = [col(snow ? '#e3e7ea' : '#b9ae98'), col(snow ? '#c4c9cd' : '#978c78')];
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
  for (const [s, m] of [[slab, { map: slabs, roughness: wet ? .35 : .88 }], [kerb, { roughness: wet ? .4 : .85 }]]) { const q = s.mesh(new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, ...m })); q.castShadow = false; root.add(q); }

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
  const decal = (list, image, rough, metal) => { const sk = new Skin; for (const [x, z, r] of list) for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) { const q = [[i,k],[i,k+1],[i+1,k+1],[i+1,k]].map(([a, b]) => { const X = x+(a/2-1)*r, Z = z+(b/2-1)*r; return [X, city.smooth(X, Z)+.03, Z]; }); const o = sk.p.length/3; q.forEach((p, m) => { sk.p.push(...p); sk.n.push(...up(p[0], p[2])); sk.c.push(1, 1, 1); const [a, b] = [[i,k],[i,k+1],[i+1,k+1],[i+1,k]][m]; sk.t.push(a/4, 1-b/4); }); sk.i.push(o, o+1, o+2, o, o+2, o+3); }
    const t = tex(image); t.wrapS = t.wrapT = T.ClampToEdgeWrapping; const m = sk.mesh(new T.MeshStandardMaterial({ map: t, transparent: true, roughness: rough, metalness: metal, depthWrite: false })); m.castShadow = false; m.renderOrder = 1; root.add(m); };
  decal(def.drains.map(d => [...d, .42]), cap, wet ? .25 : .5, .35); decal(def.holes.map(h => [h[0], h[1], h[2]*1.25]), pit, wet ? .12 : .95, 0);
  { const k = new Parts; for (const h of def.holes) for (let i = 0; i < 13; i++) { const a = rnd()*6.3, r = h[2]*(1.05+rnd()*.35), x = h[0]+Math.cos(a)*r, z = h[1]+Math.sin(a)*r, w = .05+rnd()*.055; k.box(x, city.smooth(x, z)+w*.3, z, w, w*.8, w, snow ? '#b9bcbd' : pick(['#5c5a58','#6d675e','#4b4744']), rnd()*3); } const m = new T.Mesh(k.geo(), new T.MeshStandardMaterial({ vertexColors: true, roughness: .9 })); m.castShadow = m.receiveShadow = true; root.add(m); }
  const pm = paint.mesh(new T.MeshStandardMaterial({ vertexColors: true, roughness: wet ? .35 : .85, side: T.DoubleSide })); pm.castShadow = false; root.add(pm);

  // ---------- houses
  const wall = new Skin, roof = new Skin, trim = new Skin, glow = new Skin, pane = new Skin, green = new Parts;
  const PLASTER = ['#c99a5b','#c08348','#b5735a','#c4a679','#d8c8a2','#b98468','#d2b574','#b59c78','#a8937a','#cdb08c'], SHUTTER = ['#5b3d2b','#6d4a33','#4a3427','#75553c','#4c5a4a'], STONE = '#cfc2a6';
  function house(e, s0, s1) {
    const w = s1-s0, mid = (s0+s1)/2, gp = s => [e.a[0]+e.u[0]*s, e.a[1]+e.u[1]*s], gy = s => { const [x, z] = gp(s); return city.ground(x+e.n[0]*.3, z+e.n[1]*.3); };
    const y0 = gy(mid), H = 7.6+rnd()*5.6, left = Math.sign(e.u[0]*e.n[1]-e.u[1]*e.n[0]) < 0; // keep faces turned outward
    const at = (s, v, o) => { const [x, z] = gp(s); return [x+e.n[0]*o, y0+v, z+e.n[1]*o]; };
    const N = [e.n[0], 0, e.n[1]], U = [e.u[0], 0, e.u[1]], neg = a => a.map(k => -k);
    const face = (sk, a, b, c, d, n, k, uv) => left ? sk.quad(b, a, d, c, n, k, uv && [uv[2], uv[1], uv[0], uv[3]]) : sk.quad(a, b, c, d, n, k, uv);
    const front = (sk, a, b, v0, v1, o, k) => face(sk, at(a, v0, o), at(b, v0, o), at(b, v1, o), at(a, v1, o), N, k, [(a+e.a[0])/6, v0/6, (b+e.a[0])/6, v1/6]);
    const box = (a, b, v0, v1, o0, o1, k, sk = trim) => { front(sk, a, b, v0, v1, o1, k); face(sk, at(a, v1, o1), at(b, v1, o1), at(b, v1, o0), at(a, v1, o0), [0,1,0], k); face(sk, at(a, v0, o0), at(b, v0, o0), at(b, v0, o1), at(a, v0, o1), [0,-1,0], k); face(sk, at(b, v0, o1), at(b, v0, o0), at(b, v1, o0), at(b, v1, o1), U, k); face(sk, at(a, v0, o0), at(a, v0, o1), at(a, v1, o1), at(a, v1, o0), neg(U), k); };
    const shade = col(pick(PLASTER), .05), dim = shade.clone().multiplyScalar(.8), stone = col(STONE, .08), D = 5, shut = col(pick(SHUTTER), .05);
    box(s0, s1, -2, H, -D, 0, shade, wall);
    box(s0+.02, s1-.02, -2, .5+rnd()*.9, 0, .035, rnd() < .4 ? stone : dim, wall);
    // roof: overhanging eave, then rising tiles
    const rise = 1.5, rc = snow ? col('#e9eef2', .03) : col('#b9694a', .1), ov = .42;
    { const a = at(s0-.03, H-.05, ov), b = at(s1+.03, H-.05, ov), c = at(s1+.03, H+rise, -D), d = at(s0-.03, H+rise, -D), n = new T.Vector3(e.n[0]*.27, .96, e.n[1]*.27).toArray(); face(roof, a, b, c, d, n, rc, [s0/1.1, 0, s1/1.1, 4]); face(trim, at(s0-.03, H-.07, 0), at(s1+.03, H-.07, 0), b.map((v, i) => i === 1 ? v-.02 : v), a.map((v, i) => i === 1 ? v-.02 : v), [0,-1,0], dim);
      box(s0-.03, s1+.03, H-.16, H-.04, ov-.05, ov, col('#8a5a42')); face(wall, at(s0, H, 0), at(s1, H, 0), at(s1, H+rise, -D), at(s0, H+rise, -D), N, shade); }
    if (rnd() < .5) box(mid+.6, mid+1.2, H+.4, H+2.1, -3, -2.4, dim);
    box(s0, s1, H-.42, H-.26, 0, .1, stone);
    // windows
    const cols = Math.max(1, Math.floor(w/2.35)), step = w/cols, win = (c, v, ww, hh, floor) => {
      const isLit = rnd() < (dark ? .42 : .12); front(isLit ? glow : pane, c-ww/2, c+ww/2, v, v+hh, .012, isLit ? col('#ffc06a', .15) : new T.Color('#27333a'));
      box(c-ww/2-.09, c+ww/2+.09, v-.12, v-.03, 0, .13, stone); box(c-ww/2-.08, c+ww/2+.08, v+hh, v+hh+.1, 0, .05, stone); box(c-.02, c+.02, v, v+hh, .01, .035, stone); 
      if (!floor) { for (let i = -2; i < 3; i++) box(c+i*ww/5-.012, c+i*ww/5+.012, v, v+hh, .05, .075, new T.Color('#2b2724')); return; }
      const closed = !isLit && rnd() < .3; for (const q of [-1, 1]) { const m = closed ? c+q*ww/4 : c+q*(ww/2+ww/4+.02), h = ww/4-.01; box(m-h, m+h, v, v+hh, .02, closed ? .05 : .075, shut); for (let i = 1; i < 6; i++) box(m-h+.04, m+h-.04, v+hh*i/6-.015, v+hh*i/6+.015, .05, closed ? .06 : .085, shut.clone().multiplyScalar(.72)); }
      if (rnd() < .28) { box(c-ww/2, c+ww/2, v-.03, v+.13, .02, .22, col('#a5583c')); for (let i = 0; i < 5; i++) { const p = at(c-ww/2+ww*(i+.5)/5, v+.2, .15); green.add(new T.IcosahedronGeometry(.13, 0), rnd() < .4 ? '#b8323a' : '#4e7a45', new T.Matrix4().setPosition(...p)); } }
    };
    for (let f = 0; 3.45+f*2.95+1.9 < H; f++) for (let i = 0; i < cols; i++) win(s0+step*(i+.5), 3.45+f*2.95, .92, 1.5, true);
    // ground floor: arched doors, shops, barred windows
    for (let i = 0; i < cols; i++) {
      const c = s0+step*(i+.5), g = gy(c)-y0, r = rnd();
      if (i === 0 || r < .28) { const dw = .56, dh = 1.75, k = col(pick(['#4a3222','#3d4a3a','#5a3a28','#2f3b44']), .04); box(c-dw-.14, c-dw, g-.3, g+dh, 0, .07, stone); box(c+dw, c+dw+.14, g-.3, g+dh, 0, .07, stone); front(trim, c-dw, c+dw, g-.3, g+dh, .015, k); box(c-.01, c+.01, g, g+dh, .015, .03, k.clone().multiplyScalar(.5));
        for (let q = 0; q < 8; q++) { const a0 = Math.PI*q/8, a1 = Math.PI*(q+1)/8, P = (a, R, o) => at(c+Math.cos(a)*R, g+dh+Math.sin(a)*R, o); face(trim, P(a1, 0, .015), P(a0, 0, .015), P(a0, dw, .015), P(a1, dw, .015), N, k); face(trim, P(a1, dw, .07), P(a0, dw, .07), P(a0, dw+.14, .07), P(a1, dw+.14, .07), N, stone); }
        box(c-dw-.1, c+dw+.1, g-.4, g+.07, 0, .2, stone);
      } else if (r < .5 && w > 5) { front(trim, c-.85, c+.85, g, g+2.35, .015, col('#5d5a50', .08)); for (let q = 1; q < 9; q++) box(c-.85, c+.85, g+q*.26-.012, g+q*.26+.012, .015, .03, col('#47443c')); const aw = col(pick(['#8d3b30','#c9b88e','#3f5a48'])); face(trim, at(c-1, g+2.5, .02), at(c+1, g+2.5, .02), at(c+1, g+2.28, .62), at(c-1, g+2.28, .62), [N[0]*.4,.9,N[2]*.4], aw); face(trim, at(c-1, g+2.28, .62), at(c+1, g+2.28, .62), at(c+1, g+2.48, .02), at(c-1, g+2.48, .02), [0,-1,0], aw); front(trim, c-1, c+1, g+2.12, g+2.28, .62, aw); }
      else win(c, g+1.25, .7, .85, 0);
    }
    if (rnd() < .6) { box(s1-.2, s1-.11, -1, H-.1, .01, .1, col('#7d6a54')); }
    if (rnd() < .34) { const bloom = rnd() < .3; for (let i = 0; i < 60; i++) { const v = rnd()**1.4*(H*.75), p = at(s0+.3+rnd()*(.6+v*.16), v+.2, .05+rnd()*.12); green.add(new T.IcosahedronGeometry(.17+rnd()*.17, 0), pick(bloom && v > H*.25 ? ['#b8447e','#c95a92','#5d8248'] : ['#4f7340','#5d8248','#3f6238','#6b8a4c']), new T.Matrix4().setPosition(...p)); } }
    return { at, y0, box, N, H };
  }
  let sinceLamp = 9;
  for (const e of city.walls) {
    if (e.a[1] > 41 && e.b[1] > 41 && e.len > 50) continue;
    let s = .05; const end = e.len-.05;
    while (end-s > .4) { let w = 4.6+rnd()*3.4; if (end-s-w < 3.6) w = end-s; const h = house(e, s, s+w); sinceLamp += w;
      if (sinceLamp > 13 && w > 3) { sinceLamp = 0; const c = s+w*.5+1.17*(w > 4.7 ? 0 : 1), v = 3.05, k = new T.Color('#25231f'); h.box(c-.02, c+.02, v+.35, v+.39, 0, .62, k); h.box(c-.12, c+.12, v+.26, v+.35, .48, .72, k); h.box(c-.09, c+.09, v, v+.26, .51, .69, new T.Color('#ffcf85'), glow); const p = h.at(c, v+.1, .62); lit.push({ p, wall: h.at(c, v, .02), n: h.N }); }
      s += w; }
  }
  const plaster = tex(canvas(1024, (c, n) => { c.fillStyle = '#f3efe8'; c.fillRect(0, 0, n, n); for (let i = 0; i < 90; i++) { const x = rnd()*n, y = rnd()*n, r = 30+rnd()*150, g = c.createRadialGradient(x, y, 0, x, y, r), k = rnd() < .55 ? '120,95,70' : '255,250,240'; g.addColorStop(0, `rgba(${k},${.05+rnd()*.13})`); g.addColorStop(1, `rgba(${k},0)`); for (const dx of [-n, 0, n]) for (const dy of [-n, 0, n]) { c.save(); c.translate(dx, dy); c.fillStyle = g; c.fillRect(x-r, y-r, r*2, r*2); c.restore(); } } for (let i = 0; i < 50; i++) { const x = rnd()*n, y = rnd()*n, l = 80+rnd()*260; c.fillStyle = `rgba(90,70,55,${.03+rnd()*.05})`; c.fillRect(x, y, 3+rnd()*16, l); } for (let i = 0; i < 9; i++) { c.fillStyle = `rgba(${rnd() < .5 ? '170,130,100' : '225,205,180'},.35)`; c.beginPath(); let x = 100+rnd()*820, y = 100+rnd()*820; for (let k = 0; k < 9; k++) { const a = k/9*6.283, r = 14+rnd()*42; c.lineTo(x+Math.cos(a)*r*1.4, y+Math.sin(a)*r); } c.fill(); } speckle(c, n, rnd, 9000, ['#00000010','#ffffff18']); }));
  const tiles = tex(canvas(128, (c, n) => { for (let i = 0; i < 4; i++) { const g = c.createLinearGradient(i*32, 0, i*32+32, 0); g.addColorStop(0, '#6d6d6d'); g.addColorStop(.35, '#fff'); g.addColorStop(.75, '#d5d5d5'); g.addColorStop(1, '#5a5a5a'); c.fillStyle = g; c.fillRect(i*32, 0, 32, n); } c.fillStyle = '#0005'; for (let i = 0; i < 4; i++) c.fillRect(i*32, (i%2)*20+30, 32, 5); }));
  const std = o => new T.MeshStandardMaterial({ vertexColors: true, roughness: .92, ...o });
  root.add(wall.mesh(std({ map: plaster })), roof.mesh(std({ map: tiles, side: T.DoubleSide })), trim.mesh(std({ roughness: .8 })));
  root.add(pane.mesh(std({ roughness: .12, metalness: .3 }), false));
  const gm = glow.mesh(new T.MeshBasicMaterial({ vertexColors: true, color: dark ? '#ffffff' : '#9a8a78' }), false); root.add(gm);

  // ---------- loose things: scooters, pots, tables. They can be knocked over.
  const stuff = new T.MeshStandardMaterial({ vertexColors: true, roughness: .7 });
  const make = {
    scooter,
    pot(k) { k.add(new T.CylinderGeometry(.24, .17, .42, 12), '#b0623f', new T.Matrix4().setPosition(0, .21, 0)); for (let i = 0; i < 9; i++) k.add(new T.IcosahedronGeometry(.16+rnd()*.12, 0), pick(['#4f7a42','#5f8a4a','#406a3a']), new T.Matrix4().setPosition((rnd()-.5)*.34, .55+rnd()*.5, (rnd()-.5)*.34)); },
    table(k) { k.disc(0, .73, 0, .38, .03, '#d8d0bd', 'y').disc(0, .36, 0, .025, .72, '#3b3a38', 'y').disc(0, .02, 0, .2, .03, '#3b3a38', 'y'); for (const [x, z, a] of [[.62,.1,1.4],[-.55,.3,-2]]) k.box(x, .44, z, .36, .04, .36, '#8a5f3a', a).box(x*1.28, .66, z*1.2, .04, .44, .34, '#8a5f3a', a > 0 ? 0 : 0).box(x, .22, z, .28, .42, .03, '#7a5232', a); k.disc(0, 1.5, 0, .025, 2.2, '#8a6a48', 'y').add(new T.ConeGeometry(1.35, .42, 4, 1), '#ece2c8', new T.Matrix4().makeRotationY(.5).setPosition(0, 2.55, 0)); },
    fountain(k) { k.disc(0, .22, 0, 1.25, .5, '#b9ac93', 'y', 28).disc(0, .485, 0, 1.08, .02, '#4f7077', 'y', 28).disc(0, .8, 0, .2, 1, '#c4b79d', 'y').disc(0, 1.3, 0, .52, .12, '#c4b79d', 'y', 22).disc(0, 1.37, 0, .44, .02, '#5d8088', 'y', 22).disc(0, 1.55, 0, .1, .4, '#c4b79d', 'y'); },
    bollard(k) { k.disc(0, .4, 0, .13, .8, '#b7ab93', 'y', 12).add(new T.SphereGeometry(.14, 12, 8), '#b7ab93', new T.Matrix4().setPosition(0, .82, 0)); },
    tree(k) { k.disc(0, 2.2, 0, .17, 4.6, '#6d5038', 'y', 9); for (let i = 0; i < 26; i++) { const a = rnd()*6.3, r = Math.sqrt(rnd())*2.5; k.add(new T.IcosahedronGeometry(.75+rnd()*.5, 1).scale(1, .5, 1), snow ? pick(['#dfe6e6','#7d9477']) : pick(['#4c6b3c','#5b7a45','#42603a']), new T.Matrix4().setPosition(Math.cos(a)*r, 4.9+rnd()*.7-r*.1, Math.sin(a)*r)); } }
  };
  for (const p of def.props) {
    if (p.type === 'line') { // washing across the alley
      const y = city.smooth(p.a[0], p.a[1])+5.4, L = Math.hypot(p.b[0]-p.a[0], p.b[1]-p.a[1]), g = new T.Group; g.position.set(p.a[0], y, p.a[1]); g.rotation.y = -Math.atan2(p.b[1]-p.a[1], p.b[0]-p.a[0]);
      const k = new Parts; k.box(L/2, 0, 0, L, .015, .015, '#d8d2c4'); g.add(new T.Mesh(k.geo(), stuff));
      if (!wet && !snow) for (let s = .5; s < L-.6;) { const w = .4+rnd()*.5, h = .5+rnd()*.6, q = new Parts; q.box(0, -h/2, 0, w, h, .012, pick(['#f1ece0','#e9e4d8','#c96f5c','#8ba6b5','#e2c88f','#f5f1e8'])); const m = new T.Mesh(q.geo(), stuff); m.position.x = s+w/2; m.castShadow = true; g.add(m); const o = rnd()*6; anim.push(t => m.rotation.x = Math.sin(t*1.3+o+s)*.13); s += w+.1; }
      root.add(g); continue;
    }
    if (!make[p.type]) continue; const k = new Parts; make[p.type](k, p); const m = new T.Mesh(k.geo(), stuff); m.position.set(p.x, city.ground(p.x, p.z), p.z); m.rotation.y = -(p.heading||0); m.castShadow = m.receiveShadow = true; root.add(m); props.push({ p, m, o: city.obstacles.find(o => o.prop === p) });
  }
  root.add(new T.Mesh(green.geo(), std({ flatShading: true }))); root.children.at(-1).castShadow = true;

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
  const hemi = new T.HemisphereLight(top.clone().lerp(new T.Color('#fff'), dark ? .05 : .45), new T.Color(time.ground), time.ambient*(dark ? 1.5 : 1.35)); root.add(hemi);
  const sun = new T.DirectionalLight(time.light, time.power*(1-grey*.9)); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 160 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .04; root.add(sun, sun.target);
  const spots = [];
  if (dark) {
    const g = canvas(128, (c, n) => { const q = c.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, '#ffffffff'); q.addColorStop(.35, '#ffffff66'); q.addColorStop(1, '#ffffff00'); c.fillStyle = q; c.fillRect(0, 0, n, n); }), gt = tex(g), add = { map: gt, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: true };
    for (const l of lit) { const h = new T.Sprite(new T.SpriteMaterial({ ...add, color: '#ffb45a', opacity: .75 })); h.position.set(...l.p); h.scale.setScalar(1.7); root.add(h); }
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
      for (const q of props) if (q.o?.gone) { const k = q.o.gone; k.t += dt; const e = Math.exp(-k.t*3.2); q.m.position.x += k.vx*e*dt*.8; q.m.position.z += k.vz*e*dt*.8; if (!city.inside(q.m.position.x, q.m.position.z)) q.m.position.y = city.smooth(q.m.position.x, q.m.position.z)+.18*Math.min(1, k.t*4); else { q.m.position.x -= k.vx*e*dt*.8; q.m.position.z -= k.vz*e*dt*.8; } const a = Math.min(1.5, k.t*5), v = Math.hypot(k.vx, k.vz)||1; q.m.setRotationFromAxisAngle(new T.Vector3(k.vz/v, 0, -k.vx/v), a); }
    },
    dispose() { root.traverse(o => { o.geometry?.dispose(); if (o.material) { o.material.map?.dispose(); o.material.bumpMap?.dispose(); o.material.dispose(); } }); sun.shadow.map?.dispose(); } };
}
window.World = { build, scooter };
})();
