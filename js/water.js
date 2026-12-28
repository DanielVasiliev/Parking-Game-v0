// Things that move by themselves: the water of a fountain and washing on a line.
(function () {
  'use strict';
  const T = THREE;
  const clock = { value: 0 };
  // Still water with small rings from the jets, a green-dark bottom that shows when looking down,
  // and the sky in it at a slant.
  const RIPPLES = `
    varying vec3 vPool;
    uniform float uTime;
    uniform vec4 uJets;
    uniform vec3 uMirrorSky, uMirrorWall;
    float rings(vec2 p) {
      float h = 0.;
      for (int i = 0; i < 4; i++) {
        float a = uJets.y + float(i) * 1.5708;
        vec2 c = vec2(cos(a), sin(a)) * uJets.x;
        float d = length(p - c);
        h += sin(d * uJets.z - uTime * 11. + float(i) * 1.7) * exp(-d * 4.2) * .9;
      }
      vec2 q = p * 7. + vec2(uTime * .55, -uTime * .4);
      return h + .22 * sin(q.x + 1.7 * sin(q.y * .8 + uTime * .9))
          + .16 * sin(q.y * 1.9 - uTime * 1.3 + q.x * .7);
    }
  `;

  function pool(radius, y, jets, dark, shape) {
    const m = new T.MeshStandardMaterial({ color: '#33463f', roughness: 0.05, metalness: 0 });
    const u = {
      uTime: clock,
      uJets: { value: new T.Vector4(...jets, 0) },
      uMirrorSky: Surface.uniforms.uMirrorSky,
      uMirrorWall: Surface.uniforms.uMirrorWall,
    };
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vPool;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPool = position;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>' + RIPPLES)
        .replace(
          '#include <color_fragment>',
          `
            float edge = smoothstep(${(radius * 0.7).toFixed(2)}, ${radius.toFixed(2)},
                length(vPool.xz));
            vec2 tile = vPool.xz * 9.;
            diffuseColor.rgb = mix(vec3(.05, .085, .07), vec3(.16, .17, .12), edge)
                * (.85 + .15 * sin(tile.x + sin(tile.y)));
          `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
            {
              float e = .012, h = rings(vPool.xz), soft = 1. / (1. + length(vViewPosition) * .12);
              vec3 up = normalize(vec3(h - rings(vPool.xz + vec2(e, 0.)), .30 / soft,
                  h - rings(vPool.xz + vec2(0., e))));
              normal = normalize((viewMatrix * vec4(up, 0.)).xyz);
            }
          `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
            {
              vec3 look = normalize(vViewPosition),
                  back = inverseTransformDirection(reflect(-look, normal), viewMatrix);
              float rim = .04 + .96 * pow(1. - clamp(dot(look, normal), 0., 1.), 4.);
              outgoingLight = outgoingLight * (1. - rim)
                  + mix(uMirrorWall, uMirrorSky,
                  smoothstep(.35, .8, back.y / max(.05, length(back.xz)))) * rim;
            }
            #include <opaque_fragment>
          `,
        );
    };

    m.customProgramCacheKey = () => 'pool' + radius;
    const mesh = new T.Mesh(
      shape || new T.CircleGeometry(radius, 40).rotateX(-Math.PI / 2).translate(0, y, 0),
      m,
    );
    mesh.receiveShadow = true;
    return mesh;
  }

  // Falling water: thin round streams that break up on the way down.
  function streams(paths, dark) {
    const p = [];
    const uv = [];
    const n = [];
    const ix = [];
    for (const P of paths) {
      for (const turn of [0, 1]) {
        const o = p.length / 3;
        P.forEach(([x, y, z, r], i) => {
          const a = Math.atan2(z, x) + (turn ? Math.PI / 2 : 0);
          for (const s of [-1, 1]) {
            p.push(x + Math.cos(a) * r * s, y, z + Math.sin(a) * r * s);
            uv.push(s * 0.5 + 0.5, i / (P.length - 1));
            n.push(0, 1, 0);
          }

          if (i) {
            const k = o + i * 2;
            ix.push(k - 2, k - 1, k, k, k - 1, k + 1);
          }
        });
      }
    }

    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(ix);
    const m = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      uniforms: { uTime: clock, tint: { value: new T.Color(dark ? '#8a7a62' : '#eef2f0') } },
      vertexShader: `
          varying vec2 q;
          void main() {
            q = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
          }
        `,
      fragmentShader: `
        varying vec2 q;
        uniform float uTime;
        uniform vec3 tint;
        float h(float x) {
          return fract(sin(x * 127.1) * 43758.5);
        }
        float n(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3. - 2. * f);
          return mix(mix(h(i.x + i.y * 57.), h(i.x + 1. + i.y * 57.), f.x),
              mix(h(i.x + i.y * 57. + 57.), h(i.x + i.y * 57. + 58.), f.x), f.y);
        }
        void main() {
          float side = 1. - abs(q.x * 2. - 1.), fall = q.y * q.y,
              a = n(vec2(q.x * 5., q.y * 9. - uTime * 5.5)) * .65
              + n(vec2(q.x * 9. + 3., q.y * 22. - uTime * 9.)) * .35;
          float body = smoothstep(0., .55, side)
              * mix(.62, smoothstep(.30, .75, a), clamp(q.y * 1.25, 0., 1.));
          gl_FragColor = vec4(tint * (.72 + .4 * a), body * .7);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }
      `,
    });
    const mesh = new T.Mesh(g, m);
    mesh.renderOrder = 2;
    return mesh;
  }

  function fountain(ground, snow, dark) {
    const g = new T.Group();
    const turn = 0.4;
    const arcs = [];
    if (snow) {
      const ice = new T.MeshStandardMaterial({ color: '#c9d3d8', roughness: 0.35 });
      for (const [r, y] of [
        [1.045, 0.66],
        [0.5, 1.41],
      ]) {
        g.add(
          new T.Mesh(new T.CircleGeometry(r, 32).rotateX(-Math.PI / 2).translate(0, y, 0), ice),
        );
      }

      return { g, update() {} };
    }

    for (let i = 0; i < 4; i++) {
      const a = turn + (i * Math.PI) / 2;
      const P = [];
      for (let k = 0; k <= 12; k++) {
        const t = (k / 12) * 0.375;
        const out = 0.645 + t * 0.42;
        P.push([Math.cos(a) * out, 1.4 - 4.9 * t * t, Math.sin(a) * out, 0.017 + (0.01 * k) / 12]);
      }

      arcs.push(P);
    }

    g.add(
      pool(1.045, 0.665, [0.8, turn, 34], dark),
      pool(0.52, 1.415, [0.09, turn, 48], dark),
      streams(arcs, dark),
    );
    // foam where the jets land
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    {
      const x = c.getContext('2d');
      for (let i = 0; i < 90; i++) {
        const a = i * 2.399;
        const r = Math.sqrt(i / 90) * 27;
        x.fillStyle = `rgba(255,255,255,${0.75 * (1 - r / 30)})`;
        x.beginPath();
        x.arc(32 + Math.cos(a) * r, 32 + Math.sin(a) * r, 1.2 + ((i * 7) % 5) * 0.5, 0, 7);
        x.fill();
      }
    }

    const map = new T.CanvasTexture(c);
    const foam = [];
    for (let i = 0; i < 4; i++) {
      for (const k of [0, 1]) {
        const a = turn + (i * Math.PI) / 2;
        const m = new T.Mesh(
          new T.PlaneGeometry(0.2, 0.2).rotateX(-Math.PI / 2),
          new T.MeshBasicMaterial({
            map,
            transparent: true,
            depthWrite: false,
            opacity: 0.5,
            color: dark ? '#7a6a52' : '#dfe6e2',
          }),
        );
        m.position.set(Math.cos(a) * 0.8, 0.669 + k * 0.001, Math.sin(a) * 0.8);
        m.renderOrder = 1;
        foam.push([m, i * 0.37 + k * 0.5]);
        g.add(m);
      }
    }

    return {
      g,
      update(t) {
        clock.value = t;
        for (const [m, o] of foam) {
          const k = (t * 1.9 + o) % 1;
          m.scale.setScalar(0.45 + k * 1.1);
          m.material.opacity = 0.55 * (1 - k);
          m.rotation.y = o * 9;
        }
      },
    };
  }

  // Washing: cloth that hangs in folds from its pegs. The breeze is added in the shader, stronger
  // towards the hem.
  let linen = null;

  function fabric() {
    linen ??= (() => {
      const m = Surface.shade(
        new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, side: T.DoubleSide }),
        'plain',
      );
      const was = m.onBeforeCompile;
      const key = m.customProgramCacheKey;
      m.onBeforeCompile = (s) => {
        was(s);
        s.uniforms.uTime = clock;
        s.vertexShader = s.vertexShader
          .replace('#include <common>', '#include <common>\nuniform float uTime;')
          .replace(
            '#include <begin_vertex>',
            `
              #include <begin_vertex>
              {
                float hang = clamp(uv.y, 0., 1.5),
                    at = modelMatrix[3].x * 1.7 + modelMatrix[3].z * 2.3 + position.x * 2.2;
                float gust = .6 + .4 * sin(uTime * .37 + modelMatrix[3].z);
                transformed.z += hang * hang * (.07 * sin(uTime * 1.35 + at)
                    + .03 * sin(uTime * 2.7 + at * 2.1 + position.y * 3.)) * gust
                    + hang * .03 * gust;
              }
            `,
          );
      };

      m.customProgramCacheKey = () => key() + 'linen';
      return m;
    })();
    return linen;
  }

  // A piece of cloth from ready lists: places, [across, length hanging free], colours, material
  // numbers, corners.
  function sheet(p, u, c, s, ix) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(u, 2));
    g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
    g.setAttribute('stuff', new T.Uint8BufferAttribute(s, 1));
    g.setIndex(ix);
    g.computeVertexNormals();
    const m = new T.Mesh(g, fabric());
    m.castShadow = m.receiveShadow = true;
    return m;
  }

  function cloth(kind, w, rnd, color) {
    const h = { sheet: 1.05 + rnd() * 0.35, shirt: 0.74, towel: 0.72 + rnd() * 0.25, socks: 0.36 }[
      kind
    ];
    const nx = kind === 'sheet' ? 22 : 12;
    const ny = 10;
    const p = [];
    const u = [];
    const c = [];
    const s = [];
    const ix = [];
    const k = new T.Color(color);
    const trim = new T.Color(color).multiplyScalar(kind === 'towel' ? 0.62 : 1);
    const f1 = 3 + rnd() * 2;
    const f2 = 7 + rnd() * 3;
    const o1 = rnd() * 6;
    const cut = (x, y) => {
      // which bits of the rectangle belong to the thing
      const a = Math.abs(x - 0.5) * 2;
      if (kind === 'shirt') {
        return y < 0.36 ? true : a < 0.6;
      }

      if (kind === 'socks') {
        return a > 0.12;
      }

      return true;
    };

    for (let j = 0; j <= ny; j++) {
      for (let i = 0; i <= nx; i++) {
        const x = i / nx;
        const y = j / ny;
        const deep = 0.012 + 0.05 * y;
        const fold = Math.sin(x * f1 * 6.283 + o1) * 0.7 + Math.sin(x * f2 * 6.283 + o1 * 2) * 0.35;
        const pinch = 0.05 * (1 - y) * Math.sin(x * Math.PI);
        p.push(x * w + (kind === 'shirt' && y > 0.36 ? 0 : 0), -y * h - pinch, fold * deep);
        u.push(x, y * h);
        const l = 0.88 + 0.12 * fold - (y > 0.97 || y < 0.03 ? 0.08 : 0);
        const q = kind === 'towel' && ((y > 0.8 && y < 0.86) || (y > 0.89 && y < 0.92)) ? trim : k;
        c.push(q.r * l, q.g * l, q.b * l);
        s.push(5);
      }
    }

    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        if (cut((i + 0.5) / nx, (j + 0.5) / ny)) {
          const a = j * (nx + 1) + i;
          const b = a + nx + 1;
          ix.push(a, b, a + 1, a + 1, b, b + 1);
        }
      }
    }

    return sheet(p, u, c, s, ix);
  }

  const breeze = (t) => {
    clock.value = t;
  };

  window.Water = { fountain, pool, streams, cloth, linen: sheet, breeze };
})();
