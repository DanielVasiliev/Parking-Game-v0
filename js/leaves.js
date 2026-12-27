// Plants: small cards with drawn leaves instead of solid shapes. Lit as one soft ball, so they read as foliage.
(function () {
'use strict';
const T = THREE; let sheet = null;
// Four pictures on one sheet: ivy, broad leaves, flowers, tree leaves.
function draw() {
  if (sheet) return sheet; const n = 512, c = document.createElement('canvas'); c.width = n*3; c.height = n*2; const g = c.getContext('2d'); let s = 11; const r = () => (s = s*16807%2147483647)/2147483647;
  const leaf = (x, y, l, w, a, light, notch) => { g.save(); g.translate(x, y); g.rotate(a); const q = g.createLinearGradient(-w, 0, w, 0), k = v => { v = Math.round(255*Math.min(1, v)); return `rgb(${v},${v},${v})`; }; q.addColorStop(0, k(light*.72)); q.addColorStop(.49, k(light*.9)); q.addColorStop(.51, k(light*1.02)); q.addColorStop(1, k(light*.84)); g.fillStyle = q; g.beginPath(); g.moveTo(0, 0);
    if (notch) { g.bezierCurveTo(-w*.4, -l*.02, -w*1.25, -l*.1, -w, -l*.4); g.quadraticCurveTo(-w*.5, -l*.42, -w*.62, -l*.66); g.quadraticCurveTo(-w*.2, -l*.66, 0, -l); g.quadraticCurveTo(w*.2, -l*.66, w*.62, -l*.66); g.quadraticCurveTo(w*.5, -l*.42, w, -l*.4); g.bezierCurveTo(w*1.25, -l*.1, w*.4, -l*.02, 0, 0); } else { g.bezierCurveTo(-w*1.15, -l*.25, -w*.8, -l*.75, 0, -l); g.bezierCurveTo(w*.8, -l*.75, w*1.15, -l*.25, 0, 0); }
    g.fill(); g.strokeStyle = k(light*1.22); g.lineWidth = Math.max(1, l*.022); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -l*.93); for (const v of [.3, .5, .7]) { g.moveTo(0, -l*v*.8); g.lineTo(-w*.55, -l*v-l*.08); g.moveTo(0, -l*v*.8); g.lineTo(w*.55, -l*v-l*.08); } g.globalAlpha = .5; g.stroke(); g.restore(); };
  const cell = (i, j, fn) => { g.save(); g.beginPath(); g.rect(i*n, j*n, n, n); g.clip(); g.translate(i*n+n/2, j*n+n/2); fn(); g.restore(); };
  const spread = (count, reach, size, slim, notch) => { for (let i = 0; i < count; i++) { const f = i/count, d = Math.sqrt(1-f)*reach*(.75+r()*.35), a = r()*6.283, l = size*(.75+r()*.5); leaf(Math.cos(a)*d*.86, Math.sin(a)*d*.86, l, l*slim, a+Math.PI/2+(r()-.5)*1.7, .42+f*.42+r()*.14, notch); } };
  cell(0, 0, () => spread(46, 200, 92, .46, true)); cell(1, 0, () => spread(34, 190, 120, .3, false));
  cell(0, 1, () => { for (let i = 0; i < 44; i++) { const f = i/44, d = Math.sqrt(1-f)*205, a = r()*6.283, x = Math.cos(a)*d, y = Math.sin(a)*d, q = 24+r()*12, t = r()*6; for (let p = 0; p < 5; p++) { const b = t+p*1.257, v = Math.round((.6+f*.3+r()*.12)*255); g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.ellipse(x+Math.cos(b)*q*.62, y+Math.sin(b)*q*.62, q*.62, q*.42, b, 0, 7); g.fill(); } g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, q*.2, 0, 7); g.fill(); } });
  cell(1, 1, () => spread(120, 215, 62, .27, false));
  cell(2, 0, () => spread(90, 200, 66, .55, false)); // small round leaves on a pot plant or a window box
  cell(2, 1, () => { for (let i = 0; i < 60; i++) { const x = (r()-.5)*230, l = 200+r()*260, b = (r()-.5)*260, v = Math.round((.45+i/60*.45+r()*.1)*255); g.strokeStyle = `rgb(${v},${v},${v})`; g.lineCap = 'round'; g.lineWidth = 6+r()*7; g.beginPath(); g.moveTo(x*.5, 250); g.quadraticCurveTo(x*.6, 250-l*.6, x+b*.6, 250-l); g.stroke(); } });
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return sheet = t;
}
const CELL = { ivy: [0, .5], broad: [1/3, .5], small: [2/3, .5], bloom: [0, 0], tree: [1/3, 0], grass: [2/3, 0] };
class Leaves {
  constructor(random, snow) { this.p = []; this.n = []; this.t = []; this.c = []; this.i = []; this.r = random; this.snow = snow; }
  // A tuft at x, y, z: a few cards turned every way inside a ball of radius r. "out" pushes them flat against a wall.
  add(x, y, z, r, color, cell = 'ivy', cards = 4, out = null) {
    const k = new T.Color(color), [u, v] = CELL[cell], N = new T.Vector3, X = new T.Vector3, Y = new T.Vector3, P = new T.Vector3;
    for (let i = 0; i < cards; i++) {
      N.set(this.r()-.5, (this.r()-.35)*.8, this.r()-.5).normalize(); if (out) N.addScaledVector(out, .9).normalize(); X.set(this.r()-.5, this.r()-.5, this.r()-.5).cross(N).normalize(); Y.crossVectors(N, X); if (cell === 'grass') { N.set(this.r()-.5, 0, this.r()-.5).normalize(); Y.set(0, 1, 0); X.crossVectors(Y, N); } const s = r*(1.15+this.r()*.4), o = this.p.length/3, l = .8+this.r()*.35, d = r*.35, cx = x+N.x*d, cy = y+N.y*d, cz = z+N.z*d;
      for (const [a, b] of [[-1,-1],[1,-1],[1,1],[-1,1]]) { P.set(cx, cy, cz).addScaledVector(X, a*s).addScaledVector(Y, b*s); this.p.push(P.x, P.y, P.z); P.sub({ x, y: y-r*.6, z }).normalize(); this.n.push(P.x, P.y, P.z); this.t.push(u+(a+1)/6*.98+.003, v+(b+1)/4*.98+.005); const w = this.snow ? Math.max(0, P.y)*.75 : 0, sh = l*(.72+.28*(P.y*.5+.5)); this.c.push(k.r*sh*(1-w)+.75*w, k.g*sh*(1-w)+.8*w, k.b*sh*(1-w)+.84*w); }
      this.i.push(o, o+1, o+2, o, o+2, o+3);
    } return this;
  }
  mesh() { if (!this.i.length) return null; const g = new T.BufferGeometry; g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(this.t, 2)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i); const m = new T.Mesh(g, stuff()); m.castShadow = m.receiveShadow = true; m.userData.shared = 'map'; m.customDepthMaterial = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: draw(), alphaTest: .4 }); return m; }
}
const stuff = () => { const m = Surface.shade(new T.MeshStandardMaterial({ map: draw(), vertexColors: true, alphaTest: .4, side: T.DoubleSide, roughness: .78 }), 'car'), was = m.onBeforeCompile, key = m.customProgramCacheKey; // both sides of a card share the soft normal of the tuft
  m.onBeforeCompile = s => { was(s); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);'); }; m.customProgramCacheKey = () => key()+'leaf'; return m; };
// The same for a whole town: one mesh per square of it, so what is out of sight costs nothing.
class Grove { constructor(...a) { this.a = a; this.cells = new Map; } add(x, y, z, ...o) { const id = Math.floor(x/30)+','+Math.floor(z/30); if (!this.cells.has(id)) this.cells.set(id, new Leaves(...this.a)); this.cells.get(id).add(x, y, z, ...o); return this; } meshes() { return [...this.cells.values()].map(c => c.mesh()).filter(Boolean); } }
window.Leaves = Leaves; window.Grove = Grove;
})();
