// A room built across the street between two houses, with a vault to drive under. It leans on the house walls at both ends.
(function () {
'use strict';
const T = THREE;
// k: { city, rnd, dark, lit, materials }. Returns { root, near(x, z) }.
function build(k, def) {
  const { city, rnd, dark, lit } = k, what = (n, c) => { c = new T.Color(c); c.what = Surface.WHAT[n]; return c; }, tone = (c, m) => { const d = c.clone().multiplyScalar(m); d.what = c.what; return d; };
  const [ax, az] = def.a, [bx, bz] = def.b, L = Math.hypot(bx-ax, bz-az), u = [(bx-ax)/L, (bz-az)/L], n = [-u[1], u[0]], D = def.deep/2, y0 = city.ground((ax+bx)/2, (az+bz)/2);
  const SPRING = 2.45, CROWN = 4.15, SILL = 4.75, H = 7.75, PIER = .13, N = 22, sk = {}; for (const m of ['wall', 'roof', 'trim', 'pane', 'glow']) sk[m] = new Facade.Skin;
  // (s, v, o): along the span, up from the street, out from the middle of the vault. "e" picks the front: 1 the lower side, -1 the upper.
  const at = (s, v, o) => [ax+u[0]*s+n[0]*o, y0+v, az+u[1]*s+n[1]*o], dir = (s, v, o) => { const l = Math.hypot(s, v, o)||1; return [(u[0]*s+n[0]*o)/l, v/l, (u[1]*s+n[1]*o)/l]; };
  const cross = (a, b, c) => { const p = b.map((v, i) => v-a[i]), q = c.map((v, i) => v-a[i]); return [p[1]*q[2]-p[2]*q[1], p[2]*q[0]-p[0]*q[2], p[0]*q[1]-p[1]*q[0]]; };
  const quad = (m, a, b, c, d, N3, col, uv = [0, 0, 1, 1]) => { const f = Array.isArray(N3[0]) ? N3[0].map((v, i) => v+N3[2][i]) : N3, x = cross(a, b, c), y = cross(a, c, d); (x[0]+y[0])*f[0]+(x[1]+y[1])*f[1]+(x[2]+y[2])*f[2] > 0 ? sk[m].quad(a, b, c, d, N3, col, uv) : sk[m].quad(b, a, d, c, Array.isArray(N3[0]) ? [N3[1], N3[0], N3[3], N3[2]] : N3, col, [uv[2], uv[1], uv[0], uv[3]]); };
  const box = (m, s0, s1, v0, v1, o0, o1, c) => { const P = (s, v, o) => at(s, v, o), F = [[[s0,v0,o1],[s1,v0,o1],[s1,v1,o1],[s0,v1,o1],[0,0,1]],[[s0,v0,o0],[s1,v0,o0],[s1,v1,o0],[s0,v1,o0],[0,0,-1]],[[s0,v1,o0],[s1,v1,o0],[s1,v1,o1],[s0,v1,o1],[0,1,0]],[[s0,v0,o0],[s1,v0,o0],[s1,v0,o1],[s0,v0,o1],[0,-1,0]],[[s0,v0,o0],[s0,v0,o1],[s0,v1,o1],[s0,v1,o0],[-1,0,0]],[[s1,v0,o0],[s1,v0,o1],[s1,v1,o1],[s1,v1,o0],[1,0,0]]]; for (const [a, b, c2, d, q] of F) quad(m, P(...a), P(...b), P(...c2), P(...d), dir(...q), c, m === 'wall' ? [s0/6, v0/6, s1/6, v1/6] : undefined); };
  const plaster = what('stone', '#c08e63'); delete plaster.what; const stone = what('stone', '#a89a80'), wood = what('wood', '#5d4030'), iron = what('metal', '#201f1c'), under = tone(plaster, .82);
  const half = L/2-PIER, arc = i => { const a = Math.PI*(1-i/N); return [L/2+Math.cos(a)*half, SPRING+Math.sin(a)*(CROWN-SPRING), Math.cos(a), Math.sin(a)]; };
  for (const m of ['wall', 'trim', 'pane']) { sk[m].foot = y0; sk[m].top = H+y0-y0; }
  const dimmed = (list, foot, f) => { const was = list.map(m => sk[m].foot); list.forEach(m => sk[m].foot = foot); f(); list.forEach((m, i) => sk[m].foot = was[i]); };
  // ---------- the vault: plaster above, bare stone jambs below
  dimmed(['wall', 'trim'], y0+SPRING-.3, () => { for (let i = 0; i < N; i++) { const [s0, v0, x0, h0] = arc(i), [s1, v1, x1, h1] = arc(i+1), n0 = dir(-x0*(CROWN-SPRING), -h0*half, 0), n1 = dir(-x1*(CROWN-SPRING), -h1*half, 0); for (let j = 0; j < 4; j++) { const p = -D+j*D/2, q = p+D/2; quad('wall', at(s0, v0, p), at(s1, v1, p), at(s1, v1, q), at(s0, v0, q), [n0, n1, n1, n0], under, [i/N*1.15, p/6, (i+1)/N*1.15, q/6]); } } });
  for (const [s0, s1] of [[-.25, PIER], [L-PIER, L+.25]]) { box('trim', s0, s1, -1, SPRING, -D, D, tone(stone, .8)); box('trim', s0-.02, s1+(s0 < 1 ? .06 : .02), SPRING-.1, SPRING+.04, -D-.05, D+.05, stone); for (let v = -.6, i = 0; v < SPRING-.5; v += .42, i++) for (const e of [-1, 1]) box('trim', s0-.01, s1+.015+(s0 < 1 ? i%2*.02 : 0), v+.012, v+.4, e*D-(e > 0 ? .3 : .03), e*D+(e > 0 ? .03 : .3), tone(stone, .86+rnd()*.24)); }
  // ---------- both fronts
  for (const e of [-1, 1]) {
    const o = e*D, F = dir(0, 0, e), side = (s, v, d) => at(s, v, o+e*d), W = (a, b, v0, v1, d = 0, c = plaster, m = 'wall') => quad(m, side(a, v0, d), side(b, v0, d), side(b, v1, d), side(a, v1, d), F, c, m === 'wall' ? [a/6+e*.3, v0/6, b/6+e*.3, v1/6] : [0, 0, 1, 1]);
    for (let i = 0; i < N; i++) { const [s0, v0, x0, h0] = arc(i), [s1, v1, x1, h1] = arc(i+1);
      sk.wall.quad(...(e > 0 ? [side(s0, v0, 0), side(s1, v1, 0), side(s1, SILL, 0), side(s0, SILL, 0)] : [side(s1, v1, 0), side(s0, v0, 0), side(s0, SILL, 0), side(s1, SILL, 0)]), F, plaster, [s0/6, v0/6, s1/6, SILL/6]); }
    W(-.2, PIER, SPRING, SILL); W(L-PIER, L+.2, SPRING, SILL);
    // wedge stones round the opening, a longer one at the crown
    const M = 17, P = (a, r, d) => side(L/2+Math.cos(a)*(half+r), SPRING+Math.sin(a)*(CROWN-SPRING+r), d); for (let i = 0; i < M; i++) { const g = .012, a0 = Math.PI*i/M+g, a1 = Math.PI*(i+1)/M-g, key = i === (M-1)/2, r = key ? .46 : .27+(i%2)*.05, d = key ? .075 : .045, c = tone(stone, .84+rnd()*.3), m = (a0+a1)/2;
      quad('trim', P(a0, 0, d), P(a1, 0, d), P(a1, r, d), P(a0, r, d), F, c); quad('trim', P(a0, r, 0), P(a1, r, 0), P(a1, r, d), P(a0, r, d), dir(Math.cos(m), Math.sin(m), 0), c); quad('trim', P(a0, 0, -.12), P(a1, 0, -.12), P(a1, 0, d), P(a0, 0, d), dir(-Math.cos(m), -Math.sin(m), 0), tone(c, .85)); for (const [a, q] of [[a0, 1], [a1, -1]]) quad('trim', P(a, 0, 0), P(a, r, 0), P(a, r, d), P(a, 0, d), dir(Math.sin(a)*q, -Math.cos(a)*q, 0), tone(c, .8)); }
    const B = (s0, s1, v0, v1, d0, d1, c, m = 'trim') => box(m, s0, s1, v0, v1, Math.min(o+e*d0, o+e*d1), Math.max(o+e*d0, o+e*d1), c);
    B(0, L, SILL-.02, SILL+.1, -.02, .09, stone); B(0, L, SILL-.1, SILL-.02, -.02, .05, stone);
    // the room: two windows set back into the wall, one with its shutters closed
    const wins = [L*.29, L*.71], w = .42, v0 = SILL+.85, v1 = v0+1.25; let from = -.2; for (const c of [...wins, null]) { W(from, c === null ? L+.2 : c-w, SILL, H); if (c !== null) { W(c-w, c+w, SILL, v0); W(c-w, c+w, v1, H); from = c+w; } }
    wins.forEach((c, i) => { const on = dark && (i+(e > 0)) % 2 === 1, shut = !on && i === (e > 0 ? 1 : 0), R = -.2;
      for (const [a, q] of [[c-w, 1], [c+w, -1]]) quad('wall', side(a, v0, R), side(a, v0, 0), side(a, v1, 0), side(a, v1, R), dir(q, 0, 0), under); quad('wall', side(c-w, v1, R), side(c+w, v1, R), side(c+w, v1, 0), side(c-w, v1, 0), [0, -1, 0], under); quad('wall', side(c-w, v0, R), side(c+w, v0, R), side(c+w, v0, 0), side(c-w, v0, 0), [0, 1, 0], under);
      sk.pane.quad(...(e > 0 ? [side(c-w, v0, R), side(c+w, v0, R), side(c+w, v1, R), side(c-w, v1, R)] : [side(c+w, v0, R), side(c-w, v0, R), side(c-w, v1, R), side(c+w, v1, R)]), F, Object.assign(new T.Color(on ? 1 : 0, .3, rnd()), { what: 3 }), [0, 0, 1, 1]);
      for (const [a, b, p, q] of [[c-w, c-w+.05, v0, v1], [c+w-.05, c+w, v0, v1], [c-.025, c+.025, v0, v1], [c-w, c+w, v0, v0+.05], [c-w, c+w, v1-.05, v1], [c-w, c+w, v0+.78, v0+.81]]) B(a, b, p, q, R, R+.045, wood);
      B(c-w-.1, c+w+.1, v0-.09, v0, -.02, .1, stone); B(c-w-.09, c-w, v0, v1+.09, -.02, .035, stone); B(c+w, c+w+.09, v0, v1+.09, -.02, .035, stone); B(c-w, c+w, v1, v1+.09, -.02, .035, stone);
      for (const q of [-1, 1]) { const a = shut ? c+q*w/2 : c+q*(w+.1+w/2), d = shut ? -.06 : .045, G = what('wood', '#46594a'); B(a-w/2+.01, a+w/2-.01, v0+.01, v1-.01, d, d+.022, tone(G, .7)); for (const x of [a-w/2+.03, a+w/2-.03]) B(x-.03, x+.03, v0+.01, v1-.01, d, d+.045, G); for (let v = v0+.04; v < v1-.04; v += .062) B(a-w/2+.05, a+w/2-.05, v, v+.038, d+.012, d+.04, G); } });
    // eaves on rafters, then the roof with its round tiles
    B(-.1, L+.1, H-.16, H-.06, -.02, .07, stone); for (let s = .15; s < L; s += .42) B(s-.035, s+.035, H-.08, H+.02, 0, .36, wood);
    const top = H+.95, slope = d => H+.03+(top-H-.03)*(1-(D+d)/(D+.42)), clay = new T.Color(.82, .8, .78), rn = dir(0, D+.42, e*(top-H)); quad('roof', side(-.2, slope(.42), .42), side(L+.2, slope(.42), .42), side(L+.2, top, -D), side(-.2, top, -D), rn, clay, [0, 0, L/3.6, .6]); quad('trim', side(-.2, slope(.42)-.03, .42), side(L+.2, slope(.42)-.03, .42), side(L+.2, H, 0), side(-.2, H, 0), [0, -1, 0], tone(wood, 1.2));
    const wide = .215, C = Math.round((L+.4)/wide), r = (L+.4)/C*.43; for (let i = 0; i < C; i++) { const c = -.2+(L+.4)/C*(i+.5), q = clay.clone().multiplyScalar(.78+rnd()*.4), tip = .44+rnd()*.03, X = (a, d, f) => side(c+Math.cos(a)*r*f, slope(d)+Math.sin(a)*r*.9*f, d); for (let j = 0; j < 4; j++) { const a0 = Math.PI*j/4, a1 = a0+Math.PI/4, n0 = dir(Math.cos(a0), Math.sin(a0), e*.25), n1 = dir(Math.cos(a1), Math.sin(a1), e*.25); quad('roof', X(a0, tip, 1.05), X(a1, tip, 1.05), X(a1, -D, .9), X(a0, -D, .9), [n0, n1, n1, n0], q, [c/3.6+j*.03, 0, c/3.6+j*.03+.03, .5]); quad('roof', X(a0, tip, .72), X(a1, tip, .72), X(a1, tip, 1.05), X(a0, tip, 1.05), F, tone(q, .7), [c/3.6, .1, c/3.6+.02, .12]); } }
  }
  box('roof', -.2, L+.2, H+.9, H+1.03, -.12, .12, new T.Color(.7, .66, .62)); // ridge
  for (const s of [-.2, L+.2]) quad('wall', at(s, 3, -D), at(s, 3, D), at(s, H, D), at(s, H, -D), dir(s < 0 ? -1 : 1, 0, 0), plaster);
  for (const s of [L*.3, L*.75]) box('trim', s-.05, s+.05, SILL-.42, SILL-.32, -D-.05, D+.05, iron); // tie rods through the walls
  // ---------- a lantern hanging from the crown
  { const s = L/2, v = CROWN-.95; box('trim', s-.008, s+.008, v+.4, CROWN, -.008, .008, iron); box('trim', s-.13, s+.13, v+.36, v+.4, -.13, .13, iron); box('trim', s-.08, s+.08, v+.4, v+.46, -.08, .08, iron); box('trim', s-.09, s+.09, v-.03, v, -.09, .09, iron); for (const [i, j] of [[-1,-1],[1,-1],[1,1],[-1,1]]) box('trim', s+i*.1-.009, s+i*.1+.009, v, v+.36, j*.1-.009, j*.1+.009, iron); box('glow', s-.085, s+.085, v+.01, v+.35, -.085, .085, new T.Color(dark ? '#ffcf85' : '#d8cfb4')); lit.push({ p: at(s, v+.15, 0), wall: at(s, CROWN, 0), n: [0, 0, 0] }); }
  const root = new T.Group; for (const m in sk) if (sk[m].i.length) root.add(sk[m].mesh(k.materials[m], m !== 'pane' && m !== 'glow')); const mx = (ax+bx)/2, mz = (az+bz)/2;
  return { root, near: (x, z) => Math.hypot(x-mx, z-mz) };
}
window.Arch = { build };
})();
