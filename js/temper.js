// What the player's driver thinks of everybody else, said with the hands: an open palm that chops down, or all fingertips together and shaken.
// Temper knows which one and at whom; Hands makes the two shapes a gripping hand cannot take. crowd.js moves the arm.
(function () {
'use strict';
const T = THREE, clamp = (x, a, b) => x < a ? a : x > b ? b : x;

class Temper {
  // In rain and snow (not "dry") the driver's window is shut. It is wound down for a gesture and up again after it. "pane": 0 is shut, 1 is down.
  constructor(dry) { Object.assign(this, { dry, pane: dry ? 1 : 0, kind: 'wave', w: 0, beat: 0, gaze: 0, left: 0, who: null, horn: 0, honks: false }); }
  // The button was pressed: the other gesture than last time, at whoever is nearest in front.
  show(car, traffic) {
    let best = 16; this.who = null; for (const list of [traffic.people, traffic.riders.map(a => a.o)]) for (const q of list) { const [f, r] = this.seen(car, q), d = Math.hypot(f, r)*(q.doll ? .5 : 1); if (d < best && f > -.4*d) { best = d; this.who = q; } }
    this.kind = this.kind === 'purse' ? 'wave' : 'purse'; this.left = 2.4; this.beat = 0;
  }
  seen(car, q) { const s = Math.sin(car.heading), c = Math.cos(car.heading), x = q.x-car.p[0], z = q.z-car.p[2]; return [x*s-z*c, x*c+z*s]; } // how far ahead and to the right
  step(dt, car) {
    this.horn += ((this.honks ? 1 : 0)-this.horn)*Math.min(1, dt*16);
    const wanted = this.left > 0 || this.w > .03; this.pane = clamp(this.pane+(this.dry || wanted ? dt/.32 : -dt/.7), 0, 1);
    const on = this.left > .3 && this.pane > .7; if (this.left > 0 && this.pane > .7) { this.left -= dt; this.beat += dt; if (this.who) { const [f, r] = this.seen(car, this.who); this.gaze = clamp(-Math.atan2(r, f), -1.15, 1.15); } else this.gaze = 0; }
    this.w += ((on ? 1 : 0)-this.w)*Math.min(1, dt*(on ? 11 : 7));
  }
}

// A soft tube through the points, thinner to the end. "flat" squeezes it from front to back; at each of "bends" sits a joint, a little thicker and redder.
function limb(out, points, radii, flat = 1, sides = 12, steps = 16, bends = [], tone = [1, 1, 1]) {
  const curve = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p))), from = out.p.length/3, side = new T.Vector3, up = new T.Vector3, rings = [];
  for (let i = 0; i <= steps; i++) rings.push([i/steps, 1]); for (const [a, k] of [[.45, .88], [.8, .55], [1, .02]]) rings.push([1, k, a]);
  for (const [t, k, cap = 0] of rings) { const c = curve.getPoint(t), d = curve.getTangent(t), q = t*(radii.length-1), i = Math.min(radii.length-2, Math.floor(q)), knob = bends.reduce((m, b) => Math.max(m, 1-Math.abs(t-b)/.09), 0), r = (radii[i]+(radii[i+1]-radii[i])*(q-i))*(1+.07*knob), warm = 1-.13*knob*(cap ? 0 : 1), end = Math.max(0, t-.75)*.3; side.set(1, 0, 0).addScaledVector(d, -d.x).normalize(); up.crossVectors(side, d); c.addScaledVector(d, cap*r*flat);
    for (let j = 0; j < sides; j++) { const a = j/sides*2*Math.PI, x = Math.cos(a)*r*k, y = Math.sin(a)*r*k*flat; out.p.push(c.x+side.x*x+up.x*y, c.y+side.y*x+up.y*y, c.z+side.z*x+up.z*y); out.c.push(tone[0]*(1-end*.1)*(1-(1-warm)*.5), tone[1]*warm*(1-end), tone[2]*warm*(1-end)); } }
  for (let i = 0; i+1 < rings.length; i++) for (let j = 0; j < sides; j++) { const a = from+i*sides+j, b = from+i*sides+(j+1)%sides; out.i.push(a, b, a+sides, b, b+sides, a+sides); }
}
// A right hand from the wrist: fingers up (+y), palm away from you (-z), thumb to the left.
const X = [-.0288, -.0096, .0092, .0268], LONG = [.072, .08, .074, .058], made = {};
function shape(kind) {
  if (made[kind]) return made[kind]; const o = { p: [], i: [], c: [] }, nail = [1.12, 1.08, 1.06];
  limb(o, [[0, -.022, 0], [0, .012, 0], [-.001, .05, .001], [0, .078, 0], [0, .092, -.002]], [.0255, .029, .0385, .0405, .034], .42, 18);
  limb(o, [[-.016, .004, -.007], [-.022, .024, -.012], [-.024, .044, -.011]], [.012, .0165, .009], .8); // the ball of the thumb
  if (kind === 'purse') { const tip = [-.002, .15, -.036];
    X.forEach((x, i) => { const low = i === 3 ? .011 : i === 0 ? .003 : 0; limb(o, [[x, .072, 0], [x*.98, .096, .003], [x*.74, .122-low*.6, -.008], [tip[0]+x*.36, tip[1]-low, tip[2]+.004+(i%3 ? .003 : 0)]], [.0112, .0108, .0101, .0086], 1, 12, 16, [.33, .68]);
      limb(o, [[tip[0]+x*.47, tip[1]-low-.011, tip[2]+.0185], [tip[0]+x*.4, tip[1]-low+.001, tip[2]+.0105]], [.0052, .0046], .35, 8, 4, [], nail); });
    limb(o, [[-.021, .026, -.01], [-.031, .058, -.03], [-.025, .096, -.048], [tip[0]-.003, tip[1]-.012, tip[2]-.0125]], [.0142, .0132, .0122, .0095], 1, 12, 16, [.42, .72]); }
  else { X.forEach((x, i) => { const a = (i-1.35)*.115+[.02, -.015, .02, .03][i], l = LONG[i], k = [.014, .009, .012, .019][i]; const P = t => [x+Math.sin(a)*l*t, .08+l*t*1.02, .001-k*t*t]; limb(o, [[x, .068, 0], P(.12), P(.45), P(.74), P(1)], [.0112, .011, .0101, .0092, .0076], 1, 12, 16, [.42, .74]);
      const n = P(.84), m = P(1.02); limb(o, [[n[0], n[1], n[2]+.0068], [m[0], m[1], m[2]+.0052]], [.0052, .0046], .35, 8, 4, [], nail); });
    limb(o, [[-.021, .026, -.007], [-.038, .046, -.012], [-.053, .068, -.013], [-.063, .09, -.011]], [.0142, .0128, .0116, .0088], 1, 12, 16, [.45, .75]); }
  const g = new T.BufferGeometry; g.setAttribute('position', new T.Float32BufferAttribute(o.p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(o.c, 3)); g.setIndex(o.i); g.computeVertexNormals(); return made[kind] = g;
}
// Both shapes for one side in the colour of the skin; set() places the wrist, the way the fingers point and where the palm looks.
function make(side, colour) {
  const g = new T.Group, m = Surface.shade(new T.MeshStandardMaterial({ color: colour, vertexColors: true, roughness: .68, side: T.DoubleSide }), 'car'), all = {}, x = new T.Vector3, y = new T.Vector3, z = new T.Vector3; g.matrixAutoUpdate = false; g.visible = false;
  for (const k of ['purse', 'wave']) { const h = all[k] = new T.Mesh(shape(k), m); h.userData.shared = true; h.castShadow = true; g.add(h); }
  return { g, set(kind, at, fingers, palm) { for (const k in all) all[k].visible = k === kind; y.copy(fingers).normalize(); z.copy(palm).addScaledVector(y, -palm.dot(y)).normalize().negate(); x.crossVectors(y, z); g.matrix.makeBasis(x.multiplyScalar(side), y, z).setPosition(at); g.matrixWorldNeedsUpdate = true; } };
}
window.Temper = Temper; window.Hands = { make };
})();
