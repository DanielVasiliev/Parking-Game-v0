// Newspapers that people left lying in the street. A car that goes past fast drags the air along:
// they lift, tumble after it and settle again. A slow car only makes a corner tremble. The physics
// (Sheets) knows nothing of graphics, so it also runs in Node for tests.
(function (root) {
  'use strict';
  const COUNT = 16;
  const NX = 6;
  const NZ = 4;
  const WIDE = 0.78;
  const LONG = 0.55;
  const CALM = 3.8;
  // sheets, squares in each, metres, the speed in m/s below which nothing flies, and how far beside
  // a car the air still moves
  const REACH = 2.6;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  class Sheets {
    constructor(city, main, others, weather) {
      this.city = city;
      this.t = 0;
      this.wet = weather === 'rain';
      this.list = [];
      if (weather === 'snow') {
        return;
      } // nobody sees them under the snow

      const rand = city.random(city.def.seed + 211);
      const long = (w) =>
        w.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - w[i][0], p[1] - w[i][1]), 0);
      for (let i = 0, tries = 0; i < COUNT && tries < 900; tries++) {
        // every other one along the way to be driven, the rest anywhere in town
        const way = i % 2 ? others[(i >> 1) % others.length] : main;
        let s = long(way) * (i % 2 ? rand() : ((i >> 1) + 0.35 + rand() * 0.5) / (COUNT / 2));
        let k = 1;
        while (
          k < way.length - 1 &&
          s > Math.hypot(way[k][0] - way[k - 1][0], way[k][1] - way[k - 1][1])
        ) {
          s -= Math.hypot(way[k][0] - way[k - 1][0], way[k][1] - way[k - 1][1]);
          k++;
        }

        const [a, b] = way[k - 1];
        const [c, d] = way[k];
        const l = Math.hypot(c - a, d - b) || 1;
        const off = (rand() < 0.5 ? -1 : 1) * (0.3 + rand() * 1.6);
        const x = a + ((c - a) * s) / l - ((d - b) / l) * off;
        const z = b + ((d - b) * s) / l + ((c - a) / l) * off;
        const free =
          [
            [0, 0],
            [0.5, 0],
            [-0.5, 0],
            [0, 0.5],
            [0, -0.5],
          ].every(([u, v]) => !city.inside(x + u, z + v)) &&
          !city.obstacles.some(
            (o) => o.kind !== 'wall' && Math.hypot(o.x - x, o.z - z) < Math.hypot(o.hx, o.hz) + 0.5,
          ) &&
          !(city.def.bay && Math.hypot(city.def.bay.x - x, city.def.bay.z - z) < 5) &&
          this.list.every((q) => Math.hypot(q.x - x, q.z - z) > 5);
        if (!free) {
          continue;
        }

        this.list.push({
          x,
          z,
          y: city.ground(x, z),
          vx: 0,
          vy: 0,
          vz: 0,
          turn: rand() * 6.28,
          spin: 0,
          air: 0,
          stir: 0,
          beat: rand() * 9,
          page: i % 3 === 2 ? 1 : 0,
          fold: 0.35 + rand() * 0.65,
          moved: true,
        });
        i++;
      }
    }

    // Each car is { x, z, vx, vz, hx, hz, a }: where it is, how fast, half its size and its
    // heading.
    step(dt, cars) {
      this.t += dt;
      const { city } = this;
      for (const q of this.list) {
        let wx = 0;
        let wz = 0;
        let up = 0;
        let stir = 0;
        for (const c of cars) {
          const dx = q.x - c.x;
          const dz = q.z - c.z;
          if (Math.abs(dx) > 9 || Math.abs(dz) > 9) {
            continue;
          }

          const v = Math.hypot(c.vx, c.vz);
          if (v < 0.5) {
            continue;
          }

          const fx = c.vx / v;
          const fz = c.vz / v;
          const along = dx * fx + dz * fz;
          const side = dx * -fz + dz * fx;
          const back = Math.max(0, -along - c.hz);
          const front = Math.max(0, along - c.hz);
          const out = Math.max(0, Math.abs(side) - c.hx);
          const felt =
            Math.exp((-out / REACH) * 2.4) * Math.exp(-front / 0.5) * Math.exp(-back / 3.2);
          if (felt < 0.02) {
            continue;
          }

          stir = Math.max(stir, felt * Math.min(1, v / 6));
          const gust = Math.max(0, v - CALM) * felt * 1.25;
          wx += fx * gust * 0.85 - fz * Math.sign(side || 1) * gust * (back > 0.3 ? -0.22 : 0.3);
          wz += fz * gust * 0.85 + fx * Math.sign(side || 1) * gust * (back > 0.3 ? -0.22 : 0.3);
          // pushed aside by the nose, drawn in behind
          up += gust * (0.5 + 0.25 * Math.sin(this.t * 9 + q.beat));
          if (
            q.y - city.smooth(q.x, q.z) > 0.3 &&
            q.y - city.smooth(q.x, q.z) < 1.2 &&
            Math.abs(along) < c.hz &&
            out === 0
          ) {
            q.x -= fz * Math.sign(side || 1) * dt * 4;
            q.z += fx * Math.sign(side || 1) * dt * 4;
            q.vy += dt * 12;
          } // not through the car: up and over, or off to the side
        }

        if (this.wet) {
          wx = wz = up = 0;
          stir *= 0.15;
        } // soaked, it sticks to the stones

        q.stir += (stir - q.stir) * Math.min(1, dt * 6);
        const ground = city.ground(q.x, q.z);
        const high = q.y - ground;
        const flies = high > 0.02 || up > 0.9;
        if (!flies) {
          if (q.air > 0 || q.vx || q.vz) {
            q.moved = true;
            q.air = Math.max(0, q.air - dt * 4);
            const e = Math.exp(-dt * 7);
            q.vx = Math.hypot(q.vx, q.vz) < 0.05 ? 0 : q.vx * e;
            q.vz = q.vx ? q.vz * e : 0;
            q.x += q.vx * dt;
            q.z += q.vz * dt;
          }

          q.y = city.ground(q.x, q.z);
          q.vy = 0;
          if (q.stir > 0.02) {
            q.moved = true;
          }

          continue;
        }

        q.moved = true;
        q.air = Math.min(1, q.air + dt * 5);
        const sway = Math.sin(this.t * 3.1 + q.beat) * q.air;
        const k = Math.min(1, dt * 3.2);
        const lift = high < 1.8 ? up * 1.05 : 0;
        q.vx += (wx + Math.cos(q.turn) * sway * 0.7 - q.vx) * k;
        q.vz += (wz + Math.sin(q.turn) * sway * 0.7 - q.vz) * k;
        q.vy +=
          (lift - 0.85 - 0.25 * Math.cos(this.t * 6.2 + q.beat * 2) - q.vy) * Math.min(1, dt * 5);
        q.spin += (Math.hypot(wx, wz) * Math.sin(q.beat * 5) * 0.8 - q.spin) * Math.min(1, dt * 2);
        q.turn += q.spin * dt;
        const nx = q.x + q.vx * dt;
        const nz = q.z + q.vz * dt;
        if (city.inside(nx + Math.sign(q.vx) * 0.25, q.z)) {
          q.vx *= -0.3;
        } else {
          q.x = nx;
        }

        if (city.inside(q.x, nz + Math.sign(q.vz) * 0.25)) {
          q.vz *= -0.3;
        } else {
          q.z = nz;
        }

        q.y = Math.max(city.ground(q.x, q.z), q.y + q.vy * dt);
      }
    }
  }

  // ---------- drawing
  const pages = (T) => {
    // the sheet lies open: last page and front page on one side, two inner pages on the other. A
    // paper that never was.
    const c = document.createElement('canvas');
    c.width = c.height = 1024;
    const g = c.getContext('2d');
    const ink = '#2b2824';
    let n = 7;
    const rnd = () => (n = (n * 16807) % 2147483647) / 2147483647;
    g.fillStyle = '#d9d0b6';
    g.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 500; i++) {
      g.fillStyle = rnd() < 0.5 ? '#c9bd9c30' : '#efe8d430';
      g.beginPath();
      g.arc(rnd() * 1024, rnd() * 1024, 8 + rnd() * 46, 0, 7);
      g.fill();
    }

    g.textBaseline = 'alphabetic';
    const say = (t, x, y, w, size, o = {}) => {
      g.fillStyle = ink;
      g.font = `${o.style || '700'} ${size}px "Bodoni 72", "Playfair Display", "Noto Serif", "Times New Roman", serif`;
      g.textAlign = o.align || 'left';
      g.fillText(t, x, y, w);
    };

    const text = (x, y, w, h) => {
      for (let r = y; r < y + h; r += 6.5) {
        g.fillStyle = '#2b2824a8';
        let X = x;
        const end = x + (rnd() < 0.12 ? w * (0.3 + rnd() * 0.5) : w);
        while (X < end) {
          const l = Math.min(end - X, 3 + rnd() * 13);
          g.fillRect(X, r, l, 2.6);
          X += l + 2.4;
        }
      }
    };

    const photo = (x, y, w, h) => {
      const q = g.createLinearGradient(x, y, x, y + h);
      q.addColorStop(0, '#a59c88');
      q.addColorStop(0.6, '#7b7365');
      q.addColorStop(1, '#4b453c');
      g.fillStyle = q;
      g.fillRect(x, y, w, h);
      g.fillStyle = '#39342d';
      for (let i = 0; i < 7; i++) {
        const X = x + w * (0.08 + i * 0.13);
        const H = h * (0.35 + rnd() * 0.2);
        g.fillRect(X, y + h - H, w * 0.075, H);
        g.beginPath();
        g.arc(X + w * 0.037, y + h - H - w * 0.02, w * 0.032, 0, 7);
        g.fill();
      }
    };

    const rule = (x, y, w, h = 1.5) => {
      g.fillStyle = ink;
      g.fillRect(x, y, w, h);
    };

    const cols = (x, y, h, k, w = 103) => {
      for (let i = 0; i < k; i++) {
        text(x + i * (w + 11), y, w, h);
      }
    };

    // last page: sport and small advertisements
    say('CRONACHE SPORTIVE', 28, 40, 300, 22);
    rule(28, 50, 456);
    say('Volata a tre sul viale', 28, 94, 456, 42);
    cols(28, 112, 150, 4);
    photo(28, 280, 216, 140);
    cols(256, 280, 140, 2);
    for (const [x, a, b] of [
      [28, 'Vermut Aldina', 'il gusto della sera'],
      [262, 'Macchine da cucire', 'Fratelli Sarti'],
    ]) {
      g.strokeStyle = ink;
      g.lineWidth = 2;
      g.strokeRect(x, 434, 222, 64);
      say(a, x + 111, 464, 200, 24, { align: 'center' });
      say(b, x + 111, 486, 200, 15, { style: 'italic 400', align: 'center' });
    }

    // front page
    say('LA VOCE DEL RIONE', 768, 58, 460, 50, { align: 'center' });
    rule(540, 70, 456, 3);
    say('Quotidiano del mattino', 540, 88, 200, 14, { style: 'italic 400' });
    say('Una copia L. 50', 996, 88, 160, 14, { style: '400', align: 'right' });
    rule(540, 95, 456);
    say('Tram fermi fino a sera', 540, 146, 456, 48);
    say('Il Comune promette nuovi binari entro la primavera', 540, 172, 456, 19, {
      style: 'italic 400',
    });
    photo(540, 188, 332, 170);
    cols(882, 188, 170, 1, 112);
    cols(540, 372, 126, 4);
    // inner pages
    say('CRONACA CITTADINA', 28, 552, 300, 22);
    rule(28, 562, 456);
    say('La fontana torna a zampillare', 28, 604, 456, 34);
    cols(28, 620, 180, 4);
    say('Smarrito gatto grigio', 28, 834, 220, 22);
    cols(28, 846, 160, 2);
    photo(256, 818, 228, 188);
    say('SPETTACOLI', 540, 552, 300, 22);
    rule(540, 562, 456);
    cols(540, 578, 170, 4);
    say('Il tempo: sereno, vento debole', 540, 790, 456, 26);
    cols(540, 806, 200, 4);
    for (const [x, a] of [
      [512, '#00000038'],
      [506, '#0000001a'],
      [518, '#ffffff30'],
    ]) {
      g.fillStyle = a;
      g.fillRect(x - 2, 0, 4, 1024);
    }

    for (const y of [256, 768]) {
      g.fillStyle = '#00000022';
      g.fillRect(0, y - 1, 1024, 3);
    } // folds

    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };

  let print = null;

  function make(city, main, others, weather) {
    const T = root.THREE;
    const sheets = new Sheets(city, main, others, weather);
    const n = sheets.list.length;
    const V = (NX + 1) * (NZ + 1);
    const at = new Float32Array(n * V * 6);
    const nor = new Float32Array(n * V * 6);
    const uv = new Float32Array(n * V * 4);
    const ix = [];
    for (let s = 0; s < n; s++) {
      for (let f = 0; f < 2; f++) {
        const o = (s * 2 + f) * V;
        const page = sheets.list[s].page ? 1 - f : f;
        for (let j = 0; j <= NZ; j++) {
          for (let i = 0; i <= NX; i++) {
            const u = i / NX;
            const v = j / NZ;
            uv.set([f ? 1 - u : u, 1 - (page + v) / 2], (o + j * (NX + 1) + i) * 2);
            if (i < NX && j < NZ) {
              const a = o + j * (NX + 1) + i;
              const b = a + 1;
              const c = a + NX + 1;
              const d = c + 1;
              ix.push(...(f ? [a, b, c, b, d, c] : [a, c, b, b, c, d]));
            }
          }
        }
      }
    }

    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(at, 3).setUsage(T.DynamicDrawUsage));
    geo.setAttribute('normal', new T.BufferAttribute(nor, 3).setUsage(T.DynamicDrawUsage));
    geo.setAttribute('uv', new T.BufferAttribute(uv, 2));
    geo.setIndex(ix);
    const mat = new T.MeshStandardMaterial({
      map: (print ??= pages(T)),
      roughness: sheets.wet ? 0.45 : 0.95,
      color: sheets.wet ? '#8f8a7e' : '#ffffff',
    });
    const mesh = new T.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.visible = n > 0;
    const P = new Float32Array(V * 3);

    function shape(q, s) {
      const t = sheets.t;
      const air = q.air;
      const c = Math.cos(q.turn);
      const S = Math.sin(q.turn);
      const nod = air * 0.85 * Math.sin(t * 4.3 + q.beat);
      const roll = air * 0.95 * Math.sin(t * 3.4 + q.beat * 1.7);
      const cn = Math.cos(nod);
      const sn = Math.sin(nod);
      const cr = Math.cos(roll);
      const sr = Math.sin(roll);
      for (let j = 0; j <= NZ; j++) {
        for (let i = 0; i <= NX; i++) {
          const u = i / NX - 0.5;
          const v = j / NZ - 0.5;
          // one corner stands up a little and trembles first
          const edge = Math.max(0, u * 1.6 + v * q.fold * 1.8 - 0.5);
          const h =
            0.012 +
            0.02 * q.fold * Math.abs(u) * 2 * Math.abs(Math.sin(u * 5 + q.beat)) +
            edge * (0.1 * q.fold + q.stir * (0.16 + 0.1 * Math.sin(t * 23 + u * 4 + q.beat))) +
            air *
              (0.1 * Math.sin(u * 5.2 + t * 8 + q.beat) +
                0.055 * Math.sin(v * 6 - t * 6.4) +
                0.14 * (Math.abs(u) * 2) ** 2 * Math.sin(t * 5.1 + q.beat));
          let x = u * WIDE;
          let y = h;
          let z = v * LONG;
          [y, z] = [y * cn - z * sn, y * sn + z * cn];
          [x, y] = [x * cr - y * sr, x * sr + y * cr];
          const X = q.x + x * c - z * S;
          const Z = q.z + x * S + z * c;
          const k = (j * (NX + 1) + i) * 3;
          P[k] = X;
          P[k + 1] = Math.max(
            city.ground(X, Z) + 0.012 + h * 0.4 * (1 - air),
            (air > 0.02 ? q.y + air * 0.12 : city.ground(X, Z)) + y,
          );
          P[k + 2] = Z;
        }
      }

      for (let j = 0; j <= NZ; j++) {
        for (let i = 0; i <= NX; i++) {
          const id = (a, b) => (clamp(b, 0, NZ) * (NX + 1) + clamp(a, 0, NX)) * 3;
          const l = id(i - 1, j);
          const r = id(i + 1, j);
          const b = id(i, j - 1);
          const f = id(i, j + 1);
          const ax = P[r] - P[l];
          const ay = P[r + 1] - P[l + 1];
          const az = P[r + 2] - P[l + 2];
          const bx = P[f] - P[b];
          const by = P[f + 1] - P[b + 1];
          const bz = P[f + 2] - P[b + 2];
          let x = az * by - ay * bz;
          let y = ax * bz - az * bx;
          let z = ay * bx - ax * by;
          const m = Math.hypot(x, y, z) || 1;
          const k = (j * (NX + 1) + i) * 3;
          for (const [f2, e] of [
            [0, 1],
            [1, -1],
          ]) {
            const o = (s * 2 + f2) * V * 3 + k;
            at[o] = P[k];
            at[o + 1] = P[k + 1] - (f2 ? 0.003 : 0);
            at[o + 2] = P[k + 2];
            nor[o] = (x / m) * e;
            nor[o + 1] = (y / m) * e;
            nor[o + 2] = (z / m) * e;
          }
        }
      }
    }

    function update(dt, cars) {
      sheets.step(dt, cars);
      let any = false;
      sheets.list.forEach((q, s) => {
        if (!q.moved) {
          return;
        }

        q.moved = false;
        any = true;
        shape(q, s);
      });
      if (any) {
        geo.attributes.position.needsUpdate = geo.attributes.normal.needsUpdate = true;
      }
    }

    update(0, []);
    return {
      mesh,
      sheets,
      update,
      dispose() {
        geo.dispose();
        mat.dispose();
      },
    };
  }

  root.Papers = { make, Sheets };
})(typeof module === 'undefined' ? window : module.exports);
