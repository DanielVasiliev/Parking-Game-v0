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

function standing(p, city) { // walking, waiting, sitting or leaping clear
  const size = p.size||1, base = heading(p.face), g = (x, z) => city.ground(x, z);
  if (p.pose === 'sit' && p.state === 'stay') { const [t, k] = reach(THIGH, CALF, .36, .45, true), nod = Math.sin((p.phase||0)+(p.clock||0)*.7)*.05, Q = spread(base, bend({ chest: .06, head: [-.05+nod, nod*4], armL: .55, foreL: 1, armR: .4, foreR: 1.15, thighL: [t, .1], thighR: [t, -.1], calfL: k, calfR: k-.12, footL: -t-k })); return { root: [p.x, g(p.x, p.z)+.55, p.z], Q }; }
  if (p.state === 'jump') { const t = Math.min(1, p.jump/(p.leap||.42)), k = Math.sin(t*Math.PI), up = t < 1 ? 1.5*Math.sin(t*Math.PI/2) : p.jump < 2.6 ? 1.45+Math.sin(p.jump*9)*.2 : 1.45*Math.max(0, 1-(p.jump-2.6)*2), Q = spread(base, bend({ chest: -.1*k, armL: [up, 0, -.3*k], foreL: up*.8, armR: [t < 1 ? up : .1, 0, .3*k], foreR: t < 1 ? .7 : .25, thighL: .9*k, calfL: -1.1*k, thighR: -.5*k, calfR: -.5*k })); return { root: [p.x, settle(p.x, p.z, Q, size, g)+k*.28, p.z], Q }; }
  const w = Math.min(1, (p.pace||0)/1.2), a = p.phase||0, s = Math.sin(a)*w, c = Math.cos(a)*w, idle = 1-w, sway = Math.sin(a+(p.clock||0)*.9)*idle, hurt = p.sore ? .35 : 0;
  const leg = (s, c) => { const t = .43*s+.04*w, k = -.06-w*.1-.8*Math.max(0, c); return [t, k, clamp(-(t+k)*.75, -.5, .5)]; }, [tl, kl, fl] = leg(s, c), [tr, kr, fr] = leg(-s, -c);
  const Q = spread(base, bend({ chest: [-.04*w-hurt*.5, s*.12, sway*.012], head: [.03+hurt*.3, -s*.08+(p.glance||0)], armL: [-.42*s+.03, 0, -.05], foreL: .16+.22*w+.2*Math.max(0, -s), armR: [.42*s+.03-hurt*.6, 0, .05], foreR: .16+.22*w+.2*Math.max(0, s)+hurt*3.4, thighL: tl, calfL: kl, footL: fl, thighR: tr, calfR: kr, footR: fr }));
  if (idle > 0 && !hurt) { // nobody waits like a tin soldier: weight on one leg, hands somewhere
    const kind = Math.abs(p.look||0)%5, m = kind%2 ? 1 : -1, near = m > 0 ? 'R' : 'L', off = m > 0 ? 'L' : 'R', breath = Math.sin((p.clock||0)*1.3+a)*.012, o = { chest: [-.03+breath, m*.06, m*.035+sway*.02], head: [.04, (p.glance||0)-m*.12+Math.sin((p.clock||0)*.31+a)*.22, -m*.03], ['thigh'+off]: [.24, m*.12, 0], ['calf'+off]: -.42, ['foot'+off]: .16, ['thigh'+near]: [0, 0, m*.05], ['calf'+near]: -.03, ['foot'+near]: .02 };
    if (kind === 0) Object.assign(o, { armL: [.12, 0, -.09], foreL: .5, armR: [-.3, .9, .5], foreR: 1.45 }); // hand on the hip
    else if (kind === 1) Object.assign(o, { armL: [.5, -.55, .02], foreL: 1.55, armR: [.42, .55, -.02], foreR: 1.7 }); // arms folded
    else if (kind === 2) Object.assign(o, { armL: [-.42, .5, -.12], foreL: .62, armR: [-.42, -.5, .12], foreR: .62 }); // hands behind the back
    else if (kind === 3) Object.assign(o, { armL: [-.12, .3, -.2], foreL: .55, armR: [.1, 0, .06], foreR: .3 }); // one hand in a pocket
    else Object.assign(o, { armL: [.12, 0, -.07], foreL: .3, armR: [.75, .5, .08], foreR: 1.5 });
    const still = spread(base, bend(o)); for (let b = 0; b < 13; b++) Q[b] = slerp(Q[b], still[b], idle);
  }
  return { root: [p.x, settle(p.x, p.z, Q, size, g), p.z], Q };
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
function driving(at, wheel) {
  const back = .2, sy = at[1]+Math.cos(back)*.41, sz = at[2]+Math.sin(back)*.41, [u, e] = reach(UPPER, LOWER, sz-wheel[1]-.03, sy-wheel[0], false), [t, k] = reach(THIGH, CALF, .7, at[1]-.27, true), Q = spread(about(back), bend({ chest: 0, head: -back, armL: [u-back, 0, -.06], armR: [u-back, 0, .06], foreL: e, foreR: e, thighL: [t-back, .1], thighR: [t-back+.05, -.08], calfL: k, calfR: k-.05, footL: .5, footR: .4 }));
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
root.Doll = { Doll, mul, about, standing, riding, driving, places, turn, NAMES, PARENT, TALL };
})(typeof module === 'undefined' ? window : module.exports);
