// A simple driver that follows the scenario's path. Used by the tests to prove a scenario can be finished.
(function (root) {
class Pilot {
  constructor(sc) { this.sc = sc; this.i = 0; const p = sc.path, d = this.d = [0]; for (let k = 1; k < p.length; k++) d.push(d[k-1]+Math.hypot(p[k][0]-p[k-1][0], p[k][1]-p[k-1][1])); this.s = 0; }
  at(s) { const p = this.sc.path, d = this.d; let k = 1; while (k < p.length-1 && d[k] < s) k++; const t = (s-d[k-1])/(d[k]-d[k-1]); return [p[k-1][0]+(p[k][0]-p[k-1][0])*t, p[k-1][1]+(p[k][1]-p[k-1][1])*t]; }
  update(car, dt, grip, green, traffic) {
    let best = 1e9, bs = this.s; for (let s = this.s; s < this.s+4; s += .1) { const q = this.at(s), e = Math.hypot(q[0]-car.p[0], q[1]-car.p[2]); if (e < best) { best = e; bs = s; } } this.s = bs;
    const v = car.speed, end = this.d[this.d.length-1], left = end-this.s, look = 2.6+v*.42, t = this.at(this.s+look), h = car.heading;
    const L = car.spec.wheelbase, rear = L*car.spec.frontWeight, rx = car.p[0]-Math.sin(h)*rear, rz = car.p[2]+Math.cos(h)*rear, dx = t[0]-rx, dz = t[1]-rz;
    const side = dx*Math.cos(h)+dz*Math.sin(h), D = Math.hypot(dx, dz);
    const want = Math.max(-1, Math.min(1, Math.atan(2*L*side/(D*D))/car.spec.maxSteer));
    car.steer += Math.max(-dt*2.4, Math.min(dt*2.4, want-car.steer));
    // Slow down for bends and for the end, using only the grip there is.
    const a = 9.81*grip*.32; let target = grip < .5 ? 5.5 : 10.5;
    for (let s = this.s; s < this.s+45; s += 1.5) { const p = this.at(s-3), q = this.at(s), r = this.at(s+3), a1 = Math.atan2(q[0]-p[0], p[1]-q[1]), a2 = Math.atan2(r[0]-q[0], q[1]-r[1]), k = Math.abs(Math.atan2(Math.sin(a2-a1), Math.cos(a2-a1)))/3; target = Math.min(target, Math.sqrt(a/Math.max(k, .004)+2*a*.55*Math.max(0, s-this.s))); }
    target = Math.min(target, Math.sqrt(2*a*.6*Math.max(0, left-.1)));
    if (traffic) { if (!this.path) this.path = { at: s => this.at(s) }; if (!(this.n = (this.n||0)+1) || this.n%10 === 1) this.gap = traffic.gapAhead(this.path, this.s+car.spec.length/2+(car.spec.centre||0), car.spec.width/2-(this.wait > 4 ? .33 : 0), null, null, 16).d; this.wait = Math.abs(v) < .15 && this.gap < 3 ? (this.wait||0)+dt : Math.max(0, (this.wait||0)-dt*.4); // after a few seconds, inch past whoever stands beside the way
      if (this.n%10 === 1) for (const p of traffic.people) { // slow down for people who are about to walk across
        if (p.floor != null || !(p.pace > .3) || Math.hypot(p.x-car.p[0], p.z-car.p[2]) > 12) continue; for (let d = 1.5; d < 11; d += .7) { const [x, z] = this.at(this.s+car.spec.length/2+d), k = Math.min(3, d/Math.max(1, v)); if (Math.hypot(p.x+(p.vx||0)*k-x, p.z+(p.vz||0)*k-z) < car.spec.width/2+.7) { this.gap = Math.min(this.gap, d); break; } } }
      target = Math.min(target, Math.sqrt(2*a*.6*Math.max(0, this.gap-1.6)));
      if (this.wait > 3) target = Math.min(target, .6);
      for (const p of traffic.people) { if (p.floor != null) continue; const x = p.x-car.p[0], z = p.z-car.p[2], front = x*Math.sin(h)-z*Math.cos(h)-car.spec.length/2-(car.spec.centre||0); if (front > -.5 && front < 1.5+v*1.5 && Math.abs(x*Math.cos(h)+z*Math.sin(h)) < car.spec.width/2+.55) target = Math.min(target, .5); } } // creep while someone is right in front of the nose
    if (!green) { car.throttle = 0; car.brake = 1; return false; }
    car.hold = false; this.I = Math.max(0, Math.min(.5, (this.I||0)+(target-v)*dt*.25));
    const u = (target-v)*.45+this.I; const th = u > 0 ? Math.min(grip < .5 ? (v < 1 ? .62 : .4) : 1, u) : 0, br = target-v < -.25 ? Math.min(1, (v-target)*.32) : 0;
    car.throttle += Math.max(-dt*6, Math.min(dt*3, th-car.throttle)); car.brake += Math.max(-dt*6, Math.min(dt*5, br-car.brake));
    if (left < .35 || (left < 1.5 && v < .15)) { car.throttle = 0; car.brake = 1; return Math.abs(v) < .05; }
    return false;
  }
}
root.Pilot = Pilot;
})(typeof module === 'undefined' ? window : module.exports);
