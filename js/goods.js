// What stands in the street in the market and around the workshops: stalls with their goods, tyres, drums, timber, a hand cart, a petrol pump.
// Each function builds one thing around its own middle; world.js puts it in place. The front of a stall looks to -z.
(function () {
'use strict';
const T = THREE, { Parts } = CarModel, { M, ball, bottle } = Shops, CLOTH = [['#e6dcc0','#5d7a52'],['#e8dcc0','#a8503c'],['#ddd2b4','#b98a4e'],['#e3dac4','#5f7480']], WOOD = '#8a6a45';
const TONE = { frutta: ['#c8432f','#d98a2c','#7a9a3c','#e0c04a','#6a2f4c'], verdura: ['#6f8f4c','#5f7a4a','#8a9a5c','#a8663a','#d8cfae'], formaggi: ['#d8b45e','#e2cf98','#c89a48'], pane: ['#b5793c','#c48a48','#a86a32'], pesce: ['#8d9a9c','#a8786a','#77858a'] };
const heap = { // what lies on the table: (x, y, z) is the middle of a tray .5 by .4; "less" is after part of it rolled away
  frutta(k, x, y, z, i, l, r, less) { const c = TONE.frutta[i%5]; for (let n = 0; n < 9; n++) if (!less || n%2) ball(k, x+(n%3-1)*.13, y+.06+(n === 4 ? .06 : 0), z+(Math.floor(n/3)-1)*.11, .068, c, 1, 1, 1, 1); },
  verdura(k, x, y, z, i, leaves, r, less) { const c = TONE.verdura[i%5]; for (let n = 0; n < 5; n++) if (!less || n > 1) ball(k, x+(n%3-1)*.14, y+.06, z+(n > 2 ? .09 : -.08), .085, c, 1.1, .8, 1, 1); if (i%2) for (let n = 0; n < 3; n++) leaves.add(x+(n-1)*.14, y+.16, z, .11, '#6d8a52', 'broad', 2); },
  formaggi(k, x, y, z, i, l, r, less) { if (i%2) for (let j = 0; j < (less ? 2 : 3); j++) k.disc(x, y+.05+j*.1, z, .17-j*.02, .095, ['#d8b45e','#e2cf98','#c89a48'][j], 'y', 12); else for (let j = 0; j < 3; j++) ball(k, x+(j-1)*.15, y+.07, z+j%2*.08, .075, '#e8e0c8', 1, 1.1, 1, 1); },
  pane(k, x, y, z, i, l, r, less) { for (let j = less ? 2 : 0; j < 4; j++) ball(k, x+(j%2-.5)*.22, y+.05, z+(j > 1 ? .1 : -.09), .1, TONE.pane[(i+j)%3], 1.2, .7, .8, 1); },
  pesce(k, x, y, z, i, l, r, less) { k.box(x, y+.02, z, .48, .05, .38, '#c9d0ce'); for (let j = less ? 2 : 0; j < 4; j++) ball(k, x+(j%2)*.04, y+.065, z+(j-1.5)*.09, .05, TONE.pesce[i%3], 3.1, .7, .8, 1); },
  fiori(k, x, y, z, i, leaves, r) { k.add(new T.CylinderGeometry(.12, .09, .22, 10), ['#8b8f8a','#a0583c'][i%2], M(x, y+.11, z)); leaves.add(x, y+.3, z, .18, '#6d8a52', 'broad', 3); for (let j = 0; j < 6; j++) leaves.add(x+(r()-.5)*.26, y+.34+r()*.2, z+(r()-.5)*.26, .08+r()*.03, ['#c8485a','#e8e0d0','#e0b83a','#b45a9a','#d8743c'][i%5], j%2 ? 'posy' : 'bloom', 2); },
  panni(k, x, y, z, i) { k.of('cloth'); for (let j = 0; j < 4; j++) k.box(x, y+.03+j*.05, z, .42, .046, .32, ['#8398a4','#b9685a','#d3b77e','#7d8c74','#e9e2d2'][(i+j*2)%5]); k.of(); },
  vasi(k, x, y, z, i) { k.of('stone'); for (let j = 0; j < 2; j++) { const s = x+(j-.5)*.22, h = .2+(i+j)%3*.05; k.add(new T.CylinderGeometry(.09, .06, h, 10), ['#b0623f','#c9b58c','#7f8f86'][(i+j)%3], M(s, y+h/2, z)); k.disc(s, y+h, z, .1, .025, ['#b86a46','#d6c49c','#8c9c92'][(i+j)%3], 'y', 10); } k.of(); }
};
// One tray, (x, y, z) being the middle of it. back: it stands in the row behind, on a step.
function tray(k, goods, x, y, z, back, n, leaves, r, less) { if (goods !== 'panni' && goods !== 'fiori') k.of('wood').box(x, y-.01, z, .55, back ? .16 : .05, .42, '#a8834f'); k.of('wood'); (heap[goods]||heap.frutta)(k, x, y+(back ? .06 : .015), z, n, leaves, r, less); }
const make = {
  stall(k, p, leaves, noise, r, bare) { // a table on trestles under a striped cloth on four poles
    const [A, B] = CLOTH[p.cloth||0], w = 2.5, d = 1.2; k.of('wood'); k.box(0, .74, 0, w, .04, d-.1, WOOD); for (const x of [-1.05, 1.05]) for (const z of [-.42, .42]) k.box(x, .36, z, .05, .74, .05, '#7a5a3c'); k.box(0, .3, .1, w-.3, .03, .5, '#7a5a3c'); for (const x of [-w/2, w/2]) for (const [z, h] of [[-.72, 2.02], [.6, 2.4]]) k.disc(x, h/2, z, .024, h, '#7d6242', 'y', 6); for (const [z, y] of [[-.72, 2.02], [.6, 2.4]]) k.box(0, y, z, w+.1, .035, .035, '#7d6242');
    k.of('cloth'); { const n = 10, tilt = Math.atan2(.38, 1.32), L = 1.72; for (let i = 0; i < n; i++) { const c = i%2 ? B : A, x = -w/2-.1+(w+.2)*(i+.5)/n; k.add(new T.BoxGeometry((w+.2)/n, .014, L), c, M(x, 2.2, -.1, -tilt)); k.box(x, 1.86-(i%2)*.02, -.93, (w+.2)/n, .2, .012, c); } } k.box(0, .52, -d/2+.02, w, .46, .012, new T.Color(A).multiplyScalar(.82));
    k.of('wood'); if (!bare) for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) tray(k, p.goods, (i-1.5)*.6, .78+j*.12, -.27+j*.48, j, i*2+j*3, leaves, r);
    k.of(); k.disc(1.02, 1.1, .42, .1, .025, '#d8d4c4', 'y', 12).box(1.02, .98, .42, .12, .2, .12, '#5d605c'); if (p.goods === 'formaggi') for (let i = 0; i < 5; i++) k.disc(-.9+i*.3, 1.98, .3, .045, .3, i%2 ? '#8f4a3a' : '#c9a878', 'y', 7); if (p.goods === 'panni') { k.of('cloth'); for (let i = 0; i < 4; i++) k.box(-.9+i*.6, 1.78, .56, .5, .9, .015, ['#b9685a','#e9e2d2','#8398a4','#c9a86a'][i]); k.of(); } for (let i = 0; i < 2; i++) k.of('wood').box(-.7+i*.75, .13, -.86, .52, .22, .36, '#a07c4a').of(); if (p.goods === 'frutta' || p.goods === 'verdura') for (let i = 0; i < 2; i++) for (let n = 0; n < 6; n++) ball(k, -.7+i*.75+(n%3-1)*.14, .27, -.86+(n > 2 ? .08 : -.08), .07, ['#d8a03c','#7a9a3c'][i], 1, 1, 1, 1); },
  tyres(k, p) { for (let i = 0; i < (p.n||5); i++) { const x = Math.sin(i*2.1)*.03, z = Math.cos(i*3.3)*.03; k.add(new T.TorusGeometry(.225, .07, 7, 18).rotateX(Math.PI/2), i%2 ? '#26241f' : '#2e2b27', M(x, .07+i*.132, z)); } },
  drum(k, p) { const c = p.paint||'#5a6a5c'; k.of('metal').disc(0, .43, 0, .28, .86, c, 'y', 18); for (const y of [.02, .3, .57, .85]) k.disc(0, y, 0, .295, .03, new T.Color(c).multiplyScalar(.8), 'y', 18); k.disc(.12, .875, .05, .035, .02, '#2a2826', 'y', 8).of(); },
  timber(k, p) { k.of('wood'); for (const z of [-.9, 0, .9]) k.box(0, .05, z, .8, .1, .09, '#6b4a2e'); for (let j = 0; j < 5; j++) for (let i = 0; i < 4; i++) k.box(-.3+i*.2+(j%2)*.02, .135+j*.07, Math.sin(j*5+i*3)*.09, .18, .055, 2.5, ['#a8834f','#b8935c','#98744a','#b08a55'][(i*3+j)%4]); k.of(); },
  cart(k) { // two spoked wheels and a flat bed, resting on its legs
    k.of('wood'); k.box(0, .62, .1, .86, .05, 1.3, WOOD); for (const x of [-.43, .43]) k.box(x, .72, .1, .04, .16, 1.3, '#7a5a3c'); for (const x of [-.36, .36]) { k.box(x, .6, -.86, .045, .045, .9, '#7a5a3c'); k.box(x, .3, -.5, .045, .6, .045, '#7a5a3c'); } for (const x of [-.52, .52]) { k.add(new T.TorusGeometry(.4, .028, 6, 24).rotateY(Math.PI/2), '#3a332c', M(x, .42, .2)); for (let i = 0; i < 5; i++) k.add(new T.BoxGeometry(.025, .78, .035), '#7a5a3c', M(x, .42, .2, i*Math.PI/5)); k.disc(x, .42, .2, .06, .12, '#4a4038', 'x', 8); } k.disc(0, .42, .2, .025, 1.04, '#3a332c', 'x', 6).of(); },
  pump(k) { // for petrol, with a round glass on top
    k.of('metal').box(0, .06, 0, .56, .12, .46, '#8d8a80').box(0, .78, 0, .46, 1.32, .36, '#a8402f').box(0, 1.48, 0, .5, .08, .4, '#e2d8bc').box(0, 1.14, -.185, .32, .34, .012, '#e9e2cc').box(0, .62, -.185, .36, .5, .01, '#8f3426'); k.disc(0, 1.2, -.194, .11, .008, '#f4efe0', 'z', 16).box(.02, 1.22, -.2, .015, .1, .004, '#24211e'); k.add(new T.TorusGeometry(.17, .016, 6, 16, 4), '#1f1d1b', M(.27, .72, .02, 0, Math.PI/2, 0)); k.box(.27, 1.0, -.02, .06, .2, .07, '#77736a').of(); k.disc(0, 1.56, 0, .06, .1, '#c9c2ae', 'y', 10).add(new T.SphereGeometry(.17, 14, 10), '#f0ead6', M(0, 1.74, 0)); }
};
const FEET = { stall: [[0,0,2.8,1.9]], tyres: [[0,0,.85,.85]], drum: [[0,0,.8,.8]], timber: [[0,0,1.1,2.8]], cart: [[0,.2,1.3,1],[0,-.5,.9,.3]], pump: [[0,0,.75,.65]] }; // where they darken the ground

// What has slid off the stalls (crash.js moves it): each tray is a mesh of its own, and all that rolls about shares one, written anew while it moves.
class Spilt {
  constructor(root, stuff, random, snow) { Object.assign(this, { root, stuff, random, snow, trays: [], used: 0, list: null }); }
  begin() { // room for everything that can roll, made at the first spill
    const MOST = 200, ball = new T.SphereGeometry(1, 9, 6), n = ball.attributes.position.count, g = new T.BufferGeometry, ix = []; for (let i = 0; i < MOST; i++) for (const v of ball.index.array) ix.push(v+i*n);
    for (const k of ['position', 'normal', 'color']) g.setAttribute(k, new T.BufferAttribute(new Float32Array(MOST*n*3), 3)); g.setAttribute('stuff', new T.BufferAttribute(new Uint8Array(MOST*n), 1)); g.setIndex(ix); g.setDrawRange(0, 0);
    this.P = ball.attributes.position.array; this.n = n; this.each = ball.index.count; this.m = new T.Mesh(g, this.stuff); this.m.frustumCulled = false; this.m.castShadow = this.m.receiveShadow = true; this.root.add(this.m);
  }
  clear() { for (const m of this.trays) if (m) { this.root.remove(m); m.traverse(o => o.geometry?.dispose()); } this.trays = []; this.used = 0; this.m?.geometry.setDrawRange(0, 0); }
  update(list) {
    if (!list.length) { if (this.trays.length) this.clear(); return; } if (list !== this.list) { this.clear(); this.list = list; } if (!this.m) this.begin(); const { position: A, normal: B, color: C } = this.m.geometry.attributes, { P, n } = this, v = new T.Vector3, u = new T.Vector3, q = new T.Quaternion, tone = new T.Color; let slot = 0, wrote = false;
    list.forEach((k, i) => {
      if (k.kind === 'tray') { let m = this.trays[i]; if (!m) { const parts = new Parts, leaves = new Leaves(this.random, this.snow), y = k.goods === 'panni' || k.goods === 'fiori' ? (k.back ? -.06 : -.015) : k.back ? .09 : .035; tray(parts, k.goods, 0, y, 0, k.back, k.n, leaves, this.random, true); m = this.trays[i] = new T.Mesh(parts.geo(), this.stuff); const l = leaves.mesh(); if (l) m.add(l); m.castShadow = m.receiveShadow = true; this.root.add(m); } if (k.moved) { m.position.set(...k.p); m.quaternion.set(...k.q); k.moved = false; } return; }
      const at = slot++; this.trays[i] ??= null; if (!k.moved || at >= 200) return; k.moved = false; wrote = true; q.set(...k.q); if (at >= this.used) { this.used = at+1; tone.set(k.goods === 'crate' ? k.from.prop.fill : TONE[k.goods][k.n%TONE[k.goods].length]).multiplyScalar(.92+at%3*.06); for (let j = 0; j < n; j++) C.setXYZ(at*n+j, tone.r, tone.g, tone.b); C.needsUpdate = true; this.m.geometry.setDrawRange(0, this.used*this.each); }
      const [a, b, c] = k.half; for (let j = 0; j < n; j++) { const x = P[j*3], y = P[j*3+1], z = P[j*3+2]; v.set(x*a, y*b, z*c).applyQuaternion(q); A.setXYZ(at*n+j, v.x+k.p[0], v.y+k.p[1], v.z+k.p[2]); u.set(x/a, y/b, z/c).normalize().applyQuaternion(q); B.setXYZ(at*n+j, u.x, u.y, u.z); }
    }); if (wrote) A.needsUpdate = B.needsUpdate = true;
  }
}
window.Goods = { make, FEET, Spilt };
})();
