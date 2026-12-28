// Life at the windows. Now and then a woman near the player's way opens a window and takes in the washing or waters her flowers,
// or she opens or closes the shutters. The class Sills decides who, where and when, without graphics; "view" draws it.
// A place is a window from facade.js: { kind, x, z, y, n, w, h, ... }, y is the height of its sill.
(function (root) {
'use strict';
const FIRST = [16, 10], NEXT = [30, 30], PIECE = 1.8, clamp = (x, a, b) => x < a ? a : x > b ? b : x, ease = t => { t = clamp(t, 0, 1); return t*t*(3-2*t); }, mix = (a, b, t) => a+(b-a)*t;
const span = (t, a, b) => ease((t-a)/(b-a)); // 0 before a, 1 after b, smooth between
const length = w => w.kind === 'wash' ? 2.2+PIECE*(w.pieces||3)+2 : w.kind === 'water' ? 10.4 : w.kind === 'open' ? 8.6 : 5.4;
class Sills {
  // wet: rain or snow, dark: night. Then nobody waters flowers or hangs out washing, but shutters are always opened and closed.
  constructor(city, places, { wet = false, dark = false, seed = 60271 } = {}) {
    let luck = seed; const dice = this.dice = () => (luck = luck*16807%2147483647)/2147483647; this.city = city; this.now = null; this.seen = 0; this.done = new Set; this.wait = FIRST[0]+dice()*FIRST[1];
    this.places = places.filter(w => w.kind === 'open' || w.kind === 'close' ? !(dark && w.kind === 'open') : !wet && !dark);
  }
  clear(a, b) { const l = Math.hypot(b[0]-a[0], b[1]-a[1]), n = Math.ceil(l/.6); for (let i = 1; i < n; i++) if (this.city.inside(a[0]+(b[0]-a[0])*i/n, a[1]+(b[1]-a[1])*i/n)) return false; return true; }
  // How good a window is to look at from where the player will be: 0 is not at all.
  worth(w, c) {
    if (this.done.has(w)) return 0; const x = w.x+w.n[0]*.7, z = w.z+w.n[1]*.7, dx = x-c.p[0], dz = z-c.p[2], d = Math.hypot(dx, dz); if (d < 13 || d > 44) return 0;
    const ahead = (dx*Math.sin(c.heading)-dz*Math.cos(c.heading))/d, faces = -(dx*w.n[0]+dz*w.n[1])/d; return ahead < .75 || faces < .12 || !this.clear([c.p[0], c.p[2]], [x, z]) ? 0 : (1.3-Math.abs(d-26)/26)*(.4+faces);
  }
  start(c) {
    const list = this.places.map(w => [w, this.worth(w, c)]).filter(q => q[1] > 0); if (!list.length) return false;
    const kinds = [...new Set(list.map(q => q[0].kind))].sort(), fresh = kinds.filter(k => k !== this.last), kind = (fresh.length ? fresh : kinds)[Math.floor(this.dice()*(fresh.length||kinds.length))], own = list.filter(q => q[0].kind === kind); // not the same thing twice in a row if there is another
    let r = this.dice()*own.reduce((s, q) => s+q[1], 0); const w = own.find(q => (r -= q[1]) <= 0)?.[0]||own[0][0]; this.last = kind; this.done.add(w); this.seen++; this.now = { w, t: 0, long: length(w), look: Math.floor(this.dice()*997) }; return true;
  }
  step(dt, c) {
    if (this.now) { this.now.t += dt; if (this.now.t >= this.now.long) { this.now = null; this.wait = NEXT[0]+this.dice()*NEXT[1]; } return; }
    if ((this.wait -= dt) <= 0 && !this.start(c)) this.wait = .6;
  }
}
// How far everything is at time t: the two window leaves (0 shut, 1 open), her place (0 back in the room, 1 at the sill), how far she
// leans out, and the shutters (0 shut, 1 folded back).
function acts(kind, t, long) {
  if (kind === 'wash' || kind === 'water') return { pane: span(t, 0, 1.1)*(1-span(t, long-1.1, long)), at: span(t, .7, 1.8)*(1-span(t, long-2, long-.9)), lean: kind === 'water' ? .3*span(t, 1.6, 2.3)*(1-span(t, long-2.5, long-1.8)) : span(t, 1.7, 2.3)*(1-span(t, long-2.4, long-1.8)), leaf: 1 };
  if (kind === 'open') return { pane: 1-span(t, long-1.1, long), at: span(t, .9, 1.9)*(1-span(t, long-2, long-.9)), lean: .55*span(t, 2.1, 3)*(1-span(t, long-2.8, long-2)), leaf: span(t, .2, 2) };
  return { pane: span(t, 0, 1), at: span(t, .6, 1.5)*(1-span(t, 3.1, 4.2)), lean: .8*span(t, 1.4, 2.1)*(1-span(t, 2.7, 3.7)), leaf: 1-span(t, 2.5, 4.6) };
}
root.Sills = { Sills, acts, length, PIECE };
if (typeof THREE === 'undefined') return;

const T = THREE, M = (x, y, z, rx = 0, ry = 0, rz = 0) => new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz)).setPosition(x, y, z);
// The open window: the glass built into the front is taken out, and in its place comes a dark room with two window leaves that swing into it.
const DEEP = .2, ROOM = 1.5; let dim = null, glass = null;
function panes(w, mat) {
  const g = new T.Group, W = w.w/2-.004, H = w.h, C = '#'+w.frame.getHexString(), room = new T.Mesh(new T.BoxGeometry(w.w+.04, H+.04, ROOM).translate(0, H/2, -DEEP-ROOM/2-.004), dim ??= [0, 1, 2, 3, 4, 5].map(i => new T.MeshBasicMaterial({ color: i === 3 ? '#0d0a07' : '#080706', side: T.BackSide, visible: i !== 4 }))); g.add(room); // side 4 looks to the street
  glass ??= new T.MeshStandardMaterial({ color: '#1b2226', roughness: .07, metalness: .1, transparent: true, opacity: .72, side: T.DoubleSide });
  const hinges = [-1, 1].map(side => { const k = new CarModel.Parts, h = new T.Group, mid = -side*W/2, F = .055, D = .035; k.of('wood').box(-side*F/2, H/2, 0, F, H, D, C).box(-side*(W-F/2), H/2, 0, F, H, D, C); for (const y of [F/2+.01, H-F/2]) k.box(mid, y, 0, W, F, D, C); for (let i = 1; i < w.bars; i++) k.box(mid, H*i/w.bars, 0, W, .026, D*.7, C); k.of(); const m = new T.Mesh(k.geo(), mat); m.castShadow = m.receiveShadow = true; const p = new T.Mesh(new T.PlaneGeometry(W, H).translate(mid, H/2, 0), glass); p.renderOrder = 2; h.add(m, p); h.position.set(side*w.w/2, 0, -DEEP+.02); g.add(h); return h; });
  g.turn = open => hinges.forEach((h, i) => { h.rotation.y = (i ? -1 : 1)*open*1.5; }); return g;
}
// A pair of shutters that can move, in place of the ones built into the front.
function leaves(w, mat) {
  const W = w.w/2-.006, H = w.h-.025, g = new T.Group, C = '#'+w.tint.getHexString(); g.hinges = [-1, 1].map(side => { const k = new CarModel.Parts, h = new T.Group, x = -side*W/2; k.of('wood').box(x, H/2+.015, .0175, W-.02, H-.02, .012, '#'+w.tint.clone().multiplyScalar(.7).getHexString()); for (let y = .115; y < H-.075; y += .048) if (Math.abs(y-H/2) > .045) k.add(new T.BoxGeometry(W-.09, .052, .007), C, M(x, y, .0175, .6)); k.box(x, .05, .02, W, .07, .042, C).box(x, H-.02, .02, W, .07, .042, C).box(x, H/2, .02, W, .06, .042, C); for (const q of [-side*.025, -side*(W-.025)]) k.box(q, H/2+.015, .02, .05, H, .042, C); k.of(); const m = new T.Mesh(k.geo(), mat); m.castShadow = m.receiveShadow = true; h.add(m); g.add(h); return h; });
  g.turn = open => g.hinges.forEach((h, i) => { const side = i ? 1 : -1, c = Math.cos(open[i]); h.position.set(side*(w.w/2-.004), 0, -.045+((w.framed ? .1 : .062)+.035)*(1-c)/2); h.rotation.y = side*open[i]; });
  // Where a hand can take hold of a leaf: r is how far from the hinge.
  g.grip = (i, open, r, y) => { const side = i ? 1 : -1; return [side*(w.w/2-r*Math.cos(open)), y, -.075+r*Math.sin(open)]; }; return g;
}
function can(mat) { // a tin watering can, held by its handle: the origin is where the hand is, the spout points along x
  const k = new CarModel.Parts, tin = '#7f8a86'; k.of('metal').add(new T.CylinderGeometry(.062, .072, .15, 16), tin, M(0, -.14, 0)).add(new T.TorusGeometry(.055, .008, 6, 16, Math.PI), tin, M(0, -.055, 0)).add(new T.CylinderGeometry(.009, .016, .25, 8).rotateZ(-.95), tin, M(.155, -.105, 0)).add(new T.CylinderGeometry(.03, .012, .035, 12).rotateZ(-.95), tin, M(.262, -.03, 0)).of(); const m = new T.Mesh(k.geo(), mat); m.castShadow = true; return m;
}
const drops = () => new T.InstancedMesh(new T.CylinderGeometry(.0022, .0022, .035, 4), new T.MeshStandardMaterial({ color: '#dfe8ea', roughness: .2, transparent: true, opacity: .75 }), 26);
function view(scene, city, places, o) {
  places = places.filter(w => { if (w.line) w.pieces = (w.line.group?.children||[]).filter(q => q.isMesh).length; return !w.line || w.pieces; });
  const g = new T.Group, women = Crowd.women(), live = new Sills(city, places, o), shows = [], mat = Surface.shade(new T.MeshStandardMaterial({ vertexColors: true, roughness: .82 }), 'plain'), X = { q: new T.Quaternion }; scene.add(g); let show = null;
  if (places.length) { const warm = new T.Group; warm.visible = false; warm.add(panes(places[0], mat), can(mat), drops()); g.add(warm); } // never seen: it makes the graphics card ready before the drive
  // The shutters built into the front share one shape with half a street, so their triangles are blanked out and put back.
  const blank = (list, off) => { for (const b of list) { const at = b.skin.made?.geometry.index; if (!at) continue; const [p, q] = b.part; if (off && !b.was) { b.was = at.array.slice(p, q); at.array.fill(0, p, q); } else if (!off && b.was) { at.array.set(b.was, p); b.was = null; } else continue; at.addUpdateRange(p, q-p); at.needsUpdate = true; } };
  const reset = w => { for (const q of w.line?.group?.children||[]) if (q.userData.home) { q.position.copy(q.userData.home); q.scale.set(1, 1, 1); q.visible = true; } };
  function open(now) {
    const w = now.w, s = { w, now, g: new T.Group, moves: w.kind === 'open' || w.kind === 'close' }; s.g.position.set(w.x, w.y, w.z); s.g.rotation.y = Math.atan2(w.n[0], w.n[1]); s.panes = panes(w, mat); s.g.add(s.panes); blank(w.glass, true);
    if (s.moves) { blank(w.leaves, true); s.leaves = leaves(w, mat); s.g.add(s.leaves); } if (w.kind === 'water') { s.can = can(mat); s.g.add(s.can); s.drops = drops(); s.drops.frustumCulled = false; s.g.add(s.drops); }
    if (w.kind === 'wash') { const L = w.line.group, d = L.position, dx = d.x-w.x, dz = d.z-w.z; s.off = [dx*w.n[1]-dz*w.n[0], d.y-w.y, dx*w.n[0]+dz*w.n[1]]; s.items = L.children.filter(q => q.isMesh); for (const q of s.items) { q.userData.home ??= q.position.clone(); q.geometry.computeBoundingBox(); q.userData.wide = q.geometry.boundingBox.max.x; } }
    s.woman = women.length ? Crowd.figure(s.g, women[now.look%women.length]) : null; g.add(s.g); shows.push(s); return s;
  }
  function pose(s, t) {
    const { w } = s, a = acts(w.kind, t, s.now.long), T0 = t, grab = [null, null]; let x = 0, lean = .06+a.lean*(w.kind === 'wash' ? 1 : .8), yaw = 0, nod = 0, down = w.kind === 'wash' ? a.lean : 0; s.panes.turn(a.pane);
    if (s.leaves) { const wide = w.angles, turn = wide.map((q, i) => (w.kind === 'open' ? Math.PI-.09-i*.05 : q)*a.leaf); s.leaves.turn(turn); s.turn = turn; if (w.kind === 'open' ? t > .2 && turn[0] < 1.75 : a.lean > .2 && turn[0] > .5 && t < 3.9) turn.forEach((q, i) => grab[1-i] = s.leaves.grip(i, q, w.w/2*.72, .42)); else if (w.kind === 'open') [0, 1].forEach(i => grab[i] = [i ? -.27 : .27, .035, .05]); }
    if (w.kind === 'wash') s.items.forEach((q, i) => { const u = t-2.2-i*PIECE, H = q.userData.home, wide = q.userData.wide; if (u <= 0) return; if (u >= PIECE) { q.visible = false; return; }
      const mid = s.off[0]+H.x+wide/2, near = clamp(mid, -.2, .2), slide = span(u, .45, .85), up = span(u, .85, 1.3), away = span(u, 1.25, 1.75), c = mix(mid, near, slide)*(1-up*.8), k = 1-.45*up; q.scale.set(k, 1-.55*up, 1); q.position.set(c-s.off[0]-wide*k/2, mix(0, .42, up)-.3*away, mix(0, -s.off[2]+.13, up)-.62*away);
      const reach = span(u, 0, .4)*(1-span(u, 1.5, 1.8)), y = s.off[1]+q.position.y, z = s.off[2]+q.position.z, half = Math.min(.24, wide*k*.42); x = clamp(c, -.16, .16)*reach; for (const h of [0, 1]) grab[h] = [c+(h ? -half : half), y+.015, z].map((v, j) => mix([h ? -.2 : .2, .2, .12][j], v, reach)); const rise = Math.max(up, 1-reach)*.8; lean = mix(lean, .3, rise); down *= 1-rise; nod = -.25*(1-up); });
    if (w.kind === 'water') { const k = span(t, 2.2, 3)*(1-span(t, s.now.long-3, s.now.long-2.3)), sweep = Math.sin(clamp((t-2.8)/(s.now.long-5.6), 0, 1)*Math.PI*1.5-Math.PI/2)*.5+.5, hx = mix(-.2, mix(-.4, .02, sweep), k), hy = mix(.3, .68, k), hz = mix(-.05, .2, k); x = mix(0, .06+.1*(sweep-.5), k); grab[1] = [hx, hy, hz]; grab[0] = [.27, .24, .1]; nod = -.35*k; yaw = -.12*k*(sweep-.5); s.pour = k; s.hand = [hx, hy, hz]; }
    if (w.kind === 'open') { const L = span(T0, 2.6, 3.4)*(1-span(T0, s.now.long-3, s.now.long-2.2)); yaw = Math.sin((T0-2.6)*1.35)*.75*L; }
    const back = 1-a.at; if (!s.woman) return; s.woman.visible = true; if (a.at < .002 && s.panes) { s.woman.hide(); if (s.can) s.can.visible = s.drops.visible = false; return; }
    const P = Doll.posed([x, (w.kind === 'water' ? .22 : .08-.08*down)-.006*Math.sin(t*2), -.17+.1*down-.8*back-.05*(1-a.lean)], Math.PI, { tilt: -.5*down,  chest: [-lean*(1-.4*down), -yaw*.25, 0], head: [lean*.55+nod, yaw, 0], armL: [.12, 0, -.06], armR: [.12, 0, .06], foreL: .35, foreR: .35 }); if (back < .5) grab.forEach((q, h) => q && Doll.grasp(P, q, 1, Math.PI, h ? 1 : -1)); s.woman.show(P, 0, null, X); s.woman.soles.visible = s.woman.under.visible = false;
    if (s.can) { const on = back < .9; s.can.visible = on; const tilt = -.62*s.pour; s.can.position.set(...s.hand); s.can.rotation.z = tilt; s.drops.visible = on && s.pour > .8; if (s.drops.visible) { const c = Math.cos(tilt), n = Math.sin(tilt), tx = s.hand[0]+.275*c+.02*n, ty = s.hand[1]+.275*n-.02*c, m = new THREE.Matrix4; for (let i = 0; i < 26; i++) { const u = (t*2.6+i/26+((i*7)%5)*.11)%1, r = ((i*5)%9)/9-.5, fall = u*.32; m.makeRotationZ(.25*(1-u)).setPosition(tx+.05*fall/.1*.35+r*.03, ty-fall*fall*2.4-.02*u, s.hand[2]+(((i*3)%7)/7-.5)*.05); s.drops.setMatrixAt(i, m); } s.drops.instanceMatrix.needsUpdate = true; } }
  }
  const close = s => { if (s.moves) { s.woman?.hide(); return; } blank(s.w.glass, false); g.remove(s.g); shows.splice(shows.indexOf(s), 1); drop(s); }; // moved shutters stay as they are
  const drop = s => s.g.traverse(q => { if (q.isMesh && !q.userData.shared) { q.geometry.dispose(); if (![mat, dim, glass].includes(q.material)) q.material.dispose(); } });
  return { live, get show() { return show; }, begin(w) { live.now = { w, t: 0, long: length(w), look: live.seen++ }; live.done.add(w); },
    update(dt, car, on) { if (on) live.step(dt, car); const now = live.now; if (show && show.now !== now) { pose(show, show.now.long); close(show); show = null; } if (now && !show) show = open(now); if (show) pose(show, now.t); },
    dispose() { for (const s of shows) { blank([...s.w.glass, ...s.w.leaves||[]], false); drop(s); } for (const w of places) reset(w); shows.length = 0; scene.remove(g); } };
}
root.Sills.view = view;
})(typeof module === 'undefined' ? window : module.exports);
