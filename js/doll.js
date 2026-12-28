// People as jointed figures: how they walk, sit and ride, how they fall when they are hit, and how they get up again.
// No graphics here. A pose is the pelvis position "root" and the turn of each limb "Q" in the world.
// While falling, each limb is a body in the Rapier world of crash.js, held together by joints that only bend the way people do.
(function (root) {
'use strict';
const NAMES = ['pelvis', 'chest', 'head', 'armL', 'armR', 'foreL', 'foreR', 'thighL', 'thighR', 'calfL', 'calfR', 'footL', 'footR'], PARENT = [-1, 0, 1, 1, 1, 3, 4, 0, 0, 7, 8, 9, 10];
// Joints of a person of 1.72 m who stands and faces -z.
const JOINT = [[0, .94, 0], [0, 1.09, 0], [0, 1.48, -.01], [-.17, 1.35, 0], [.17, 1.35, 0], [-.19, 1.11, 0], [.19, 1.11, 0], [-.11, .925, 0], [.11, .925, 0], [-.12, .54, 0], [.12, .54, 0], [-.125, .09, 0], [.125, .09, 0]], TALL = 1.72;
const THIGH = .385, CALF = .45, UPPER = .24, LOWER = .27, FIXED = 1, PROP = 2, CAR = 4, PLAYER = 8, BODY = 16;
// Points that can touch the ground: limb, place from its joint, thickness.
const TOUCH = [[0, [0, -.02, .08], .06], [0, [0, .05, -.05], .06], [1, [0, .25, .07], .05], [2, [0, .13, .05], .06], [5, [0, -.3, 0], .03], [6, [0, -.3, 0], .03], [9, [0, 0, -.02], .05], [10, [0, 0, -.02], .05], [11, [0, -.09, .06], 0], [12, [0, -.09, .06], 0], [11, [0, -.09, -.14], 0], [12, [0, -.09, -.14], 0]];
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, ease = t => { t = clamp(t, 0, 1); return t*t*(3-2*t); };
const mul = (a, b) => [a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1], a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0], a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3], a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
const inv = q => [-q[0], -q[1], -q[2], q[3]], turn = (q, v) => { const [x, y, z, w] = q, a = 2*(y*v[2]-z*v[1]), b = 2*(z*v[0]-x*v[2]), c = 2*(x*v[1]-y*v[0]); return [v[0]+w*a+y*c-z*b, v[1]+w*b+z*a-x*c, v[2]+w*c+x*b-y*a]; };
const about = (x, y = 0, z = 0) => { const a = [Math.sin(x/2), 0, 0, Math.cos(x/2)]; return y || z ? mul(mul([0, Math.sin(y/2), 0, Math.cos(y/2)], [0, 0, Math.sin(z/2), Math.cos(z/2)]), a) : a; };
const slerp = (a, b, t) => { let d = a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3], s = 1; if (d < 0) { d = -d; s = -1; } let u = 1-t, v = t; if (d < .9995) { const o = Math.acos(d), k = Math.sin(o); u = Math.sin(u*o)/k; v = Math.sin(v*o)/k; } const q = a.map((x, i) => x*u+b[i]*v*s), l = Math.hypot(...q); return q.map(x => x/l); };
const heading = face => about(0, -face);

// Limb turns from the angles at each joint: "x" bends forward, knees bend with a negative angle.
function spread(base, L) { const Q = [base]; for (let b = 1; b < 13; b++) Q.push(mul(Q[PARENT[b]], L[b])); return Q; }
function places(at, Q, size, joint = JOINT) { const P = [at]; for (let b = 1; b < 13; b++) { const p = PARENT[b], d = turn(Q[p], joint[b].map((x, i) => (x-joint[p][i])*size)); P.push([P[p][0]+d[0], P[p][1]+d[1], P[p][2]+d[2]]); } return P; }
// The height at which the lowest limb just rests on the ground.
function settle(x, z, Q, size, ground) { const P = places([0, 0, 0], Q, size); let y = -1e9; for (const [b, v, r] of TOUCH) { const d = turn(Q[b], v), px = P[b][0]+d[0]*size, py = P[b][1]+d[1]*size, pz = P[b][2]+d[2]*size; y = Math.max(y, ground(x+px, z+pz)+r*size-py); } return y; }
const bend = o => { const L = Array(13); for (let b = 1; b < 13; b++) L[b] = about(...[].concat(o[NAMES[b]] ?? 0)); return L; };
// Two bones that reach a point "f" ahead and "d" below. Returns both angles.
const reach = (a, b, f, d, knee) => { const D = clamp(Math.hypot(f, d), Math.abs(a-b)+.01, a+b-.005), at = Math.atan2(f, d), k = Math.acos(clamp((a*a+D*D-b*b)/(2*a*D), -1, 1)), m = Math.PI-Math.acos(clamp((a*a+b*b-D*D)/(2*a*b), -1, 1)); return knee ? [at+k, -m] : [at-k, m]; };

// The turn of a limb that hangs along -y, given where it points and which way is "right" for it.
function along(d, x) { const y = d.map(v => -v), z = [x[1]*y[2]-x[2]*y[1], x[2]*y[0]-x[0]*y[2], x[0]*y[1]-x[1]*y[0]], m = [[x[0], y[0], z[0]], [x[1], y[1], z[1]], [x[2], y[2], z[2]]], w = Math.sqrt(Math.max(0, 1+m[0][0]+m[1][1]+m[2][2]))/2, q = [0, 1, 2].map(i => Math.sqrt(Math.max(0, 1+2*m[i][i]-m[0][0]-m[1][1]-m[2][2]))/2); return [Math.sign(m[2][1]-m[1][2]||1)*q[0], Math.sign(m[0][2]-m[2][0]||1)*q[1], Math.sign(m[1][0]-m[0][1]||1)*q[2], w]; }
// Puts a hand of a pose (1: right, -1: left) at a point in the world. The elbow goes down and a little out.
function grasp(pose, to, size, face, hand = 1) {
  const arm = hand > 0 ? 4 : 3, P = places(pose.root, pose.Q, size), S = P[arm], A = UPPER*size, B = .3*size, v = to.map((x, i) => x-S[i]), l = Math.hypot(...v)||1, D = Math.min(l, A+B-.004), d = v.map(x => x/l), c = (A*A+D*D-B*B)/(2*A*D), high = A*Math.sqrt(Math.max(0, 1-c*c)), out = [Math.cos(face)*.45*hand, -1, Math.sin(face)*.45*hand], k = out[0]*d[0]+out[1]*d[1]+out[2]*d[2], o = out.map((x, i) => x-d[i]*k), n = Math.hypot(...o)||1;
  const E = d.map((x, i) => x*A*c+o[i]/n*high), u = E.map(x => x/A), f = d.map((x, i) => (x*D-E[i])/B), x = [u[1]*f[2]-u[2]*f[1], u[2]*f[0]-u[0]*f[2], u[0]*f[1]-u[1]*f[0]], m = Math.hypot(...x); if (m < 1e-4) return; const X = x.map(q => q/m), g = Math.hypot(...f); pose.Q[arm] = along(u, X); pose.Q[arm+2] = along(f.map(q => q/g), X);
}
// A toast: raise the glass, let it touch the others, drink, put it down. The table keeps time, each hand a moment apart.
const TOAST = 5.4;
function cheers(p) { // how far the hand is on its way to the middle, how far at the lips
  const t = p.party.t-p.party.late(p); if (t < 0 || t > TOAST) return [0, 0]; return [ease(t/.95)*(1-ease((t-1.9)/.85)), ease((t-1.95)/.9)*(1-ease((t-4.1)/1.1))];
}
function toasting(p, make, city) {
  const [up, sip] = cheers(p), size = p.size||1, s = Math.sin(p.face), c = Math.cos(p.face), y = city.ground(p.x, p.z), pose = make({ chest: .06-up*.5+sip*.05, head: up*.3+sip*.16 });
  const h = places(pose.root, pose.Q, size)[2], rest = [p.x+s*.37+c*.15, y+.82, p.z-c*.37+s*.15], mid = [p.party.x-s*.055, y+1.13+Math.sin(p.party.t*9)*.006*up, p.party.z+c*.055], lips = [h[0]+s*.235+c*.03, h[1]+.035, h[2]-c*.235+s*.03], w = 1-Math.max(up, sip), k = 1/(w+up+sip);
  grasp(pose, rest.map((r, i) => (r*w+mid[i]*up+lips[i]*sip)*k), size, p.face); pose.tip = sip*1.15; return pose;
}
// At a rally: a pole in both hands, or a megaphone. "pump" goes from 0 to 1 and back with every shout. The pose tells where the
// thing is: "prop" has the place of the right hand and the way the pole points.
function carry(p, pose, city) {
  const size = p.size||1, s = Math.sin(p.face), c = Math.cos(p.face), T = p.clock||0, up = p.pump||0, [x, y, z] = pose.root, at = (r, f, h) => [x+c*r+s*f, y+h*size, z+s*r-c*f], own = Math.sin((p.look||0)*2.4+p.x*3.1);
  if (p.holds.kind === 'horn') { // speaks through a tin megaphone, the other arm beats time
    const on = p.speaks||0, low = at(.24, .16, -.02), high = at(.02, .21, .55), hand = low.map((v, i) => v+(high[i]-v)*on), out = [s*(.35+.65*on), -.9*(1-on)+.1*on, -c*(.35+.65*on)], l = Math.hypot(...out); grasp(pose, hand, size, p.face); if (on > .02) grasp(pose, at(-.3-.05*up, .3, .3+.34*up).map((v, i) => v*on+at(-.24, .06, -.1)[i]*(1-on)), size, p.face, -1); pose.prop = { p: hand, d: out.map(v => v/l) }; return pose; }
  const flag = p.holds.kind === 'flag', banner = p.holds.kind === 'banner', wave = flag ? Math.sin(T*1.15+own)*.2 : Math.sin(T*.8+own*3)*.035, fore = flag ? .2+Math.sin(T*2.3+own)*.05 : .05+.03*own, dir = [c*wave+s*fore, 1, s*wave-c*fore], l = Math.hypot(...dir), d = dir.map(v => v/l), low = at(.05, .25, (banner ? .06 : .02)+up*(banner ? .07 : .15)), gap = .29*size;
  grasp(pose, low, size, p.face); grasp(pose, low.map((v, i) => v+d[i]*gap), size, p.face, -1); pose.prop = { p: low, d }; return pose;
}
function standing(p, city) { const pose = upright(p, city); return p.holds && !p.doll ? carry(p, pose, city) : pose; }
function upright(p, city) { // walking, waiting, sitting or leaping clear
  if (p.mount > 0) { const A = riding(p.ride, city), B = standing({ ...p, mount: 0 }, city), k = ease(1-p.mount), Q = A.Q.map((q, b) => slerp(q, B.Q[b], k)), up = Math.sin(k*Math.PI); Q[8] = mul(Q[8], about(.5*up, 0, -.35*up)); Q[10] = mul(Q[10], about(.25*up, 0, -.35*up)); return { root: A.root.map((v, i) => v+(B.root[i]-v)*k), Q }; }
  const size = p.size||1, base = heading(p.face), g = p.floor != null ? () => p.floor : (x, z) => city.ground(x, z);
  if (p.pose === 'sit' && (p.state === 'stay' || p.sit > 0)) { const [t, k] = reach(THIGH, CALF, .36, .45, true), nod = Math.sin((p.phase||0)+(p.clock||0)*.7)*.05, up = { chest: .06, head: [-.05+nod, nod*4+(p.mad||p.heard > 0 ? p.glance||0 : 0)], armL: .55, foreL: 1, armR: .4, foreR: 1.15 }; if (p.mad) temper(p, up, p.clock||0); const build = more => ({ root: [p.x, g(p.x, p.z)+.55, p.z], Q: spread(base, bend({ ...up, ...more,  thighL: [t, .1], thighR: [t, -.1], calfL: k, calfR: k-.12, footL: -t-k })) }); if (p.party) { const A = toasting(p, more => build({ ...more, head: [up.head[0]+more.head, up.head[1]*(1-cheers(p)[0]), 0] }), city); if (!p.mad) return A; const B = build({}), w = clamp(p.mad*3, 0, 1); return { root: A.root, tip: 0, Q: A.Q.map((q, b) => slerp(q, B.Q[b], w)) }; } const { Q, root } = build({}); if (p.state === 'stay' || p.sit >= 1) return { root, Q }; const u = standing({ ...p, pose: '', sit: 0, act: '' }, city), k2 = ease(p.sit), lean = Math.sin(p.sit*Math.PI)*.42; const M = u.Q.map((q, b) => slerp(q, Q[b], k2)); for (const b of [1, 2]) M[b] = mul(M[b], about(-lean*(b === 1 ? 1 : .6))); return { root: [root[0], u.root[1]+(root[1]-u.root[1])*k2, root[2]], Q: M }; }
  if (p.state === 'jump') { const t = Math.min(1, p.jump/(p.leap||.42)), k = Math.sin(t*Math.PI), up = t < 1 ? 1.5*Math.sin(t*Math.PI/2) : p.jump < 2.6 ? 1.45+Math.sin(p.jump*9)*.2 : 1.45*Math.max(0, 1-(p.jump-2.6)*2), Q = spread(base, bend({ chest: -.1*k, armL: [up, 0, -.3*k], foreL: up*.8, armR: [t < 1 ? up : .1, 0, .3*k], foreR: t < 1 ? .7 : .25, thighL: .9*k, calfL: -1.1*k, thighR: -.5*k, calfR: -.5*k })); return { root: [p.x, settle(p.x, p.z, Q, size, g)+k*.28, p.z], Q }; }
  const v = p.step ?? p.pace ?? 0, idle = 1-ease(v/.38), G = v > .01 ? gait(p, v, size) : null, hurt = p.sore ? .35 : 0; let Q = G?.Q, x = p.x, z = p.z; if (G) { x += Math.cos(p.face)*G.shift; z += Math.sin(p.face)*G.shift; }
  if (hurt && Q) { const L = bend({}); Q = Q.slice(); Q[6] = mul(Q[4], about(3.2*hurt)); Q[1] = mul(Q[1], about(-hurt*.5)); }
  if (idle > 0) { const S = waiting(p, base); Q = Q ? Q.map((q, b) => slerp(q, S[b], idle)) : S; }
  return { root: [x, settle(x, z, Q, size, g), z], Q };
}
// How far one full walking cycle (two steps) carries someone at this speed, in metres.
const stride = (v, size = 1) => (v < 1.7 ? .46+.57*v : Math.min(1.75, 1.43+.2*(v-1.7)))*size;
// Everybody has a walk of their own: "own" gives a number from -.5 to .5 for each trait.
const own = (p, i) => { const q = Math.sin(((p.look||0)+1)*(i+1)*12.9898)*43758.5; return q-Math.floor(q)-.5; };
// Walking: each foot lands on its heel, stays put while the body passes over it, rolls off its toes and swings through.
function gait(p, v, size) {
  const c = (p.phase||0)/(2*Math.PI), S = stride(v), hold = v < 1.7 ? .6 : .5, half = S*hold/2, big = clamp(v/1.3, .3, 1.25), lead = half*.76, back = half*1.24, hip = (v < 1.7 ? .822 : .797)-.026*Math.min(1.6, (half/.4)**2)*(1+Math.cos(4*Math.PI*(c-.03)));
  const leg = o => { const u = c+o-Math.floor(c+o); let x, y = 0, tip; if (u < hold) { const t = u/hold, r = clamp((t-.6)/.4, 0, 1)**1.5; x = lead-2*half*t+.045*r; tip = t < .16 ? .3*big*(1-t/.16) : -.72*big*r; y = .15*Math.sin(Math.max(0, -tip)); }
    else { const t = (u-hold)/(1-hold), e = t-Math.sin(2*Math.PI*t)/(2*Math.PI)*.55; x = .045-back+(2*half-.045)*e; tip = -.72*big+(1.02*big)*ease(t*1.35); y = .15*Math.sin(.72*big)*(1-t)**1.6+(.05+.035*big)*Math.sin(Math.PI*t); }
    const [t, k] = reach(THIGH, CALF, x, hip-y, true); return { x, t, k, f: tip-t-k, u }; };
  const L = leg(0), R = leg(.5), s = Math.sin(c*2*Math.PI), k = Math.cos(c*2*Math.PI), arms = (.16+.3*Math.min(1.2, big))*(1+own(p, 1)*.5), lag = Math.cos(c*2*Math.PI-.3), bag = p.bag ? .3 : 1, pel = .075*big, roll = .04*big*(1+own(p, 2)), swing = Math.sin(2*Math.PI*(c-.06)), round = clamp((p.rate||0)*v, -2, 2), glance = clamp((p.glance||0)-(p.rate||0)*.28-(p.peek||0), -1.2, 1.2), stoop = own(p, 3)*.07;
  const base = mul(heading(p.face), about(-.025*v, -k*pel, swing*roll)), torso = [-.02-.022*v-stoop, k*pel*2.1, -swing*roll*1.35-round*.035];
  const elbow = .22+.2*big+own(p, 4)*.18, Q = spread(base, bend({ chest: torso, head: [.03+.022*v+stoop*.8+Math.cos(4*Math.PI*(c-.02))*.012, glance-k*pel*1.1, swing*roll*.35+round*.03], armL: [-arms*lag+.02, 0, -.055-own(p, 5)*.05], foreL: elbow+arms*.55*Math.max(0, -lag), armR: [(arms*lag)*bag+.02, 0, .055+own(p, 5)*.05], foreR: p.bag === 'bread' || p.bag === 'flowers' ? 1.55 : p.bag ? .16 : elbow+arms*.55*Math.max(0, lag), thighL: [L.t+.025*v, k*pel, .035], calfL: L.k, footL: L.f, thighR: [R.t+.025*v, k*pel, -.035], calfR: R.k, footR: R.f }));
  return { Q, shift: -Math.cos(2*Math.PI*(c-.31))*.016*big };
}
// Nobody waits like a tin soldier: the weight goes from one leg to the other, the hands are somewhere, the eyes wander.
function waiting(p, base) {
  const T = p.clock||0, look = Math.abs(p.look||0), kind = look%5, m = Math.tanh(2.5*Math.sin(T*.16+look*1.7)), breath = Math.sin(T*1.3+look)*.012, wander = (Math.sin(T*.31+look)*.6+Math.sin(T*.83+look*2.1)*.4)*.3, L = clamp(.5+m*.5, 0, 1), R = 1-L, act = p.act||'', glance = (p.glance||0)-(p.peek||0);
  const o = { chest: [-.03+breath, m*.06, m*.035], head: [.04, glance-m*.1+(p.peek ? 0 : wander), -m*.03], thighL: [.03+.2*L, .02+.1*L, -m*.03+.01], calfL: -.04-.36*L, footL: .01+.16*L, thighR: [.03+.2*R, -.02-.1*R, -m*.03-.01], calfR: -.04-.36*R, footR: .01+.16*R };
  if (act === 'talk') { const e = Math.sin(T*3.1+look), f = Math.sin(T*2.2+look*2), h = Math.max(0, Math.sin(T*.9+look)); Object.assign(o, { chest: [-.05+breath, m*.05+f*.05, m*.03], head: [.02+e*.05, glance+f*.08, f*.03], armL: [.3+h*.25+f*.1, .25, -.12], foreL: 1.1+e*.3*h, armR: [.5+e*.18, -.3, .16], foreR: 1.45+f*.38 }); }
  else if (act === 'listen') Object.assign(o, { chest: [-.03+breath, m*.05, m*.035], head: [.05+Math.max(0, Math.sin(T*2.6))*.07*(Math.sin(T*.7+look) > .2 ? 1 : 0), glance, -m*.05], armL: kind === 1 ? [.5, -.55, .02] : [.04, .1, -.07], foreL: kind === 1 ? 1.55 : .3, armR: kind === 1 ? [.42, .55, -.02] : [-.28, .9, .5], foreR: kind === 1 ? 1.7 : 1.4 });
  else if (act === 'look') { const s = Math.sin(T*.55+look); Object.assign(o, { chest: [-.12+breath, s*.1, m*.03], head: [-.1+Math.sin(T*.37)*.1, s*.35, 0], armL: [-.4, .5, -.12], foreL: .62, armR: [-.4, -.5, .12], foreR: .62 }); }
  else if (act === 'drink') { const s = ease(Math.sin(T*1.1)*.8+.5); Object.assign(o, { chest: [-.62+breath, .1, 0], head: [-.12-s*.15, 0, 0], armL: [.5, 0, -.1], foreL: .7, armR: [1.15+s*.25, 0, .02], foreR: .5+s*.9 }); }
  else if (act === 'door') Object.assign(o, { chest: [-.06, .12, 0], head: [-.12, 0, 0], armR: [.85, .1, .02], foreR: .75, armL: [.03, 0, -.06], foreL: .25 });
  else if (act === 'dig') { // push the blade in with the body, lift, swing round, let it fly, come back
    const t = (T*.34+look*.3)%1, key = [[0, -.5, .1, .55, .1], [.2, -.92, .05, .75, .25], [.34, -.86, .05, .7, .3], [.52, -.42, .45, .75, .75], [.64, -.3, 1.15, 1.05, .6], [.76, -.36, 1, .8, .55], [1, -.5, .1, .55, .1]]; let i = 1; while (key[i][0] < t) i++; const A = key[i-1], B = key[i], f = ease((t-A[0])/(B[0]-A[0])), [ch, tw, lift, low] = [1, 2, 3, 4].map(n => A[n]+(B[n]-A[n])*f), knee = clamp((-ch-.35)*.9, 0, .55);
    Object.assign(o, { chest: [ch, tw*.75, 0], head: [.12-ch*.12, tw*.25, 0], armL: [lift-ch*.35, .25, .1], foreL: .25+low*.4, armR: [.05-ch*.3, -.2, .12], foreR: 1.15-low*.2, thighL: [.3+knee, .1, .06], calfL: -.5-knee, footL: .2, thighR: [-.12+knee*.6, -.1, -.06], calfR: -.28-knee, footR: .4 }); }
  else if (act === 'lean') Object.assign(o, { chest: [-.2+breath, .05, .04], head: [.12, glance*.6+wander*1.2, -.03], armL: [.92, -.42, 0], foreL: .72, armR: [.86, .42, 0], foreR: .8, thighL: [.12, .05, -.02], calfL: -.1, thighR: [-.04, -.1, -.05], calfR: -.2, footR: .2 });
  else if (act === 'trowel') { // mortar from the board in the left hand, then long strokes up the wall
    const t = (T*.22+look*.3)%1, load = ease(clamp((.16-Math.abs(t-.1))/.1, 0, 1)), s = Math.sin(T*3.4)*(1-load), side = Math.sin(T*.5)*.4;
    Object.assign(o, { chest: [-.1+load*-.12+breath, side*.35-load*.2, 0], head: [.1-load*.3, side*.3-load*.25, 0], armL: [.55, -.3, -.05], foreL: 1.35, armR: [1.45+s*.38-load*.8, .1+side*.4+load*.4, .06], foreR: .55-s*.3+load*.75 }); }
  else if (act === 'write') { const s = Math.sin(T*9)*.03*(Math.sin(T*1.3) > -.4 ? 1 : 0); Object.assign(o, { head: [-.38+Math.sin(T*.6)*.05, glance*.4, .03], armL: [.42, -.42, -.06], foreL: 1.62, armR: [.5+s, .42+s, .08], foreR: 1.55+s*2 }); }
  else if (act === 'place') Object.assign(o, { chest: [-.5, .1, 0], head: [-.1, 0, 0], armR: [1.35, .1, .05], foreR: .35, armL: [.2, 0, -.1], foreL: .4 });
  else if (kind === 0) Object.assign(o, { armL: [.12, 0, -.09], foreL: .5, armR: [-.3, .9, .5], foreR: 1.45 }); // hand on the hip
  else if (kind === 1) Object.assign(o, { armL: [.5, -.55, .02], foreL: 1.55, armR: [.42, .55, -.02], foreR: 1.7 }); // arms folded
  else if (kind === 2) Object.assign(o, { armL: [-.42, .5, -.12], foreL: .62, armR: [-.42, -.5, .12], foreR: .62 }); // hands behind the back
  else if (kind === 3) Object.assign(o, { armL: [-.12, .3, -.2], foreL: .55, armR: [.1, 0, .06], foreR: .3 }); // one hand in a pocket
  else Object.assign(o, { armL: [.12, 0, -.07], foreL: .3, armR: [.06, 0, .06], foreR: .3 });
  if (p.bag && act !== 'door') Object.assign(o, p.bag === 'bread' || p.bag === 'flowers' ? { armR: [.12, .1, .08], foreR: 1.55 } : { armR: [.03, 0, .06], foreR: .14 });
  if (p.mad) temper(p, o, T);
  return spread(base, bend(o));
}
// Someone honked at: both hands ask what this is about, one arm waves the car off, or fingers at the temple wonder about the driver.
function temper(p, o, T) {
  const w = ease(p.mad), way = (p.manner||0)%3, b = Math.sin(T*2*Math.PI*1.9), h = Math.max(0, Math.sin(T*2*Math.PI*.85)), to = way === 0 ? { chest: [-.1-b*.03, b*.03, 0], head: [.1+b*.05, 0, b*.05], armL: [.76+b*.15, .4, -.34], foreL: 1.3+b*.3, armR: [.76+b*.15, -.4, .34], foreR: 1.3+b*.3 }
    : way === 1 ? { chest: [.03-h*.1, .22-h*.3, 0], head: [.04, .05, -.05], armL: [-.3, .9, -.5], foreL: 1.4, armR: [.75+h*1.25, -.2, .25+h*.15], foreR: 1.5-h*1.05 } : { chest: [-.08, -.05, 0], head: [-.02, 0, .1+b*.02], armL: [.35, .3, -.25], foreL: 1.15, armR: [1.45, .15, .5], foreR: 2.12+b*.12 };
  if (p.bag) { delete to.armR; delete to.foreR; } const mix = (a = 0, c = 0) => Array.isArray(c) || Array.isArray(a) ? [0, 1, 2].map(i => { const q = v => Array.isArray(v) ? v[i]||0 : i ? 0 : v||0; return q(a)+(q(c)-q(a))*w; }) : a+(c-a)*w; for (const k in to) o[k] = mix(o[k], to[k]);
}
function riding(a, city) { // on a bicycle or scooter
  const o = a.o, s = Math.sin(o.a)*.5, c = Math.cos(o.a)*.5, y0 = city.ground(o.x-s, o.z+c), y1 = city.ground(o.x+s, o.z-c), pitch = Math.atan2(y1-y0, 1), base = mul(heading(o.a), about(pitch)), size = a.who.size||1, bike = a.type === 'bike';
  const seat = bike ? [0, .97, .2] : [0, .87, .36], lean = bike ? -.32 : -.08, ph = a.turn*2.1, hip = seat[1]-.015;
  const leg = k => { const f = bike ? seat[2]-.06+Math.cos(ph+k)*.13 : seat[2]+.12, d = bike ? hip-.36+Math.sin(ph+k)*.13 : hip-.42; const [t, n] = reach(THIGH, CALF, f/size, d/size, true); return [t, n, bike ? -.15-(t+n) : -(t+n)]; }, [tl, kl, fl] = leg(0), [tr, kr, fr] = leg(Math.PI);
  const sy = seat[1]+.15*size+Math.cos(lean)*.26*size, sz = seat[2]+Math.sin(lean)*.26*size, bar = bike ? [1.02, -.36] : [1, -.4], [u, e] = reach(UPPER, LOWER, (sz-bar[1])/size, (sy-bar[0])/size, false);
  const Q = spread(base, bend({ chest: lean, head: -lean*.8, armL: [u-lean, 0, -.1], armR: [u-lean, 0, .1], foreL: e, foreR: e, thighL: [tl, .06], thighR: [tr, -.06], calfL: kl, calfR: kr, footL: fl, footR: fr })), d = turn(base, seat);
  return { root: [o.x+d[0], (y0+y1)/2+d[1], o.z+d[2]], Q };
}

// At the wheel of a car: "at" is the hip, "wheel" the height and place of the steering wheel, both in the car's own space.
// "upright": on a high seat right over the front wheels, as in a van, with the feet close by.
function driving(at, wheel, upright) {
  const back = .2, sy = at[1]+Math.cos(back)*.41, sz = at[2]+Math.sin(back)*.41, [u, e] = reach(UPPER, LOWER, sz-wheel[1]-.03, sy-wheel[0], false), [t, k] = reach(THIGH, CALF, upright ? .42 : .7, at[1]-(upright ? .4 : .27), true), Q = spread(about(back), bend({ chest: 0, head: -back, armL: [u-back, 0, -.06], armR: [u-back, 0, .06], foreL: e, foreR: e, thighL: [t-back, .1], thighR: [t-back+.05, -.08], calfL: k, calfR: k-.05, footL: .5, footR: .4 }));
  return { root: at, Q };
}

// Limbs as bodies: shape, half sizes, where its middle is from the joint, kilograms.
const LIMB = [['box', [.09, .05, .04], [0, .02, 0], 13], ['box', [.1, .12, .045], [0, .18, 0], 24], ['ball', [.1], [0, .13, -.015], 5], ...[0, 1].map(() => ['rod', [.08, .045], [0, -.12, 0], 2.3]), ...[0, 1].map(() => ['rod', [.1, .036], [0, -.15, 0], 1.7]), ...[0, 1].map(() => ['rod', [.13, .065], [0, -.19, 0], 8]), ...[0, 1].map(() => ['rod', [.16, .045], [0, -.21, 0], 3.8]), ...[0, 1].map(() => ['box', [.02, .01, .09], [0, -.055, -.05], 1.1])];
// How far each joint gives before it holds: [free angle, stiffness, damping]. Knees and elbows are hinges with hard stops.
const HOLD = { 1: [.45, 60, 3], 2: [.5, 14, .5], 3: [1.7, 14, .25], 4: [1.7, 14, .25], 5: [9, 0, .12], 6: [9, 0, .12], 7: [1.1, 40, .8], 8: [1.1, 40, .8], 9: [9, 0, .35], 10: [9, 0, .35], 11: [.4, 5, .1], 12: [.4, 5, .1] }, HINGE = { 5: [0, 2.4], 6: [0, 2.4], 9: [-2.3, 0], 10: [-2.3, 0] };

// Ways to get up, one after the other: seconds, then the pose. Lying on the back goes over sitting, on the front over hands and knees.
const SIT = { tilt: .2, chest: -.35, head: -.1, armL: [-.75, 0, -.3], armR: [-.65, 0, .3], foreL: .25, foreR: .25, thighL: 1.9, calfL: -.98, thighR: 1.55, calfR: -.35, footR: -.2 }, FOURS = { tilt: -1.3, chest: .1, head: .45, armL: 1.25, armR: 1.35, foreL: .2, foreR: .1, thighL: 1.35, thighR: 1.2, calfL: -1.55, calfR: -1.5, footL: -.6, footR: -.6 };
const SQUAT = { tilt: -.55, chest: -.25, head: .35, armL: [.7, 0, -.1], armR: [1.1, 0, .1], foreL: .7, foreR: .3, thighL: 1.95, calfL: -2, footL: .6, thighR: .75, calfR: -1.9, footR: -.3 }, BENT = { tilt: -.6, chest: -.3, head: .3, armL: [.85, 0, -.12], armR: [.85, 0, .12], foreL: .35, foreR: .35, thighL: 1, calfL: -.75, footL: .35, thighR: .95, calfR: -.7, footR: .35 };
const RUB = { tilt: -.04, chest: -.12, head: [-.15, .2], armL: .08, foreL: .25, armR: [1.7, 0, .45], foreR: 2.25, thighL: .06, calfL: -.1, thighR: .1, calfR: -.16, footL: .08, footR: .1 }, STAND = { tilt: 0, foreL: .16, foreR: .16, armL: [.03, 0, -.05], armR: [.03, 0, .05], calfL: -.06, calfR: -.06, thighL: .04, thighR: .04 };
const DOWN = 4, rise = first => [[.9, first], [.1, first], [.8, SQUAT], [.6, BENT], [.15, BENT], [.5, RUB], [.2, RUB], [.4, STAND]]; // DOWN: seconds from the hit until they start to get up

class Doll {
  // "pose" is how the person was standing, "push" the speed [x, z] of what hit them.
  constructor(R, w, city, p, pose, push, rand = Math.random) { this.R = R; this.w = w; this.city = city; this.p = p; this.size = p.size||1; this.rand = rand; this.pose = pose; this.fall(push, p.vx||0, p.vz||0); }
  fall([vx, vz], ux = 0, uz = 0) {
    const { R, w, size } = this, { root, Q } = this.pose, P = places(root, Q, size), v = Math.hypot(vx, vz); this.phase = 'fall'; this.t = 0; this.still = 0; this.lie = DOWN;
    const share = [.6, .2, .05, .2, .2, .2, .2, .9, .9, 1, 1, 1, 1], spin = (this.rand()-.5)*Math.min(3, v*.4), up = Math.min(1.6, v*.13);
    this.b = LIMB.map(([kind, h, c, m], i) => {
      const b = w.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(P[i][0], P[i][1]+.01, P[i][2]).setRotation({ x: Q[i][0], y: Q[i][1], z: Q[i][2], w: Q[i][3] }).setLinvel(ux+(vx-ux)*share[i], up, uz+(vz-uz)*share[i]).setAngvel({ x: 0, y: spin, z: 0 }).setAngularDamping(.9).setLinearDamping(.05).setAdditionalSolverIterations(6)), k = h.map(x => x*size);
      const d = kind === 'ball' ? R.ColliderDesc.ball(k[0]) : kind === 'rod' ? R.ColliderDesc.capsule(k[0], k[1]) : R.ColliderDesc.roundCuboid(k[0], k[1], k[2], (i > 10 ? .02 : .05)*size);
      w.createCollider(d.setTranslation(c[0]*size, c[1]*size, c[2]*size).setMass(m*size*size).setFriction(.75).setRestitution(.12).setCollisionGroups(BODY<<16|FIXED|PROP|CAR|PLAYER), b); return b; });
    for (let i = 1; i < 13; i++) { const q = PARENT[i], a = JOINT[i].map((x, c) => (x-JOINT[q][c])*size), at = { x: a[0], y: a[1], z: a[2] }, o = { x: 0, y: 0, z: 0 }, hinge = HINGE[i], j = w.createImpulseJoint(hinge ? R.JointData.revolute(at, o, { x: 1, y: 0, z: 0 }) : R.JointData.spherical(at, o), this.b[q], this.b[i], true); if (hinge) j.setLimits(...hinge); }
  }
  hold(dt) { // called before each step of the Rapier world: joints that do not bend too far
    for (const b of this.b) { const v = b.linvel(); if (v.y > 3.6) b.setLinvel({ x: v.x, y: 3.6, z: v.z }, true); } // nobody flies over the roofs
    const q = this.b.map(b => { const r = b.rotation(); return [r.x, r.y, r.z, r.w]; }), w = this.b.map(b => b.angvel());
    for (let i = 1; i < 13; i++) { const [free, k, c] = HOLD[i], p = PARENT[i], r = mul(inv(q[p]), q[i]), s = r[3] < 0 ? -1 : 1, l = Math.hypot(r[0], r[1], r[2]), a = 2*Math.atan2(l, r[3]*s), f = l > 1e-5 && a > free ? -k*(a-free)*s/l : 0, t = turn(q[p], [r[0]*f, r[1]*f, r[2]*f]);
      const e = { x: (t[0]-c*(w[i].x-w[p].x))*dt, y: (t[1]-c*(w[i].y-w[p].y))*dt, z: (t[2]-c*(w[i].z-w[p].z))*dt }; this.b[i].applyTorqueImpulse(e, true); this.b[p].applyTorqueImpulse({ x: -e.x, y: -e.y, z: -e.z }, true); }
  }
  // A wheel on top of someone pins what is under it, and the city's "lumps" lift the wheel over them.
  press(car, dt) {
    const P = this.spots = places(this.pose.root, this.pose.Q, this.size), low = i => P[i][1]-this.city.ground(P[i][0], P[i][2]) < .45, add = (i, j, h, r) => { if (low(i) && low(j)) this.city.lumps.push([P[i][0], P[i][2], P[j][0], P[j][2], h, r]); };
    add(0, 2, .17, .36); add(7, 9, .1, .27); add(8, 10, .1, .27); add(9, 11, .07, .24); add(10, 12, .07, .24); add(3, 5, .06, .22); add(4, 6, .06, .22); const hd = turn(this.pose.Q[2], [0, .15, 0]); if (low(2)) this.city.lumps.push([P[2][0], P[2][2], P[2][0]+hd[0], P[2][2]+hd[2], .13, .27]);
    if (this.phase !== 'fall' || Math.abs(car.p[0]-P[0][0])+Math.abs(car.p[2]-P[0][2]) > 5) return;
    for (const k of car.wheels) if (k.N > 1) for (let i = 0; i < 13; i++) { const c = LIMB[i][2], d = turn(this.pose.Q[i], c), x = P[i][0]+d[0], z = P[i][2]+d[2]; if (Math.hypot(k.px-x, k.pz-z) > .3 || !low(i)) continue; const b = this.b[i], v = b.linvel(), g = Math.exp(-dt*30); b.setLinvel({ x: v.x*g+car.v[0]*.12*(1-g), y: Math.min(v.y, .3), z: v.z*g+car.v[2]*.12*(1-g) }, true); }
  }
  read() { const t = this.b[0].translation(); this.pose = { root: [t.x, t.y, t.z], Q: this.b.map(b => { const q = b.rotation(); return [q.x, q.y, q.z, q.w]; }) }; }
  free() { for (const b of this.b||[]) this.w.removeRigidBody(b); this.b = null; }
  near(car, room, spots = this.spots||[this.pose.root]) { const h = car.heading, s = Math.sin(h), c = Math.cos(h), o = car.spec.centre||0; return spots.some(p => { const x = p[0]-car.p[0]+s*o, z = p[2]-car.p[2]-c*o; return Math.abs(x*c+z*s) < car.spec.width/2+room && Math.abs(x*s-z*c) < car.spec.length/2+room; }); }
  step(dt, car) {
    this.t += dt;
    if (this.phase === 'fall') {
      if (!this.b) return; const v = this.b[0].linvel(), u = this.b[1].linvel(), lost = !Number.isFinite(this.pose.root[1]) || this.pose.root[1] < this.city.ground(this.pose.root[0], this.pose.root[2])-1.5; if (lost) { this.free(); this.phase = 'done'; return; }
      this.still = Math.hypot(v.x, v.y, v.z)+Math.hypot(u.x, u.y, u.z) < .5 ? this.still+dt : 0;
      this.under = this.near(car, .35) && Math.abs(car.speed) < .3 ? (this.under||0)+dt : 0; // the car stands over them: they crawl out from under it
      if (this.t > this.lie && (this.still > .15 || this.t > this.lie+3) && (!this.near(car, .35) || this.under > .3)) this.wake(car);
    } else if (this.phase === 'rise') this.rise(car);
  }
  wake(car) {
    const trapped = this.near(car, .35); this.free(); const { Q, root } = this.pose, f = turn(Q[0], [0, 0, -1]), u = turn(Q[0], [0, 1, 0]), back = f[1] > -.1, way = back ? -1 : 1, city = this.city; let hx = u[0]*way, hz = u[2]*way; if (Math.hypot(hx, hz) < .3) { hx = f[0]; hz = f[2]; }
    this.face = Math.atan2(hx, -hz); this.keys = rise(back ? SIT : FOURS).map(([s, o]) => ({ s, base: mul(heading(this.face), about(o.tilt)), L: bend(o) })); this.from = { base: Q[0], L: Q.map((q, b) => b ? mul(inv(Q[PARENT[b]]), q) : 0) }; this.k = 0; this.t = 0; this.phase = 'rise'; this.y0 = root[1]; this.feet = null;
    if (trapped) this.keys[0].s = 1.8;
    this.shift = [0, 0]; const [x, z] = [root[0], root[2]], bad = (x, z) => city.inside(x, z) || city.inside(x+.3, z) || city.inside(x-.3, z) || city.inside(x, z+.3) || city.inside(x, z-.3) || (trapped && this.near(car, .45, [[x, 0, z]])); if (bad(x, z)) out: for (let r = .2; r < 5; r += .2) for (let a = 0; a < 6.28; a += .5) if (!bad(x+Math.cos(a)*r, z+Math.sin(a)*r)) { this.shift = [Math.cos(a)*r, Math.sin(a)*r]; break out; } // ended up against a wall or under the car: get up beside it
  }
  rise(car) {
    let key = this.keys[this.k]; if (this.t > key.s) { this.t -= key.s; this.from = key; this.k++; key = this.keys[this.k]; if (!key) { this.phase = 'done'; this.k--; this.p.face = this.face; return; } if (this.k === 1) { const P = places(this.pose.root, this.pose.Q, this.size); this.feet = [(P[11][0]+P[12][0])/2, (P[11][2]+P[12][2])/2]; } }
    const t = ease(this.t/key.s), base = slerp(this.from.base, key.base, t), L = key.L.map((q, b) => b ? slerp(this.from.L[b], q, t) : 0), Q = spread(base, L), g = (x, z) => this.city.ground(x, z); let [x, , z] = this.pose.root;
    if (this.feet) { const P = places([0, 0, 0], Q, this.size); x = this.feet[0]-(P[11][0]+P[12][0])/2; z = this.feet[1]-(P[11][2]+P[12][2])/2; } else { const d = t-(this.was||0); this.was = t; x += this.shift[0]*d; z += this.shift[1]*d; }
    const y = settle(x, z, Q, this.size, g); this.pose = { root: [x, this.k ? y : this.y0+(y-this.y0)*ease(this.t/key.s*2), z], Q };
  }
}
// Any pose: where the pelvis is, which way it faces, and the angles of the joints.
const posed = (at, face, o) => ({ root: at, Q: spread(mul(heading(face), about(o.tilt||0)), bend(o)) });
root.Doll = { Doll, posed, grasp, TOAST, stride, mul, about, standing, riding, driving, places, turn, NAMES, PARENT, TALL };
})(typeof module === 'undefined' ? window : module.exports);
