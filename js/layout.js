// Tools that keep the town from looking like a grid: cut a street through a block of houses, and bend whole streets sideways.
(function (root) {
'use strict';
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, ease = (x, a, b) => { const t = clamp((x-a)/(b-a), 0, 1); return t*t*(3-2*t); };
const within = (poly, x, z) => { let c = false; for (let i = 0, j = poly.length-1; i < poly.length; j = i++) { const [a, b] = poly[i], [p, q] = poly[j]; if ((b > z) !== (q > z) && x < (p-a)*(z-b)/(q-b)+a) c = !c; } return c; };

// A soft curve through a few points, one point about every "step" metres.
function curve(pts, step = 6) {
  const out = [], at = i => pts[clamp(i, 0, pts.length-1)];
  for (let i = 0; i < pts.length-1; i++) { const [a, b, c, d] = [at(i-1), at(i), at(i+1), at(i+2)], n = Math.max(1, Math.round(Math.hypot(c[0]-b[0], c[1]-b[1])/step)); for (let k = 0; k < n; k++) { const t = k/n, u = t*t, v = u*t; out.push([0, 1].map(j => .5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*u+(3*b[j]-a[j]-3*c[j]+d[j])*v))); } }
  out.push(pts.at(-1).slice()); return out;
}
// The same line moved "off" metres to the right of the way it runs.
function beside(path, off) {
  const side = (a, b) => { const l = Math.hypot(b[0]-a[0], b[1]-a[1])||1; return [-(b[1]-a[1])/l, (b[0]-a[0])/l]; };
  return path.map((p, i) => { const a = i ? side(path[i-1], p) : null, b = i < path.length-1 ? side(p, path[i+1]) : null, n = a && b ? [a[0]+b[0], a[1]+b[1]] : a||b, k = a && b ? off*2/Math.max(.5, n[0]**2+n[1]**2) : off; return [p[0]+n[0]*k, p[1]+n[1]*k]; });
}
// Where a line first enters and last leaves a block: [place on the outline, place on the line, point].
function crossings(poly, line) {
  const out = []; for (let j = 0; j < line.length-1; j++) for (let i = 0; i < poly.length; i++) { const [a, b] = line[j], [c, d] = line[j+1], [p, q] = poly[i], [r, s] = poly[(i+1)%poly.length], m = (c-a)*(s-q)-(d-b)*(r-p); if (Math.abs(m) < 1e-9) continue; const t = ((p-a)*(s-q)-(q-b)*(r-p))/m, u = ((p-a)*(d-b)-(q-b)*(c-a))/m; if (t >= 0 && t < 1 && u >= 0 && u < 1) out.push([i+u, j+t, [a+(c-a)*t, b+(d-b)*t]]); }
  return out.sort((a, b) => a[1]-b[1]);
}
// Sharp corners of houses are cut off, as builders did.
function blunt(poly) {
  return poly.flatMap((p, i) => { const a = poly[(i+poly.length-1)%poly.length], b = poly[(i+1)%poly.length], u = [a[0]-p[0], a[1]-p[1]], v = [b[0]-p[0], b[1]-p[1]], l = Math.hypot(...u), m = Math.hypot(...v), k = (u[0]*v[0]+u[1]*v[1])/l/m; if (k < .45) return [p]; const d = Math.min(2.6, l*.45, m*.45); return [[p[0]+u[0]/l*d, p[1]+u[1]/l*d], [p[0]+v[0]/m*d, p[1]+v[1]/m*d]]; });
}
// Cuts a way "wide" metres across through every block that the path crosses from one side to the other.
function cut(blocks, path, wide) {
  const L = beside(path, -wide/2), R = beside(path, wide/2);
  return blocks.flatMap(poly => {
    const l = crossings(poly, L), r = crossings(poly, R); if (l.length < 2 || r.length < 2) return [poly];
    const half = (line, x, other) => { // along the new wall, then round the block on the side away from the other wall
      const s = x[0], e = x.at(-1), n = poly.length, wall = [s[2], ...line.slice(Math.floor(s[1])+1, Math.floor(e[1])+1), e[2]]; const go = dir => { const out = []; let u = e[0], left = dir > 0 ? (s[0]-u+n)%n : (u-s[0]+n)%n, met = false; for (const o of [other[0][0], other.at(-1)[0]]) if ((dir > 0 ? (o-u+n)%n : (u-o+n)%n) < left) met = true; if (met) return null; for (let i = dir > 0 ? Math.floor(u)+1 : Math.ceil(u)-1; dir > 0 ? i < u+left : i > u-left; i += dir) out.push(poly[(i+n)%n]); return out; };
      const rest = go(1)||go(-1); return blunt([...wall, ...(rest||[])].filter((p, i, a) => { const q = a[(i+1)%a.length]; return Math.hypot(p[0]-q[0], p[1]-q[1]) > .05; }));
    };
    return [half(L, l, r), half(R, r, l)];
  });
}
// Breaks the long walls of a block into pieces of about "step" metres, so that they can follow a bend. Shops keep their piece of wall whole.
function pieces(poly, shops, step = 7) {
  return poly.flatMap((a, i) => { const b = poly[(i+1)%poly.length], len = Math.hypot(b[0]-a[0], b[1]-a[1]), u = [(b[0]-a[0])/len, (b[1]-a[1])/len], n = Math.max(1, Math.round(len/step)), own = shops.map(s => [(s.x-a[0])*u[0]+(s.z-a[1])*u[1], Math.abs((s.z-a[1])*u[0]-(s.x-a[0])*u[1]), s.w/2+.5]).filter(s => s[1] < .5 && s[0] > 0 && s[0] < len); const out = [a];
    const at = Array.from({ length: n-1 }, (_, k) => (k+1)*len/n).filter(s => !own.some(o => Math.abs(o[0]-s) < o[2])); for (const o of own) for (const s of [o[0]-o[2], o[0]+o[2]]) if (s > 1.5 && s < len-1.5 && !at.some(q => Math.abs(q-s) < 1.5)) at.push(s); at.sort((p, q) => p-q); for (const s of at) out.push([a[0]+u[0]*s, a[1]+u[1]*s]); return out; });
}
// A line with a point at least every "step" metres.
const fine = (path, step = 4) => path.flatMap((p, i) => { if (!i) return [p]; const q = path[i-1], n = Math.ceil(Math.hypot(p[0]-q[0], p[1]-q[1])/step); return Array.from({ length: n }, (_, k) => [q[0]+(p[0]-q[0])*(k+1)/n, q[1]+(p[1]-q[1])*(k+1)/n]); });
// Moves streets sideways. Each entry: { x: where a north-south street lies } or { z: for an east-west one }, from, to, by (metres), waves (half waves between from and to), reach (how far beside it the ground still moves, 40).
// The street itself moves as one, the ground beside it less and less.
function bender(streets) {
  const shift = (s, across, along) => { if (along <= s.from || along >= s.to) return 0; const t = (along-s.from)/(s.to-s.from), d = Math.abs(across), near = 1-ease(d, 9, s.reach||40); return near <= 0 ? 0 : s.by*near*Math.sin(t*Math.PI*(s.waves||1))*ease(Math.min(along-s.from, s.to-along), 0, 14); };
  const bend = (x, z) => { let X = x, Z = z; for (const s of streets) if (s.x !== undefined) X += shift(s, x-s.x, z); else Z += shift(s, z-s.z, x); return [X, Z]; };
  const turn = (x, z, h) => { const e = .5, s = Math.sin(h)*e, c = -Math.cos(h)*e, [a, b] = bend(x-s, z-c), [p, q] = bend(x+s, z+c); return Math.atan2(p-a, b-q); }; // a heading there, after bending
  return { bend, turn, line: path => fine(path).map(p => bend(...p)) };
}
root.Layout = { curve, beside, cut, blunt, pieces, fine, bender, within, ease };
})(typeof module === 'undefined' ? window : module.exports);
