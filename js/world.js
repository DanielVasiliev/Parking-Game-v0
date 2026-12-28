// Turns a city plan into a 3D street: ground, houses, lamps, washing lines, sky and weather.
(function () {
'use strict';
const T = THREE, Parts = CarModel.Parts;
const canvas = (n, draw) => { const c = document.createElement('canvas'); c.width = c.height = n; draw(c.getContext('2d'), n); return c; };
const tex = (c, color = true) => { const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; if (color) t.colorSpace = T.SRGBColorSpace; return t; };
let soft = null; const aura = () => soft ??= tex(canvas(64, c => { const q = c.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, '#ffffffcc'); q.addColorStop(.25, '#ffffff55'); q.addColorStop(.6, '#ffffff14'); q.addColorStop(1, '#ffffff00'); c.fillStyle = q; c.fillRect(0, 0, 64, 64); })); // the shine in the air around a light

const { Skin } = Facade;

function scooter(k, p, level = 0) { const m = CarModel.scooter(level); if (m) return void k.join(m.paint, p.paint).join(m.rest);
   k.disc(0, .2, -.6, .2, .09, '#18181a', 'x').disc(0, .2, .55, .2, .1, '#18181a', 'x').box(0, .3, 0, .3, .06, .75, p.paint).box(0, .6, -.42, .42, .62, .05, p.paint).box(0, .48, .5, .4, .4, .62, p.paint).box(0, .74, .42, .27, .1, .62, '#3a2a20').box(0, .98, -.42, .6, .035, .035, '#b9bcc0').disc(0, .96, -.48, .08, .08, '#e8e2cc').box(0, .33, -.6, .16, .16, .34, p.paint); }

// Pushes the metal of a mesh in where it was hit. Every dent is { p, d, deep } in the mesh's own space. The metal goes in with a few broad folds, and gets an edge where it bends sharply.
function crumple(mesh, dents) {
  if (mesh.geometry.index) { const g = mesh.geometry.toNonIndexed(); mesh.geometry.dispose(); mesh.geometry = g; } const P = mesh.geometry.attributes.position, N = mesh.geometry.attributes.normal, n = P.count, bent = new Uint8Array(n/3), R = .5;
  for (const { p, d, deep } of dents) for (let i = 0; i < n; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), f = 1-((x-p[0])**2+(y-p[1])**2+(z-p[2])**2)/R/R; if (f <= 0) continue; const k = f*f*deep*(.8+.45*Math.sin(x*17+z*23+p[0]*9)*Math.sin(y*21-z*11+p[2]*7)); P.setXYZ(i, x+d[0]*k, y+d[1]*k, z+d[2]*k); if (k > .003) bent[i/3|0] = 1; }
  const a = new T.Vector3, b = new T.Vector3, c = new T.Vector3, faces = [], sum = new Map, key = i => Math.round(P.getX(i)*2e3)+','+Math.round(P.getY(i)*2e3)+','+Math.round(P.getZ(i)*2e3);
  for (let i = 0; i < bent.length; i++) if (bent[i]) { a.fromBufferAttribute(P, i*3); b.fromBufferAttribute(P, i*3+1).sub(a); c.fromBufferAttribute(P, i*3+2).sub(a); b.cross(c); if (b.lengthSq() < 1e-16) continue; faces.push([i, b.clone().normalize()]); for (let k = 0; k < 3; k++) { const s = key(i*3+k); if (!sum.has(s)) sum.set(s, new T.Vector3); sum.get(s).add(b); } }
  for (const [i, f] of faces) for (let k = 0; k < 3; k++) { c.copy(sum.get(key(i*3+k))).normalize(); const o = c.dot(f) > .86 ? c : f; N.setXYZ(i*3+k, o.x, o.y, o.z); }
  P.needsUpdate = N.needsUpdate = true; mesh.geometry.computeBoundingSphere();
}

// Takes a second or more, so it stops now and then to say how far it has come, from 0 to 1. The game draws its loading bar in those breaks.
function* steps(city, weather, time, wkey) {
  let clearDots = () => {}, setDots = () => {}, pits = () => {};
  const root = new T.Group, def = city.def, rnd = city.random(def.seed), snow = wkey === 'snow', wet = wkey === 'rain', dark = !!time.dark;
  const made = (what, c) => { c.what = Surface.WHAT[what]; return c; }, darker = (c, k) => { const d = c.clone().multiplyScalar(k); d.what = c.what; return d; }; const pick = a => a[Math.floor(rnd()*a.length)], col = (h, v = 0) => new T.Color(h).offsetHSL((rnd()-.5)*.012, 0, (rnd()-.5)*v);
  const lit = [], anim = [], props = [], shops = [];

  // ---------- ground
  Surface.survey(city); Surface.sharpen(); Surface.uniforms.uSnowy.value = snow ? 1 : 0;
  const M = Surface.maps, relief = Surface.quality.relief, surface = (name, kind, o, tilt = 1, flags = {}) => Surface.shade(new T.MeshStandardMaterial({ vertexColors: true, map: M[name], normalMap: relief ? M[name+'Relief'] : null, normalScale: new T.Vector2(tilt, tilt), ...o }), kind, { skin: true, snow, wet, ...flags });
  const SIZE = { cobble: 2.7, asphalt: 3.2, gravel: 1.6 }; // metres covered by one texture
  const ground = {
    cobble: surface('cobble', 'ground', { color: new T.Color(2.35, 2.32, 2.3), roughness: .78 }, 1.35, { floor: true }),
    asphalt: surface('asphalt', 'ground', { color: new T.Color(.62, .6, .57), roughness: .9 }, 1.2, { floor: true }),
    gravel: surface('gravel', 'ground', { color: new T.Color(.60, .55, .47), roughness: 1 }, 1.2, { floor: true, loose: true })
  };
  const [x0, z0, x1, z1] = def.bounds, TILE = 40, tiles = new Map, G = (k, x, z) => { const id = k+' '+Math.floor(x/TILE)+' '+Math.floor(z/TILE); if (!tiles.has(id)) tiles.set(id, { k, skin: new Skin }); return tiles.get(id).skin; }; // in pieces, so that streets out of sight are not drawn
  const white = new T.Color('#fff'), up = (x, z) => { const e = .5, a = (city.smooth(x+e, z)-city.smooth(x-e, z))/(2*e), b = (city.smooth(x, z+e)-city.smooth(x, z-e))/(2*e), l = Math.hypot(a, 1, b); return [-a/l, 1/l, -b/l]; };
  const patch = (skin, a, b, c, d, lift = 0, size = SIZE.cobble) => { const at = ([x, z]) => [x, city.smooth(x, z)+lift, z], o = skin.p.length/3; for (const q of [a, b, c, d]) { skin.p.push(...at(q)); skin.n.push(...up(...q)); skin.c.push(1, 1, 1); skin.s.push(1, q[2] ?? 0); skin.t.push(q[0]/size, q[1]/size); } skin.i.push(o, o+1, o+2, o, o+2, o+3); };
  yield .02; const within = (x, z, g) => g.some(([a, b]) => Math.hypot(a-x, b-z) < 1.6); // alleys too narrow for the check below
  for (let x = x0; x < x1; x++) { if (x%12 === 0) yield .02+.1*(x-x0)/(x1-x0); for (let z = z0; z < z1; z++) {
    if ([[-1,-1],[2,-1],[2,2],[-1,2]].every(([i, j]) => city.inside(x+i, z+j)) && !(def.gaps||[]).some(g => within(x+.5, z+.5, g))) continue;
    if (city.stairs.length && [[0,0],[1,0],[1,1],[0,1]].every(([i, j]) => { const q = city.step(x+i, z+j); return q ? q.s > 2 && q.s < q.q.long-2 : city.inside(x+i, z+j); })) continue; // steps are laid further down
    if ([[0,0],[1,0],[1,1],[0,1]].every(([i, j]) => city.tarred(x+i, z+j))) continue; // the tar comes next
    const kind = city.floor(x+.5, z+.5); patch(G(kind, x, z), [x, z], [x, z+1], [x+1, z+1], [x+1, z], 0, SIZE[kind]);
  } }
  // Tar lies on the old stones as a thin sheet with an edge of its own, whichever way the street runs.
  for (const { poly: [a, b, c, d] } of city.tar) { const mix = (p, q, t) => [p[0]+(q[0]-p[0])*t, p[1]+(q[1]-p[1])*t], n = Math.ceil(Math.hypot(b[0]-a[0], b[1]-a[1])), m = Math.ceil(Math.hypot(d[0]-a[0], d[1]-a[1])); for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { const P = (u, v) => mix(mix(a, b, u/n), mix(d, c, u/n), v/m), q = [P(i, k), P(i, k+1), P(i+1, k+1), P(i+1, k)]; patch(G('asphalt', q[0][0], q[0][1]), ...q, .012, SIZE.asphalt); } }
  for (const s of def.surfaces) if (s.r) { const n = 26, ring = [0,.5,.8,1].map((f, k) => Array.from({ length: n }, (_, i) => { const a = i/n*Math.PI*2, w = f*(k === 3 ? 1.08+.18*city.noise(Math.cos(a)*3+9, Math.sin(a)*3+s.x) : 1)*(s.ragged ? .62+.7*city.noise(Math.cos(a)*1.6+s.x, Math.sin(a)*1.6+s.z) : 1); return [s.x+Math.cos(a)*s.r[0]*w, s.z+Math.sin(a)*s.r[1]*w, k === 3 ? 1 : k === 2 ? .45 : 0]; })); for (let k = 0; k < 3; k++) for (let i = 0; i < n; i++) patch(G('gravel', s.x, s.z), ring[k][i], ring[k][(i+1)%n], ring[k+1][(i+1)%n], ring[k+1][i], .018, SIZE.gravel); }
  // Stairs: cobbled treads behind a worn stone edge. The edges go in with the kerbs below.
  const edges = [];
  for (const q of city.stairs) { const w = q.wide/2+.12, spot = (s, o, y) => [q.a[0]+q.u[0]*s-q.u[1]*o, y, q.a[1]+q.u[1]*s+q.u[0]*o], at = [2, ...q.at, q.long-2];
    for (let i = 0; i < at.length-1; i++) { const y = q.y0+q.rise*i+.004, s0 = at[i]+(i ? .2 : 0), s1 = at[i+1]+.02, n = Math.max(1, Math.round((s1-s0)/1)); if (i) edges.push({ a: spot(at[i], -w, 0), b: spot(at[i], w, 0), c: spot(at[i]+.2, w, 0), d: spot(at[i]+.2, -w, 0), y, low: y-q.rise, n: [-q.u[0], 0, -q.u[1]] });
      for (let k = 0; k < n; k++) for (let j = 0; j < 4; j++) { const A = s0+(s1-s0)*k/n, B = s0+(s1-s0)*(k+1)/n, l = -w+w/2*j, r = l+w/2, mid = spot((A+B)/2, 0, 0), skin = G('cobble', mid[0], mid[2]), o = skin.p.length/3; for (const p of [spot(A, l, y), spot(A, r, y), spot(B, r, y), spot(B, l, y)]) { skin.p.push(...p); skin.n.push(0, 1, 0); skin.c.push(1, 1, 1); skin.s.push(1, 0); skin.t.push(p[0]/SIZE.cobble, p[2]/SIZE.cobble); } skin.i.push(o, o+1, o+2, o, o+2, o+3); } } }
  for (const b of city.broken) for (const [q, h, tone] of Curbs.dirt(b)) { const skin = G('gravel', b.x, b.z); patch(skin, ...q, h, SIZE.gravel); for (let i = skin.c.length-12; i < skin.c.length; i += 3) { skin.c[i] = tone*1.08; skin.c[i+1] = tone*.96; skin.c[i+2] = tone*.82; } } // the earth under a broken kerb
  for (const { k, skin } of tiles.values()) { const m = skin.mesh(ground[k]); m.castShadow = false; root.add(m); }

  yield .14;
  // ---------- sidewalks: worn slabs with a stone kerb
  const slab = new Skin, kerb = new Skin, kc = [made('stone', col('#a69e8f')), made('stone', col('#90887a'))];
  for (const w of city.walks) {
    const mix = (a, b, t) => [a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t], lift = (p, h) => [p[0], city.smooth(p[0], p[1])+h, p[1]]; let run = 0;
    const side = (a, b, h, k) => { const l = Math.hypot(b[0]-a[0], b[1]-a[1])||1, n = [-(b[1]-a[1])/l, 0, (b[0]-a[0])/l]; kerb.quad(lift(a, -.06), lift(b, -.06), lift(b, h), lift(a, h), n, k); };
    for (let i = 1; i < w.kerb.length; i++) {
      const b = city.broken.find(b => b.walk === w && b.i0 === i-1); if (b) { Curbs.draw(b, { slab, kerb, lift, up, run, white, height: w.height, made: hex => made('stone', new T.Color(hex)) }); run += b.long; i = b.i1; continue; }
      const len = Math.hypot(w.kerb[i][0]-w.kerb[i-1][0], w.kerb[i][1]-w.kerb[i-1][1]), n = Math.max(1, Math.round(len));
      for (let k = 0; k < n; k++) {
        const o0 = mix(w.kerb[i-1], w.kerb[i], k/n), o1 = mix(w.kerb[i-1], w.kerb[i], (k+1)/n), i0 = mix(w.wall[i-1], w.wall[i], k/n), i1 = mix(w.wall[i-1], w.wall[i], (k+1)/n);
        const d0 = Math.hypot(i0[0]-o0[0], i0[1]-o0[1]), d1 = Math.hypot(i1[0]-o1[0], i1[1]-o1[1]), m0 = mix(o0, i0, .17/d0), m1 = mix(o1, i1, .17/d1), u0 = run/2, u1 = (run+len/n)/2; run += len/n;
        const top = (sk, a, b, c, d, n, k, uv) => (b[0]-a[0])*(d[1]-a[1])-(b[1]-a[1])*(d[0]-a[0]) < 0 ? sk.quad(lift(a, w.height), lift(b, w.height), lift(c, w.height), lift(d, w.height), n, k, uv) : sk.quad(lift(b, w.height), lift(a, w.height), lift(d, w.height), lift(c, w.height), n, k, uv && [uv[2], uv[1], uv[0], uv[3]]); // always facing up
        top(slab, m0, m1, i1, i0, up(...m0), white, [u0, 0, u1, d0/2]); top(kerb, o0, o1, m1, m0, up(...o0), kc[Math.floor(run)%2]); side(o0, o1, w.height, kc[1]);
      }
    }
    side(w.wall[0], w.kerb[0], w.height, kc[1]); side(w.kerb.at(-1), w.wall.at(-1), w.height, kc[1]);
  }
  for (const [i, q] of edges.entries()) { const on = (p, y) => [p[0], y, p[2]], k = kc[i%2]; kerb.quad(on(q.a, q.y+.006), on(q.b, q.y+.006), on(q.c, q.y+.006), on(q.d, q.y+.006), [0, 1, 0], k); kerb.quad(on(q.a, q.low-.02), on(q.b, q.low-.02), on(q.b, q.y+.006), on(q.a, q.y+.006), q.n, k); }
  for (const [s, m] of [[slab, surface('slab', 'ground', { color: new T.Color(1.55, 1.52, 1.45), roughness: .84, side: T.DoubleSide }, 1.3, { floor: true })], [kerb, Surface.shade(new T.MeshStandardMaterial({ vertexColors: true, roughness: .8, side: T.DoubleSide }), 'plain', { skin: true, floor: true, snow, wet })]]) { const q = s.mesh(m); q.castShadow = false; root.add(q); }


  // flat shapes painted on the ground
  const paint = new Skin, flat = (x, z, w, l, a, color, lift = .02) => { const c = Math.cos(a), s = Math.sin(a), k = col(color), n = Math.max(1, Math.ceil(l)); for (let i = 0; i < n; i++) { const f0 = -l/2+l*i/n, f1 = f0+l/n, q = [[-w/2,f0],[w/2,f0],[w/2,f1],[-w/2,f1]].map(([u, f]) => { const X = x+u*c+f*s, Z = z+u*s-f*c; return [X, city.smooth(X, Z)+lift, Z]; }); paint.quad(...q, up(x, z), k); } };
  const mark = snow ? '#aeb4ba' : '#d9d5c8';
  for (const m of def.marks||[]) flat(m.x, m.z, m.w, m.l, m.a, mark);
  for (const q of def.zebras) for (let u = .5-q.hx; u < q.hx; u += 1) flat(q.x+u*Math.cos(q.a), q.z+u*Math.sin(q.a), .5, q.hz*1.8, q.a, mark);
  // sewer caps and potholes, drawn as textured patches that follow the slope
  const cap = canvas(256, (c, n) => { c.translate(128, 128); const disc = (r, k) => { c.fillStyle = k; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); };
    disc(126, snow ? '#c3c7ca' : '#a59a86'); disc(108, '#12100e'); disc(104, '#6b6660'); disc(94, '#2b2825'); disc(91, '#5b5650');
    c.save(); c.beginPath(); c.arc(0, 0, 88, 0, 7); c.clip(); for (let y = -96; y < 96; y += 16) for (let x = -96; x < 96; x += 16) { const o = (y/16&1)*8; c.fillStyle = '#26231f'; c.fillRect(x+o, y, 14, 14); c.fillStyle = '#8b847a'; c.fillRect(x+o+1, y+1, 11, 10); } c.restore();
    disc(27, '#26231f'); disc(24, '#77716a'); c.fillStyle = '#1b1917'; for (const x of [-60, 60]) c.fillRect(x-9, -4, 18, 8); if (snow) { c.fillStyle = '#f2f5f755'; c.beginPath(); c.arc(10, 8, 100, 0, 7); c.fill(); } });
  const decal = (list, image, rough, metal) => { const sk = new Skin; for (const [x, z, r] of list) for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) { const q = [[i,k],[i,k+1],[i+1,k+1],[i+1,k]].map(([a, b]) => { const X = x+(a/2-1)*r, Z = z+(b/2-1)*r; return [X, city.smooth(X, Z)+.03, Z]; }); const o = sk.p.length/3; q.forEach((p, m) => { sk.p.push(...p); sk.n.push(...up(p[0], p[2])); sk.c.push(1, 1, 1); sk.s.push(1, 0); const [a, b] = [[i,k],[i,k+1],[i+1,k+1],[i+1,k]][m]; sk.t.push(a/4, 1-b/4); }); sk.i.push(o, o+1, o+2, o, o+2, o+3); }
    const t = tex(image); t.wrapS = t.wrapT = T.ClampToEdgeWrapping; const m = sk.mesh(new T.MeshStandardMaterial({ map: t, transparent: true, roughness: rough, metalness: metal, depthWrite: false })); m.castShadow = false; m.renderOrder = 1; root.add(m); };
  decal(def.drains.map(d => [...d, .42]), cap, wet ? .25 : .5, .35);
  // Potholes: the road is cut open (see the ground shader) and a bowl of dirt and gravel lies underneath. Rain fills them all; some hold water in any weather, and it freezes in the snow.
  let earth; { const t = def.trench; Surface.uniforms.uTrench.value.set(...(t ? [t.x0, t.z0, t.x1, t.z1] : [0, 0, -1, -1])); }
  { const bowl = new Skin, pond = new Skin, n = 36, k = new Parts; earth = Surface.shade(new T.MeshStandardMaterial({ vertexColors: true, map: M.gravel, normalMap: relief ? M.gravelRelief : null, normalScale: new T.Vector2(1.6, 1.6), color: new T.Color(.42, .37, .31), roughness: 1, side: T.DoubleSide }), 'ground', { skin: true, snow, wet });
    for (const [x, z, r, deep, full] of def.holes) {
      const water = wet || full, level = (X, Z) => Math.min(city.smooth(x, z)*.25+city.smooth(X, Z)*.75-(wet ? .026 : .03+deep*.12), city.smooth(X, Z)-.018);
      const at = (f, i) => { const a = i/n*Math.PI*2, R = r*1.3*Surface.ragged(a, x)*f, X = x+Math.cos(a)*R, Z = z+Math.sin(a)*R; return [X, city.smooth(X, Z)-.03-deep*(1-f*f)*(.8+.4*city.noise(X*9, Z*9)), Z]; }, rings = [0, .35, .62, .82, 1];
      for (let q = 0; q < 4; q++) for (let i = 0; i < n; i++) { const o = bowl.p.length/3, c = [[q,i],[q,i+1],[q+1,i+1],[q+1,i]]; for (const [u, v] of c) { const p = at(rings[u], v), a = v/n*Math.PI*2, lean = rings[u]*.3, m = Math.hypot(1, lean), d = [1, .95, .8, .5, .25][u]*(water && !wet && p[1] < level(p[0], p[2])+.012 ? .5 : 1); bowl.p.push(...p); bowl.n.push(-Math.cos(a)*lean/m, 1/m, -Math.sin(a)*lean/m); bowl.c.push(d, d, d); bowl.s.push(d, 0); bowl.t.push(p[0]/.9, p[2]/.9); } bowl.i.push(o, o+1, o+2, o, o+2, o+3); }
      if (water) { const o = pond.p.length/3, tint = snow ? [.8, .88, .92] : wet ? [.2, .18, .15] : [.34, .27, .18]; // it leans a little with a steep street and never stands above the stones
        for (let q = 0; q <= 4; q++) for (let i = 0; i <= n; i++) { const a = i/n*Math.PI*2, R = q/4*r*1.35, X = x+Math.cos(a)*R, Z = z+Math.sin(a)*R; pond.p.push(X, level(X, Z), Z); pond.n.push(0, 1, 0); pond.c.push(...tint); pond.s.push(1, 0); pond.t.push(X, Z); if (q && i) { const e = o+q*(n+1)+i, f = e-n-1; pond.i.push(f-1, e, e-1, f-1, f, e); } } }
      for (let i = 0; i < 16; i++) { const a = rnd()*6.3, R = r*Surface.ragged(a, x)*(i < 6 ? .3+rnd()*.5 : 1.08+rnd()*rnd()*.8), X = x+Math.cos(a)*R, Z = z+Math.sin(a)*R, w = (i < 6 ? .025 : .018)+rnd()*.04; k.box(X, city.smooth(X, Z)+w*.2-(i < 6 ? .03+deep*.7 : 0), Z, w*1.2, w*.8, w, snow ? '#b9bcbd' : pick(['#4c4a47','#5a544b','#3b3835']), rnd()*3); }
    }
    let hx = 1e9, hz = 1e9; pits = (x, z) => { if (Math.hypot(x-hx, z-hz) < 4) return; hx = x; hz = z; const near = def.holes.map(h => [Math.hypot(h[0]-x, h[1]-z), h]).sort((a, b) => a[0]-b[0]); Surface.uniforms.uHoles.value.forEach((v, i) => { const h = near[i]?.[1]; h ? v.set(h[0], h[1], h[2], h[4] && !snow ? 1 : 0) : v.set(0, 0, -1, 0); }); }; // the ground shader cuts six at a time: the nearest
    const b = bowl.mesh(earth); b.castShadow = false; root.add(b); if (pond.i.length) { const q = pond.mesh(Surface.shade(new T.MeshStandardMaterial({ vertexColors: true, map: M.gravel, roughness: .08, transparent: true, depthWrite: false, side: T.DoubleSide }), 'ground', { skin: true, floor: true, wet: true, ice: snow, pond: true })); q.castShadow = false; q.renderOrder = -1; Surface.uniforms.uRain.value = wet ? 1 : 0; root.add(q); }
    const m = new T.Mesh(k.geo(), new T.MeshStandardMaterial({ vertexColors: true, roughness: .95 })); m.castShadow = m.receiveShadow = true; root.add(m); }
  const pm = paint.mesh(new T.MeshStandardMaterial({ vertexColors: true, roughness: wet ? .35 : .85, side: T.DoubleSide })); pm.castShadow = false; root.add(pm);

  yield .17;
  // ---------- houses
  const homes = [], wash = wet || snow ? null : [], sills = [], green = new Grove(city.random(def.seed+5), snow), plan = Fronts.plan(city), row = Facade.builder({ city, rnd, dark, snow, lit, shops, leaves: green, doors: homes, wash, sills });
  const std = o => new T.MeshStandardMaterial({ vertexColors: true, roughness: .92, ...o });
  const skins = { wall: surface('plaster', 'wall', { roughness: .93 }, 1.5), roof: surface('roof', 'ground', { color: new T.Color(.86, .8, .74), roughness: .85, side: T.DoubleSide }, 1), trim: Surface.shade(std({ roughness: .8 }), 'plain', { skin: true, snow, wet }),
    pane: Surface.shade(std({ roughness: .07 }), 'pane', { skin: true }), glow: new T.MeshBasicMaterial({ vertexColors: true, color: dark ? '#ffffff' : '#9a8a78' }) }; for (const m of row.all(plan, skins)) if (m.isMesh) root.add(m); else yield .17+.5*m;
  if (def.backs) root.add(...Behind.build({ city, dark, snow, wash }, skins));
  const trade = new T.Group, streets = new Map; trade.userData.leaves = []; for (const s of shops) { const id = Math.floor(s.p[0]/50)+' '+Math.floor(s.p[2]/50); if (!streets.has(id)) streets.set(id, []); streets.get(id).push(s); } // neighbours share their meshes
  for (const list of streets.values()) { const g = Shops.build(list, dark, city.random); trade.userData.leaves.push(...g.userData.leaves); trade.add(...g.children); yield Math.min(.8, .67+.13*trade.children.length/(trade.children.length+20)); } root.add(trade);
  const arches = (def.arches||[]).map(a => { const x = Arch.build({ city, rnd: city.random(def.seed+9), dark, lit, materials: skins }, a); root.add(x.root); return x; });
  let bell = null; for (const l of def.landmarks||[]) { const g = Landmark.build({ city, dark, lit, snow, materials: skins }, l); bell = g.getObjectByName('bell')||bell; root.add(...g.children); yield .81; }

  const rail = def.station ? Station.train({ city, dark, snow, wet }, def.station) : null; if (rail) root.add(rail.root); yield .84;

  // ---------- loose things: scooters, pots, tables. They can be knocked over.
  const stuff = Surface.shade(new T.MeshStandardMaterial({ vertexColors: true, roughness: .7 }), 'plain', { snow, wet });
  { // washing at the windows, and across the courtyards
    const own = city.random(def.seed+53), any = a => a[Math.floor(own()*a.length)]; for (const line of wash||[]) { const { a, b, n, cord } = line, L = Math.hypot(b[0]-a[0], b[2]-a[2]), g = new T.Group, u = [(b[0]-a[0])/L, (b[2]-a[2])/L], flip = u[0]*n[1]-u[1]*n[0] < 0, from = flip ? b : a; g.position.set(...from); g.rotation.y = -Math.atan2(flip ? -u[1] : u[1], flip ? -u[0] : u[0]);
      if (cord) { const k = new Parts; k.box(L/2, 0, 0, L, .012, .012, '#cfc8b8'); g.add(new T.Mesh(k.geo(), stuff)); }
      for (let s = cord ? .9 : .06+own()*.15; s < L-.3;) { const kind = any(cord ? ['sheet', 'sheet', 'shirt', 'towel'] : ['shirt', 'towel', 'towel', 'socks', 'shirt']), w = Math.min(L-s-.04, kind === 'sheet' ? 1.1+own()*.4 : kind === 'shirt' ? .56 : kind === 'socks' ? .3 : .36+own()*.16); if (w < .25) break; const q = Water.cloth(kind, w, own, any(['#f0ebdf','#e8e2d2','#b9685a','#8398a4','#d3b77e','#efe9db','#7d8c74','#c9a09a'])); q.position.x = s; g.add(q); s += w+.03+own()*(cord ? .5 : .1); }
      line.group = g; root.add(g); } }
  const enamel = Surface.shade(new T.MeshStandardMaterial({ vertexColors: true, roughness: Surface.gloss(.34, .12), metalness: .13, envMapIntensity: Surface.gloss(1, 1.5) }), 'car', { settle: true }); enamel.userData.shiny = true;
  const make = {
    scooter: (k, p) => scooter(k, p),
    pot(k, p, leaves) { k.of('stone').add(new T.CylinderGeometry(.24, .17, .42, 14), '#b0623f', new T.Matrix4().setPosition(0, .21, 0)).add(new T.CylinderGeometry(.255, .25, .06, 14), '#b86a46', new T.Matrix4().setPosition(0, .4, 0)).of(); const flower = rnd() < .4; for (let i = 0; i < 15; i++) leaves.add((rnd()-.5)*.36, .52+rnd()*.5, (rnd()-.5)*.36, .15+rnd()*.09, pick(['#5f8f4e','#6f9d58','#507d44']), 'broad', 3); if (flower) for (let i = 0; i < 7; i++) leaves.add((rnd()-.5)*.44, .7+rnd()*.42, (rnd()-.5)*.44, .08, '#d8505a', 'bloom', 2); },
    table(k, p) { Shops.table(k, 0, 0, p.cloth||null, .74); if (p.toast) Shops.bubbly(k); else if (p.cloth) Shops.laid(k, 0, 0); else k.disc(-.12, .765, .05, .055, .012, '#f2ede0', 'y', 10).disc(-.12, .79, .05, .032, .05, '#f2ede0', 'y', 8).disc(.16, .79, -.1, .03, .1, '#c9863a', 'y', 8);
      if (p.toast && !snow && !wet || p.local) return; // glasses meet where the pole would be
      k.disc(0, 1.35, 0, .024, 2.5, '#8a6a48', 'y', 8).of('cloth'); const c = snow ? '#eef0ee' : '#e9dcbb', R = 1.18, y = 2.2, top = 2.62; for (let i = 0; i < 4; i++) { const a = i*Math.PI/2, q = [[-R, -R], [R, -R]].map(([x, z]) => [x*Math.cos(a)-z*Math.sin(a), y, x*Math.sin(a)+z*Math.cos(a)]), g = new T.BufferGeometry, [A, B] = q, dn = v => [v[0], v[1]-.13, v[2]], tri = [[0, top, 0], B, A, A, B, dn(B), A, dn(B), dn(A)]; g.setAttribute('position', new T.Float32BufferAttribute([...tri, ...tri.map((_, n) => tri[n-n%3+[0, 2, 1][n%3]].map((v, m) => m === 1 ? v-.012 : v))].flat(), 3)); g.computeVertexNormals(); k.add(g, c); k.add(new T.BoxGeometry(.018, .018, R*1.38), '#8a6a48', new T.Matrix4().makeRotationFromEuler(new T.Euler(Math.atan2(top-y, R*1.414), a+Math.PI/4, 0, 'YXZ')).setPosition(Math.sin(a+Math.PI/4)*R*.7, (top+y)/2-.05, Math.cos(a+Math.PI/4)*R*.7)); } k.of(); k.disc(0, 2.66, 0, .035, .09, '#8a6a48', 'y', 8); },
    chair(k) { Shops.chair(k, 0, 0, 0, '#84592f'); },
    crate(k, p, leaves, noise, r, bare) { k.box(0, .1, 0, .58, .03, .42, '#8a6a42'); for (const s of [-1, 1]) for (const y of [.12, .24]) k.box(0, y, s*.2, .6, .09, .02, '#a8834f').box(s*.29, y, 0, .02, .09, .42, '#a8834f'); for (let i = bare ? 7 : 0; i < 12; i++) { const x = (i%4-1.5)*.13, z = (Math.floor(i/4)-1)*.12; if (p.bottles) Shops.bottle(k, x, .12, z, i%3 ? p.fill : '#3a4f2c', .3); else if (p.plant) { leaves.add(x, .33+rnd()*.05, z, .1, '#6d8a52', 'broad', 2); leaves.add(x+.02, .42+rnd()*.1, z, .06+rnd()*.03, p.fill, i%2 ? 'posy' : 'bloom', 2); } else Shops.ball(k, x, .29+rnd()*.03, z, .065, p.fill, 1, 1, 1, 1); } },
    board(k) { for (const s of [-1, 1]) { k.add(new T.BoxGeometry(.52, .86, .025), '#6b4a2e', Shops.M(0, .43, s*.13, -s*.28)); k.add(new T.BoxGeometry(.44, .7, .03), '#262a28', Shops.M(0, .46, s*.132, -s*.28)); for (let i = 0; i < 5; i++) k.add(new T.BoxGeometry(.2+(i*7%3)*.06, .018, .034), '#cfcab8', Shops.M(-.03, .68-i*.1, s*(.066+i*.03), -s*.28)); } },
    bicycle(k, p) { for (const z of [-.54, .54]) { k.add(new T.TorusGeometry(.32, .017, 6, 24), '#201e1c', new T.Matrix4().makeRotationY(Math.PI/2).setPosition(0, .34, z)); for (let i = 0; i < 6; i++) k.add(new T.BoxGeometry(.005, .62, .005), '#a8a8a2', Shops.M(0, .34, z, i*Math.PI/6)); k.disc(0, .34, z, .03, .08, '#8f8f88', 'x', 8); } const bar = (y0, z0, y1, z1) => k.add(new T.CylinderGeometry(.016, .016, Math.hypot(y1-y0, z1-z0), 6), p.paint, Shops.M(0, (y0+y1)/2, (z0+z1)/2, Math.atan2(z1-z0, y1-y0))); bar(.34, -.54, .9, -.38); bar(.86, -.4, .32, .06); bar(.82, -.38, .82, .22); bar(.32, .06, .92, .26); bar(.34, .54, .32, .06); bar(.34, .54, .82, .22); k.box(0, .96, .27, .15, .06, .25, '#4a2c1c').box(0, .98, -.38, .5, .025, .025, '#a8a8a2').box(.24, .98, -.32, .03, .03, .12, '#2a211c').box(-.24, .98, -.32, .03, .03, .12, '#2a211c').disc(.04, .32, .06, .09, .02, '#77766f', 'x', 12); },
    bench(k) { for (let i = 0; i < 3; i++) k.box(0, .45, -.14+i*.13, 1.5, .035, .11, '#7d5a36').box(0, .62+i*.13, .2+i*.02, 1.5, .1, .03, '#7d5a36'); for (const x of [-.6, .6]) k.box(x, .22, -.12, .05, .44, .05, '#2f302c').box(x, .45, .2, .05, .9, .05, '#2f302c'); },
    bin(k) { k.add(new T.CylinderGeometry(.2, .16, .66, 12), '#77807a', Shops.M(0, .35, 0)); k.disc(0, .69, 0, .215, .04, '#8d958e', 'y', 12).disc(0, .74, 0, .03, .06, '#5d645f', 'y', 6); },
    ...Street.make, ...Goods.make,
    basin(k) { k.disc(0, .5, 0, .17, 1, '#4a5049', 'y', 12).disc(0, 1.03, 0, .2, .06, '#4a5049', 'y', 12).add(new T.SphereGeometry(.16, 12, 6, 0, 6.3, 0, 1.6), '#4a5049', Shops.M(0, 1.05, 0)); k.add(new T.CylinderGeometry(.018, .018, .2, 6), '#8d8264', Shops.M(0, .84, .24, 1.2)); k.disc(0, .02, .3, .24, .06, '#a0957f', 'y', 14).disc(0, .055, .3, .15, .01, '#4b5a5c', 'y', 12); },
    cat(k, p) { const c = p.paint||'#4a4640', b = (x, y, z, r, sx, sy, sz) => Shops.ball(k, x, y, z, r, c, sx, sy, sz, 2); b(0, .1, .02, .12, .9, .8, 1.6); b(0, .16, -.2, .068, 1, 1, 1); for (const s of [-1, 1]) { k.add(new T.ConeGeometry(.022, .05, 4), c, Shops.M(s*.035, .235, -.2)); b(s*.05, .035, -.15, .03, 1, .8, 2.4); } b(.1, .035, .17, .022, 1.2, 1, 5); },
    fountain(k) { // a moulded basin on two steps, a baluster and an upper bowl
      const turn = (list, seg = 40) => k.add(new T.LatheGeometry((list[0][1] > list.at(-1)[1] || list[0][0] < list.at(-1)[0] && list[0][1] > .3 ? list.slice().reverse() : list).map(([r, y]) => new T.Vector2(r, y)), seg), '#b8ad97'); k.of('stone');
      turn([[0, .13], [1.78, .13], [1.8, .115], [1.8, -.3]]); turn([[1.2, .25], [1.52, .25], [1.54, .235], [1.54, .12]]); turn([[1.02, .56], [1.05, .70], [1.10, .735], [1.21, .735], [1.255, .71], [1.265, .67], [1.24, .635], [1.19, .62], [1.215, .56], [1.20, .47], [1.12, .37], [1.06, .32], [1.10, .29], [1.16, .28], [1.17, .24]]);
      turn([[.0, .60], [.30, .60], [.31, .66], [.26, .70], [.17, .75], [.145, .84], [.175, .95], [.205, 1.02], [.19, 1.09], [.14, 1.13], [.16, 1.17], [.22, 1.19]], 24); turn([[.10, 1.345], [.40, 1.355], [.55, 1.425], [.585, 1.44], [.62, 1.425], [.625, 1.39], [.58, 1.35], [.50, 1.28], [.34, 1.215], [.2, 1.18]], 36); turn([[.10, 1.35], [.075, 1.45], [.07, 1.56], [.105, 1.62], [.12, 1.67], [.085, 1.72], [.0, 1.735]], 18);
      // time on the stone: slime where the water stands and runs, soot under the rims, dirt near the ground, joints between the blocks
      for (let i = 0; i < k.p.length; i += 3) { const x = k.p[i], y = k.p[i+1], z = k.p[i+2], r = Math.hypot(x, z), a = Math.atan2(z, x), nz = city.noise(a*3+20, y*5), jets = Math.max(...[0, 1, 2, 3].map(q => Math.cos(a-.4-q*Math.PI/2)))**24; const wet_ = r < 1.13 && y < .735 && y > .5 ? 1 : r < .3 && y < 1.2 ? .55 : r > .28 && r < .63 && y > 1.15 && y < 1.4 ? .35+.5*jets : r > 1 && r < 1.27 && y < .72 ? .15+.55*jets*nz : 0, soil = (y < .3 ? .32*nz : 0)+(k.n[i+1] < -.2 ? .3 : 0)+.12*nz, f = 1-Math.min(.6, soil+wet_*.45); k.c[i] *= f*(1-.28*wet_); k.c[i+1] *= f*(1-.1*wet_); k.c[i+2] *= f*(1-.3*wet_); }
      for (const [r, y, n] of [[1.8, .0, 14], [1.54, .19, 12]]) for (let i = 0; i < n; i++) { const a = (i+.5)/n*Math.PI*2; k.box(Math.cos(a)*(r-.06), y+(r > 1.7 ? .02 : -.0), Math.sin(a)*(r-.06), .13, r > 1.7 ? .225 : .125, .006, '#6d6455', -a); }
      k.of(); for (let i = 0; i < 4; i++) { const a = i*Math.PI/2+.4; k.add(new T.SphereGeometry(.05, 10, 8), '#a89d86', new T.Matrix4().setPosition(Math.cos(a)*.61, 1.40, Math.sin(a)*.61)); } },
    bollard(k) { k.of('stone').disc(0, .4, 0, .13, .8, '#b7ab93', 'y', 12).add(new T.SphereGeometry(.14, 12, 8), '#b7ab93', new T.Matrix4().setPosition(0, .82, 0)); },
    bed(k, p, leaves) { // a round stone bed with a tree and flowers, in the middle of a small square
      k.of('stone').add(new T.LatheGeometry([[1.62, .3], [1.62, .44], [1.66, .47], [1.88, .47], [1.92, .44], [1.9, .36], [1.84, .33], [1.86, -.3]].reverse().map(([r, y]) => new T.Vector2(r, y)), 36), '#b3a88f').of(); k.disc(0, .33, 0, 1.64, .1, '#5a4a36', 'y', 30); make.tree(k, p, leaves);
      for (let i = 0; i < 90; i++) { const a = rnd()*6.283, r = Math.sqrt(rnd())*1.5; if (r > .3) leaves.add(Math.cos(a)*r, .42+rnd()*.12, Math.sin(a)*r, .1+rnd()*.08, pick(['#6b8349','#7a8f52','#5d7741']), 'grass', 2); } for (let i = 0; i < 26; i++) { const a = rnd()*6.283, r = 1.05+rnd()*.42; leaves.add(Math.cos(a)*r, .5+rnd()*.12, Math.sin(a)*r, .07+rnd()*.03, pick(['#d8505a','#e0b83a','#e8e0d0']), 'bloom', 2); } },
    tree(k, p, leaves) { // a leaning trunk that forks into boughs, each carrying its own cloud of leaves
      k.of('bark'); const limb = (a, b, r0, r1) => { const d = new T.Vector3().subVectors(b, a), m = new T.Matrix4().compose(a.clone().addScaledVector(d, .5), new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize()), new T.Vector3(1, 1, 1)); k.add(new T.CylinderGeometry(r1, r0, d.length()*1.03, 9), '#6d5a49', m); }, V = (x, y, z) => new T.Vector3(x, y, z);
      const bough = (pts, r0, r1, seg = 9) => { const c = new T.CatmullRomCurve3(pts), n = Math.max(4, Math.round(c.getLength()*4)), g = new T.TubeGeometry(c, n, 1, seg), P = g.attributes.position, m = seg+1; for (let i = 0; i < P.count; i++) { const u = Math.floor(i/m)/n, q = c.getPointAt(u), a = i%m/seg*6.283, e = (r0+(r1-r0)*u)*(1+.13*Math.sin(a*3+u*9)+.07*Math.sin(a*5-u*17)); P.setXYZ(i, q.x+(P.getX(i)-q.x)*e, q.y+(P.getY(i)-q.y)*e, q.z+(P.getZ(i)-q.z)*e); } g.computeVertexNormals(); k.add(g, '#6d5a49', new T.Matrix4()); };
      const trunk = [V(0, -.15, 0), V(.05, .5, .02), V(.12, 1.3, .05), V(.02, 2.2, .12), V(.1, 3.1, .08), V(.22, 4.1, .02), V(.15, 4.9, -.06)], stem = new T.CatmullRomCurve3(trunk); bough(trunk, .2, .06, 12);
      for (let i = 0; i < 6; i++) { const a = i*1.05+.4, q = V(Math.cos(a)*.42, -.12, Math.sin(a)*.42); bough([V(Math.cos(a)*.06, .55+rnd()*.2, Math.sin(a)*.06), V(Math.cos(a)*.19, .16, Math.sin(a)*.19), q], .09, .04, 7); } // roots spreading at the foot
      const tones = ['#5d7a45','#688750','#56723f','#759459'], core = V(.1, 3.9, 0); for (let i = 0; i < 11; i++) { const a = i*2.4+.3, from = stem.getPointAt(.52+.44*i/11), out = i > 8 ? .5 : 1.15+rnd()*1.05, E = V(from.x+Math.cos(a)*out, from.y+.75+rnd()*.9, from.z+Math.sin(a)*out), M2 = from.clone().lerp(E, .5).add(V(0, -.14+rnd()*.1, 0)); bough([from, M2, E], .062, .018, 6);
        for (let t = 0; t < 3; t++) { const b = a+(t-1)*1.1, C = V(E.x+Math.cos(b)*(.25+rnd()*.5), E.y+(rnd()-.3)*.6, E.z+Math.sin(b)*(.25+rnd()*.5)); bough([M2.clone().lerp(E, .6), E.clone().lerp(C, .4), C], .022, .008, 5); const R = .5+rnd()*.28, tone = pick(tones); for (let q = 0; q < 13; q++) { const n = V(rnd()-.5, (rnd()-.45)*.75, rnd()-.5).normalize().multiplyScalar(R*(.35+rnd()*.7)); leaves.add(C.x+n.x, C.y+n.y, C.z+n.z, .24+rnd()*.13, rnd() < .25 ? pick(tones) : tone, 'tree', 1, n.clone().normalize(), core); } } } k.of(); }
  };
  for (const q of city.sites) root.add(Site.build({ city, dark, snow, wet, stuff }, q));
  root.add(...Street.signs(Signs.place(city, lit.filter(l => !l.shop)), city, stuff));
  const rnd2 = city.random(def.seed+31); { const t = Street.trench(city, earth, snow); if (t) root.add(t); } for (const f of def.flags||[]) { const g = Street.flag(city, f, stuff, rnd2); if (g) { root.add(g); if (!anim.includes(Water.breeze)) anim.push(Water.breeze); } }
  yield .86; root.add(...Roadblock.build(city, { dark, stuff, crumple, rnd: city.random(def.seed+67), noise: city.noise })); let n = 0;
  for (const p of def.props) { if (++n%12 === 0) yield .86+.07*n/def.props.length;
    if (p.type === 'line') { // washing across the alley
      const up = p.high||5.4, y = city.smooth(p.a[0], p.a[1])+up, L = Math.hypot(p.b[0]-p.a[0], p.b[1]-p.a[1]), g = new T.Group; g.position.set(p.a[0], y, p.a[1]); g.rotation.y = -Math.atan2(p.b[1]-p.a[1], p.b[0]-p.a[0]);
      const sag = x => -.16*(1-(2*x/L-1)**2), k = new Parts, S = 14; for (let i = 0; i < S; i++) { const a = L*i/S, b = L*(i+1)/S, h = sag(b)-sag(a); k.add(new T.CylinderGeometry(.006, .006, Math.hypot(b-a, h), 5), '#cfc8b8', new T.Matrix4().makeRotationZ(-Math.PI/2+Math.atan2(h, b-a)).setPosition((a+b)/2, (sag(a)+sag(b))/2, 0)); }
      p.posts?.forEach((post, i) => { if (post) k.of('wood').add(new T.CylinderGeometry(.045, .06, up+.5, 7), '#5e4c3a', new T.Matrix4().makeTranslation(i ? L : 0, -up/2-.15, 0)).of(); });
      if (!wet && !snow) for (let s = .45; s < L-.75;) { const kind = pick(['sheet', 'sheet', 'shirt', 'towel', 'towel', 'socks']), w = kind === 'sheet' ? .95+rnd()*.5 : kind === 'shirt' ? .62 : kind === 'socks' ? .34 : .42+rnd()*.14; if (s+w > L-.3) break; const q = Water.cloth(kind, w, rnd, pick(kind === 'sheet' ? ['#f0ebdf','#e8e2d2','#ece4d0'] : ['#e9e2d2','#b9685a','#8398a4','#d3b77e','#efe9db','#7d8c74','#c9a09a'])); q.position.set(s, 0, 0); q.userData.line = [s, sag]; q.geometry.attributes.position.array.forEach((v, i, a) => { if (i%3 === 0) a[i+1] += sag(s+v); }); g.add(q); for (const u of [.04, w-.04]) k.box(s+u, sag(s+u)-.012, 0, .014, .06, .02, '#a88a5c'); s += w+.07+rnd()*.2; }
      g.add(new T.Mesh(k.geo(), stuff)); anim.push(Water.breeze);
      root.add(g); continue;
    }
    if (!make[p.type]) continue; const k = new Parts, leaves = new Leaves(rnd, snow); make[p.type](k, p, leaves, city.noise, rnd2); const m = new T.Mesh(k.geo(), p.type === 'scooter' ? enamel : stuff); { const l = leaves.mesh(); if (l) m.add(l); } if (p.lamp) m.add(Street.lantern(dark)); if (p.type === 'fountain') { const w = Water.fountain(city.ground(p.x, p.z), snow, dark); m.add(w.g); anim.push(w.update); } if (p.type === 'bicycle') m.geometry.rotateZ(.11); m.position.set(p.x, city.ground(p.x, p.z), p.z); m.rotation.y = -(p.heading||0); m.castShadow = m.receiveShadow = true; root.add(m); props.push({ p, m, o: city.obstacles.find(o => o.prop === p), at: m.position.clone(), turn: m.quaternion.clone() });
  }
  root.add(...green.meshes()); if (def.wealth && !snow) root.add(...Street.litter(city, stuff));
  // Dark where things stand on the ground, so nothing seems to float.
  { const FEET = { ...Goods.FEET, barrier: [[-.47,0,.12,.5],[.47,0,.12,.5],[0,0,1.4,.5]], warning: [[0,0,.6,.5]], barrow: [[0,-.6,.12,.3],[0,0,.7,1.3]], sand: [[0,0,2.3,2]], stones: [[0,0,1.3,1.2]], pot: [[0,0,.62,.62]], table: [[0,0,.55,.55],[0,0,1.1,1.1]], chair: [[-.2,-.2,.16,.16],[.2,-.2,.16,.16],[-.2,.2,.16,.16],[.2,.2,.16,.16],[0,0,.7,.7]], fountain: [[0,0,4.3,4.3]], tree: [[0,0,1.5,1.5]], bed: [[0,0,4.5,4.5]], bollard: [[0,0,.5,.5]], bin: [[0,0,.66,.66]], basin: [[0,0,.62,.62]], bicycle: [[0,-.54,.14,.5],[0,.54,.14,.5],[0,0,.4,1.9]], scooter: [[0,-.62,.2,.5],[0,.6,.2,.5],[0,0,.75,1.9]], crate: [[0,0,.85,.68]], board: [[0,0,.75,.6]], bench: [[-.62,0,.3,.6],[.62,0,.3,.6],[0,0,1.8,.8]], pole: [[0,0,.4,.4]] }, list = [];
    for (const q of props) { const p = q.p, h = p.heading||0, c = Math.cos(h), s = Math.sin(h); q.dots = [list.length, 0]; for (const [x, z, w, l] of FEET[p.type]||[]) { const X = p.x+x*c-z*s, Z = p.z+x*s+z*c; list.push([X, [[-1,-1],[1,-1],[1,1],[-1,1]].map(([i, j]) => { const a = i*w/2, b = j*l/2, gx = X+a*c-b*s, gz = Z+a*s+b*c; return (Math.hypot(w, l) > 1.2 ? city.smooth(gx, gz)+Math.max(0, city.ground(X, Z)-city.smooth(X, Z)) : city.ground(X, Z)+(city.smooth(gx, gz)-city.smooth(X, Z)))+.012; }), Z, w, l, h]); } q.dots[1] = list.length; }
    const m = Surface.touches(list, .62), P = m.geometry.attributes.position; root.add(m); clearDots = q => { if (!q.dots) return; for (let i = q.dots[0]*4; i < q.dots[1]*4; i++) P.setY(i, -50); P.needsUpdate = true; q.wiped = q.dots; q.dots = null; }; const flat_ = P.array.slice(); setDots = q => { if (!q.wiped) return; for (let i = q.wiped[0]*4; i < q.wiped[1]*4; i++) P.setY(i, flat_[i*3+1]); P.needsUpdate = true; q.dots = q.wiped; q.wiped = null; }; }

  yield .93;
  // ---------- traffic lights
  const lamps = { red: [], amber: [], green: [] };
  const COL = { red: ['#ff3b28', '#3a100c'], amber: ['#ffb52e', '#3a2a0c'], green: ['#3dffa0', '#0c3320'] };
  for (const s of def.signals) { const g = new T.Group, k = new Parts, y = city.ground(s.x, s.z); if (s.hang) k.box(0, 3.24, 0, 11, .02, .02, '#2a2826'); else k.disc(0, 1.3, 0, .055, 2.6, '#6a675f', 'y', 10); k.box(0, 2.75, 0, .3, .88, .24, '#33403a'); g.add(new T.Mesh(k.geo(), stuff)); ['red', 'amber', 'green'].forEach((n, i) => { const m = new T.Mesh(new T.CircleGeometry(.105, 18), new T.MeshBasicMaterial({ color: '#111' })); m.position.set(0, 3.03-i*.28, .125); g.add(m); lamps[n].push(m); const q = new T.Sprite(new T.SpriteMaterial({ map: aura(), color: COL[n][0], transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: dark ? .55 : wkey === 'clear' ? .16 : .3 })); q.position.set(0, 0, .06); q.scale.setScalar(dark ? .95 : .6); m.add(q); }); g.position.set(s.x, y+(s.hang ? s.hang-2.75 : 0), s.z); g.rotation.y = s.hang ? 0 : -.12; root.add(g); }
  const signal = on => { for (const n in lamps) for (const m of lamps[n]) { m.material.color.set(COL[n][on === n ? 0 : 1]).multiplyScalar(on === n ? 1.5 : 1); m.children[0].visible = on === n; } showing = on; };
  let showing = 'red'; const beam = { red: [1, .16, .08], amber: [1, .6, .16], green: [.14, .9, .5] };

  // ---------- the parking bay
  const bayMat = new T.MeshBasicMaterial({ color: '#ffe08a', transparent: true, side: T.DoubleSide }), fillMat = new T.MeshBasicMaterial({ color: '#ffd76a', transparent: true, opacity: .15, side: T.DoubleSide, depthWrite: false }); let marks = [];
  // Drawn anew when the player takes on another job.
  function outline(B) {
    for (const m of marks) { root.remove(m); m.geometry.dispose(); }
    const sketch = new Skin, fill = new Skin, line = (u, f, w, l, a) => { const c = Math.cos(B.heading), s = Math.sin(B.heading), x = B.x+u*c+f*s, z = B.z+u*s-f*c, n = up(x, z), A = B.heading+a, C = Math.cos(A), S = Math.sin(A), q = [[-w/2,-l/2],[w/2,-l/2],[w/2,l/2],[-w/2,l/2]].map(([i, j]) => { const X = x+i*C+j*S, Z = z+i*S-j*C; return [X, city.smooth(X, Z)+.035, Z]; }); sketch.quad(...q, n, white); };
    for (let f = -B.length/2+.35; f < B.length/2; f += .78) for (const u of [-B.width/2, B.width/2]) line(u, f, .09, .5, 0);
    for (let u = -B.width/2+.2; u < B.width/2; u += .6) for (const f of [-B.length/2, B.length/2]) line(u, f, .09, .4, Math.PI/2);
    { const c = Math.cos(B.heading), s = Math.sin(B.heading); for (let i = 0; i < 6; i++) { const q = [[-1,i],[1,i],[1,i+1],[-1,i+1]].map(([u, k]) => { const U = u*B.width/2, f = -B.length/2+B.length*k/6, X = B.x+U*c+f*s, Z = B.z+U*s-f*c; return [X, city.smooth(X, Z)+.03, Z]; }); fill.quad(...q, [0,1,0], white); } }
    marks = [sketch.mesh(bayMat, false), fill.mesh(fillMat, false)]; root.add(...marks);
  }
  outline(def.bay);

  // ---------- light and sky
  const grey = { clear: 0, fog: .75, rain: .8, snow: .6 }[wkey], haze = dark ? '#1a2032' : { fog: '#d2cabb', rain: '#99999a', snow: '#dad9d6', clear: time.low }[wkey];
  const top = new T.Color(time.sky).lerp(new T.Color(dark ? '#141a2a' : haze), grey), low = new T.Color(time.low).lerp(new T.Color(haze), grey ? 1 : 0), sunDir = new T.Vector3(...time.sun).normalize();
  const dome = new T.Mesh(new T.SphereGeometry(400, 24, 16), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: dark || grey ? top : top.clone().offsetHSL(0, .14, 0).multiplyScalar(1.45) }, low: { value: low }, sun: { value: sunDir }, tint: { value: new T.Color(time.light) }, clear: { value: (1-grey)**2*(dark ? .25 : 1) }, stars: { value: dark ? 1-grey : 0 } },
    vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform vec3 top,low,sun,tint;uniform float clear,stars;float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(low,top,min(1.,pow(y,.5)*1.15));float s=max(dot(v,sun),0.);c+=tint*(pow(s,8.)*.28+pow(s,900.)*2.)*clear;vec2 q=v.xz/(y+.12)*1.3;float k=n(q)*.55+n(q*2.3)*.3+n(q*5.)*.15;c=mix(c,mix(low,vec3(1.),.6)*1.12,smoothstep(.5,.85,k)*.75*clear*smoothstep(.02,.25,y));c+=step(.9985,h(floor(v.xz/(y+.3)*160.)))*stars*.7;gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
    }` })); dome.renderOrder = -1; root.add(dome);
  const hemi = new T.HemisphereLight(top.clone().lerp(new T.Color('#fff'), dark ? .05 : .45), new T.Color(time.ground), time.ambient*(dark ? 1.7 : 1.35)); root.add(hemi);
  Surface.uniforms.uBounce.value.set(dark ? '#7d7a80' : '#bdb3a4').lerp(new T.Color(grey ? '#a8a196' : '#c4b09a'), dark ? .1 : .45); // light the walls hand on
  Surface.uniforms.uMirrorSky.value.copy(low).lerp(top, .35).multiplyScalar(dark ? .5 : .95); Surface.uniforms.uMirrorWall.value.set(dark ? '#17161c' : '#8f7350').multiplyScalar(dark ? 1 : .8);
  const sun = new T.DirectionalLight(new T.Color(time.light).lerp(new T.Color('#eef2f6'), grey*.8), time.power*(1-grey*.9)); sun.castShadow = true; sun.shadow.mapSize.setScalar(Surface.quality.shadow); Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 160 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .04; root.add(sun, sun.target);
  const spots = [];
  if (dark) {
    const g = canvas(128, (c, n) => { const q = c.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, '#ffffffff'); q.addColorStop(.35, '#ffffff66'); q.addColorStop(1, '#ffffff00'); c.fillStyle = q; c.fillRect(0, 0, n, n); }), gt = tex(g), add = { map: gt, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: true };
    for (const l of lit) if (!l.shop) { const h = new T.Sprite(new T.SpriteMaterial({ ...add, color: '#ffb45a', opacity: .75 })); h.position.set(...l.p); h.scale.setScalar(1.7); root.add(h); }
    for (let i = 0; i < 4; i++) { const p = new T.PointLight('#ffb866', 13, 17, 1.6); root.add(p); spots.push(p); }
  }

  // ---------- rain and snow around the camera
  let fallers = null, splash = null; const R = 11, flake = snow && tex(canvas(32, c => { const q = c.createRadialGradient(16, 16, 0, 16, 16, 16); q.addColorStop(0, '#ffffffff'); q.addColorStop(.45, '#ffffffcc'); q.addColorStop(1, '#ffffff00'); c.fillStyle = q; c.fillRect(0, 0, 32, 32); }));
  if (wet) { // rings where drops land: each lives a quarter of a second, then lands somewhere else
    const n = 260, ring = tex(canvas(64, c => { c.strokeStyle = '#ffffff'; c.lineWidth = 4; c.beginPath(); c.arc(32, 32, 25, 0, 7); c.stroke(); })), g = new T.PlaneGeometry(1, 1).rotateX(-Math.PI/2), m = new T.InstancedMesh(g, new T.MeshBasicMaterial({ map: ring, color: dark ? '#6f7c90' : '#cfd6d8', transparent: true, opacity: .33, depthWrite: false }), n), M4 = new T.Matrix4, hash = v => { const q = Math.sin(v)*43758.5453; return q-Math.floor(q); }; m.frustumCulled = false; root.add(m);
    splash = (t, cam) => { const fx = -Math.sin(cam.yaw)*5, fz = -Math.cos(cam.yaw)*5; for (let i = 0; i < n; i++) { const k = t*3.6+i*.617, life = k-Math.floor(k), id = Math.floor(k)*7.13+i*3.7; m.userData.p ??= []; let p = m.userData.p[i]; if (!p || p.id !== id) { const x = cam.x+fx+(hash(id)-.5)*13, z = cam.z+fz+(hash(id+1.7)-.5)*13; p = m.userData.p[i] = { id, x, z, y: city.inside(x, z) ? -99 : city.ground(x, z)+.02 }; } const s = .015+life*.085*(life > .92 ? 0 : 1); M4.makeScale(s, 1, s).setPosition(p.x, p.y, p.z); m.setMatrixAt(i, M4); } m.instanceMatrix.needsUpdate = true; };
  }
  if (wet || snow) {
    const n = wet ? 2400 : 1700, pos = new Float32Array(n*(wet ? 6 : 3)), g = new T.BufferGeometry, seeds = Array.from({ length: n }, () => [rnd()*R*2, rnd()*12, rnd()*R*2, .7+rnd()*.6]); g.setAttribute('position', new T.BufferAttribute(pos, 3));
    const o = wet ? new T.LineSegments(g, new T.LineBasicMaterial({ color: dark ? '#8c9ab0' : '#dfe6ea', transparent: true, opacity: .27 })) : new T.Points(g, new T.PointsMaterial({ color: '#fff', map: flake, size: .055, transparent: true, opacity: .95, depthWrite: false })); o.frustumCulled = false; root.add(o);
    const wrap = (v, m) => ((v%m)+m)%m;
    fallers = (t, cam) => { for (let i = 0; i < n; i++) { const s = seeds[i], x = cam.x-R+wrap(s[0]-cam.x+(snow ? Math.sin(t*.9+i)*.4 : 0), R*2), y = cam.y-5+wrap(s[1]-t*(wet ? 15 : 1.5)*s[3]-cam.y, 12), z = cam.z-R+wrap(s[2]-cam.z, R*2); if (wet) pos.set([x, y, z, x+.015, y+.2+s[3]*.12, z], i*6); else pos.set([x, y, z], i*3); } g.attributes.position.needsUpdate = true; };
  }
  Leaves.wind.uWind.value = { clear: 1, fog: .45, rain: 1.5, snow: 1.15 }[wkey];
  signal('red');
  yield .95; const sight = Sight.make(city); yield .96; sight.add([...root.children.filter(o => o !== trade && !arches.some(a => a.root === o)), ...trade.children]);
  Surface.uniforms.uLamps.value.forEach(v => v.set(0, 0, 0, 0)); Surface.uniforms.uSun.value.set(...sunDir, dark ? 0 : (1-grey)**2); const from = new T.Vector3;
  const entries = Street.doors(root, trade, homes), spilt = new Goods.Spilt(root, stuff, rnd2, snow);
  // A stall or crate that lost what was in it is drawn anew, without it.
  const empty = q => { const k = new Parts, leaves = new Leaves(rnd, snow); make[q.p.type](k, q.p, leaves, city.noise, rnd2, true); keep(q); q.m.geometry.dispose(); q.m.geometry = k.geo(); for (const c of q.m.children) c.visible = false; q.bare = true; };
  const keep = q => { if (!q.whole) { q.whole = q.m.geometry; q.m.geometry = q.whole.clone(); } };
  return { root, mark: outline, signal, entries, rail, bell, doors: homes, sills, sees: sight.sees, dome, sun, haze: new T.Color(haze).lerp(low, wkey === 'clear' ? 1 : .1), density: weather.fog, dark, bayMat, fillMat,
    update(t, dt, focus, cam) {
      const yaw = Math.atan2(cam.x-focus.x, cam.z-focus.z);
      sight.look(cam.x, cam.z); pits(focus.x, focus.z); for (const a of arches) a.root.visible = !(cam.y-city.smooth(cam.x, cam.z) > 6 && a.near(focus.x, focus.z) < 11); // seen from high above, the car must not vanish under the roof
      Surface.uniforms.uClock.value = Leaves.wind.uAir.value = t; for (const f of anim) f(t); dome.position.copy(cam);
      sun.target.position.copy(focus); sun.position.copy(focus).addScaledVector(sunDir, 80); fallers?.(t, cam); if (wet) { const v = Surface.uniforms.uLamps.value[6]; let best = 40; v.w = 0; for (const m of lamps[showing]) { m.getWorldPosition(from); const far = Math.hypot(from.x-focus.x, from.z-focus.z); if (far < best && cam.z > from.z) { best = far; v.set(from.x, from.y, from.z, (dark ? .8 : .3)*Math.min(1, (40-far)/12)); } } Surface.uniforms.uTint.value[6].setRGB(...beam[showing]); } // the traffic light on the wet stones
      splash?.(t, { x: cam.x, z: cam.z, yaw: yaw });
      if (spots.length) { const near = lit.map(l => [Math.hypot(l.p[0]-focus.x, l.p[2]-focus.z), l]).sort((a, b) => a[0]-b[0]); if (wet) Surface.uniforms.uLamps.value.slice(0, 6).forEach((v, i) => { const l = near[i]; l ? v.set(...l[1].p, Math.min(1, Math.max(0, (46-l[0])/12))) : v.set(0, 0, 0, 0); }); spots.forEach((s, i) => { const l = near[i][1]; s.position.set(...l.p); s.position.x += l.n[0]*.4; s.position.z += l.n[2]*.4; s.intensity = 13*Math.min(1, Math.max(0, (34-near[i][0])/10)); }); }
      if (city.loose) spilt.update(city.loose.bits);
      for (const q of props) if (q.o?.pose) { if (q.o.spilt && !q.bare) empty(q); if (q.o.dents && q.o.dents.length > (q.bent||0)) { keep(q); crumple(q.m, q.o.dents.slice(q.bent||0)); q.bent = q.o.dents.length; } clearDots(q); q.m.position.set(...q.o.pose.p); q.m.quaternion.set(...q.o.pose.q); }
    },
    // The same town for another run: everything that was knocked over stands in its place again.
    renew(next) { city = next; for (const q of props) { q.o = city.obstacles.find(o => o.prop === q.p); if (q.whole) { q.m.geometry.dispose(); q.m.geometry = q.whole; q.whole = null; for (const c of q.m.children) c.visible = true; } q.bare = false; q.bent = 0; q.m.position.copy(q.at); q.m.quaternion.copy(q.turn); setDots(q); } spilt.clear(); },
    // Lets go of the town. What it gives back lets go of the materials too: call that once the next town has been drawn, so that shaders both have in common need not be made again.
    dispose() { const shared = new Set(Object.values(Surface.maps)), paint = new Set; root.traverse(o => { o.geometry?.dispose(); if (o.material) { if (!shared.has(o.material.map) && !o.userData.shared) o.material.map?.dispose(); paint.add(o.material); } }); sun.shadow.map?.dispose(); return () => { for (const m of paint) m.dispose(); }; } };
}
function build(...what) { const g = steps(...what); for (;;) { const { done, value } = g.next(); if (done) return value; } }
window.World = { build, steps, scooter };
})();
