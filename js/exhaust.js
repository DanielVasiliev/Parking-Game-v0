// Exhaust smoke: soft puffs from every running car nearby. Barely there on a dry day, white and lingering in damp or cold air.
(function () {
'use strict';
const T = THREE, MOST = 420;
// How thick a puff is, how long it lasts, how far it spreads and how white it is.
const AIR = { clear: { thick: .34, life: 1.1, grow: .45, white: .35 }, fog: { thick: .42, life: 2.3, grow: .8, white: .75 }, rain: { thick: .42, life: 1.8, grow: .7, white: .6 }, snow: { thick: .5, life: 2.8, grow: .95, white: .45 } };
function make(weather, haze, dark) {
  const air = AIR[weather]||AIR.clear, at = new Float32Array(MOST*3), look = new Float32Array(MOST*3), puffs = [], geo = new T.BufferGeometry;
  geo.setAttribute('position', new T.BufferAttribute(at, 3).setUsage(T.DynamicDrawUsage)); geo.setAttribute('look', new T.BufferAttribute(look, 3).setUsage(T.DynamicDrawUsage));
  const mat = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { tint: { value: new T.Color('#8a8f98').lerp(new T.Color(haze), air.white).multiplyScalar(dark ? 2.2 : 1) }, tall: { value: 1 } },
    vertexShader: 'attribute vec3 look; varying vec2 vLook; uniform float tall; void main() { vec4 p = modelViewMatrix*vec4(position, 1.); vLook = look.yz; gl_Position = projectionMatrix*p; gl_PointSize = min(look.x*tall*projectionMatrix[1][1]/max(.2, -p.z), 420.); }',
    fragmentShader: 'uniform vec3 tint; varying vec2 vLook; void main() { vec2 q = gl_PointCoord*2.-1.; float a = atan(q.y, q.x)+vLook.y, r = length(q)*(1.+.13*sin(a*3.+vLook.y*5.)+.08*sin(a*5.-vLook.y*3.)); float f = 1.-smoothstep(0., 1., r); gl_FragColor = vec4(tint, f*f*vLook.x);\n#include <colorspace_fragment>\n}' });
  const points = new T.Points(geo, mat); points.frustumCulled = false; const size = new T.Vector2;
  // A source is { p: [x, y, z] of the pipe, back: [x, z] it points to, v: [x, z] of the car, work: 0 to 1, due }.
  function update(dt, sources, eye, gl) {
    mat.uniforms.tall.value = gl.getDrawingBufferSize(size).y/2;
    for (const s of sources) { if (Math.hypot(s.p[0]-eye.x, s.p[2]-eye.z) > 40) continue; s.keep.due = (s.keep.due||0)+dt*(7+16*s.work); for (; s.keep.due > 1; s.keep.due--) { if (puffs.length >= MOST) puffs.shift(); const k = .5+s.work*1.3, j = () => (Math.random()-.5); puffs.push({ x: s.p[0]+j()*.03, y: s.p[1]+j()*.03, z: s.p[2]+j()*.03, vx: s.v[0]*.45+s.back[0]*k+j()*.2, vy: .08+Math.random()*.12, vz: s.v[1]*.45+s.back[1]*k+j()*.2, t: 0, life: air.life*(.7+Math.random()*.6), thick: air.thick*(.55+.6*s.work)*(.7+Math.random()*.6), turn: Math.random()*6.28 }); } }
    for (let i = puffs.length; i--;) { const q = puffs[i]; if ((q.t += dt) > q.life) { puffs.splice(i, 1); continue; } const e = Math.exp(-dt*2.2); q.vx = (q.vx-.22)*e+.22; q.vz = (q.vz-.1)*e+.1; q.vy += (.22-q.vy)*dt; q.x += q.vx*dt; q.y += q.vy*dt; q.z += q.vz*dt; }
    puffs.forEach((q, i) => { const a = q.t/q.life; at[i*3] = q.x; at[i*3+1] = q.y; at[i*3+2] = q.z; look[i*3] = .09+air.grow*Math.sqrt(a); look[i*3+1] = q.thick*Math.min(1, q.t*12)*(1-a)**1.4; look[i*3+2] = q.turn+q.t*.4; });
    geo.setDrawRange(0, puffs.length); geo.attributes.position.needsUpdate = geo.attributes.look.needsUpdate = true;
  }
  return { points, update, puffs, dispose() { geo.dispose(); mat.dispose(); } };
}
window.Exhaust = { make };
})();
