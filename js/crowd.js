// Draws the people of traffic.js, and the bicycles, scooters and cars they ride. Eight detailed figures made by tools/people.mjs,
// each with a near and a far version. doll.js says where every limb is.
(function () {
'use strict';
const T = THREE, Parts = CarModel.Parts, M = (x, y, z) => new T.Matrix4().setPosition(x, y, z);
// The figure and the dye on its clothes for each "look" in city.js. Sizes are in traffic.js.
const LOOKS = [[0], [1], [2], [3], [4], [5], [6], [1, '#c9d2b4'], [7], [4, '#7d9cb0']];
let kit = null;
async function load() {
  try {
    const get = async f => { const r = await fetch(f); if (!r.ok) throw new Error(f+' '+r.status); return r; }, [bin, img] = await Promise.all([get('models/people.bin').then(r => r.arrayBuffer()), get('textures/people.webp').then(r => r.blob()).then(b => createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }))]);
    const n = new DataView(bin).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(bin, 4, n))), o = 4+n;
    const map = new T.Texture(img); map.flipY = false; map.colorSpace = T.SRGBColorSpace; map.anisotropy = 4; map.needsUpdate = true;
    const geo = L => { const g = new T.BufferGeometry, v = L.vertices; g.setAttribute('position', new T.BufferAttribute(Float32Array.from(new Int16Array(bin, o+L.p, v*3), x => x/12000), 3)); g.setAttribute('normal', new T.InterleavedBufferAttribute(new T.InterleavedBuffer(new Int8Array(bin, o+L.n, v*4), 4), 3, 0, true)); g.setAttribute('uv', new T.BufferAttribute(new Uint16Array(bin, o+L.u, v*2), 2, true));
      g.setAttribute('skinIndex', new T.BufferAttribute(new Uint8Array(bin, o+L.b, v*4), 4)); g.setAttribute('skinWeight', new T.BufferAttribute(new Uint8Array(bin, o+L.w, v*4), 4, true)); g.setIndex(new T.BufferAttribute(new Uint16Array(bin, o+L.i, L.indices), 1)); g.userData.cloth = new Uint8Array(bin, o+L.k, v); return g; };
    const people = head.people.map(p => ({ joints: p.joints, geos: p.levels.map(geo) }));
    const looks = LOOKS.map(([k, dye]) => { const c = new T.Color(dye||'#ffffff'), geos = people[k].geos.map(g => { const q = new T.BufferGeometry; for (const a in g.attributes) q.setAttribute(a, g.attributes[a]); q.setIndex(g.index); const n = g.userData.cloth.length, col = new Uint8Array(n*4).fill(255); g.userData.cloth.forEach((on, i) => { if (on) col.set([c.r*255, c.g*255, c.b*255], i*4); }); q.setAttribute('color', new T.InterleavedBufferAttribute(new T.InterleavedBuffer(col, 4), 3, 0, true)); return q; }); return { joints: people[k].joints, geos }; });
    kit = { map, looks };
  } catch (e) { console.warn('People missing:', e); }
}
let fabric = null; const cloth = () => fabric ??= Surface.shade(new T.MeshStandardMaterial({ map: kit.map, vertexColors: true, roughness: .82, alphaTest: .45, side: T.DoubleSide }), 'car');
// A figure frozen in one pose, as an ordinary shape without bones: drivers.
const frozen = {};
function seated(look, level, pose) {
  if (!kit) return null; const key = [look, level, ...pose.root].join(); if (frozen[key]) return frozen[key];
  const { joints, geos } = kit.looks[look%LOOKS.length], from = geos[level], P = Doll.places(pose.root, pose.Q, 1, joints), g = new T.BufferGeometry, a = from.attributes, n = a.position.count, pos = new Float32Array(n*3), nor = new Float32Array(n*3);
  for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const w = a.skinWeight.getComponent(i, k); if (!w) continue; const b = a.skinIndex.getComponent(i, k), j = joints[b], p = Doll.turn(pose.Q[b], [a.position.getX(i)-j[0], a.position.getY(i)-j[1], a.position.getZ(i)-j[2]]), q = Doll.turn(pose.Q[b], [a.normal.getX(i), a.normal.getY(i), a.normal.getZ(i)]); for (let c = 0; c < 3; c++) { pos[i*3+c] += (p[c]+P[b][c])*w; nor[i*3+c] += q[c]*w; } }
  g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('uv', a.uv); g.setAttribute('color', a.color); g.setIndex(from.index); return frozen[key] = g;
}
class Figure {
  constructor(root, look, mat) {
    const { joints, geos } = kit.looks[look%LOOKS.length]; this.joints = joints; this.bones = joints.map(() => new T.Bone); this.root = root; for (const b of this.bones) { b.matrixAutoUpdate = false; root.add(b); }
    const rig = this.rig = new T.Skeleton(this.bones, joints.map(j => M(-j[0], -j[1], -j[2]))); this.levels = geos.map(g => { const m = new T.SkinnedMesh(g, mat); m.userData.shared = true; m.bind(rig, new T.Matrix4); m.castShadow = true; m.boundingSphere = new T.Sphere(new T.Vector3, 1.5); m.visible = false; root.add(m); return m; });
    const u = Surface.under(.75, .6, .03, .8); this.under = new T.Mesh(u.geo, u.mat); root.add(this.under);
  }
  hide() { for (const m of this.levels) m.visible = false; this.under.visible = false; }
  show(pose, far, ground, X) {
    const P = Doll.places(pose.root, pose.Q, 1, this.joints); // the limbs of this figure, at the angles of the pose
    const drop = ground === null ? 0 : lift(P, pose.Q, this.joints, ground); this.bones.forEach((b, i) => { const q = pose.Q[i]; b.matrix.makeRotationFromQuaternion(X.q.set(q[0], q[1], q[2], q[3])).setPosition(P[i][0], P[i][1]+drop, P[i][2]); });
    this.levels.forEach((m, i) => { m.visible = i === far; m.boundingSphere.center.set(...pose.root); });
  }
}
// A figure's legs differ a little from the model person's in doll.js: put the lower sole on the ground.
function lift(P, Q, J, ground) { let y = -1e9; for (const f of [11, 12]) for (const z of [.06, -.14]) { const d = Doll.turn(Q[f], [0, -J[f][1], z]); y = Math.max(y, ground(P[f][0]+d[0], P[f][2]+d[2])-P[f][1]-d[1]); } return y; }

const wheelRing = (k, z, r) => { k.add(new T.TorusGeometry(r, .016, 5, 20).rotateY(Math.PI/2), '#1c1b1b', M(0, r, z)); k.add(new T.TorusGeometry(r*.93, .006, 4, 18).rotateY(Math.PI/2), '#c9ccd0', M(0, r, z)); for (let i = 0; i < 4; i++) k.add(new T.BoxGeometry(.004, r*1.86, .006).rotateX(i*Math.PI/4), '#b9bcc0', M(0, r, z)); };
const bar = (k, y0, z0, y1, z1, c, x = 0) => { const l = Math.hypot(y1-y0, z1-z0); k.add(new T.BoxGeometry(.028, l, .028).rotateX(Math.atan2(z1-z0, y1-y0)), c, M(x, (y0+y1)/2, (z0+z1)/2)); };
function bike(paint) { const k = new Parts; wheelRing(k, -.52, .33); wheelRing(k, .52, .33); bar(k, .33, .52, .82, .18, paint); bar(k, .3, .06, .82, .18, paint); bar(k, .3, .06, .85, -.36, paint); bar(k, .8, .16, .84, -.36, paint); bar(k, .33, .52, .3, .06, paint); bar(k, .33, -.52, .98, -.36, paint); k.box(0, .87, .2, .13, .05, .24, '#3a2a20').box(0, 1, -.36, .52, .025, .025, '#c9ccd0'); return k; }

function view(traffic, city, dark) {
  const root = new T.Group, mat = Surface.shade(new T.MeshStandardMaterial({ vertexColors: true, roughness: .85 }), 'plain'), X = { q: new T.Quaternion }, figures = new Map, ground = (x, z) => city.ground(x, z);
  const figure = p => { if (!kit) return null; if (!figures.has(p)) figures.set(p, new Figure(root, p.look, cloth())); return figures.get(p); };
  const riders = traffic.riders.map((a, i) => {
    if (a.spec) { const m = CarModel.mover(a.spec, a.paint, dark, [5, 7, 4, 0, 1, 8, 6, 9, 3][i%9]); root.add(m.g); return { a, m }; }
    const g = new T.Group, k = a.type === 'bike' ? bike(a.paint) : new Parts; if (a.type === 'scooter') World.scooter(k, a); const body = new T.Mesh(k.geo(), mat); body.castShadow = true; g.add(body); root.add(g); const u = Surface.under(.75, .6, .03, .8); g.add(new T.Mesh(u.geo, u.mat));
    return { a, g };
  });
  function draw(p, pose, eye, seated) {
    const f = figure(p); if (!f) return; const [x, , z] = pose.root, d = Math.hypot(x-eye.x, z-eye.z); if (d > 75) { f.hide(); return; }
    f.show(pose, d > 13 ? 1 : 0, seated || p.doll || (p.state === 'jump' && p.jump < .42) ? null : ground, X); f.under.visible = !seated; f.under.position.set(x, ground(x, z), z); f.under.rotation.y = -(p.face||0);
  }
  function update(dt, eye) {
    for (const p of traffic.people) draw(p, p.doll ? p.doll.pose : Doll.standing(p, city), eye, p.pose === 'sit' && p.state === 'stay');
    for (const r of riders) {
      const o = r.a.o; if (r.m) { r.m.update(city, o, r.a.turn); continue; }
      if (r.a.gone && o.gone) { // the machine falls over
        if (o.pose) { r.g.position.set(...o.pose.p); r.g.quaternion.set(...o.pose.q); } else { const k = o.gone, e = Math.exp(-k.t*3); k.t += dt; const nx = o.x+k.vx*e*dt*.7, nz = o.z+k.vz*e*dt*.7; if (!city.inside(nx, nz)) { o.x = nx; o.z = nz; } r.g.position.set(o.x, city.ground(o.x, o.z)+.12*Math.min(1, k.t*4), o.z); r.g.rotation.set(0, -o.a, Math.min(1.35, k.t*5), 'YXZ'); }
        continue;
      }
      const s = Math.sin(o.a)*.5, c = Math.cos(o.a)*.5, y0 = city.ground(o.x-s, o.z+c), y1 = city.ground(o.x+s, o.z-c); r.g.position.set(o.x, (y0+y1)/2, o.z); r.g.rotation.set(Math.atan2(y1-y0, 1), -o.a, 0, 'YXZ'); draw(r.a.who, Doll.riding(r.a, city), eye, true);
    }
  }
  return { root, update, dispose() { root.traverse(o => { if (!o.userData.shared) o.geometry?.dispose(); }); for (const f of figures.values()) f.rig.dispose(); mat.dispose(); } };
}
window.Crowd = { view, load, seated, cloth };
})();
