// What happens to things after they are hit: cars slide, tilt and bump into each other, pots roll, tables tip over.
// People who are hit fall as jointed figures (doll.js). The Rapier library moves them all in 3D. The player's own car stays with physics.js, which deals the first blow.
// Without the library, physics.js falls back to its own flat sliding.
(function (root) {
'use strict';
let R = null; const STEP = 1/100, FIXED = 1, PROP = 2, CAR = 4, PLAYER = 8, BODY = 16, group = (me, others) => me<<16|others;
const use = lib => { R = lib; };
const yaw = a => ({ x: 0, y: Math.sin(-a/2), z: 0, w: Math.cos(a/2) });
const turned = q => Math.atan2(-2*(q.x*q.z+q.w*q.y), 1-2*(q.x*q.x+q.y*q.y)); // heading of a body, like car.heading
const mul = (a, b) => ({ x: a.w*b.x+a.x*b.w+a.y*b.z-a.z*b.y, y: a.w*b.y-a.x*b.z+a.y*b.w+a.z*b.x, z: a.w*b.z+a.x*b.y-a.y*b.x+a.z*b.w, w: a.w*b.w-a.x*b.x-a.y*b.y-a.z*b.z });
// Shapes of the light things: boxes [x, y, z, half sizes], or a cylinder [y, half height, radius].
const SHAPES = { barrier: { boxes: [[0, .84, 0, .62, .09, .03], [-.47, .42, 0, .03, .42, .16], [.47, .42, 0, .03, .42, .16]] }, warning: { boxes: [[0, .9, 0, .28, .24, .02], [0, .4, -.05, .2, .4, .15]] }, barrow: { boxes: [[0, .5, -.05, .28, .14, .42], [0, .2, 0, .2, .2, .55]] }, chair: { boxes: [[0, .24, 0, .19, .23, .19], [0, .68, .18, .18, .24, .03]] }, crate: { boxes: [[0, .17, 0, .3, .17, .22]] }, board: { boxes: [[0, .45, 0, .27, .45, .18]] }, bicycle: { boxes: [[0, .5, 0, .08, .42, .8]] }, bench: { boxes: [[0, .22, 0, .74, .22, .2], [0, .66, .2, .74, .2, .03]] }, bin: { drum: [.36, .36, .19], boxes: [] }, scooter: { boxes: [[0, .45, .05, .2, .32, .72]] }, bike: { boxes: [[0, .5, 0, .08, .42, .8]] }, pot: { drum: [.21, .21, .23], boxes: [[0, .78, 0, .16, .25, .16]] }, table: { boxes: [[0, .37, 0, .4, .37, .4], [0, 2.35, 0, .5, .22, .5]] } };

class Loose {
  constructor(city) {
    const w = this.w = new R.World({ x: 0, y: -9.81, z: 0 }), def = city.def, [x0, z0, x1, z1] = def.bounds; w.timestep = STEP; this.city = city; this.items = []; this.dolls = []; this.left = 0; this.quiet = 0;
    const C = .5, nx = Math.round((x1-x0)/C), nz = Math.round((z1-z0)/C), h = city.def.heightField ??= (() => { const h = new Float32Array((nx+1)*(nz+1)); for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) h[j+i*(nz+1)] = city.ground(x0+i*C, z0+j*C); return h; })();
    const solid = (d, mu) => w.createCollider(d.setFriction(mu).setCollisionGroups(group(FIXED, PROP|CAR|BODY)));
    solid(R.ColliderDesc.heightfield(nz, nx, h, { x: x1-x0, y: 1, z: z1-z0 }).setTranslation((x0+x1)/2, 0, (z0+z1)/2), .9);
    for (const o of city.obstacles) if (!o.body && !o.mass) solid(R.ColliderDesc.cuboid(o.hx, 6, o.hz).setTranslation(o.x, city.smooth(o.x, o.z)+4, o.z).setRotation(yaw(o.a||0)), .35);
  }
  // Things join when they are first needed, so new traffic and refilled streets need no bookkeeping.
  add(o) {
    const heavy = !!o.body, y = this.city.ground(o.x, o.z), e = o.hz*.7, s = Math.sin(o.a||0), c = Math.cos(o.a||0), pitch = heavy ? Math.atan2(this.city.smooth(o.x+s*e, o.z-c*e)-this.city.smooth(o.x-s*e, o.z+c*e), 2*e) : 0;
    const q = mul(yaw(o.a||0), { x: Math.sin(pitch/2), y: 0, z: 0, w: Math.cos(pitch/2) }), b = this.w.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(o.x, y+.02, o.z).setRotation(q).setAngularDamping(heavy ? .4 : .6).setCcdEnabled(!heavy)), hit = heavy ? group(CAR, FIXED|PROP|CAR|BODY) : group(PROP, FIXED|PROP|CAR|PLAYER|BODY);
    const put = (d, m, mu) => this.w.createCollider(d.setMass(m).setFriction(mu).setRestitution(.12).setCollisionGroups(hit), b);
    if (heavy) { // low body and cabin on four tyres that drag along the road
      const m = o.body.m, r = .2, mu = this.city.surface(o.x, o.z).mu*.85; put(R.ColliderDesc.cuboid(o.hx, .2, o.hz).setTranslation(0, .48, 0), m*.8, .3); put(R.ColliderDesc.cuboid(o.hx*.76, .24, o.hz*.5).setTranslation(0, .95, .1), m*.08, .3);
      for (const x of [-1, 1]) for (const z of [-1, 1]) put(R.ColliderDesc.ball(r).setTranslation(x*(o.hx-r), r, z*o.hz*.62), m*.03, mu).setFrictionCombineRule(R.CoefficientCombineRule.Min);
    } else { const k = SHAPES[o.kind]||{ boxes: [[0, .4, 0, o.hx, .4, o.hz]] }; const each = Math.min(o.mass, 95)/(k.boxes.length+!!k.drum); if (k.drum) put(R.ColliderDesc.cylinder(k.drum[1], k.drum[2]).setTranslation(0, k.drum[0], 0), each, .6); for (const [x, y, z, a, h, l] of k.boxes) put(R.ColliderDesc.cuboid(a, h, l).setTranslation(x, y, z), each, .5); }
    const t = { o, b, heavy, vx: 0, vz: 0, w: 0, x: o.x, z: o.z, a: o.a||0 }; b.sleep(); this.items.push(t); o.loose = t; return t;
  }
  // A driver takes over again: the car is no longer a loose thing.
  drop(o) { if (o.loose) { this.w.removeRigidBody(o.loose.b); this.items = this.items.filter(t => t !== o.loose); } o.loose = o.pose = null; }
  // Someone is hit: from here until they stand again they are a set of limbs. See doll.js.
  knock(p, pose, push, rand) { const d = new root.Doll.Doll(R, this.w, this.city, p, pose, push, rand); this.dolls.push(d); return d; }
  step(dt, player) {
    this.left += dt; if (this.left < STEP) return; this.left -= STEP;
    this.city.lumps.length = 0; this.dolls = this.dolls.filter(d => d.phase !== 'done'); for (const d of this.dolls) d.press(player, STEP);
    const all = this.city.obstacles, live = all.filter(o => o.body?.awake || (o.gone && !o.done)), falling = this.dolls.filter(d => d.b); for (const d of falling) live.push({ x: d.pose.root[0], z: d.pose.root[2] }); if (!live.length) { if (this.me) { this.me.setEnabled(false); } return; }
    // Everything loose, and whatever stands close enough to be bumped by it. Cars that still drive stay out of it.
    for (const o of all) if (!o.loose && (o.body || o.mass) && live.some(l => Math.abs(l.x-o.x) < 7 && Math.abs(l.z-o.z) < 7)) { if (o.driven && !o.body?.awake && !o.gone) { const l = live.find(l => l !== o && l.body && Math.hypot(l.x-o.x, l.z-o.z) < 5 && root.Physics.touches(l, o)); if (!l) continue; if (o.body) o.body.awake = true; else o.gone = { vx: l.body.vx, vz: l.body.vz, t: 0 }; } this.add(o); }
    for (const t of this.items) { const { o, b } = t, k = o.body;
      if (t.heavy) { // take over what the player's bumper did since the last step
        if (Math.abs(k.vx-t.vx)+Math.abs(k.vz-t.vz)+Math.abs(k.w-t.w) > 1e-6) { const v = b.linvel(), w = b.angvel(); b.setLinvel({ x: k.vx, y: v.y, z: k.vz }, true); b.setAngvel({ x: w.x, y: -k.w, z: w.z }, true); }
        if (o.x !== t.x || o.z !== t.z) { const p = b.translation(); b.setTranslation({ x: p.x+o.x-t.x, y: p.y, z: p.z+o.z-t.z }, true); }
      } else if (o.gone && !t.hit) { t.hit = true; const s = o.gone; b.wakeUp(); b.setLinvel({ x: s.vx*1.1, y: 1, z: s.vz*1.1 }, true); const tip = o.kind === 'scooter' || o.kind === 'bike' ? 2.4*(o.z*5%2 < 1 ? -1 : 1) : 0; b.setAngvel({ x: s.vz*1.1-Math.sin(o.a||0)*-tip, y: (Math.abs(o.x*7)%2-1)*1.5, z: -s.vx*1.1-Math.cos(o.a||0)*tip }, true); }
    }
    for (const d of falling) d.hold(STEP); this.push(player); this.w.step(); for (const d of falling) d.read();
    for (const t of this.items) { const { o, b } = t; if (b.isSleeping() && !(o.body?.awake) && (!o.gone || o.done)) continue;
      const p = b.translation(), q = b.rotation(), v = b.linvel(), rest = b.isSleeping();
      if (t.heavy) { const w = b.angvel(), k = o.body, slow = Math.hypot(v.x, v.z) < .05 && Math.abs(w.y) < .05; t.still = slow ? (t.still||0)+STEP : 0;
        k.awake = !(rest || t.still > .5); if (!k.awake && !rest) b.sleep(); o.x = t.x = p.x; o.z = t.z = p.z; o.a = t.a = turned(q); k.vx = t.vx = k.awake ? v.x : 0; k.vz = t.vz = k.awake ? v.z : 0; k.w = t.w = k.awake ? -w.y : 0; o.moved = true;
      } else { if (!o.gone && Math.hypot(p.x-t.x, p.z-t.z) > .04) { o.gone = { vx: 0, vz: 0, t: 0 }; t.hit = true; } if (o.gone) { o.done = rest; o.x = p.x; o.z = p.z; } }
      o.pose = { p: [p.x, p.y, p.z], q: [q.x, q.y, q.z, q.w] };
    }
  }
  // The player's car as a moving block that shoves light things along.
  push(car) {
    const s = car.spec; if (!this.me) { this.me = this.w.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(...car.p)); this.w.createCollider(R.ColliderDesc.cuboid(s.width/2, .2, s.length/2).setTranslation(0, .42-s.cgHeight, s.centre||0).setFriction(.3).setCollisionGroups(group(PLAYER, PROP)), this.me);
      const W = s.width/2, L = s.length/2, H = s.height||1.35, at = []; for (const [y, w, front, back] of [[.32, W, L, L], [H*.58, W*.95, L*.94, L*.96], [H*.97, W*.72, L*.12, L*.62]]) for (const x of [-w, w]) at.push(x, y-s.cgHeight, -front+(s.centre||0), x, y-s.cgHeight, back+(s.centre||0)); // the car's outline, so people roll up over the hood
      this.w.createCollider(R.ColliderDesc.convexHull(new Float32Array(at)).setFriction(.35).setRestitution(.1).setCollisionGroups(group(PLAYER, BODY)), this.me); }
    const p = { x: car.p[0], y: car.p[1], z: car.p[2] }, q = { x: car.q[0], y: car.q[1], z: car.q[2], w: car.q[3] };
    if (!this.me.isEnabled()) { this.me.setEnabled(true); this.me.setTranslation(p, false); this.me.setRotation(q, false); } this.me.setNextKinematicTranslation(p); this.me.setNextKinematicRotation(q);
  }
  free() { this.w.free(); for (const t of this.items) t.o.loose = null; }
}
const start = city => { if (!R) return null; return city.loose = new Loose(city); };
root.Crash = { use, start, get ready() { return !!R; } };
})(typeof module === 'undefined' ? window : Object.assign(module.exports, { Physics: require('./physics.js').Physics, Doll: require('./doll.js').Doll }));
