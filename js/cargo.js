// Boxes that lie loose in the back of a truck. They have a small physics world of their own (Rapier), fixed to the bed: when the truck
// brakes, turns, leans or jumps over a hole, the pull of gravity in there changes, and they slide, tip and knock into each other.
// Only the one on top can fall over the edge; then it goes on in the street like any other loose thing (crash.js).
(function (root) {
'use strict';
// The bed, from tools/truck.py, measured from the front axle; heights are from the ground.
const BED = { floor: .557, rim: .86, half: .604, from: .997, to: 2.405 }, STEP = 1/100, KEPT = 1<<16|15, FREE = 2<<16|7, BOARD = 4<<16|3, CAGE = 8<<16|1;
// [x, z, width, height, length, kilograms, what it is]; the last one stands on top of another.
const BOXES = [[-.30, 1.21, .48, .25, .36, 11, 'greens'], [.27, 1.20, .42, .21, .34, 9, 'plain'], [.28, 1.67, .50, .25, .38, 12, 'oranges'], [-.28, 1.70, .40, .325, .40, 10, 'plain'], [.04, 2.17, .46, .21, .32, 8, 'bottles'], [-.28, 1.70, .40, .24, .30, 6, 'plain']];
class Cargo {
  constructor(R, spec) {
    const zf = this.zf = -spec.wheelbase*(1-spec.frontWeight), w = this.w = new R.World({ x: 0, y: -9.81, z: 0 }), { floor, rim, half, from, to } = BED, mid = zf+(from+to)/2, long = (to-from)/2, solid = (x, y, z, a, h, l, group, mu = .2) => w.createCollider(R.ColliderDesc.cuboid(a, h, l).setTranslation(x, y, z).setFriction(mu).setCollisionGroups(group));
    w.timestep = STEP; this.cg = spec.cgHeight; this.left = 0; this.knock = 0; this.lost = false; this.pull = [0, -9.81, 0];
    solid(0, floor-.1, mid, half+.1, .1, long+.1, BOARD, .2); for (const q of [-1, 1]) { solid(q*(half+.05), (floor+rim)/2, mid, .05, (rim-floor)/2, long+.1, BOARD); solid(q*(half+.1), rim+.6, mid, .1, .6, long+.1, CAGE); }
    solid(0, (floor+rim)/2, zf+to+.05, half, (rim-floor)/2, .05, BOARD); solid(0, 1.05, zf+from-.09, half, .5, .09, BOARD); solid(0, rim+.6, zf+to+.1, half+.1, .6, .1, CAGE); solid(0, rim+.75, mid, half, .1, long, CAGE);
    this.boxes = BOXES.map(([x, z, a, h, l, m], i) => { const top = i === BOXES.length-1, y = floor+h/2+(top ? BOXES[3][3]+.004 : .002), b = w.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(x, y, zf+z).setCanSleep(false).setAngularDamping(.4)); w.createCollider(R.ColliderDesc.roundCuboid(a/2-.008, h/2-.008, l/2-.008, .008).setMass(m).setFriction(top ? .7 : .34).setRestitution(.08).setCollisionGroups(top ? FREE : KEPT), b); return { b, v: [0, 0, 0] }; });
    for (let i = 0; i < 60; i++) w.step(); // they settle before the drive
  }
  step(dt, car) {
    this.left += dt; if (this.left < STEP) return; const T = this.left; this.left = 0; const { rot } = root.Physics;
    const r = rot(car.q, [0, .8-this.cg, this.zf+1.7]), v = [car.v[0]+car.w[1]*r[2]-car.w[2]*r[1], car.v[1]+car.w[2]*r[0]-car.w[0]*r[2], car.v[2]+car.w[0]*r[1]-car.w[1]*r[0]], was = this.was||v; this.was = v;
    const g = rot(car.q, [-(v[0]-was[0])/T, -9.81-(v[1]-was[1])/T, -(v[2]-was[2])/T], true); for (let i = 0; i < 3; i++) this.pull[i] += (Math.max(-28, Math.min(28, g[i]))-this.pull[i])*.6;
    const G = this.w.gravity; G.x = this.pull[0]; G.y = this.pull[1]; G.z = this.pull[2]; this.w.step();
    for (const [i, k] of this.boxes.entries()) { if (!k.b) continue; const n = k.b.linvel(), jump = Math.hypot(n.x-k.v[0]-this.pull[0]*STEP, n.y-k.v[1]-this.pull[1]*STEP, n.z-k.v[2]-this.pull[2]*STEP); k.v = [n.x, n.y, n.z]; if (jump > .35) this.knock = Math.max(this.knock, jump); if (i === this.boxes.length-1) this.watch(k, car); }
  }
  // Has the one on top gone over the edge?
  watch(k, car) {
    const p = k.b.translation(), out = Math.abs(p.x) > BED.half+.06 || p.z > this.zf+BED.to+.07; if (!out) return; const { rot } = root.Physics, q = k.b.rotation(), n = k.b.linvel(), r = rot(car.q, [p.x, p.y-this.cg, p.z]), a = car.q, own = rot(car.q, [n.x, n.y, n.z]);
    const Q = { x: a[3]*q.x+a[0]*q.w+a[1]*q.z-a[2]*q.y, y: a[3]*q.y-a[0]*q.z+a[1]*q.w+a[2]*q.x, z: a[3]*q.z+a[0]*q.y-a[1]*q.x+a[2]*q.w, w: a[3]*q.w-a[0]*q.x-a[1]*q.y-a[2]*q.z }, v = { x: car.v[0]+car.w[1]*r[2]-car.w[2]*r[1]+own[0], y: car.v[1]+car.w[2]*r[0]-car.w[0]*r[2]+own[1], z: car.v[2]+car.w[0]*r[1]-car.w[1]*r[0]+own[2] }, w = k.b.angvel(), spin = rot(car.q, [w.x, w.y, w.z]);
    this.lost = true; this.w.removeRigidBody(k.b); k.b = null; const at = { x: car.p[0]+r[0], y: car.p[1]+r[1], z: car.p[2]+r[2] }; k.o = { x: at.x, z: at.z, hx: .2, hz: .15, a: 0, kind: 'parcel', mass: 6 }; car.world.loose?.toss(k.o, at, Q, v, { x: spin[0], y: spin[1], z: spin[2] });
  }
  free() { this.w.free(); }
}
let last = null;
const make = spec => { last?.free(); last = null; const R = root.Crash?.lib; return spec.look.model === 'truck' && R ? last = new Cargo(R, spec) : null; };

// ---------- how they look: crates of thin boards with things in them
const T = root.THREE;
function crate(k, w, h, l, what, n) {
  const wood = ['#a98a5e', '#97774e', '#b59a6d', '#8d6d47'], tone = i => wood[(i*7+n*3)%4], t = .012, rows = h > .23 ? 3 : 2, high = h/rows-.014; k.of('wood'); let i = 0;
  for (const q of [-1, 1]) for (let j = 0; j < rows; j++) { const y = -h/2+high/2+.004+j*(h/rows); k.box(q*(w/2-t/2), y, 0, t, high, l, tone(i++)); k.box(0, y, q*(l/2-t/2), w-t*2, high, t, tone(i++)); }
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.box(x*(w/2-t-.012), 0, z*(l/2-t-.012), .024, h, .024, '#7f623f'); for (let j = 0; j < 4; j++) k.box((j-1.5)*w/4.2, -h/2+.008, 0, w/4.6, .01, l-t*2, tone(i++));
  if (what === 'plain') { for (let j = 0; j < 4; j++) k.box((j-1.5)*(w-.01)/4, h/2-.005, 0, (w-.01)/4-.008, .011, l, tone(i++)); return; }
  const r = m => (Math.sin(m*127.1+n*31.7)*43758.5%1+1)%1; k.of('plain');
  if (what === 'bottles') { for (let a = 0; a < 6; a++) for (let b = 0; b < 4; b++) { const x = (a-2.5)*(w-.05)/6, z = (b-1.5)*(l-.05)/4, c = ['#2f4a34', '#35523a', '#4a3a22'][(a+b*2)%3]; k.add(new T.CylinderGeometry(.029, .029, .17, 9), c, new T.Matrix4().setPosition(x, -h/2+.1, z)).add(new T.CylinderGeometry(.010, .026, .07, 9), c, new T.Matrix4().setPosition(x, -h/2+.218, z)).add(new T.CylinderGeometry(.011, .011, .014, 7), '#b9a36a', new T.Matrix4().setPosition(x, -h/2+.258, z)); } return; }
  k.box(0, h/2-.07, 0, w-t*2, .02, l-t*2, what === 'oranges' ? '#8a4a18' : '#3d5230'); const s = what === 'oranges' ? .036 : .055;
  for (let j = 0; j < (what === 'oranges' ? 60 : 26); j++) { const x = (r(j)-.5)*(w-.1), z = (r(j+99)-.5)*(l-.1); if (what === 'oranges') k.add(new T.SphereGeometry(s, 9, 7), ['#d8782a', '#e08a34', '#cf6c22'][j%3], new T.Matrix4().setPosition(x, h/2-.045+r(j+7)*.028, z)); else k.add(new T.IcosahedronGeometry(s, 1).scale(1, .7, 1), ['#6f8f4c', '#5f7a4a', '#8a9a5c'][j%3], new T.Matrix4().makeRotationY(j).setPosition(x, h/2-.045+r(j+7)*.02, z)); }
}
function show(spec) {
  if (spec.look.model !== 'truck') return null; const g = new T.Group, zf = -spec.wheelbase*(1-spec.frontWeight), mat = Surface.shade(new T.MeshStandardMaterial({ vertexColors: true, roughness: .8 }), 'plain'), inv = new T.Matrix4, one = new T.Vector3(1, 1, 1), at = new T.Vector3, q = new T.Quaternion;
  const list = BOXES.map(([x, z, w, h, l, m, what], i) => { const k = new CarModel.Parts; crate(k, w, h, l, what, i); const mesh = new T.Mesh(k.geo(), mat); mesh.castShadow = mesh.receiveShadow = true; mesh.position.set(x, BED.floor+h/2+(i === BOXES.length-1 ? BOXES[3][3] : 0), zf+z); g.add(mesh); return mesh; });
  return { g, follow(cargo, truck) { if (!cargo) return; cargo.boxes.forEach((k, i) => { const m = list[i]; if (k.b) { const p = k.b.translation(), r = k.b.rotation(); m.position.set(p.x, p.y, p.z); m.quaternion.set(r.x, r.y, r.z, r.w); } else if (k.o?.pose) { truck.updateMatrixWorld(); g.updateMatrixWorld(); inv.copy(g.matrixWorld).invert().multiply(new T.Matrix4().compose(at.set(...k.o.pose.p), q.set(...k.o.pose.q), one)).decompose(m.position, m.quaternion, m.scale); } else m.visible = false; }); } };
}
root.Cargo = { make, show, BED, BOXES, Cargo };
})(typeof module === 'undefined' ? window : Object.assign(module.exports, { Physics: require('./physics.js').Physics, Crash: require('./crash.js').Crash }));
