// Vehicle physics. No graphics in here, so it also runs in Node for tests.
// Units: metres, kilograms, seconds, newtons. Car axes: x right, y up, -z forward.
(function (root) {
'use strict';
const G = 9.81;
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
const dot = (a, b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const unit = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0]/l, a[1]/l, a[2]/l]; };
// Rotate v by quaternion q = [x,y,z,w]; inv rotates back into car axes.
function rot(q, v, inv) {
  const s = inv ? -1 : 1, x = q[0]*s, y = q[1]*s, z = q[2]*s, w = q[3];
  const tx = 2*(y*v[2]-z*v[1]), ty = 2*(z*v[0]-x*v[2]), tz = 2*(x*v[1]-y*v[0]);
  return [v[0]+w*tx+y*tz-z*ty, v[1]+w*ty+z*tx-x*tz, v[2]+w*tz+x*ty-y*tx];
}
function curve(points, x) {
  if (x <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) if (x < points[i][0]) {
    const [a, p] = points[i-1], [b, q] = points[i];
    return p+(q-p)*(x-a)/(b-a);
  }
  return points[points.length-1][1];
}

class Vehicle {
  // world needs height(x,z) and surface(x,z) => {mu, type}; obstacles are [{x,z,hx,hz,a}] boxes seen from above.
  constructor(spec, world, x, z, heading) {
    Object.assign(this, { spec, world });
    const s = spec, L = s.wheelbase, front = s.frontWeight;
    this.v = [0, 0, 0]; this.w = [0, 0, 0];
    this.q = [0, Math.sin(-heading/2), 0, Math.cos(-heading/2)];
    this.I = [s.mass*(s.length**2+s.height**2)/12, s.mass*(s.length**2+s.width**2)/12, s.mass*(s.width**2+s.height**2)/11];
    const zf = -L*(1-front), zr = L*front;
    this.wheels = [[-1, zf], [1, zf], [-1, zr], [1, zr]].map(([side, wz], i) => {
      const load = s.mass*G*(i < 2 ? front : 1-front)/2, k = load/G*(2*Math.PI*s.rideHz)**2;
      return { x: side*s.track/2, z: wz, load0: load, k, c: 2*s.damping*Math.sqrt(k*load/G), sag: load/k,
        disp: 0, spin: 0, turn: 0, steer: 0, dx: 0, dy: 0, N: load, used: 0, slip: 0, surface: 'asphalt', ground: true };
    });
    this.p = [x, world.height(x, z)+s.cgHeight, z];
    this.throttle = this.brake = this.steer = 0; this.hold = true;
    this.gear = 0; this.dir = 1; this.shift = 0; this.rpm = s.engine.idle; this.time = 0;
    this.accel = [0, 0, 0]; this.hits = [];
    this.settle();
  }
  // Drop the car onto the slope before play starts.
  settle() { for (let i = 0; i < 700; i++) this.step(1/300); this.v = [0,0,0]; this.w = [0,0,0]; this.hits = []; this.time = 0; }
  get speed() { return -rot(this.q, this.v, true)[2]; }
  get heading() { const f = rot(this.q, [0,0,-1]); return Math.atan2(f[0], -f[2]); }

  // Engine, converter or clutch, and automatic gearbox. Returns torque at the driven axle.
  drive(dt) {
    const e = this.spec.engine, driven = this.driven();
    const axle = (driven[0].spin+driven[1].spin)/2*this.dir;
    if (e.electric) {
      const G1 = e.final; this.rpm = Math.abs(axle)*G1*9.549; this.ratio = G1;
      const top = Math.min(e.torque, e.power/Math.max(1, Math.abs(axle)*G1));
      let t = this.throttle*top*G1;
      if (this.throttle < .02) t = axle > .6 ? -e.regen*Math.min(1, axle/8) : this.brake < .05 && axle < 2 ? e.creep : 0;
      return t*this.dir;
    }
    const ratio = (this.dir < 0 ? e.reverse : e.gears[this.gear])*e.final;
    this.ratio = ratio;
    const locked = axle*ratio*9.549;
    // The converter lets the engine rev above the wheels at low speed and multiplies its torque.
    const free = e.idle+this.throttle*(e.stall-e.idle);
    const target = clamp(Math.max(locked, free), e.idle*.9, e.redline*1.03);
    this.rpm += (target-this.rpm)*Math.min(1, dt*9);
    if (this.dir > 0) {
      const up = e.shiftUp[0]+(e.shiftUp[1]-e.shiftUp[0])*this.throttle, down = e.shiftDown[0]+(e.shiftDown[1]-e.shiftDown[0])*this.throttle;
      this.shift -= dt;
      if (this.shift < -.5) {
        if (locked > up && this.gear < e.gears.length-1) { this.gear++; this.shift = e.shiftTime; }
        else if (locked < down && this.gear > 0) { this.gear--; this.shift = e.shiftTime; }
      }
    } else this.gear = 0;
    if (this.dir > 0 && this.shift > 0) return 0;
    if (locked > e.redline) return -e.drag*ratio*this.dir;
    const ratioSpeed = clamp(locked/Math.max(this.rpm, 1), 0, 1), mult = 1+(e.multiply-1)*(1-ratioSpeed);
    let t = curve(e.curve, this.rpm)*this.throttle*mult;
    if (this.throttle < .03) t = locked < e.idle ? e.creep*(1-ratioSpeed) : -e.drag*clamp(locked/e.redline*2.2, 0, 1);
    return t*ratio*.88*this.dir;
  }
  driven() { return this.spec.drive === 'front' ? [this.wheels[0], this.wheels[1]] : [this.wheels[2], this.wheels[3]]; }

  step(dt) {
    const s = this.spec, W = this.wheels, up = rot(this.q, [0,1,0]);
    const F = [0, -s.mass*G, 0], T = [0,0,0];
    const push = (f, r) => { F[0] += f[0]; F[1] += f[1]; F[2] += f[2]; const t = cross(r, f); T[0] += t[0]; T[1] += t[1]; T[2] += t[2]; };
    this.time += dt;
    const axleTorque = this.drive(dt), driven = this.driven();
    // Ackermann steering: the inner wheel turns more than the outer one.
    const d = this.steer*s.maxSteer;
    if (Math.abs(d) < 1e-4) W[0].steer = W[1].steer = d;
    else { const R = s.wheelbase/Math.tan(d); W[0].steer = Math.atan(s.wheelbase/(R+s.track/2)); W[1].steer = Math.atan(s.wheelbase/(R-s.track/2)); }

    for (const w of W) { // suspension travel at each wheel
      const r = w.r = rot(this.q, [w.x, s.radius-s.cgHeight, w.z]);
      const px = this.p[0]+r[0], py = this.p[1]+r[1], pz = this.p[2]+r[2];
      const f = rot(this.q, [0,0,-.13]);
      const g = (this.world.height(px+f[0], pz+f[2])+this.world.height(px, pz)+this.world.height(px-f[0], pz-f[2]))/3;
      const nd = clamp((g+s.radius-py)/Math.max(.4, up[1]), -w.sag, .28);
      w.rate = clamp((nd-w.disp)/dt, -2.5, 2.5); w.disp = nd; w.ground = nd > -w.sag+1e-4;
      const e = .3, hx = clamp((this.world.height(px+e, pz)-this.world.height(px-e, pz))/(2*e), -.4, .4), hz = clamp((this.world.height(px, pz+e)-this.world.height(px, pz-e))/(2*e), -.4, .4);
      w.n = unit([-hx, 1, -hz]); w.px = px; w.pz = pz;
    }
    for (let i = 0; i < 4; i++) {
      const w = W[i], other = W[i^1];
      let N = 0;
      if (w.ground) {
        N = w.k*(w.sag+w.disp)+w.c*w.rate*(w.rate > 0 ? .75 : 1.25)+s.antiRoll*w.k*(w.disp-other.disp);
        if (w.disp > s.travel) N += (w.disp-s.travel)*w.k*9; // bump stop
        N = clamp(N, 0, w.load0*5);
      }
      w.N = N;
      const c = [w.r[0]-w.n[0]*s.radius, w.r[1]-w.n[1]*s.radius, w.r[2]-w.n[2]*s.radius];
      if (N) push([w.n[0]*N, w.n[1]*N, w.n[2]*N], c);
      // Tyre: a small rubber deflection carries the force, so the car also stands still on a hill.
      const face = rot(this.q, [Math.sin(w.steer), 0, -Math.cos(w.steer)]), fn = dot(face, w.n);
      const fwd = unit([face[0]-w.n[0]*fn, face[1]-w.n[1]*fn, face[2]-w.n[2]*fn]), side = cross(fwd, w.n);
      const pv = cross(this.w, c); pv[0] += this.v[0]; pv[1] += this.v[1]; pv[2] += this.v[2];
      const vx = dot(pv, fwd), vy = dot(pv, side), sx = vx-w.spin*s.radius;
      const surf = this.world.surface(w.px, w.pz); w.surface = surf.type;
      const slide = Math.hypot(sx, vy);
      const mu = s.tyreGrip*surf.mu*clamp(1.06-.1*N/w.load0, .7, 1.05)*(1-.16*clamp((slide-1)/3, 0, 1));
      const kx = 34*w.load0*(N/w.load0), ky = s.cornering*w.load0*(N/w.load0), relax = .42, calm = clamp(1-Math.abs(vx)/3, .08, 1);
      w.dx += (sx-Math.abs(vx)/relax*w.dx)*dt; w.dy += (vy-Math.abs(vx)/relax*w.dy)*dt;
      let fx = -(kx*w.dx+700*calm*sx), fy = -(ky*w.dy+3200*calm*vy);
      const want = Math.hypot(fx, fy), max = mu*N;
      w.used = max > 1 ? want/max : 0; w.slip = slide;
      if (want > max) { const k = max/(want||1); fx *= k; fy *= k; const kd = Math.hypot(kx*w.dx, ky*w.dy); if (kd > max) { w.dx *= max/kd; w.dy *= max/kd; } }
      if (!N) w.dx = w.dy = fx = fy = 0;
      push([fwd[0]*fx+side[0]*fy, fwd[1]*fx+side[1]*fy, fwd[2]*fx+side[2]*fy], c);
      // Wheel spin, including the engine's own inertia on the driven wheels.
      const isDriven = driven.includes(w), inertia = 1.3+(isDriven ? s.engine.inertia*Math.min(this.ratio, 12)**2/2 : 0);
      let t = isDriven ? axleTorque/2 : 0;
      if (s.traction && isDriven && Math.abs(sx) > 1.2 && t*sx < 0) t *= .15;
      w.spin += (t-fx*s.radius)/inertia*dt;
      let b = this.brake*s.brakeForce*s.radius*(i < 2 ? s.brakeBias : 1-s.brakeBias)/2+N*s.radius*(.012+surf.drag);
      if (s.abs && Math.abs(vx) > 1.5 && sx*Math.sign(vx) > .18*Math.abs(vx)) b *= .1;
      if (this.hold && i > 1) b += 4000;
      if (this.hold) b += 2500;
      const cut = b/inertia*dt; w.spin = Math.abs(w.spin) <= cut ? 0 : w.spin-Math.sign(w.spin)*cut;
      w.turn += w.spin*dt;
    }
    const sp = Math.hypot(...this.v), air = -.6*s.dragArea*sp;
    for (let i = 0; i < 3; i++) F[i] += this.v[i]*air;
    const old = this.v.slice();
    for (let i = 0; i < 3; i++) { this.v[i] += F[i]/s.mass*dt; this.p[i] += this.v[i]*dt; }
    for (let i = 0; i < 3; i++) this.accel[i] += ((this.v[i]-old[i])/dt-this.accel[i])*Math.min(1, dt*8);
    const tl = rot(this.q, T, true), wl = rot(this.q, this.w, true);
    for (let i = 0; i < 3; i++) wl[i] = (wl[i]+tl[i]/this.I[i]*dt)*(1-.05*dt);
    this.w = rot(this.q, wl);
    const [x, y, z, w] = this.q, [a, b, c] = this.w, h = dt/2;
    const q = [x+h*(a*w+b*z-c*y), y+h*(b*w+c*x-a*z), z+h*(c*w+a*y-b*x), w-h*(a*x+b*y+c*z)], l = Math.hypot(...q);
    this.q = q.map(k => k/l);
    this.collide();
  }
  corners(grow = 0) {
    const h = this.heading, s = Math.sin(h), c = Math.cos(h), l = this.spec.length/2+grow, w = this.spec.width/2+grow, o = this.spec.centre||0;
    const cx = this.p[0]-s*o, cz = this.p[2]+c*o;
    return [[w,l],[-w,l],[-w,-l],[w,-l]].map(([u, f]) => [cx+u*c+f*s, cz+u*s-f*c]);
  }
  // Seen from above: push out of boxes and lose speed in the impact.
  collide() {
    const near = this.world.obstacles;
    let mine;
    for (const o of near) {
      if (o.gone) continue;
      const R = Math.hypot(o.hx, o.hz)+3;
      if (Math.abs(o.x-this.p[0]) > R || Math.abs(o.z-this.p[2]) > R) continue;
      mine = this.corners();
      const c = Math.cos(o.a||0), s = Math.sin(o.a||0);
      const his = [[1,1],[-1,1],[-1,-1],[1,-1]].map(([i, j]) => [o.x+i*o.hx*c-j*o.hz*s, o.z+i*o.hx*s+j*o.hz*c]);
      const h = this.heading; let best = 1e9, axis = null;
      for (const t of [h, h+Math.PI/2, o.a||0, (o.a||0)+Math.PI/2]) {
        const ax = Math.cos(t), az = Math.sin(t), f = k => { let a = 1e9, b = -1e9; for (const m of k) { const d = m[0]*ax+m[1]*az; if (d < a) a = d; if (d > b) b = d; } return [a, b]; };
        const [a0, a1] = f(mine), [b0, b1] = f(his), over = Math.min(a1-b0, b1-a0);
        if (over <= 0) { axis = null; break; }
        if (over < best) { best = over; const sg = (a0+a1) > (b0+b1) ? 1 : -1; axis = [ax*sg, az*sg]; }
      }
      if (!axis) continue;
      const inside = (m, k) => { const u = k[1][0]-k[0][0]; for (let i = 0; i < 4; i++) { const p = k[i], q = k[(i+1)%4]; if ((q[0]-p[0])*(m[1]-p[1])-(q[1]-p[1])*(m[0]-p[0]) < -1e-6) return false; } return true; };
      const pts = [...mine.filter(m => inside(m, his)), ...his.filter(m => inside(m, mine.slice().reverse()) || inside(m, mine))];
      const pt = pts.length ? [pts.reduce((a, m) => a+m[0], 0)/pts.length, pts.reduce((a, m) => a+m[1], 0)/pts.length] : [this.p[0], this.p[2]];
      const rx = pt[0]-this.p[0], rz = pt[1]-this.p[2], wy = this.w[1];
      const vx = this.v[0]+wy*rz, vz = this.v[2]-wy*rx, vn = vx*axis[0]+vz*axis[1];
      this.p[0] += axis[0]*best; this.p[2] += axis[1]*best;
      if (vn >= 0) continue;
      if (o.mass) { // light things are knocked over; the car only loses the matching momentum
        const k = -vn*o.mass/(o.mass+this.spec.mass); this.v[0] += axis[0]*k; this.v[2] += axis[1]*k;
        o.gone = { vx: vx, vz: vz, t: 0 }; this.hits.push({ speed: Math.min(-vn, 2)*.6, x: pt[0], z: pt[1], kind: o.kind }); continue;
      }
      const M = this.spec.mass, Iy = this.I[1], hit = (nx, nz, dv) => {
        const rn = rz*nx-rx*nz, j = dv/(1/M+rn*rn/Iy);
        this.v[0] += nx*j/M; this.v[2] += nz*j/M; this.w[1] += rn*j/Iy;
      };
      hit(axis[0], axis[1], -vn*1.18);
      const tx = -axis[1], tz = axis[0], vt = vx*tx+vz*tz; hit(tx, tz, -Math.sign(vt)*Math.min(Math.abs(vt), -vn*.35));
      if (vn < -.15) this.hits.push({ speed: -vn, x: pt[0], z: pt[1], kind: o.kind });
    }
  }
}
root.Physics = { Vehicle, rot, clamp, curve, G };
})(typeof module === 'undefined' ? window : module.exports);
