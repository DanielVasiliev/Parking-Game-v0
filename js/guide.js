// Faint chevrons on the road, like the notes of a rally co-driver: they bend into the next turn and lead to the parking spot.
(function () {
'use strict';
const T = THREE, GAP = 1.7;
function make(city, sc, along, turnAt) {
  const pos = [], at = [], edge = [], idx = [], path = sc.path, last = along.at(-1);
  const point = s => { let k = 1; while (k < path.length-1 && along[k] < s) k++; const t = (s-along[k-1])/(along[k]-along[k-1]); return [path[k-1][0]+(path[k][0]-path[k-1][0])*t, path[k-1][1]+(path[k][1]-path[k-1][1])*t]; };
  sc.turns.forEach((t, n) => { const from = turnAt[n]-(t.dir ? 9 : 10), to = t.dir ? turnAt[n]+9 : last-3.2;
    for (let s = from; s <= to; s += GAP) {
      const [x, z] = point(s), [a, b] = point(s-.9), [c, d] = point(s+.9), l = Math.hypot(c-a, d-b)||1, f = [(c-a)/l, (d-b)/l], r = [-f[1], f[0]], soft = Math.min(1, (s-from+GAP)/(GAP*3), (to-s+GAP)/(GAP*2)), o = pos.length/3;
      for (let i = -4; i <= 4; i++) for (const w of [0, 1]) { const u = i/4*.46, v = -Math.abs(i)/4*.42+w*.2, X = x+r[0]*u+f[0]*v, Z = z+r[1]*u+f[1]*v; pos.push(X, city.smooth(X, Z)+.035, Z); at.push(s); edge.push(soft*(1-.35*Math.abs(i)/4)); }
      for (let i = 0; i < 8; i++) idx.push(o+i*2, o+i*2+1, o+i*2+2, o+i*2+1, o+i*2+3, o+i*2+2);
    } });
  const geo = new T.BufferGeometry; geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('at', new T.Float32BufferAttribute(at, 1)); geo.setAttribute('edge', new T.Float32BufferAttribute(edge, 1)); geo.setIndex(idx);
  const mat = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { car: { value: 0 }, time: { value: 0 }, show: { value: 0 }, tint: { value: new T.Color('#ffe9b0') } },
    vertexShader: 'attribute float at, edge; uniform float car, time; varying float vA; void main() { float d = at-car; float pulse = .72+.28*pow(.5+.5*sin(at*.75-time*4.), 3.); vA = edge*pulse*smoothstep(1.5, 5., d)*(1.-smoothstep(17., 27., d)); gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
    fragmentShader: 'uniform vec3 tint; uniform float show; varying float vA; void main() { gl_FragColor = vec4(tint, vA*show);\n#include <colorspace_fragment>\n}' });
  const mesh = new T.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 2;
  return { mesh, update(dt, s, on, strong) { const u = mat.uniforms; u.car.value = s; u.time.value += dt; u.show.value += ((on ? strong : 0)-u.show.value)*Math.min(1, dt*3); mesh.visible = u.show.value > .01; }, dispose() { geo.dispose(); mat.dispose(); } };
}
window.Guide = { make };
})();
