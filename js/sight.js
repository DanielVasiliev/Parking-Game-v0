// What can be seen from a place in the streets. Houses hide most of the town, so whatever stands behind them is not drawn.
(function () {
'use strict';
const T = THREE, C = 8, RAYS = 480, PAST = 44, NEAR = 50; // cell size, directions looked in, metres a view runs on over the first roof, and the circle that is always drawn
function make(city) {
  const [x0, z0, x1, z1] = city.def.bounds, W = Math.ceil(x1-x0), H = Math.ceil(z1-z0), solid = new Uint8Array(W*H), w = Math.ceil(W/C)+6, h = Math.ceil(H/C)+6, seen = new Uint8Array(w*h), things = []; let lx = 1e9, lz = 1e9;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) solid[i+j*W] = city.inside(x0+i+.5, z0+j+.5) ? 1 : 0;
  const cell = (x, z) => Math.min(w-1, Math.max(0, Math.floor((x-x0)/C)+3))+Math.min(h-1, Math.max(0, Math.floor((z-z0)/C)+3))*w;
  // Take charge of things that never move far. Big ones, spread over the town, stay as they are.
  function add(list) {
    const box = new T.Box3;
    for (const o of list) { if (o.isLight || box.setFromObject(o).isEmpty() || Math.max(box.max.x-box.min.x, box.max.z-box.min.z) > 60) continue; const cells = new Set; for (let x = box.min.x; ; x = Math.min(box.max.x, x+C)) { for (let z = box.min.z; ; z = Math.min(box.max.z, z+C)) { cells.add(cell(x, z)); if (z >= box.max.z) break; } if (x >= box.max.x) break; } things.push({ o, cells: [...cells] }); }
  }
  function look(x, z) {
    if (Math.hypot(x-lx, z-lz) < 1.5) return; lx = x; lz = z; seen.fill(0);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (Math.hypot(Math.max(0, Math.abs((i-2.5)*C+x0-x)-C/2), Math.max(0, Math.abs((j-2.5)*C+z0-z)-C/2)) < NEAR) seen[i+j*w] = 1;
    for (let r = 0; r < RAYS; r++) { const a = r/RAYS*Math.PI*2, c = Math.cos(a), s = Math.sin(a); let left = 1e9; for (let d = 1; d < 260 && left > 0; d++, left--) { const X = x+c*d, Z = z+s*d, i = Math.floor(X-x0), j = Math.floor(Z-z0), out = i < 0 || j < 0 || i >= W || j >= H; if (!out || left < 1e8) seen[cell(X, Z)] = 1; if (left > 1e8 && (out || solid[i+j*W])) left = PAST; } }
    for (const t of things) t.o.visible = t.cells.some(c => seen[c]);
  }
  return { add, look, sees: (x, z) => !!seen[cell(x, z)] };
}
window.Sight = { make };
})();
