// Plants: small cards with drawn leaves instead of solid shapes. Lit as one soft ball, so they read
// as foliage.
(function () {
  'use strict';
  const T = THREE;
  let sheet = null;

  // Eight pictures on one sheet. Row one: ivy, broad leaves, small leaves, a hanging strand. Row
  // two: blossom, tree leaves, grass, a posy of cut flowers.
  function draw() {
    if (sheet) {
      return sheet;
    }

    const n = 640;
    const c = document.createElement('canvas');
    c.width = n * 4;
    c.height = n * 2;
    const g = c.getContext('2d');
    let s = 11;
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const grey = (v) => {
      v = Math.round(255 * Math.max(0, Math.min(1, v)));
      return `rgb(${v},${v},${v})`;
    };

    const leaf = (x, y, l, w, a, light, notch) => {
      g.save();
      g.translate(x, y);
      g.rotate(a);
      const q = g.createLinearGradient(-w, 0, w, 0);
      q.addColorStop(0, grey(light * 0.78));
      q.addColorStop(0.49, grey(light * 0.9));
      q.addColorStop(0.51, grey(light * 1.04));
      q.addColorStop(1, grey(light * 0.88));
      g.fillStyle = q;
      g.beginPath();
      g.moveTo(0, 0);
      if (notch) {
        g.bezierCurveTo(-w * 0.4, -l * 0.02, -w * 1.25, -l * 0.1, -w, -l * 0.4);
        g.quadraticCurveTo(-w * 0.5, -l * 0.42, -w * 0.62, -l * 0.66);
        g.quadraticCurveTo(-w * 0.2, -l * 0.66, 0, -l);
        g.quadraticCurveTo(w * 0.2, -l * 0.66, w * 0.62, -l * 0.66);
        g.quadraticCurveTo(w * 0.5, -l * 0.42, w, -l * 0.4);
        g.bezierCurveTo(w * 1.25, -l * 0.1, w * 0.4, -l * 0.02, 0, 0);
      } else {
        g.bezierCurveTo(-w * 1.15, -l * 0.25, -w * 0.8, -l * 0.75, 0, -l);
        g.bezierCurveTo(w * 0.8, -l * 0.75, w * 1.15, -l * 0.25, 0, 0);
      }

      g.fill();
      g.strokeStyle = grey(light * 1.2);
      g.lineWidth = Math.max(1, l * 0.02);
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(0, -l * 0.93);
      if (l > 60) {
        for (const v of [0.3, 0.5, 0.7]) {
          g.moveTo(0, -l * v * 0.8);
          g.lineTo(-w * 0.55, -l * v - l * 0.08);
          g.moveTo(0, -l * v * 0.8);
          g.lineTo(w * 0.55, -l * v - l * 0.08);
        }
      }

      g.globalAlpha = 0.5;
      g.stroke();
      g.restore();
    };

    const cell = (i, j, fn) => {
      g.save();
      g.beginPath();
      g.rect(i * n + 2, j * n + 2, n - 4, n - 4);
      g.clip();
      g.translate(i * n + n / 2, j * n + n / 2);
      fn();
      g.restore();
    };

    // Leaves grow along little twigs that wander over the card, so the outline is ragged, there are
    // gaps, and no leaf points at the middle.
    const spray = (twigs, steps, step, size, slim, notch, droop, reach = 250) => {
      const all = [];
      for (let t = 0; t < twigs; t++) {
        const b = r() * 6.283;
        const d = Math.sqrt(r()) * reach * 0.62;
        let x = Math.cos(b) * d;
        let y = Math.sin(b) * d;
        let a = r() * 6.283;
        for (let k = 0; k < steps; k++) {
          a += (r() - 0.5) * 0.9;
          x += Math.cos(a) * step;
          y += Math.sin(a) * step + droop;
          if (Math.hypot(x, y) > reach) {
            break;
          }

          all.push([
            x,
            y,
            a + (k % 2 ? 1 : -1) * (0.7 + r() * 0.6) + Math.PI / 2,
            size * (0.65 + r() * 0.6),
            t / twigs,
          ]);
        }
      }

      for (const [x, y, a, l, f] of all) {
        leaf(x + 3, y + 7, l, l * slim, a, 0.2 + f * 0.12, notch);
        leaf(x, y, l, l * slim, a, 0.46 + f * 0.3 + r() * 0.26, notch);
      }
    };

    cell(0, 0, () => spray(44, 9, 23, 48, 0.46, true, 2));
    cell(1, 0, () => spray(26, 5, 34, 118, 0.28, false, 0, 205));
    cell(2, 0, () => spray(46, 7, 24, 50, 0.5, false, 1));
    cell(3, 0, () => {
      for (let v = 0; v < 5; v++) {
        let x = (v - 2) * 95 + (r() - 0.5) * 40;
        const end = -40 + r() * 330;
        for (let y = -300; y < end; y += 21) {
          x += (r() - 0.5) * 15;
          const q = (y + 300) / (end + 300);
          const l = 46 * (1 - q * 0.45) * (0.8 + r() * 0.4);
          g.strokeStyle = grey(0.3);
          g.lineWidth = 3;
          g.beginPath();
          g.moveTo(x, y - 12);
          g.lineTo(x, y + 14);
          g.stroke();
          leaf(x, y, l, l * 0.46, (r() < 0.5 ? -1 : 1) * (1.5 + r() * 1.2), 0.5 + r() * 0.4, true);
        }
      }
    });
    cell(0, 1, () => {
      for (let i = 0; i < 64; i++) {
        const f = i / 64;
        const b = r() * 6.283;
        const d = Math.sqrt(r()) * 235;
        const x = Math.cos(b) * d * (1 + 0.2 * Math.sin(b * 3));
        const y = Math.sin(b) * d * 0.85;
        const q = 22 + r() * 12;
        const t = r() * 6;
        for (let p = 0; p < 5; p++) {
          const b = t + p * 1.257;
          g.fillStyle = grey(0.5 + f * 0.35 + r() * 0.16);
          g.beginPath();
          g.ellipse(
            x + Math.cos(b) * q * 0.62,
            y + Math.sin(b) * q * 0.62,
            q * 0.62,
            q * 0.42,
            b,
            0,
            7,
          );
          g.fill();
        }

        g.fillStyle = '#fff';
        g.beginPath();
        g.arc(x, y, q * 0.18, 0, 7);
        g.fill();
      }
    });
    cell(1, 1, () => spray(60, 8, 24, 47, 0.3, false, 2, 262));
    cell(2, 1, () => {
      for (let i = 0; i < 60; i++) {
        const x = (r() - 0.5) * 290;
        const l = 250 + r() * 320;
        const b = (r() - 0.5) * 320;
        g.strokeStyle = grey(0.45 + (i / 60) * 0.45 + r() * 0.1);
        g.lineCap = 'round';
        g.lineWidth = 6 + r() * 8;
        g.beginPath();
        g.moveTo(x * 0.5, 312);
        g.quadraticCurveTo(x * 0.6, 312 - l * 0.6, x + b * 0.6, 312 - l);
        g.stroke();
      }
    });
    cell(3, 1, () => {
      for (let i = 0; i < 17; i++) {
        const b = i * 2.4;
        const d = Math.sqrt(1 - i / 17) * 225;
        const x = Math.cos(b) * d;
        const y = Math.sin(b) * d;
        const q = 58 + r() * 22;
        const lit = 0.72 + r() * 0.2;
        for (let ring = 0; ring < 4; ring++) {
          for (let p = 0; p < 8 - ring; p++) {
            const a = (p / (8 - ring)) * 6.283 + ring * 0.5 + r() * 0.25;
            const w = q * (1 - ring * 0.23);
            g.fillStyle = grey(lit * (1 - ring * 0.1) * (0.82 + r() * 0.3));
            g.beginPath();
            g.ellipse(
              x + Math.cos(a) * w * 0.55,
              y + Math.sin(a) * w * 0.55,
              w * 0.5,
              w * 0.42,
              a,
              0,
              7,
            );
            g.fill();
            g.strokeStyle = grey(lit * 0.55);
            g.lineWidth = 1.5;
            g.stroke();
          }
        }
      }
    });
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4;
    return (sheet = t);
  }

  const CELL = {
    ivy: [0, 0.5],
    broad: [0.25, 0.5],
    small: [0.5, 0.5],
    strand: [0.75, 0.5],
    bloom: [0, 0],
    tree: [0.25, 0],
    grass: [0.5, 0],
    posy: [0.75, 0],
  };

  class Leaves {
    constructor(random, snow) {
      this.p = [];
      this.n = [];
      this.t = [];
      this.c = [];
      this.w = [];
      this.i = [];
      this.r = random;
      this.snow = snow;
    }

    // A tuft at x, y, z: a few cards turned every way inside a ball of radius r. "out" lays them
    // flat against a wall, "core" is the middle of a whole crown, so that it is lit as one volume.
    add(x, y, z, r, color, cell = 'ivy', cards = 4, out = null, core = null) {
      const k = new T.Color(color);
      const [u, v] = CELL[cell];
      const N = new T.Vector3();
      const X = new T.Vector3();
      const Y = new T.Vector3();
      const P = new T.Vector3();
      for (let i = 0; i < cards; i++) {
        N.set(this.r() - 0.5, (this.r() - 0.35) * 0.8, this.r() - 0.5).normalize();
        if (out) {
          N.multiplyScalar(core ? 1 : 0.75)
            .addScaledVector(out, 0.9)
            .normalize();
        }

        X.set(this.r() - 0.5, this.r() - 0.5, this.r() - 0.5)
          .cross(N)
          .normalize();
        Y.crossVectors(N, X);
        if (cell === 'strand') {
          N.copy(out)
            .add(P.set((this.r() - 0.5) * 0.5, 0, (this.r() - 0.5) * 0.5))
            .normalize();
          Y.set(0, 1, 0);
          X.crossVectors(Y, N).normalize();
        } else if (cell === 'grass') {
          N.set(this.r() - 0.5, 0, this.r() - 0.5).normalize();
          Y.set(0, 1, 0);
          X.crossVectors(Y, N);
        }

        const s = r * (1.15 + this.r() * 0.4);
        const o = this.p.length / 3;
        const l = 0.8 + this.r() * 0.35;
        const d = r * 0.35;
        const cx = x + N.x * d;
        const cy = y + N.y * d;
        const cz = z + N.z * d;
        const beat = Math.abs(Math.sin(this.i.length * 12.9898 + x * 7.1 + z * 3.3) * 43758.5) % 1;
        const give = this.calm
          ? 0
          : cell === 'tree'
            ? 0.35 + Math.min(1, Math.max(0, y - 1) / 3.2) * 0.85
            : GIVE[cell] * (out && cell !== 'strand' ? 0.6 : 1);
        for (const [a, b] of [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ]) {
          P.set(cx, cy, cz)
            .addScaledVector(X, a * s)
            .addScaledVector(Y, b * s);
          this.p.push(P.x, P.y, P.z);
          P.sub(core || { x, y: y - r * 0.6, z }).normalize();
          if (out && !core) {
            P.multiplyScalar(0.55).addScaledVector(out, 0.8).normalize();
          }

          this.n.push(P.x, P.y, P.z);
          this.w.push(
            give * (cell === 'strand' ? (1 - b) / 2 : cell === 'grass' ? (1 + b) / 2 : 1),
            beat + a * b * 0.06,
          );
          this.t.push(u + ((a + 1) / 8) * 0.985 + 0.002, v + ((b + 1) / 4) * 0.985 + 0.004);
          const w = this.snow ? Math.max(0, P.y) * 0.75 : 0;
          const sh = l * (0.72 + 0.28 * (P.y * 0.5 + 0.5));
          this.c.push(
            k.r * sh * (1 - w) + 0.75 * w,
            k.g * sh * (1 - w) + 0.8 * w,
            k.b * sh * (1 - w) + 0.84 * w,
          );
        }

        this.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
      }

      return this;
    }

    mesh() {
      if (!this.i.length) {
        return null;
      }

      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3));
      g.setAttribute('uv', new T.Float32BufferAttribute(this.t, 2));
      g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
      g.setAttribute('give', new T.Float32BufferAttribute(this.w, 2));
      g.setIndex(this.i);
      const m = new T.Mesh(g, stuff());
      m.castShadow = m.receiveShadow = true;
      m.userData.shared = 'map';
      m.customDepthMaterial = new T.MeshDepthMaterial({
        depthPacking: T.RGBADepthPacking,
        map: draw(),
        alphaTest: 0.4,
      });
      blown(m.customDepthMaterial);
      return m;
    }
  }
  // Wind. "give" is how far a leaf can move and its own rhythm. Gusts travel across the town, so a
  // whole crown leans and comes back while single leaves tremble. The shadow is moved the same way.
  const GIVE = {
    ivy: 0.3,
    broad: 0.75,
    small: 0.5,
    strand: 1.1,
    bloom: 0.45,
    tree: 1,
    grass: 0.7,
    posy: 0.45,
  };
  const wind = { uWind: { value: 1 }, uAir: { value: 0 } };
  const BLOW = `
    {
      vec3 at = (modelMatrix * vec4(transformed, 1.)).xyz;
      float far = dot(at.xz, vec2(.8, .6)), t = uAir, own = give.y * 6.283;
      float gust = .45 + .55 * sin(far * .16 - t * .62 + sin(t * .23) * 1.4)
          * sin(far * .05 - t * .31 + 1.);
      gust = max(.12, gust);
      vec2 lean = vec2(.8, .6) * (gust * .055 + sin(far * .7 - t * 1.9) * .02 * gust)
          + vec2(-.6, .8) * sin(far * .5 - t * 1.3) * .014;
      vec3 tremble = vec3(sin(t * 5.1 + own), sin(t * 6.3 + own * 2.), cos(t * 4.6 + own * 3.))
          * .011 * (.35 + gust);
      vec3 go = (vec3(lean.x, -length(lean) * .25, lean.y) + tremble) * give.x * uWind;
      transformed += transpose(mat3(modelMatrix)) * go;
    }
  `;

  function blown(m) {
    const was = m.onBeforeCompile;
    const key = m.customProgramCacheKey.bind(m);
    m.onBeforeCompile = (s, r) => {
      was?.call(m, s, r);
      Object.assign(s.uniforms, wind);
      s.vertexShader = s.vertexShader
        .replace(
          '#include <common>',
          `
            #include <common>
            attribute vec2 give;
            uniform float uWind, uAir;
          `,
        )
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + BLOW);
    };

    m.customProgramCacheKey = () => key() + 'blown';
    return m;
  }

  const stuff = () => {
    const m = Surface.shade(
      new T.MeshStandardMaterial({
        map: draw(),
        vertexColors: true,
        alphaTest: 0.4,
        side: T.DoubleSide,
        roughness: 0.78,
        alphaToCoverage: true,
      }),
      'car',
    );
    const was = m.onBeforeCompile;
    const key = m.customProgramCacheKey; // both sides of a card share the soft normal of the tuft
    m.onBeforeCompile = (s) => {
      was(s);
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <normal_fragment_begin>',
          '#include <normal_fragment_begin>\nnormal = normalize(vNormal);',
        )
        .replace(
          '#include <alphatest_fragment>',
          `
            if (vMapUv.x > .25 && vMapUv.x < .5 && vMapUv.y < .5) {
              vec3 flat_ = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
              diffuseColor.a *= smoothstep(.1, .34, abs(dot(flat_, normalize(vViewPosition))));
            }
            float edge_ = clamp((diffuseColor.a - .4) / max(fwidth(diffuseColor.a), .001) + .5, 0.,
                1.);
            if (edge_ < .06) discard;
          `,
        )
        .replace('#include <dithering_fragment>', 'gl_FragColor.a = edge_;');
    };

    m.customProgramCacheKey = () => key() + 'leaf';
    return blown(m);
  };

  // The same for a whole town: one mesh per square of it, so what is out of sight costs nothing.
  class Grove {
    constructor(...a) {
      this.a = a;
      this.cells = new Map();
    }

    add(x, y, z, ...o) {
      const id = Math.floor(x / 30) + ',' + Math.floor(z / 30);
      if (!this.cells.has(id)) {
        this.cells.set(id, new Leaves(...this.a));
      }

      this.cells.get(id).add(x, y, z, ...o);
      return this;
    }

    meshes() {
      return [...this.cells.values()].map((c) => c.mesh()).filter(Boolean);
    }
  }
  Leaves.wind = wind;
  window.Leaves = Leaves;
  window.Grove = Grove;
})();
