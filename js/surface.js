// Photo surfaces and soft light: loads the texture files, and teaches three.js materials about
// worn plaster, wet or snowy stone, and how much sky each spot of the street can see.
(function () {
'use strict';
const T = THREE, NAMES = ['cobble', 'slab', 'asphalt', 'gravel', 'roof', 'plaster', 'peel', 'brick'], maps = {};
const quality = { relief: true, shadow: 2048, sharp: 8 }; // set by the graphics option in game.js

const dot = (r, g, b, color) => { const t = new T.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1); if (color) t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true; return t; };
async function load(progress) {
  let done = 0; const files = NAMES.flatMap(n => [[n, `textures/${n}.webp`, true], [n+'Relief', `textures/${n}-relief.jpg`, false]]).concat([['detailA', 'textures/detail-a.jpg', false], ['detailB', 'textures/detail-b.jpg', false]]);
  await Promise.all(files.map(async ([key, url, color]) => {
    try {
      const r = await fetch(url); if (!r.ok) throw new Error(r.status); const t = new T.Texture(await createImageBitmap(await r.blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' })); t.flipY = false; t.needsUpdate = true;
      t.wrapS = t.wrapT = T.RepeatWrapping; if (color) t.colorSpace = T.SRGBColorSpace; maps[key] = t;
    } catch (e) { console.warn('Texture missing:', url, e); maps[key] = key.startsWith('detail') ? dot(128, 128, 128) : color ? dot(...{ cobble: [70, 66, 60], slab: [125, 120, 108], asphalt: [130, 127, 124], gravel: [165, 160, 150], roof: [140, 78, 44], brick: [150, 130, 112] }[key]||[168, 168, 168], true) : dot(128, 128, 255); }
    progress?.(++done/files.length);
  }));
}
const sharpen = () => { for (const k in maps) if (maps[k].anisotropy !== quality.sharp) { maps[k].anisotropy = quality.sharp; maps[k].needsUpdate = true; } };

// Soft random patches, used for wear, puddles, snow and dirt. Three independent layers.
const noise = (() => {
  const n = 128, d = new Uint8Array(n*n*4), rnd = (() => { let s = 7; return () => (s = (s*16807)%2147483647)/2147483647; })();
  for (let k = 0; k < 3; k++) { const v = new Float32Array(n*n); let amp = 1;
    for (let cell = 32; cell >= 4; cell /= 2, amp *= .55) { const m = n/cell, g = Float32Array.from({ length: m*m }, rnd); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = Math.floor(x/cell), j = Math.floor(y/cell), s = t => t*t*(3-2*t), a = s(x/cell-i), b = s(y/cell-j), q = (i, j) => g[(i%m)+(j%m)*m]; v[x+y*n] += amp*((q(i, j)*(1-a)+q(i+1, j)*a)*(1-b)+(q(i, j+1)*(1-a)+q(i+1, j+1)*a)*b); } }
    let lo = 1e9, hi = -1e9; for (const q of v) { lo = Math.min(lo, q); hi = Math.max(hi, q); } for (let i = 0; i < n*n; i++) d[i*4+k] = (v[i]-lo)/(hi-lo)*255; }
  for (let i = 0; i < n*n; i++) d[i*4+3] = 255;
  const t = new T.DataTexture(d, n, n); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
})();

const uniforms = { uNoise: { value: noise }, uSky: { value: dot(255, 255, 255) }, uArea: { value: new T.Vector4(0, 0, 1, 1) }, uBounce: { value: new T.Color(1, 1, 1) }, uDetailA: { value: null }, uDetailB: { value: null } };

// How open the sky is above each half metre of street, and how close the nearest wall is.
function survey(city) {
  const [x0, z0, x1, z1] = city.def.bounds, C = .5, w = Math.ceil((x1-x0)/C), h = Math.ceil((z1-z0)/C), solid = new Uint8Array(w*h), d = new Uint8Array(w*h*4), HIGH = 8, FAR = 40;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) solid[i+j*w] = city.inside(x0+(i+.5)*C, z0+(j+.5)*C);
  const rays = Array.from({ length: 16 }, (_, k) => [Math.cos(k*Math.PI/8), Math.sin(k*Math.PI/8)]);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { if (solid[i+j*w]) continue; let sky = 0, near = FAR;
    for (const [a, b] of rays) { let r = 1; for (; r < FAR; r++) { const x = Math.round(i+a*r), y = Math.round(j+b*r); if (x < 0 || y < 0 || x >= w || y >= h) { r = FAR; break; } if (solid[x+y*w]) break; } near = Math.min(near, r); const q = r*C; sky += r >= FAR ? 1 : q*q/(q*q+HIGH*HIGH); }
    const o = (i+j*w)*4; d[o] = Math.sqrt(sky/16)*255; d[o+1] = Math.min(1, (near-.5)*C/1.6)*255; d[o+3] = 255; }
  for (let j = 1; j < h-1; j++) for (let i = 1; i < w-1; i++) if (solid[i+j*w]) { let n = 0, a = 0; for (const k of [-1, 1, -w, w, -w-1, w+1, w-1, 1-w]) if (!solid[i+j*w+k]) { n++; a += d[(i+j*w+k)*4]; } if (n) d[(i+j*w)*4] = a/n; }
  const t = new T.DataTexture(d, w, h); t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true;
  uniforms.uSky.value.dispose(); uniforms.uSky.value = t; uniforms.uArea.value.set(x0, z0, w*C, h*C);
}

// Close-up detail for things coloured by the game. "stuff" says what a face is made of:
// 0 plain, 1 painted boards, 2 wood, 3 stone, 4 painted metal, 5 cloth, 6 bark.
const DETAIL = `
varying vec3 vOwn, vOwnFacing; varying float vStuff; uniform sampler2D uDetailA, uDetailB;
float detailOf(vec2 q) { int k = int(vStuff+.5); if (k == 0) return .5; if (k == 1) return texture2D(uDetailA, q*.95).r; if (k == 2) return texture2D(uDetailA, q*1.7).g; if (k == 3) return texture2D(uDetailA, q*.55).b; if (k == 4) return texture2D(uDetailB, q*.8).r; if (k == 5) return texture2D(uDetailB, q*5.).g; return texture2D(uDetailB, q*1.1).b; }
vec2 detailAt() { vec3 a = abs(vOwnFacing); return a.y > .75 ? vOwn.xz : a.x > a.z ? vOwn.zy : vOwn.xy; }`;
const WHAT = { boards: 1, wood: 2, stone: 3, metal: 4, cloth: 5, bark: 6 };
// A guess from the colour alone, for the many small parts that nobody labelled.
const guess = (() => { const h = {}; return c => { c.getHSL(h); return h.l < .42 && h.h > .02 && h.h < .15 && h.s > .16 ? 2 : h.s < .13 && h.l < .4 ? 4 : 0; }; })();
const HEAD = `
varying vec3 vPlace, vFacing;
#ifdef SKIN
varying vec2 vShade;
#endif
uniform sampler2D uNoise, uSky; uniform vec4 uArea; uniform vec3 uBounce;
#ifdef WALL
uniform sampler2D uPeel, uBrick, uPeelRelief, uBrickRelief;
#endif
`;
const COLOR = {
  // Paint streaks, then cracked and patched plaster, then bare brick, worst near the ground.
  wall: `vec2 at = vMapUv; vec3 patches = texture2D(uNoise, at*.16).rgb; float fine = texture2D(uNoise, at*1.7).g;
  float damp = 1.-smoothstep(.1, 1.9, vShade.y+(fine-.5)*.9), wear = patches.r+damp*.2+(fine-.5)*.16;
  float peel = smoothstep(.5, .6, wear), bare = smoothstep(.73, .76, wear+(patches.b-.5)*.3);
  vec3 skin = mix(texture2D(map, at*2.).rgb, texture2D(uPeel, at*1.5).rgb, peel)*2.75, brick = texture2D(uBrick, at*2.2).rgb;
  #ifdef RELIEF
  vec4 brickRelief = texture2D(uBrickRelief, at*2.2); float left = brickRelief.b;
  #else
  float left = 1.-smoothstep(.12, .22, brick.r-brick.b);
  #endif
  skin *= vColor*mix(vec3(1.), vec3(1.06, .99, .92), patches.g*.6-.2);
  skin = mix(skin, mix(brick*1.15, mix(vColor, vec3(.62, .55, .44), .45)*dot(brick, vec3(1.25)), left), bare);
  float streak = texture2D(uNoise, vec2(at.x*2.6, at.y*.13)).b, grit = texture2D(map, at*7.3).g; // rain marks, and grain for close up
  diffuseColor.rgb *= skin*(1.-.34*damp*(.5+fine*.7))*(1.-.24*smoothstep(.5, .85, streak)*smoothstep(1.2, 5., vShade.y))*mix(1., .7+grit*1.1, .5);`,
  ground: `vec3 rock = texture2D(map, vMapUv).rgb; diffuseColor.rgb *= rock*vColor*mix(1., .62+texture2D(map, vMapUv*5.3).g*1.5, .3); vec3 patches = texture2D(uNoise, vPlace.xz*.043).rgb; float fine = texture2D(uNoise, vPlace.xz*.31).g;
  diffuseColor.rgb *= .7+patches.r*.46+fine*.14; vec3 wide = texture2D(uNoise, vPlace.zx*.0113+.37).rgb; diffuseColor.rgb *= mix(vec3(.93, .97, 1.02), vec3(1.09, 1.02, .92), wide.g);
  #ifdef FLOOR
  { float wall = texture2D(uSky, (vPlace.xz-uArea.xy)/uArea.zw).g, near = (1.-smoothstep(.02, .75, wall+(fine-.5)*.35))*smoothstep(.35, .7, patches.g+fine*.25); // dirt and a little moss where the street meets the houses
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*mix(vec3(.62, .6, .5), vec3(.62, .72, .42), smoothstep(.45, .7, patches.b)), near*.85); }
  #endif`,
  plain: `vec3 patches = texture2D(uNoise, (vPlace.xz+vPlace.yy*vec2(.7, .3))*.21).rgb; float fine = texture2D(uNoise, (vPlace.xz+vPlace.yy)*1.3).g;
  float detail = detailOf(detailAt()); diffuseColor.rgb *= (.8+.2*patches.r+.18*fine)*mix(1., detail*2., vStuff > .5 ? .8 : 0.);`,
  car: ''
};
const WEATHERED = `
  #if defined(RELIEF) && defined(USE_NORMALMAP)
  vec4 relief = texture2D(normalMap, vNormalMapUv); float high = relief.b;
  #else
  float high = .6;
  #endif
  float level = smoothstep(.5, .9, vFacing.y);
  #ifdef SNOW
  float cover = level*clamp(smoothstep(.12, .62, patches.b*.75+fine*.35+(1.-high)*.4), 0., 1.); diffuseColor.rgb = mix(diffuseColor.rgb*.8, vec3(.8, .84, .88), cover);
  #endif
  #ifdef WET
  float pool = level*smoothstep(.5, .62, patches.b*.8+fine*.14+(1.-high)*.2); diffuseColor.rgb *= mix(1., mix(.52, .34, pool), .35+.65*level);
  #endif
`;
const patch = (kind, o) => shader => {
  uniforms.uDetailA.value = maps.detailA; uniforms.uDetailB.value = maps.detailB; Object.assign(shader.uniforms, uniforms);
  if (kind === 'wall') Object.assign(shader.uniforms, { uPeel: { value: maps.peel }, uBrick: { value: maps.brick }, uPeelRelief: { value: maps.peelRelief }, uBrickRelief: { value: maps.brickRelief } });
  shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>
varying vec3 vPlace, vFacing, vOwn, vOwnFacing; attribute float stuff; varying float vStuff;
#ifdef SKIN
attribute vec2 shade; varying vec2 vShade;
#endif`).replace('#include <project_vertex>', `#include <project_vertex>
vOwn = position; vOwnFacing = normal; vStuff = stuff;
{ vec4 q = vec4(transformed, 1.);
#ifdef USE_INSTANCING
q = instanceMatrix*q;
#endif
vPlace = (modelMatrix*q).xyz; vFacing = inverseTransformDirection(transformedNormal, viewMatrix);
#ifdef SKIN
vShade = shade;
#endif
}`);
  let f = shader.fragmentShader.replace('#include <common>', '#include <common>'+HEAD+(kind === 'plain' ? DETAIL : o.dust ? '\nvarying vec3 vOwn;' : ''));
  // Road dust low on the paint of a car, thinning out towards the windows.
  if (o.dust) f = f.replace('#include <color_fragment>', `#include <color_fragment>
float dust = (1.-smoothstep(.16, .78, vOwn.y+(texture2D(uNoise, vOwn.zy*vec2(.55, .3)).g-.5)*.5))*.5+.07*texture2D(uNoise, vOwn.zx*.9).b; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.2, .155, .1), dust);`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .95, dust);');
  if (kind !== 'car') {
    f = f.replace('#include <map_fragment>', COLOR[kind]+(kind === 'wall' ? '' : WEATHERED));
    if (kind !== 'plain') f = f.replace('#include <color_fragment>', '');
    else f = f.replace('#include <map_fragment>', '');
    if (kind !== 'wall') f = f.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
#ifdef WET
roughnessFactor = mix(roughnessFactor, mix(.3, .04, pool), level);
#endif`);
    f = f.replace('#include <normal_fragment_maps>', `
#if defined(RELIEF) && defined(USE_NORMALMAP)
{
#ifdef WALL
  vec2 tilt = mix(mix(texture2D(normalMap, at*2.).xy, texture2D(uPeelRelief, at*1.5).xy, peel), brickRelief.xy, bare)*2.-1.;
#else
  vec2 tilt = relief.xy*2.-1.;
#endif
#if defined(SNOW) && !defined(WALL)
  tilt *= 1.-.75*cover;
#endif
#if defined(WET) && !defined(WALL)
  tilt *= 1.-.95*pool;
#endif
  tilt *= normalScale; normal = normalize(tbn*vec3(tilt, sqrt(max(.05, 1.-dot(tilt, tilt)))));
}
#endif`);
  }
  if (kind === 'plain') f = f.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
#ifdef RELIEF
if (vStuff > .5) { vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition); float hx = dFdx(detail), hy = dFdy(detail); vec3 r1 = cross(py, normal), r2 = cross(normal, px); float det = dot(px, r1); normal = normalize(abs(det)*normal-sign(det)*(hx*r1+hy*r2)*.006); }
#endif`);
  // Skylight only reaches where the sky is in view. The rest gets warm light off the walls.
  shader.fragmentShader = f.replace('#include <aomap_fragment>', `#include <aomap_fragment>
{ vec2 here = (vPlace.xz+vFacing.xz*.75-uArea.xy)/uArea.zw; vec2 spot = texture2D(uSky, here).rg; float open = spot.r, close = 1.;
#ifdef SKIN
open = mix(open, 1., smoothstep(1., 11., vShade.y)*.8); close = vShade.x;
#endif
#ifdef FLOOR
close *= mix(.5, 1., smoothstep(0., 1., spot.g));
#endif
reflectedLight.indirectDiffuse *= mix(uBounce, vec3(1.), open)*close; reflectedLight.indirectSpecular *= mix(uBounce*.45, vec3(1.), open)*close; reflectedLight.directDiffuse *= mix(1., close, .3);
#if defined(WET) && !defined(WALL)
reflectedLight.indirectSpecular *= 1.+level*(.6+1.7*pool);
#endif
}`);
};
// kind: wall, ground, plain (vertex colours only) or car. Options: skin (mesh made by Skin), floor, snow, wet.
function shade(m, kind = 'car', o = {}) {
  const flags = { [kind === 'wall' ? 'WALL' : 'OTHER']: '' }; for (const k of ['skin', 'floor', 'snow', 'wet', 'dust']) if (o[k]) flags[k.toUpperCase()] = ''; if (quality.relief) flags.RELIEF = '';
  m.defines = { ...m.defines, ...flags }; m.onBeforeCompile = patch(kind, o); m.customProgramCacheKey = () => kind+Object.keys(flags); return m;
}

// A soft dark patch for the ground under a car or a person.
let spot; const under = (w, l, y = .045, strength = 1) => {
  spot ??= (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), q = x.createRadialGradient(32, 32, 6, 32, 32, 32); q.addColorStop(0, '#0a0705e0'); q.addColorStop(.55, '#0a070590'); q.addColorStop(1, '#0a070500'); x.fillStyle = q; x.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); })();
  const geo = new T.PlaneGeometry(w, l).rotateX(-Math.PI/2).translate(0, y, 0); return { geo, mat: new T.MeshBasicMaterial({ map: spot, transparent: true, opacity: strength, depthWrite: false }) };
};
window.Surface = { WHAT, guess, DETAIL, load, maps, quality, sharpen, survey, uniforms, shade, under };
})();
