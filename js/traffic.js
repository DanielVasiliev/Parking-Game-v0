// Other road users. Drivers follow a line, keep their distance and stop for lights and people.
// Once hit, a car becomes a loose body in physics.js. People walk, wait, and try to jump clear of the player. Whoever is
// hit tumbles (doll.js), lies still for a moment, gets up slowly and goes on, a little sore.
(function (root) {
'use strict';
const Doll = root.Doll||require('./doll.js').Doll, SIZE_OF = [.99, 1.03, .94, 1.01, .93, 1.05, .9, 1.02, 1, .95]; // by "look", see crowd.js
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
class Line {
  constructor(p) { this.p = p; this.d = [0]; for (let i = 1; i < p.length; i++) this.d.push(this.d[i-1]+Math.hypot(p[i][0]-p[i-1][0], p[i][1]-p[i-1][1])); this.len = this.d[p.length-1]; }
  at(s) { const { p, d } = this; let k = 1; while (k < p.length-1 && d[k] < s) k++; const t = (s-d[k-1])/(d[k]-d[k-1]); return [p[k-1][0]+(p[k][0]-p[k-1][0])*t, p[k-1][1]+(p[k][1]-p[k-1][1])*t]; }
}
const SIZE = { scooter: { hx: .33, hz: .88, mass: 170 }, bike: { hx: .28, hz: .85, mass: 85 } };

class Traffic {
  constructor(city, cars, rand = Math.random) {
    const def = city.def.traffic; this.city = city; this.rand = rand; this.t = 0; this.tick = 0; this.scared = 0; this.struck = 0; this.honk = false; this.events = [];
    this.lines = {}; for (const k in def.lines) this.lines[k] = new Line(def.lines[k]);
    this.riders = def.riders.map(r => {
      const line = this.lines[r.line], spec = cars[r.type], o = { a: 0, kind: r.type in SIZE ? r.type : 'car', driven: true };
      if (spec) Object.assign(o, { hx: spec.width/2, hz: spec.length/2, body: { m: spec.mass, I: spec.mass*(spec.length**2+spec.width**2)/12, vx: 0, vz: 0, w: 0, awake: false } }); else Object.assign(o, SIZE[r.type]);
      const a = { ...r, line, spec, o, s: r.s, v: r.wait ? 0 : r.speed, gap: 99, turn: 0, stuck: 0, gone: false }; if (!spec) a.who = this.person({ look: r.look||0, state: 'ride' }); this.place(a); city.obstacles.push(o); return a;
    });
    this.people = def.people.map((p, i) => this.person({ look: i, ...p, line: p.path && new Line(p.path), s: 0, x: p.path ? p.path[0][0] : p.x, z: p.path ? p.path[0][1] : p.z, face: p.face||0, way: 1, pace: 0, phase: i, speed: p.speed||1.25+rand()*.25, state: p.path ? (p.when ? 'wait' : 'walk') : 'stay', rest: 0 }));
    for (const q of this.people) if (q.state === 'walk' && !q.once) { q.s = rand()*q.line.len; q.way = rand() < .5 ? -1 : 1; this.walkTo(q); }
  }
  person(p) { return { jump: 0, pace: 0, phase: 0, clock: this.rand()*9, size: SIZE_OF[p.look%10], ...p }; }
  place(a) { const e = a.o.hz*.62, f = a.line.at(a.s+e), r = a.line.at(a.s-e); a.o.x = (f[0]+r[0])/2; a.o.z = (f[1]+r[1])/2; a.o.a = Math.atan2(f[0]-r[0], r[1]-f[1]); }
  // Free distance along a line before something stands in the way.
  gapAhead(line, s, half, me, player, reach = 13) {
    const seen = [], add = (x, z, h, hx, hz) => { const f = hz-hx, sx = Math.sin(h), cz = Math.cos(h); for (const k of [-f, 0, f]) seen.push([x+sx*k, z-cz*k, hx]); };
    const [mx, mz] = line.at(s), near = (x, z) => Math.abs(x-mx) < reach+4 && Math.abs(z-mz) < reach+4;
    for (const o of this.city.obstacles) if (o !== me && !o.gone && (o.kind === 'car' || o.kind === 'scooter' || o.kind === 'bike') && near(o.x, o.z)) add(o.x, o.z, o.a, o.hx, o.hz);
    if (player && near(player.p[0], player.p[2])) { const c = player.corners(); add((c[0][0]+c[2][0])/2, (c[0][1]+c[2][1])/2, player.heading, player.spec.width/2, player.spec.length/2); }
    for (const p of this.people) if (near(p.x, p.z)) seen.push([p.x, p.z, .3]);
    for (let d = 0; d < reach; d += .5) { const [x, z] = line.at(s+d); for (const q of seen) if (Math.hypot(q[0]-x, q[1]-z) < q[2]+half+.12) return { d }; }
    return { d: 99 };
  }
  walkTo(p) { const [x, z] = p.line.at(p.s), [u, w] = p.line.at(p.s+.3*p.way); p.x = x; p.z = z; const t = Math.atan2(u-x, z-w); if (Math.hypot(u-x, w-z) > .01) p.face = t; }
  step(dt, player, run) {
    this.t += dt; const think = this.tick++%6 === 0;
    const crossGreen = !run.go ? run.wait < run.green-1.7 : player.p[2] < -19; this.crossGreen = crossGreen;
    for (const a of this.riders) {
      const o = a.o;
      if (a.gone) continue;
      if (o.gone || o.body?.awake) { a.gone = true; this.events.push({ type: 'crash', a });
        if (a.who) { const k = o.gone, q = a.who, h = o.a; Object.assign(q, { x: o.x, z: o.z, face: h, state: 'stay', vx: Math.sin(h)*a.v, vz: -Math.cos(h)*a.v }); this.people.push(q); this.knock(q, k ? [k.vx*1.2, k.vz*1.2] : [q.vx, q.vz], Doll.riding(a, this.city)); if (!q.doll) { q.state = 'jump'; q.jx = q.jz = 0; q.fx = q.x; q.fz = q.z; } }
        a.v = 0; continue; }
      if (a.wait) { if (!run.go || run.time < a.wait) continue; a.wait = 0; }
      if (think) {
        const g = this.gapAhead(a.line, a.s+o.hz, o.hx, o, player); a.gap = g.d;
        if (a.light && !crossGreen) { const left = a.light-a.s-o.hz; if (left > -.5) a.gap = Math.min(a.gap, left+1.2); }
        const [x0, z0] = a.line.at(a.s+2), [x1, z1] = a.line.at(a.s+5), [x2, z2] = a.line.at(a.s+8), k = Math.abs(Math.atan2(Math.sin(Math.atan2(x2-x1, z1-z2)-Math.atan2(x1-x0, z0-z1)), Math.cos(Math.atan2(x2-x1, z1-z2)-Math.atan2(x1-x0, z0-z1))));
        a.want = Math.min(a.speed/(1+k*1.6), Math.sqrt(2*2.4*Math.max(0, a.gap-1.3)));
        const near = Math.hypot(player.p[0]-o.x, player.p[2]-o.z) < 9; a.stuck = a.v < .3 && near && a.gap < 4 && run.go ? a.stuck+dt*6 : 0;
        if (a.stuck > 3.2) { a.stuck = -4; if (!SIZE[a.type]) this.events.push({ type: 'horn' }); }
      }
      a.v += clamp((a.want??a.speed)-a.v, -7*dt, 1.8*dt); if (a.v < .02 && (a.want??1) < .05) a.v = 0;
      const x = o.x, z = o.z, h = o.a; a.s += a.v*dt; a.turn += a.v*dt;
      if (a.s > a.line.len-o.hz) { // out of sight: come round again when the start is free
        if (this.riders.some(b => b !== a && !b.gone && b.line === a.line && b.s < 9)) { a.s = a.line.len-o.hz; a.v = 0; } else { a.s = o.hz; a.v = a.speed; }
        this.place(a); continue;
      }
      this.place(a); if (o.body) { o.body.vx = (o.x-x)/dt; o.body.vz = (o.z-z)/dt; o.body.w = Math.atan2(Math.sin(o.a-h), Math.cos(o.a-h))/dt; }
    }
    this.walk(dt, player, run);
  }
  // Hit by something that moves at [vx, vz].
  knock(p, push, pose) {
    if (!p.struck) { p.struck = true; this.struck++; if (!p.scared) { p.scared = true; this.scared++; } }
    if (p.doll) { p.doll.fall(push); } else if (this.city.loose) p.doll = this.city.loose.knock(p, pose||Doll.standing(p, this.city), push, this.rand);
    this.events.push({ type: 'struck', p, speed: Math.hypot(...push) });
  }
  // Back on their feet: on to where they were going, slower than before.
  resume(p) { p.vx = p.vz = 0; if (!p.line) { p.state = 'stay'; p.pose = ''; return; } p.line = new Line([[p.x, p.z], ...(p.way > 0 ? p.line.p.slice(-1) : p.line.p.slice(0, 1))]); p.s = 0; p.way = 1; p.once = true; p.state = p.line.len > .3 ? 'walk' : 'stay'; }
  walk(dt, player, run) {
    const s = player.spec, h = player.heading, sn = Math.sin(h), cs = Math.cos(h), v = player.speed, half = s.width/2, mid = s.centre||0;
    for (const p of this.people) {
      const dx = p.x-player.p[0]+sn*mid, dz = p.z-player.p[2]-cs*mid, ahead = dx*sn-dz*cs, side = dx*cs+dz*sn, dir = Math.sign(v)||1, front = ahead*dir-s.length/2; p.clock += dt;
      const upright = !p.doll || (p.doll.phase === 'rise' && p.doll.k > 2), pace = Math.hypot(player.v[0], player.v[2]);
      if (upright && this.city.loose && pace > 1.4 && !(p.safe > 0) && front < .16 && front > -s.length-.16 && Math.abs(side) < half+.14) { // did not get away in time
        const k = 70/(s.mass+70)*.8; this.knock(p, [player.v[0], player.v[2]]); player.v[0] *= 1-k; player.v[2] *= 1-k; player.w[0] += cs*pace*.02*dir; player.w[2] += sn*pace*.02*dir; p.safe = 1; }
      if (upright && this.city.loose) for (const o of this.city.obstacles) if (o.body?.awake && !(p.safe > 0) && Math.abs(o.x-p.x) < 3 && Math.abs(o.z-p.z) < 3 && Math.hypot(o.body.vx, o.body.vz) > 1.4) { const a = Math.sin(o.a), c = Math.cos(o.a), x = p.x-o.x, z = p.z-o.z; if (Math.abs(x*c+z*a) < o.hx+.15 && Math.abs(x*a-z*c) < o.hz+.15) { this.knock(p, [o.body.vx, o.body.vz]); p.safe = 1; } } // a car that was pushed into them
      p.safe = Math.max(0, (p.safe||0)-dt);
      if (p.doll) { const d = p.doll; d.step(dt, player); p.x = d.pose.root[0]; p.z = d.pose.root[2]; p.state = 'down'; p.pace = 0; if (d.phase === 'done') { d.free(); p.doll = null; p.sore = 1; p.phase = 0; this.resume(p); } continue; }
      if (p.state !== 'jump' && Math.abs(v) > .7 && front > -s.length && front < Math.abs(v)*.5+.3 && Math.abs(side) < half+.32) p.alarm = (p.alarm ?? (Math.abs(v) < 2 || !this.city.loose ? 0 : .04+this.rand()*.3))-dt; else p.alarm = undefined;
      if (p.alarm < 0) { // sees the car, after a moment, and leaps to the nearer free side
        const room = q => { const d = half+1.15-Math.abs(side)*Math.sign(q*side||1), x = p.x+cs*q*d, z = p.z+sn*q*d; return this.city.inside(x, z) ? 0 : d; };
        let q = side >= 0 ? 1 : -1, d = room(q); if (!d) { q = -q; d = room(q); } if (!d) { q = -q; d = Math.max(0, half+.35-Math.abs(side)); }
        p.state = 'jump'; p.jump = 0; p.jx = cs*q*d; p.jz = sn*q*d; p.fx = p.x; p.fz = p.z; p.vx = p.jx/.42; p.vz = p.jz/.42; p.face = Math.atan2(-p.jx, p.jz); if (!p.scared) { p.scared = true; this.scared++; this.events.push({ type: 'scare', p }); }
      }
      if (p.state === 'jump') { p.jump += dt; const t = Math.min(1, p.jump/.42); p.x = p.fx+p.jx*t; p.z = p.fz+p.jz*t; p.pace = 0; if (t === 1) p.vx = p.vz = 0; if (p.jump > 3.4) { p.alarm = undefined; this.resume(p); } continue; }
      if (p.state === 'stay') continue;
      if (p.state === 'wait') { const w = p.when; if (run.go && Math.hypot(player.p[0]-w[0], player.p[2]-w[1]) < w[2]) p.state = 'walk'; else continue; }
      if (p.rest > 0) { p.rest -= dt; p.pace = 0; continue; }
      const seen = !p.once && front > 0 && front < 2.5 && Math.abs(side) < half+.5; // do not stroll into a car
      if (p.sore) p.sore = Math.max(0, p.sore-dt*.05); p.pace = seen ? 0 : p.speed*(1-.45*(p.sore||0)); p.s += p.pace*p.way*dt; p.phase += p.pace*dt*4.4;
      if (p.s >= p.line.len || p.s <= 0) { p.s = clamp(p.s, 0, p.line.len); if (p.once) { p.state = 'stay'; p.pace = 0; } else { p.way = -p.way; p.rest = 1+this.rand()*3; } }
      this.walkTo(p);
    }
  }
}
root.Traffic = { Traffic, Line };
})(typeof module === 'undefined' ? window : module.exports);
