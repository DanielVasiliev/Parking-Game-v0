// Photo surfaces and soft light: loads the texture files, and teaches three.js materials about
// worn plaster, wet or snowy stone, and how much sky each spot of the street can see.
(function () {
  'use strict';
  // How glossy paint, chrome and glass are, everywhere: 0 is matt (version 67), 1 is freshly
  // polished (version 70). "gloss" gives the value in between.
  const GLOSS = 0.5;
  const gloss = (matt, polished) => matt + (polished - matt) * GLOSS;
  const between = (matt, polished) => gloss(matt, polished).toFixed(4); /* as text for a shader */
  const G = between(0, 1);
  const T = THREE;
  const NAMES = ['cobble', 'slab', 'asphalt', 'gravel', 'roof', 'plaster', 'peel', 'brick'];
  const maps = {};
  const quality = { relief: true, shadow: 2048, sharp: 8 }; // set by the graphics option in game.js

  const dot = (r, g, b, color) => {
    const t = new T.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1);
    if (color) {
      t.colorSpace = T.SRGBColorSpace;
    }

    t.needsUpdate = true;
    return t;
  };

  async function load(progress) {
    let done = 0;
    const files = NAMES.flatMap((n) => [
      [n, `textures/${n}.webp`, true],
      [n + 'Relief', `textures/${n}-relief.jpg`, false],
    ]).concat([
      ['detailA', 'textures/detail-a.jpg', false],
      ['detailB', 'textures/detail-b.jpg', false],
    ]);
    await Promise.all(
      files.map(async ([key, url, color]) => {
        try {
          const r = await fetch(fresh(url));
          if (!r.ok) {
            throw new Error(r.status);
          }

          const t = new T.Texture(
            await createImageBitmap(await r.blob(), {
              imageOrientation: 'flipY',
              premultiplyAlpha: 'none',
              colorSpaceConversion: 'none',
            }),
          );
          t.flipY = false;
          t.needsUpdate = true;
          t.wrapS = t.wrapT = T.RepeatWrapping;
          if (color) {
            t.colorSpace = T.SRGBColorSpace;
          }

          maps[key] = t;
        } catch (e) {
          console.warn('Texture missing:', url, e);
          maps[key] = key.startsWith('detail')
            ? dot(128, 128, 128)
            : color
              ? dot(
                  ...({
                    cobble: [70, 66, 60],
                    slab: [125, 120, 108],
                    asphalt: [130, 127, 124],
                    gravel: [165, 160, 150],
                    roof: [140, 78, 44],
                    brick: [150, 130, 112],
                  }[key] || [168, 168, 168]),
                  true,
                )
              : dot(128, 128, 255);
        }

        progress?.(++done / files.length);
      }),
    );
  }

  const sharpen = () => {
    for (const k in maps) {
      if (maps[k].anisotropy !== quality.sharp) {
        maps[k].anisotropy = quality.sharp;
        maps[k].needsUpdate = true;
      }
    }
  };

  // Soft random patches, used for wear, puddles, snow and dirt. Three independent layers.
  const noise = (() => {
    const n = 128;
    const d = new Uint8Array(n * n * 4);
    const rnd = (() => {
      let s = 7;
      return () => (s = (s * 16807) % 2147483647) / 2147483647;
    })();
    for (let k = 0; k < 3; k++) {
      const v = new Float32Array(n * n);
      let amp = 1;
      for (let cell = 32; cell >= 4; cell /= 2, amp *= 0.55) {
        const m = n / cell;
        const g = Float32Array.from({ length: m * m }, rnd);
        for (let y = 0; y < n; y++) {
          for (let x = 0; x < n; x++) {
            const i = Math.floor(x / cell);
            const j = Math.floor(y / cell);
            const s = (t) => t * t * (3 - 2 * t);
            const a = s(x / cell - i);
            const b = s(y / cell - j);
            const q = (i, j) => g[(i % m) + (j % m) * m];
            v[x + y * n] +=
              amp *
              ((q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) +
                (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b);
          }
        }
      }

      let lo = 1e9;
      let hi = -1e9;
      for (const q of v) {
        lo = Math.min(lo, q);
        hi = Math.max(hi, q);
      }

      for (let i = 0; i < n * n; i++) {
        d[i * 4 + k] = ((v[i] - lo) / (hi - lo)) * 255;
      }
    }

    for (let i = 0; i < n * n; i++) {
      d[i * 4 + 3] = 255;
    }

    const t = new T.DataTexture(d, n, n);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.magFilter = T.LinearFilter;
    t.minFilter = T.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.needsUpdate = true;
    return t;
  })();

  const uniforms = {
    uNoise: { value: noise },
    uSky: { value: dot(255, 255, 255) },
    uArea: { value: new T.Vector4(0, 0, 1, 1) },
    uBounce: { value: new T.Color(1, 1, 1) },
    uMirrorSky: { value: new T.Color(0.7, 0.75, 0.8) },
    uMirrorWall: { value: new T.Color(0.4, 0.3, 0.2) },
    uDetailA: { value: null },
    uDetailB: { value: null },
    uHoles: { value: Array.from({ length: 6 }, () => new T.Vector4(0, 0, -1, 0)) },
    uTrench: { value: new T.Vector4(0, 0, -1, -1) },
    uSnowy: { value: 0 },
    uClock: { value: 0 },
    uRain: { value: 0 },
    uStir: { value: Array.from({ length: 4 }, () => new T.Vector4(0, 0, -99, 0)) },
    uLamps: { value: Array.from({ length: 8 }, () => new T.Vector4()) },
    uTint: { value: Array.from({ length: 8 }, () => new T.Color(1, 0.62, 0.3)) },
    uSun: { value: new T.Vector4() },
  };
  // The ragged outline of a pothole, as a share of its radius. The shader below uses the same
  // formula.
  const ragged = (a, x) =>
    1 +
    0.13 * Math.sin(a * 3 + x) +
    0.08 * Math.sin(a * 5 + x * 1.7) +
    0.05 * Math.sin(a * 9 + x * 3);

  // How open the sky is above each half metre of street, and how close the nearest wall is.
  // it takes a while and is the same at any hour, so each town is done once
  const surveyed = new WeakMap();

  function survey(city) {
    const had = surveyed.get(city.def);
    if (had) {
      uniforms.uSky.value = had[0];
      uniforms.uArea.value.copy(had[1]);
      return;
    }

    const [x0, z0, x1, z1] = city.def.bounds;
    const C = 0.5;
    const w = Math.ceil((x1 - x0) / C);
    const h = Math.ceil((z1 - z0) / C);
    const solid = new Uint8Array(w * h);
    const d = new Uint8Array(w * h * 4);
    const HIGH = 8;
    const FAR = 40;
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        solid[i + j * w] =
          city.inside(x0 + (i + 0.5) * C, z0 + (j + 0.5) * C) &&
          !Court.open(city, x0 + (i + 0.5) * C, z0 + (j + 0.5) * C);
      }
    }

    const rays = Array.from({ length: 16 }, (_, k) => [
      Math.cos((k * Math.PI) / 8),
      Math.sin((k * Math.PI) / 8),
    ]);
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        if (solid[i + j * w]) {
          continue;
        }

        let sky = 0;
        let near = FAR;
        for (const [a, b] of rays) {
          let r = 1;
          for (; r < FAR; r++) {
            const x = Math.round(i + a * r);
            const y = Math.round(j + b * r);
            if (x < 0 || y < 0 || x >= w || y >= h) {
              r = FAR;
              break;
            }

            if (solid[x + y * w]) {
              break;
            }
          }

          near = Math.min(near, r);
          const q = r * C;
          sky += r >= FAR ? 1 : (q * q) / (q * q + HIGH * HIGH);
        }

        const o = (i + j * w) * 4;
        d[o] = Math.sqrt(sky / 16) * 255;
        d[o + 1] = Math.min(1, ((near - 0.5) * C) / 1.6) * 255;
        d[o + 2] = (near / FAR) * 255;
        d[o + 3] = 255;
      }
    }

    for (let j = 1; j < h - 1; j++) {
      for (let i = 1; i < w - 1; i++) {
        if (solid[i + j * w]) {
          let n = 0;
          let a = 0;
          for (const k of [-1, 1, -w, w, -w - 1, w + 1, w - 1, 1 - w]) {
            if (!solid[i + j * w + k]) {
              n++;
              a += d[(i + j * w + k) * 4];
            }
          }

          if (n) {
            d[(i + j * w) * 4] = a / n;
          }
        }
      }
    }

    for (const q of city.def.arches || []) {
      const L = Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]);
      // under an arch only the light from its two ends arrives
      const u = [(q.b[0] - q.a[0]) / L, (q.b[1] - q.a[1]) / L];
      for (let j = 0; j < h; j++) {
        for (let i = 0; i < w; i++) {
          const x = x0 + (i + 0.5) * C - q.a[0];
          const z = z0 + (j + 0.5) * C - q.a[1];
          const s = x * u[0] + z * u[1];
          const o = Math.abs(z * u[0] - x * u[1]) - q.deep / 2;
          if (s > -1 && s < L + 1 && o < 1) {
            d[(i + j * w) * 4] *= o < -0.5 ? 0.4 : 0.4 + (0.6 * (o + 0.5)) / 1.5;
          }
        }
      }
    }

    const t = new T.DataTexture(d, w, h);
    t.magFilter = t.minFilter = T.LinearFilter;
    t.needsUpdate = true;
    uniforms.uSky.value = t;
    uniforms.uArea.value.set(x0, z0, w * C, h * C);
    surveyed.set(city.def, [t, uniforms.uArea.value.clone()]);
  }

  // Close-up detail for things coloured by the game. "stuff" says what a face is made of: 0 plain,
  // 1 painted boards, 2 wood, 3 stone, 4 painted metal, 5 cloth, 6 bark, 7 slats of a shutter, 8 a
  // ribbed metal gate, 9 a poster.
  const DETAIL = `
    varying vec3 vOwn, vOwnFacing;
    varying vec2 vSheet;
    varying float vStuff;
    uniform sampler2D uDetailA, uDetailB;
    // Slats in a frame: dark in the gaps, light on the lower edge. Far away it settles into an even
    // tone instead of flickering.
    float slats(vec2 q) {
      vec2 e = min(q, 1. - q) * vec2(.48, 1.5);
      float bar = min(min(e.x - .062, e.y - .085), (abs(q.y - .46) - .03) * 1.5), t = q.y * 27.,
          f = fract(t), far = clamp(fwidth(t) * 1.6 - .25, 0., 1.),
          s = mix(.42 + 1.05 * smoothstep(.1, .3, f) * (1. - .42 * f), .92, far);
      return mix(1., s, smoothstep(0., .006, bar))
          * (1. - .35 * smoothstep(.012, 0., abs(bar)) * (1. - far));
    }
    float ribs(float y) {
      float t = y * 13., far = clamp(fwidth(t) * 1.4 - .2, 0., 1.);
      return mix(.78 + .34 * sin(t * 6.283) * .6 + .12 * smoothstep(.0, .2, fract(t)), .85, far);
    }
    float letters(vec2 q) {
      vec2 g = q * vec2(1., 2.7);
      float line = floor(g.y * 9.), big = step(1.7, g.y) * step(g.y, 2.25),
          w = fract(sin(line * 17.3) * 41.) * .35,
          ink = step(.12, q.x) * step(q.x, .88 - w) * step(.35, fract(g.y * 9.))
          * step(.25, fract(q.x * (11. + line * 1.7) + line * .37));
      return 1. - .5 * mix(ink * step(g.y, 1.45),
          step(.1, q.x) * step(q.x, .9) * step(.3, fract(q.x * 4.3)), big) * step(.15, g.y);
    }
    float detailOf(vec2 q) {
      int k = int(vStuff + .5);
      if (k == 0) return .5;
      if (k == 1) return texture2D(uDetailA, q * .95).r;
      if (k == 2) return texture2D(uDetailA, q * 1.7).g;
      if (k == 3) return texture2D(uDetailA, q * .55).b;
      if (k == 4) return texture2D(uDetailB, q * .8).r;
      if (k == 5) return texture2D(uDetailB, q * 5.).g;
      if (k == 7) return slats(vSheet) * mix(.5, texture2D(uDetailA, q.yx * 1.7).g, .45);
      if (k == 8) return ribs(vSheet.y) * mix(.5, texture2D(uDetailB, q * .8).r, .9);
      if (k == 9) return letters(vSheet) * mix(.5, texture2D(uDetailA, q * 3.).b, .8);
      return texture2D(uDetailB, q * 1.1).b;
    }
    vec2 detailAt() {
      vec3 a = abs(vOwnFacing);
      return a.y > .75 ? vOwn.xz : a.x > a.z ? vOwn.zy : vOwn.xy;
    }
  `;
  const WHAT = {
    boards: 1,
    wood: 2,
    stone: 3,
    metal: 4,
    cloth: 5,
    bark: 6,
    louver: 7,
    ribs: 8,
    paper: 9,
  };
  // A guess from the colour alone, for the many small parts that nobody labelled.
  const guess = (() => {
    const h = {};
    return (c) => {
      c.getHSL(h);
      return h.l < 0.42 && h.h > 0.02 && h.h < 0.15 && h.s > 0.16
        ? 2
        : h.s < 0.13 && h.l < 0.4
          ? 4
          : 0;
    };
  })();
  const HEAD = `
    varying vec3 vPlace, vFacing;
    #ifdef SKIN
    varying vec2 vShade;
    #endif
    uniform sampler2D uNoise, uSky;
    uniform vec4 uArea;
    uniform vec3 uBounce;
    uniform float uSnowy;
    #ifdef FLOOR
    uniform vec4 uHoles[6], uTrench;
    // a dug-up strip: x and z from, x and z to
    #endif
    #ifdef DUST
    uniform vec3 uMirrorSky;
    uniform vec4 uSun;
    // where the sun is, and whether it is out
    #endif
    #if defined(WET) && defined(FLOOR)
    uniform vec3 uMirrorSky, uMirrorWall, uTint[8];
    uniform vec4 uLamps[8];
    // lights nearby: place and brightness, and their colour. The last two are a traffic light and
    // the player's tail lights
    // What a wet stone mirrors: walk along the reflected ray to the nearest house, then see whether
    // it passes over the roof.
    vec3 street(vec3 from, vec3 dir, float soft) {
      float flat_ = max(.02, length(dir.xz)), slope = max(dir.y, .0) / flat_, go = .6;
      vec2 way = dir.xz / flat_;
      float gap = 0.;
      for (int i = 0; i < 12; i++) {
        gap = texture2D(uSky, (from.xz + way * go - uArea.xy) / uArea.zw).b * 20.;
        go += max(.25, gap * .9);
        if (gap < .45) break;
      }
      vec2 hit = from.xz + way * go;
      float high = slope * go, tone = texture2D(uNoise, floor(hit / 5.) * .137).g,
          roof = 9.5 + 3. * tone, over = mix(smoothstep(.5, 5., high),
          smoothstep(roof - soft * 5. - .4, roof + soft * 3. + .4, high), smoothstep(1.6, .3, gap));
      float tone2 = texture2D(uNoise, hit * .021).g;
      tone = mix(tone, tone2, .6);
      float rows = fract(high / 3.2 + .1),
          cols = fract((abs(way.x) > abs(way.y) ? hit.y : hit.x) / 2.4),
          pane = step(.3, rows) * step(rows, .78) * step(.3, cols) * step(cols, .68);
      return mix(mix(uMirrorWall, vec3(dot(uMirrorWall, vec3(.33))), .35)
          * mix(vec3(1.2, 1.05, .85), vec3(1.05, .8, .68), smoothstep(.35, .65, tone))
          * (.75 + .5 * tone) * (1. - .22 * pane * (1. - soft)) * 1.45, uMirrorSky * 1.15, over);
    }
    #endif
    #ifdef POND
    uniform float uClock, uRain;
    uniform vec4 uStir[4];
    // where wheels went in: place, moment, strength
    vec3 ripples(vec2 at) {
      vec2 tilt = (texture2D(uNoise, at * .55 + uClock * vec2(.021, .013)).rg - .5) * .05
          + (texture2D(uNoise, at * 1.7 - uClock * vec2(.03, .041)).gb - .5) * .03;
    #ifdef ICE
      tilt = (texture2D(uNoise, at * .8).rg - .5) * .09;
    #else
      for (int i = 0; i < 4; i++) {
        vec2 q = at - uStir[i].xy;
        float d = length(q), age = uClock - uStir[i].z;
        if (age < 4.) tilt += q / max(d, .02) * sin(d * 48. - age * 17.) * uStir[i].w * .32
            * exp(-age * 1.3) * smoothstep(0., .12, age * .9 - d);
      }
      if (uRain > .5) for (int i = 0; i < 3; i++) {
        float k = float(i) * 7.3, beat = uClock * 1.7 + float(i) * .37;
        vec2 cell = floor(at * 4. + k), q = fract(at * 4. + k) - .5
            + .5 * (texture2D(uNoise, (cell + floor(beat) * 3.) * .0371).rg - .5);
        float d = length(q), life = fract(beat);
        tilt += q / max(d, .03) * sin((d - life * .5) * 50.) * .22 * (1. - life)
            * smoothstep(.09, .0, abs(d - life * .45));
      }
    #endif
      return normalize(vec3(tilt.x, 1., tilt.y));
    }
    #endif
    #ifdef WALL
    varying float vStuff;
    uniform sampler2D uPeel, uBrick, uPeelRelief, uBrickRelief;
    #endif
  `;
  const COLOR = {
    // Paint streaks, then cracked and patched plaster, then bare brick, worst near the ground.
    wall: `
      vec2 at = vMapUv;
      vec3 patches = texture2D(uNoise, at * .16).rgb;
      float fine = texture2D(uNoise, at * 1.7).g;
      float damp = 1. - smoothstep(.1, 1.9, vShade.y + (fine - .5) * .9),
          wear = patches.r + damp * .2 + (fine - .5) * .16,
          care = vStuff > 99.5 ? (vStuff - 100.) / 100. : .5;
      damp *= .25 + 1.5 * care;
      wear += care > .5 ? (care - .5) * .42 : (care - .5) * .9;
      // care: 0 is freshly painted, 1 falls apart
      float peel = smoothstep(.57, .66, wear),
          bare = smoothstep(.8, .83, wear + (patches.b - .5) * .3);
      vec3 skin = mix(texture2D(map, at * 2.).rgb, texture2D(uPeel, at * 1.5).rgb, peel) * 2.3,
          brick = texture2D(uBrick, at * 2.2).rgb;
      #ifdef RELIEF
      vec4 brickRelief = texture2D(uBrickRelief, at * 2.2);
      float left = brickRelief.b;
      #else
      float left = 1. - smoothstep(.12, .22, brick.r - brick.b);
      #endif
      skin *= vColor * mix(vec3(1.), vec3(1.06, .99, .92), patches.g * .6 - .2);
      skin = mix(skin, mix(brick * 1.15,
          mix(vColor, vec3(.62, .55, .44), .45) * dot(brick, vec3(1.25)), left), bare);
      float streak = texture2D(uNoise, vec2(at.x * 2.6, at.y * .13)).b,
          grit = texture2D(map, at * 7.3).g;
      // rain marks, and grain for close up
      diffuseColor.rgb *= skin * (1. - .34 * damp * (.5 + fine * .7))
          * (1. - .24 * smoothstep(.5, .85, streak) * smoothstep(1.2, 5., vShade.y))
          * mix(1., .7 + grit * 1.1, .5);
    `,
    ground: `
      #ifdef LOOSE
      {
        float thin = texture2D(uNoise, vPlace.xz * .35).g * .6
            + texture2D(uNoise, vPlace.xz * 1.9).b * .4 + (texture2D(map, vMapUv).g - .5) * .9;
        if (thin * .75 + .12 < vShade.y) discard;
      }
      // the edge of a gravel patch is scattered stones
      #endif
      vec3 rock = texture2D(map, vMapUv).rgb;
      diffuseColor.rgb *= rock * vColor * mix(1., .62 + texture2D(map, vMapUv * 5.3).g * 1.5, .3);
      vec3 patches = texture2D(uNoise, vPlace.xz * .043).rgb;
      float fine = texture2D(uNoise, vPlace.xz * .31).g;
      diffuseColor.rgb *= .7 + patches.r * .46 + fine * .14;
      vec3 wide = texture2D(uNoise, vPlace.zx * .0113 + .37).rgb;
      diffuseColor.rgb *= mix(vec3(.93, .97, 1.02), vec3(1.09, 1.02, .92), wide.g);
      #ifdef FLOOR
      {
        float wall = texture2D(uSky, (vPlace.xz - uArea.xy) / uArea.zw).g,
            near = (1. - smoothstep(.02, .75, wall + (fine - .5) * .35))
            * smoothstep(.35, .7, patches.g + fine * .25);
        // dirt and a little moss where the street meets the houses
        diffuseColor.rgb = mix(diffuseColor.rgb,
            diffuseColor.rgb * mix(vec3(.72, .69, .62), vec3(.70, .78, .52),
            smoothstep(.45, .7, patches.b)), near * .7);
      }
      #endif
    `,
    plain: `
      vec3 patches = texture2D(uNoise, (vPlace.xz + vPlace.yy * vec2(.7, .3)) * .21).rgb;
      float fine = texture2D(uNoise, (vPlace.xz + vPlace.yy) * 1.3).g;
      float detail = detailOf(detailAt());
      diffuseColor.rgb *= (.8 + .2 * patches.r + .18 * fine)
          * mix(1., detail * 2., vStuff > .5 ? .8 : 0.);
      if (abs(vStuff - 3.) < .5) {
        float drip = texture2D(uNoise, vec2((vPlace.x + vPlace.z) * 1.7, vPlace.y * .19)).r * .7
            + texture2D(uNoise, vPlace.xy * .8 + vPlace.zz * .6).b * .45;
        diffuseColor.rgb *= mix(vec3(1.), vec3(.6, .53, .44),
            smoothstep(.42, .85, drip) * .6 * (1. - .7 * max(0., vFacing.y)));
      }
      // rain and soot on old stone
    `,
    car: '',
  };
  // Old window glass: a dim room with curtains behind it, and the houses and sky across the street
  // mirrored in it. Vertex colour: red = lamp on, green = kind of curtain (above .95 none), blue =
  // chance.
  const PANE = `
    varying vec2 vSheet;
    uniform vec3 uMirrorSky, uMirrorWall;
  `;
  const ROOM = `
    vec3 room;
    float lampOn = vColor.r;
    {
      vec2 q = vSheet;
      float kind = vColor.g, luck = vColor.b,
          folds = .72 + .2 * sin(q.x * 46. + luck * 9. + sin(q.y * 5.) * .5)
          + .1 * sin(q.x * 83. + luck * 31.), side = min(q.x, 1. - q.x),
          open = kind < .45 ? .13 + .1 * luck + .07 * q.y : kind < .7 ? .6 : 0.,
          drape = kind > .95 ? 0. : smoothstep(open + .012, open - .012, side),
          lace = kind > .7 && kind < .95 ? step(q.y, .42 + .15 * luck) : 0.;
      vec3 cloth = mix(vec3(.78, .72, .6),
          mix(vec3(.6, .36, .26), vec3(.42, .46, .36), step(.5, fract(luck * 7.))),
          step(.62, fract(luck * 3.3)));
      vec3 inside = mix(vec3(.03, .027, .024),
          vec3(1., .62, .3) * (.55 + .5 * smoothstep(1.1, .1,
          length(q - vec2(.35 + .3 * luck, .85)))), lampOn);
      room = mix(inside, cloth * folds * mix(.17, .95, lampOn), max(drape, lace * .8));
    }
    diffuseColor.rgb = room * (1. - lampOn);
  `;
  const WEATHERED = `
    #if defined(FLOOR) && !defined(POND)
    if (uTrench.z > uTrench.x) {
      vec2 q = max(uTrench.xy - vPlace.xz, vPlace.xz - uTrench.zw), cell = floor(vPlace.xz * 8.5);
      float side = max(q.x, q.y) + .075 * (fract(sin(dot(cell, vec2(12.9, 78.2))) * 43758.5) - .5);
      if (side < 0.) discard;
      diffuseColor.rgb = mix(diffuseColor.rgb * .62, diffuseColor.rgb,
          smoothstep(0., .5, side + (patches.b - .5) * .3));
    }
    // whole stones are missing along the edge, dirt lies around it
    for (int i = 0; i < 6; i++) {
      vec4 h = uHoles[i];
      vec2 q = vPlace.xz - h.xy;
      float r = length(q);
      if (h.z > 0. && r < h.z * 2.4) {
        float a = atan(q.y, q.x), edge = h.z
            * (1. + .13 * sin(a * 3. + h.x) + .08 * sin(a * 5. + h.x * 1.7)
            + .05 * sin(a * 9. + h.x * 3.));
    #if defined(RELIEF) && defined(USE_NORMALMAP)
        edge *= 1.18 - .34 * texture2D(normalMap, vNormalMapUv).b;
    #endif
        if (r < edge) discard;
        diffuseColor.rgb *= mix(.62, 1., smoothstep(edge, edge * 1.3, r));
        if (h.w > .5) diffuseColor.rgb *= mix(.6, 1.,
            smoothstep(edge * 1.15, edge * 1.9, r + (fine - .5) * .35 + (patches.b - .5) * .5));
      }
    }
    // damp stones round a puddle
    #endif
    #if defined(RELIEF) && defined(USE_NORMALMAP)
    vec4 relief = texture2D(normalMap, vNormalMapUv);
    float high = relief.b;
    #else
    float high = .6;
    #endif
    float level = smoothstep(.5, .9, vFacing.y);
    #ifdef SNOW
    float cover = level * clamp(smoothstep(.12, .62,
        patches.b * .75 + fine * .35 + (1. - high) * .4), 0., 1.);
    diffuseColor.rgb = mix(diffuseColor.rgb * .8, vec3(.5, .56, .64), cover);
    #endif
    #ifdef POND
    float pool = 1.;
    #elif defined(WET)
    float pool = level * smoothstep(.5, .62, patches.b * .8 + fine * .14 + (1. - high) * .2);
    #endif
    #ifdef WET
    diffuseColor.rgb *= mix(1., mix(.52, .34, pool), .35 + .65 * level);
    #endif
  `;
  const patch = (kind, o) => (shader) => {
    uniforms.uDetailA.value = maps.detailA;
    uniforms.uDetailB.value = maps.detailB;
    Object.assign(shader.uniforms, uniforms);
    if (kind === 'wall') {
      Object.assign(shader.uniforms, {
        uPeel: { value: maps.peel },
        uBrick: { value: maps.brick },
        uPeelRelief: { value: maps.peelRelief },
        uBrickRelief: { value: maps.brickRelief },
      });
    }

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `
          #include <common>
          varying vec3 vPlace, vFacing, vOwn, vOwnFacing;
          attribute float stuff;
          varying float vStuff;
          varying vec2 vSheet;
          #ifdef SKIN
          attribute vec2 shade;
          varying vec2 vShade;
          #endif
        `,
      )
      .replace(
        '#include <project_vertex>',
        `
          #include <project_vertex>
          vOwn = position;
          vOwnFacing = normal;
          vStuff = stuff;
          vSheet = uv;
          {
            vec4 q = vec4(transformed, 1.);
          #ifdef USE_INSTANCING
            q = instanceMatrix * q;
          #endif
            vPlace = (modelMatrix * q).xyz;
            vFacing = inverseTransformDirection(transformedNormal, viewMatrix);
          #ifdef SKIN
            vShade = shade;
          #endif
          }
        `,
      );
    let f = shader.fragmentShader.replace(
      '#include <common>',
      '#include <common>' +
        HEAD +
        (kind === 'plain'
          ? DETAIL
          : kind === 'pane'
            ? PANE
            : o.dust || o.settle
              ? '\nvarying vec3 vOwn;'
              : ''),
    );
    // Road dust low on the paint of a car, thinning out towards the windows.
    if (o.dust || o.settle) {
      f = f
        .replace(
          '#include <color_fragment>',
          `
            #include <color_fragment>
            float dust = ${o.settle ? '0.*' : ''}(1.
                - smoothstep(.16, .78, vOwn.y + (texture2D(uNoise, vOwn.zy * vec2(.55, .3)).g - .5)
                * .5)) * ${between(0.5, 0.24)}
                + ${between(0.07, 0.03)} * texture2D(uNoise, vOwn.zx * .9).b;
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.2, .155, .1), dust);
            float lying = uSnowy * smoothstep(.62, .86,
                vFacing.y + (texture2D(uNoise, vOwn.zx * .8).r - .5) * .5);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.5, .56, .64), lying);
          `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .95, max(dust, lying));',
        );
    }

    // Shop glass: clear when you look straight in, and at a slant it holds the houses across the
    // street and the sky.
    if (kind === 'glass') {
      f = f
        .replace(
          '#include <opaque_fragment>',
          `
            {
              vec3 eye = normalize(vPlace - cameraPosition),
                  up = normalize(vFacing) * (gl_FrontFacing ? 1. : -1.);
              up = normalize(up + vec3(sin(vPlace.y * 5. + vPlace.x * 2.),
                  sin(vPlace.x * 4. + vPlace.z * 3.), sin(vPlace.y * 4. + vPlace.z * 2.)) * .006);
              vec3 ray = reflect(eye, up);
              float go = 5.5 / max(.15, length(ray.xz)), high = vShadeless(vPlace, ray, go),
                  rim = ${between(0.1, 0.16)} + .75
                  * pow(1. - clamp(-dot(eye, up), 0., 1.), ${between(3, 2.6)}),
                  glide = ray.x * 4. + ray.z * 4. + ray.y * 5. + dot(vPlace, vec3(.35, .5, .35)),
                  gleam = (smoothstep(.5, .95, sin(glide)) * .34
                  + smoothstep(.8, .98, sin(glide * 2.3 + 1.)) * .2) * ${G};
              vec3 hit = vPlace + ray * go;
              float cols = fract((abs(up.x) > abs(up.z) ? hit.z : hit.x) / 2.6),
                  rows = fract(high / 3.2 + .1),
                  hole = smoothstep(.3, .34, cols) * smoothstep(.68, .64, cols)
                  * smoothstep(.3, .34, rows) * smoothstep(.8, .76, rows),
                  sky = smoothstep(9., 9.6, high),
                  film = texture2D(uNoise, vPlace.xy * .9 + vPlace.zz * .7).g;
              outgoingLight = mix(mix(uMirrorWall * (1.3 - .95 * hole), vec3(.0),
                  smoothstep(.2, -.6, high) * .7), uMirrorSky * 1.1, sky) + .015 * film
                  + reflectedLight.directSpecular;
              outgoingLight = mix(outgoingLight, uMirrorSky * 1.5, gleam / (gleam + rim));
              diffuseColor.a = clamp(rim + gleam + .05 * film, 0., 1.);
            }
            #include <opaque_fragment>
          `,
        )
        .replace(
          '#include <common>',
          `
            #include <common>
            uniform vec3 uMirrorSky, uMirrorWall;
            float vShadeless(vec3 p, vec3 d, float go) {
              return d.y * go + 1.3;
            }
          `,
        );
    }

    if (kind === 'pane') {
      f = f.replace('#include <color_fragment>', ROOM).replace(
        '#include <opaque_fragment>',
        `
          {
            vec3 look = normalize(vViewPosition),
                wavy = normalize(normal + vec3(sin(vSheet.y * 9. + vColor.b * 40.),
                sin(vSheet.x * 7. + vColor.b * 70.), 0.) * .012),
                back = inverseTransformDirection(reflect(-look, wavy), viewMatrix);
            float slope = back.y / max(.05, length(back.xz)),
                rim = ${between(0.06, 0.2)} + ${between(0.94, 0.8)}
                * pow(1. - clamp(dot(look, wavy), 0., 1.), ${between(4, 3)}),
                glide = back.x * 5. + back.z * 5. + back.y * 4. + vSheet.x * 1.2 + vColor.b * 9.,
                gleam = (smoothstep(.55, .95, sin(glide))
                + .6 * smoothstep(.8, .98, sin(glide * 2.3 + 1.))) * (1. - lampOn),
                sky = smoothstep(.55, .72, slope + vShade.y * .09
                + .12 * sin(vPlace.x * .9 + vPlace.z * .7 + back.x * 6.));
            outgoingLight = outgoingLight * (1. - rim * .8) + room * lampOn * 1.15
                + mix(uMirrorWall * (.8 + .2 * sin(back.x * 17.)), uMirrorSky * ${between(1, 1.25)},
                sky) * rim * (1. - lampOn * .6) + uMirrorSky * gleam * ${between(0, 0.42)};
          }
          #include <opaque_fragment>
        `,
      );
    } else if (kind !== 'car' && kind !== 'glass') {
      f = f.replace('#include <map_fragment>', COLOR[kind] + (kind === 'wall' ? '' : WEATHERED));
      if (kind !== 'plain') {
        f = f.replace('#include <color_fragment>', '');
      } else {
        f = f.replace('#include <map_fragment>', '');
      }

      if (kind !== 'wall') {
        f = f.replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
#ifdef WET
roughnessFactor = mix(roughnessFactor, mix(.3, .04, pool), level);
#endif`,
        );
      }

      f = f.replace(
        '#include <normal_fragment_maps>',
        `
          #if defined(RELIEF) && defined(USE_NORMALMAP)
          {
          #ifdef WALL
            vec2 tilt = mix(mix(texture2D(normalMap, at * 2.).xy,
                texture2D(uPeelRelief, at * 1.5).xy, peel), brickRelief.xy, bare) * 2. - 1.;
          #else
            vec2 tilt = relief.xy * 2. - 1.;
          #endif
          #if defined(SNOW) && !defined(WALL)
            tilt *= 1. - .75 * cover;
          #endif
          #if defined(WET) && !defined(WALL)
            tilt *= 1. - .95 * pool;
          #endif
            tilt *= normalScale;
            normal = normalize(tbn * vec3(tilt, sqrt(max(.05, 1. - dot(tilt, tilt)))));
          }
          #endif
        `,
      );
    }

    if (kind === 'plain') {
      f = f.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>').replace(
        '#include <emissivemap_fragment>',
        `
          #include <emissivemap_fragment>
          #ifdef RELIEF
          if (vStuff > .5 && vStuff < 6.5) {
            vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition);
            float hx = dFdx(detail), hy = dFdy(detail);
            vec3 r1 = cross(py, normal), r2 = cross(normal, px);
            float det = dot(px, r1);
            normal = normalize(abs(det) * normal - sign(det) * (hx * r1 + hy * r2) * .006);
          }
          #endif
        `,
      );
    }

    // Skylight only reaches where the sky is in view. The rest gets warm light off the walls.
    shader.fragmentShader = f.replace(
      '#include <aomap_fragment>',
      `
        #include <aomap_fragment>
        {
          vec2 here = (vPlace.xz + vFacing.xz * .75 - uArea.xy) / uArea.zw;
          vec2 spot = texture2D(uSky, here).rg;
          float open = spot.r, close = 1.;
        #ifdef SKIN
          open = mix(open, 1., smoothstep(1., 11., vShade.y) * .8);
          close = vShade.x;
        #endif
        #ifdef FLOOR
          close *= mix(.5, 1., smoothstep(0., 1., spot.g));
        #endif
          reflectedLight.indirectDiffuse *= mix(uBounce, vec3(1.), open) * close;
          reflectedLight.indirectSpecular *= mix(${kind === 'car' ? 'vec3(.75)' : 'uBounce*.45'},
              vec3(1.), open) * close;
          reflectedLight.directDiffuse *= mix(1., close, .3);
        #if defined(DUST) && defined(USE_ENVMAP) && defined(ENVMAP_TYPE_CUBE_UV)
          {
            vec3 eye = normalize(vPlace - cameraPosition),
                up = inverseTransformDirection(normal, viewMatrix), ray = reflect(eye, up);
            float rim = mix(${between(0.07, 0.2)}, ${between(0.82, 1)},
                pow(1. - clamp(-dot(eye, up), 0., 1.), ${between(3.5, 2.6)})),
                lit = ${between(0, 0.3)} + ${between(1, 0.7)}
                * smoothstep(.1, .6, dot(reflectedLight.directDiffuse, vec3(1.))
                / max(.03, dot(diffuseColor.rgb, vec3(1.)))), sun = max(0., dot(ray, uSun.xyz));
            ray.xz += vec2(sin(vPlace.z * .42 + vPlace.x * .13),
                sin(vPlace.x * .42 - vPlace.z * .13)) * .3;
            vec3 seen = textureCubeUV(envMap, normalize(ray), ${between(0.13, 0.09)}).rgb;
            float glide = ray.x * 3. + ray.z * 3. + ray.y * 2. + vOwn.z * 2.1 + vOwn.y * 1.3,
                sheen = smoothstep(.62, .97, sin(glide))
                + .55 * smoothstep(.86, .99, sin(glide * 1.7 + 2.));
            seen += uMirrorSky * sheen * ${between(0, 1.6)} * (1. - .6 * abs(up.y));
            // the last part: flat sheet metal catches a band of light that wanders along
            float out_ = smoothstep(1.1, 1.9, distance(vPlace, cameraPosition));
            seen *= out_;
            reflectedLight.indirectSpecular *= mix(.3, 1., out_);
            // from the driver's seat you see the inside, where no sky is mirrored
            // the houses slide over the paint as the car drives
            reflectedLight.directSpecular += (pow(sun, ${between(1600, 900)}) * ${between(14, 22)}
                + pow(sun, ${between(70, 60)}) * ${between(0.22, 0.5)}) * uSun.w * lit
                * (1. - dust) * (1. - lying) * smoothstep(1.1, 1.9,
                distance(vPlace, cameraPosition));
            float coat = rim * (1. - dust * .75) * (1. - lying) * out_;
            vec3 deep = (1. - coat) * mix(vec3(.86 - .26 * dot(diffuseColor.rgb, vec3(.33))),
                diffuseColor.rgb / max(.05, max(diffuseColor.r,
                max(diffuseColor.g, diffuseColor.b))), .3);
            deep = mix(vec3(1.), deep, ${G});
            reflectedLight.directDiffuse *= deep;
            reflectedLight.indirectDiffuse *= deep;
            reflectedLight.indirectSpecular = reflectedLight.indirectSpecular
                * ${between(0.6, 0.4)} * (1. - coat) + seen * coat * ${between(1.05, 1.15)};
          }
          // a clear coat over the paint: what it mirrors it takes from the colour below
        #endif
        #if defined(WET) && !defined(WALL)
        #ifdef FLOOR
          {
            vec3 eye = normalize(vPlace - cameraPosition),
                up = inverseTransformDirection(normal, viewMatrix),
                ray = reflect(eye, normalize(mix(up, vec3(0., 1., 0.), .45 + .5 * pool)));
        #ifdef POND
            ray = reflect(eye, ripples(vPlace.xz));
        #endif
            ray.y = abs(ray.y);
            float glance = pow(1. - clamp(-eye.y, 0., 1.), 4.);
            vec3 seen = street(vPlace, ray, 1. - pool);
            // a lamp draws out into a long streak
            for (int i = 0; i < 8; i++) if (uLamps[i].w > 0.) {
              vec3 to = uLamps[i].xyz - vPlace;
              float far = length(to);
              to /= far;
              vec2 a = normalize(ray.xz), b = normalize(to.xz);
              float aside = 1. - dot(a, b), rise = abs(ray.y - to.y);
              float wide = mix(.012, .0016, pool);
              seen += uTint[i] * uLamps[i].w * exp(-aside / wide)
                  * exp(-rise * rise / mix(.06, .012, pool)) * mix(2.2, 5., pool);
            }
            reflectedLight.indirectSpecular = seen * level
                * mix(.05 + .5 * glance * (.35 + .65 * high), .1 + .85 * glance, pool);
        #ifdef POND
            glance = pow(1. - clamp(-eye.y, 0., 1.), 2.2);
            reflectedLight.indirectSpecular = seen * (.12 + .88 * glance);
        #ifdef ICE
            diffuseColor.a = .62 + .3 * glance;
        #else
            diffuseColor.a = .5 + .5 * glance;
        #endif
            reflectedLight.indirectSpecular /= diffuseColor.a;
        #endif
          }
        #endif
        #endif
        }
      `,
    );
  };

  // kind: wall, ground, plain (vertex colours only) or car. Options: skin (mesh made by Skin),
  // floor, snow, wet.
  function shade(m, kind = 'car', o = {}) {
    const flags = { [kind === 'wall' ? 'WALL' : 'OTHER']: '' };
    for (const k of ['skin', 'floor', 'snow', 'wet', 'dust', 'loose', 'pond', 'ice']) {
      if (o[k]) {
        flags[k.toUpperCase()] = '';
      }
    }

    if (quality.relief) {
      flags.RELIEF = '';
    }

    m.defines = { ...m.defines, ...flags };
    m.onBeforeCompile = patch(kind, o);
    m.customProgramCacheKey = () => kind + Object.keys(flags) + (o.settle ? 'settle' : '');
    return m;
  }

  // A soft dark patch for the ground under a car or a person.
  let spot;
  const under = (w, l, y = 0.045, strength = 1) => {
    spot ??= (() => {
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      const x = c.getContext('2d');
      const q = x.createRadialGradient(32, 32, 6, 32, 32, 32);
      q.addColorStop(0, '#080604f4');
      q.addColorStop(0.5, '#080604c0');
      q.addColorStop(1, '#0a070500');
      x.fillStyle = q;
      x.fillRect(0, 0, 64, 64);
      return new T.CanvasTexture(c);
    })();
    const geo = new T.PlaneGeometry(w, l).rotateX(-Math.PI / 2).translate(0, y, 0);
    return {
      geo,
      mat: new T.MeshBasicMaterial({
        map: spot,
        transparent: true,
        opacity: strength,
        depthWrite: false,
      }),
    };
  };

  // Many small dark patches in one mesh: where feet, wheels and legs touch the ground. Each is [x,
  // y, z, width, length, turn].
  const touches = (list, strength = 0.8) => {
    const p = [];
    const t = [];
    const n = [];
    const ix = [];
    for (const [x, y, z, w, l, a = 0] of list) {
      const o = p.length / 3;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const h = Array.isArray(y) ? y : [y, y, y, y];
      [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].forEach(([i, j], q) => {
        p.push(
          x + ((i * w) / 2) * c - ((j * l) / 2) * s,
          h[q],
          z + ((i * w) / 2) * s + ((j * l) / 2) * c,
        );
        t.push((i + 1) / 2, (j + 1) / 2);
        n.push(0, 1, 0);
      });
      ix.push(o, o + 2, o + 1, o, o + 3, o + 2);
    }

    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(t, 2));
    geo.setAttribute('normal', new T.Float32BufferAttribute(n, 3));
    geo.setIndex(ix);
    under(1, 1).geo.dispose();
    const m = new T.Mesh(
      geo,
      new T.MeshBasicMaterial({
        map: spot,
        transparent: true,
        opacity: strength,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    );
    m.userData.shared = 'map';
    return m;
  };

  window.Surface = {
    gloss,
    touches,
    ragged,
    WHAT,
    guess,
    DETAIL,
    load,
    maps,
    quality,
    sharpen,
    survey,
    uniforms,
    shade,
    under,
  };
})();
