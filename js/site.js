// A house that is being repaired: steel tubes and planks in front of it, a ladder, canvas against the dust, a pulley, and what the masons need.
(function (root) {
'use strict';
const DEEP = 1.3, LIFT = 2, LIFTS = 4; // how far it stands out from the wall, metres from deck to deck, and how many decks
// The front each scaffold belongs to: they are written down roughly, and moved to the nearest wall.
function find(def, walls) {
  return (def.sites||[]).map(q => { let best = null; for (const e of walls) { const s = Math.min(e.len-q.w/2-.4, Math.max(q.w/2+.4, (q.x-e.a[0])*e.u[0]+(q.z-e.a[1])*e.u[1])), d = Math.hypot(q.x-e.a[0]-e.u[0]*s, q.z-e.a[1]-e.u[1]*s); if (e.len > q.w+.8 && (!best || d < best.d)) best = { d, e, s }; }
    const { e, s } = best; return { ...q, x: e.a[0]+e.u[0]*s, z: e.a[1]+e.u[1]*s, u: e.u, n: e.n, kind: 'site' }; });
}
function build({ city, dark, snow, wet, stuff, noise }, q) {
  const T = THREE, { Parts } = CarModel, M = Shops.M, g = new T.Group, k = new Parts, rnd = city.random(4127), W = q.w, bays = Math.round(W/2), y0 = city.ground(q.x+q.n[0]*.8, q.z+q.n[1]*.8), turn = Math.atan2(q.n[0], q.n[1]); g.position.set(q.x, y0, q.z); g.rotation.y = turn;
  const steel = () => ['#7d7a72','#86817a','#726c62','#8a7a68'][Math.floor(rnd()*4)], plank = () => ['#a08258','#93764f','#ab8f66','#86694a'][Math.floor(rnd()*4)], rust = '#6d4a36', V = (x, y, z) => new T.Vector3(x, y, z), up = V(0, 1, 0);
  const pipe = (a, b, r = .024, c = steel()) => { const d = b.clone().sub(a), l = d.length(); k.add(new T.CylinderGeometry(r, r, l, 7), c, new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(up, d.normalize())).setPosition(a.clone().add(b).multiplyScalar(.5))); };
  const clamp = (x, y, z) => k.box(x, y, z, .075, .085, .075, rust), low = (x, z) => { const s = Math.sin(turn), c = Math.cos(turn); return city.ground(q.x+x*c+z*s, q.z-x*s+z*c)-y0; }, xs = Array.from({ length: bays+1 }, (_, i) => -W/2+W*i/bays), Z = [.28, DEEP], TOP = LIFT*LIFTS+.35;
  k.of('metal'); for (const x of xs) for (const z of Z) { const f = low(x, z); pipe(V(x, f, z), V(x, z > 1 ? TOP+rnd()*.5 : TOP-.5, z)); k.box(x, f+.012, z, .16, .024, .16, rust); }
  for (let l = 0; l <= LIFTS; l++) { const y = l ? l*LIFT-.07 : .22; for (const z of Z) { pipe(V(-W/2-.25-rnd()*.2, y, z), V(W/2+.25+rnd()*.2, y, z)); for (const x of xs) clamp(x, y, z); } for (const x of xs) pipe(V(x, y+.05, .08), V(x, y+.05, DEEP+.18+rnd()*.12)); }
  for (let l = 1; l <= LIFTS; l++) for (const h of [.5, 1]) if (l*LIFT+h < TOP+.2) { pipe(V(-W/2-.15, l*LIFT+h, DEEP), V(W/2+.15, l*LIFT+h, DEEP), .02); for (const x of xs) clamp(x, l*LIFT+h, DEEP); } // hand rails
  for (let l = 0; l < LIFTS; l++) for (let b = l%2; b < bays; b += 2) pipe(V(xs[b], l*LIFT+.1, DEEP+.05), V(xs[b+1], (l+1)*LIFT-.15, DEEP+.05), .02);
  // Decks: loose planks, no two alike, with a gap for the ladder, and a board along the edge.
  k.of('wood'); const gap = l => l%2 ? W/2-1.05 : -W/2+1.05; for (let l = 1; l <= LIFTS; l++) for (let j = 0; j < 4; j++) { const z = .36+j*.235; for (let x = -W/2-.1; x < W/2-.2;) { const n = Math.min(W/2+.2-x, 2+rnd()*2), a = x, b = x+n; const cut = j < 2 && l > 0 ? [gap(l)-.4, gap(l)+.4] : null, put = (p, r) => { if (r-p > .15) k.box((p+r)/2, l*LIFT+rnd()*.012, z, r-p-.015, .042, .222, plank(), (rnd()-.5)*.012); }; if (cut && a < cut[1] && b > cut[0]) { put(a, cut[0]); put(cut[1], b); } else put(a, b); x = b; } }
  for (let l = 1; l <= LIFTS; l++) k.box(0, l*LIFT+.11, DEEP-.045, W+.2, .18, .025, plank());
  for (let l = 0; l < LIFTS; l++) { const x = gap(l+1), y = l ? l*LIFT+.02 : low(x, .7), a = V(x, y, .92), b = V(x, (l+1)*LIFT+.85, .36), d = b.clone().sub(a), n = 9; for (const s of [-.19, .19]) pipe(a.clone().add(V(s, 0, 0)), b.clone().add(V(s, 0, 0)), .026, '#8d6c45'); for (let i = 0; i < n; i++) { const p = a.clone().addScaledVector(d, (i+.6)/n); pipe(p.clone().add(V(-.2, 0, 0)), p.clone().add(V(.2, 0, 0)), .015, '#94744d'); } }
  // A beam with a pulley, the rope and a bucket on its way up.
  { const x = W/2-.35, y = TOP+.1; k.of('metal'); pipe(V(x, y, .1), V(x, y, DEEP+.85), .028); k.disc(x, y-.13, DEEP+.7, .1, .035, '#4d4a45', 'x', 14); for (const [s, foot] of [[-.1, 3.1], [.1, .9]]) pipe(V(x, y-.13, DEEP+.7+s), V(x, foot, DEEP+.7+s), .009, '#b7a47c'); k.add(new T.CylinderGeometry(.15, .115, .26, 12, 1), '#5c5f5b', M(x, 2.86, DEEP+.6)).add(new T.TorusGeometry(.14, .006, 4, 12, Math.PI), '#3a3a37', M(x, 2.98, DEEP+.6)); }
  // On the decks: bricks, buckets, a sack; on the ground: a tub for the mortar, sacks of lime, bricks, spare planks.
  const brick = (x, y, z, n, m) => { k.of('stone'); for (let l = 0; l < m; l++) for (let i = 0; i < n; i++) k.box(x+i*.13+rnd()*.01, y+.035+l*.066, z+(rnd()-.5)*.02, .118, .058, .25, ['#a5583e','#b06a4c','#96503a','#b87a58'][Math.floor(rnd()*4)], (rnd()-.5)*.05); }, bucket = (x, y, z) => { k.of('metal').add(new T.CylinderGeometry(.14, .11, .24, 12), '#62645f', M(x, y+.12, z)).disc(x, y+.238, z, .125, .01, '#b9b2a2', 'y', 12); }, sack = (x, y, z, r) => { k.of('cloth').add(new T.SphereGeometry(.26, 9, 6).scale(1.25, .42, .85), '#c9bda2', M(x, y+.1, z, 0, r)); };
  brick(-1.6, LIFT+.03, 1.0, 4, 3); bucket(.9, LIFT+.03, .95); bucket(-2.4, LIFT*2+.03, .9); sack(1.5, LIFT*2+.03, .98, .2); brick(2.2, LIFT*3+.03, 1.0, 3, 2);
  { const f = low(-W/2+1.2, 2), x = -W/2+1.1, z = 2.15; k.of('wood'); for (const [a, b, w, d] of [[x, z-.36, 1.25, .035], [x, z+.36, 1.25, .035], [x-.62, z, .035, .72], [x+.62, z, .035, .72]]) k.box(a, f+.13, b, w, .26, d, '#8a7150'); k.of('stone').box(x, f+.15, z, 1.2, .02, .68, '#b0a897'); k.add(new T.SphereGeometry(.3, 10, 6, 0, 7, 0, 1.4).scale(1.4, .5, .9), '#b8b09e', M(x+.12, f+.13, z)); bucket(x+.95, f, z+.15);
    for (const [i, h, r] of [[0, 0, .1], [.52, 0, -.12], [.24, .19, .06]]) sack(1.6+i, low(1.8, 1.75)+h, 1.8, r); brick(-.4, low(0, 1.8), 1.75, 6, 5); k.of('wood'); for (let i = 0; i < 4; i++) k.box(.2+rnd()*.15, low(.2, .75)+.03+i*.045, .72+(i%2)*.1, 3.1+rnd()*.4, .04, .2, plank(), (rnd()-.5)*.04); }
  k.of(); const m = new T.Mesh(k.geo(), stuff); m.castShadow = m.receiveShadow = true; g.add(m);
  // Canvas tied to the rails on the upper floors, against the dust.
  for (const [x, l, w] of [[-W/2+.12, 3, 1.75], [-W/2+2.05, 4, 1.85], [.15, 3, 1.75], [W/2-1.95, 4, 1.7]]) { const c = Water.cloth('sheet', w, rnd, ['#b3a37f','#a89a78','#bdb08e'][Math.floor(rnd()*3)]); c.scale.y = 1.35; c.position.set(x, l*LIFT+(l === 4 ? .95 : 1), DEEP+.05); g.add(c); }
  return g;
}
root.Site = { find, build, DEEP, LIFT };
})(typeof module === 'undefined' ? window : module.exports);
