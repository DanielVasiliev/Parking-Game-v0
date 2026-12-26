// 3D models for the other road users in traffic.js.
(function () {
'use strict';
const T = THREE, Parts = CarModel.Parts, M = (x, y, z) => new T.Matrix4().setPosition(x, y, z);
const LOOKS = [ // coat, trousers or skirt, hair or hat, kind
  ['#4a4640','#3f3c38','#3a332c','hat'], ['#e6e0cf','#3d3b3a','#3b2a1f','shirt'], ['#a8573f','#a8573f','#2e2119','dress'], ['#6f7a6a','#54483c','#7a6f60','cap'],
  ['#d8c08a','#d8c08a','#4a2f1f','dress'], ['#5b6470','#46494f','#2b2a2c','hat'], ['#8b9aa0','#5a4a45','#c9a26a','scarf'], ['#efe8d8','#6b5a45','#2a1d16','shirt'], ['#7d5a4a','#3c4048','#8c8478','cap'], ['#6d8a86','#6d8a86','#33241b','dress']
];
const SKIN = '#c99873';
function person(i, mat) {
  const [coat, low, top, kind] = LOOKS[i%LOOKS.length], g = new T.Group, b = new Parts, lady = kind === 'dress' || kind === 'scarf', bare = kind === 'shirt' || lady;
  b.add(new T.CylinderGeometry(lady ? .145 : .185, lady ? .125 : .15, .52, 9).scale(1, 1, .66), coat, M(0, 1.15, 0)); b.add(new T.SphereGeometry(.17, 9, 6).scale(lady ? .9 : 1.12, .42, .66), coat, M(0, 1.4, 0));
  if (lady) b.add(new T.CylinderGeometry(.13, .27, .52, 10), low, M(0, .72, 0)); else b.add(new T.CylinderGeometry(.155, .16, .16, 9).scale(1, 1, .75), low, M(0, .86, 0));
  if (kind === 'hat') b.add(new T.BoxGeometry(.075, .24, .01), '#d9d2c0', M(0, 1.3, -.118));
  b.add(new T.CylinderGeometry(.045, .05, .1, 7), SKIN, M(0, 1.48, 0)); b.add(new T.SphereGeometry(.105, 10, 8).scale(.88, 1.1, 1), SKIN, M(0, 1.6, 0)); b.add(new T.SphereGeometry(.113, 10, 8).scale(.94, .95, 1), top, M(0, 1.635, .022));
  if (kind === 'hat') b.add(new T.CylinderGeometry(.19, .19, .015, 14), top, M(0, 1.665, 0)).add(new T.CylinderGeometry(.1, .115, .12, 12), top, M(0, 1.725, 0));
  if (kind === 'cap') b.add(new T.CylinderGeometry(.115, .12, .055, 12), top, M(0, 1.69, -.01)).add(new T.BoxGeometry(.15, .012, .1), top, M(0, 1.675, -.13));
  if (kind === 'dress') b.add(new T.SphereGeometry(.06, 7, 6), top, M(0, 1.66, .11));
  const body = new T.Mesh(b.geo(), mat); body.castShadow = true; g.add(body);
  const limb = (x, y, parts) => { const k = new Parts; for (const [r0, r1, l, dy, c] of parts) k.add(new T.CylinderGeometry(r0, r1, l, 7), c, M(0, dy, 0)); if (y < 1) k.add(new T.BoxGeometry(.085, .065, .23), '#2a211b', M(0, -.84, -.045)); const m = new T.Mesh(k.geo(), mat); m.position.set(x, y, 0); m.castShadow = y < 1; g.add(m); return m; };
  const leg = x => limb(x, .87, lady ? [[.055, .04, .84, -.42, SKIN]] : [[.078, .055, .84, -.42, low]]), arm = x => limb(x, 1.4, bare ? [[.048, .042, .28, -.13, coat], [.036, .03, .32, -.42, SKIN]] : [[.052, .042, .54, -.26, coat], [.032, .03, .08, -.57, SKIN]]);
  const u = Surface.under(.75, .6, .03, .8); g.add(new T.Mesh(u.geo, u.mat));
  const legs = [leg(-.085), leg(.085)], arms = [arm(lady ? -.175 : -.215), arm(lady ? .175 : .215)]; g.scale.setScalar(.95+(i*37%10)/90);
  return { g, legs, arms };
}
function pose(f, p) {
  const [l, r] = f.legs, [a, b] = f.arms, w = Math.sin(p.phase||0)*Math.min(1, (p.pace||0)/1.2);
  a.rotation.set(w*.55, 0, -.07); b.rotation.set(-w*.55, 0, .07); l.rotation.set(-w*.5, 0, 0); r.rotation.set(w*.5, 0, 0); f.g.rotation.x = 0;
  if (p.pose === 'sit' && p.state === 'stay') { l.rotation.x = r.rotation.x = 1.45; a.rotation.x = .9; b.rotation.x = .75; }
  if (p.state === 'jump') { const t = Math.min(1, p.jump/.42), k = Math.sin(t*Math.PI); l.rotation.x = -k*.9; r.rotation.x = k*.7; const up = t < 1 ? 2.2 : p.jump < 2.6 ? 1.9+Math.sin(p.jump*9)*.25 : 0; a.rotation.set(up*.9, 0, -.25); b.rotation.set(t < 1 ? up : .3, 0, .25); }
}
const wheelRing = (k, z, r, c) => { k.add(new T.TorusGeometry(r, .016, 5, 20).rotateY(Math.PI/2), '#1c1b1b', M(0, r, z)); k.add(new T.TorusGeometry(r*.93, .006, 4, 18).rotateY(Math.PI/2), '#c9ccd0', M(0, r, z)); for (let i = 0; i < 4; i++) k.add(new T.BoxGeometry(.004, r*1.86, .006).rotateX(i*Math.PI/4), '#b9bcc0', M(0, r, z)); };
const bar = (k, y0, z0, y1, z1, c, x = 0) => { const l = Math.hypot(y1-y0, z1-z0); k.add(new T.BoxGeometry(.028, l, .028).rotateX(Math.atan2(z1-z0, y1-y0)), c, M(x, (y0+y1)/2, (z0+z1)/2)); };
function bike(paint) { const k = new Parts; wheelRing(k, -.52, .33); wheelRing(k, .52, .33); bar(k, .33, .52, .82, .18, paint); bar(k, .3, .06, .82, .18, paint); bar(k, .3, .06, .85, -.36, paint); bar(k, .8, .16, .84, -.36, paint); bar(k, .33, .52, .3, .06, paint); bar(k, .33, -.52, .98, -.36, paint); k.box(0, .87, .2, .13, .05, .24, '#3a2a20').box(0, 1, -.36, .52, .025, .025, '#c9ccd0'); return k; }

function view(traffic, city, dark) {
  const root = new T.Group, mat = Surface.shade(new T.MeshStandardMaterial({ vertexColors: true, roughness: .85 }), 'plain'), all = [];
  const people = traffic.people.map((p, i) => { const f = person(p.look??i, mat); root.add(f.g); return { p, f }; });
  const riders = traffic.riders.map((a, i) => {
    if (a.spec) { const m = CarModel.mover(a.spec, a.paint, dark); root.add(m.g); return { a, m }; }
    const g = new T.Group, k = a.type === 'bike' ? bike(a.paint) : new Parts; if (a.type === 'scooter') World.scooter(k, a); const body = new T.Mesh(k.geo(), mat); body.castShadow = true; g.add(body); root.add(g);
    const f = person(a.look??i, mat), who = new T.Group; who.add(f.g); g.add(who); f.g.position.set(0, a.type === 'bike' ? .03 : -.08, a.type === 'bike' ? .2 : .32); all.push(f);
    return { a, g, f, who };
  });
  const X = new T.Vector3;
  function update(dt, eye) {
    for (const { p, f } of people) { const near = Math.hypot(p.x-eye.x, p.z-eye.z) < 75; f.g.visible = near; if (!near) continue; const t = p.state === 'jump' ? Math.min(1, p.jump/.42) : 1; f.g.position.set(p.x, city.ground(p.x, p.z)+(p.pose === 'sit' && p.state === 'stay' ? -.4 : 0)+Math.sin(t*Math.PI)*.4, p.z); f.g.rotation.y = -p.face; pose(f, p); }
    for (const r of riders) {
      const o = r.a.o; if (r.m) { r.m.update(city, o, r.a.turn); continue; }
      if (r.a.gone && o.gone) { // the machine falls over, the rider hops off
        const k = o.gone, e = Math.exp(-k.t*3), was = k.t; k.t += dt; if (!r.off) { r.off = { x: o.x, z: o.z, state: 'jump', jump: 0, pace: 0 }; const v = Math.hypot(k.vx, k.vz)||1; r.dir = [-k.vz/v, k.vx/v]; if (city.inside(o.x+r.dir[0]*1.3, o.z+r.dir[1]*1.3)) r.dir = r.dir.map(q => -q); r.g.remove(r.who); root.add(r.who); }
        if (o.pose) { r.g.position.set(...o.pose.p); r.g.quaternion.set(...o.pose.q); } else { const nx = o.x+k.vx*e*dt*.7, nz = o.z+k.vz*e*dt*.7; if (!city.inside(nx, nz)) { o.x = nx; o.z = nz; } r.g.position.set(o.x, city.ground(o.x, o.z)+.12*Math.min(1, k.t*4), o.z); r.g.rotation.set(0, -o.a, Math.min(1.35, k.t*5), 'YXZ'); }
        const q = r.off, t = Math.min(1, (q.jump += dt)/.42), x = q.x+r.dir[0]*1.25*t, z = q.z+r.dir[1]*1.25*t; r.f.g.position.set(0, 0, 0); r.who.position.set(x, city.ground(x, z)+Math.sin(t*Math.PI)*.4, z); r.who.rotation.y = -Math.atan2(o.x-x, z-o.z); pose(r.f, q); continue;
      }
      const s = Math.sin(o.a)*.5, c = Math.cos(o.a)*.5, y0 = city.ground(o.x-s, o.z+c), y1 = city.ground(o.x+s, o.z-c); r.g.position.set(o.x, (y0+y1)/2, o.z); r.g.rotation.set(Math.atan2(y1-y0, 1), -o.a, 0, 'YXZ');
      const ph = r.a.turn*2.1, [l, m] = r.f.legs, [a, b] = r.f.arms; if (r.a.type === 'bike') { l.rotation.x = .75+Math.sin(ph)*.38; m.rotation.x = .75-Math.sin(ph)*.38; a.rotation.x = b.rotation.x = 1.02; r.f.g.rotation.x = -.12; } else { l.rotation.x = m.rotation.x = 1.12; a.rotation.x = b.rotation.x = 1.12; if (r.a.v < .15) l.rotation.set(.25, 0, -.3); else l.rotation.z = 0; }
    }
  }
  return { root, update, dispose() { root.traverse(o => { if (!o.userData.shared) o.geometry?.dispose(); }); mat.dispose(); } };
}
window.Crowd = { view };
})();
