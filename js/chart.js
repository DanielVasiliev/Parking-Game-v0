// The town map behind the map button: a folded paper sheet drawn from the town's own data, with the
// car as a triangle that points where it is heading.
(function () {
  'use strict';
  const INK = '#4a3b2c';
  const ROAD = '#e9dcbc';
  const HOUSE = '#cf9f6e';
  const EDGE = '#8d6440';
  const WAY = '#a8402f';
  const K = 5;
  const X0 = -72;
  const Z0 = 0;
  const X1 = 414;
  const Z1 = 332;
  const NAMES = {
    church: 'Chiesa',
    bank: 'Banco',
    office: 'Finanza',
    theatre: 'Teatro',
    station: 'Stazione',
    convent: 'Convento',
    mostra: 'Fontana',
  };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const trace = (g, l, closed) => {
    g.beginPath();
    l.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z)));
    if (closed) {
      g.closePath();
    }
  };

  // The sheet itself, drawn once: streets, houses, sidewalks, stairs, trees and stalls.
  function sheet(def, walks) {
    const make = () => {
      const c = document.createElement('canvas');
      const g = c.getContext('2d');
      c.width = (X1 - X0) * K;
      c.height = (Z1 - Z0) * K;
      g.setTransform(K, 0, 0, K, -X0 * K, -Z0 * K);
      g.lineJoin = 'round';
      return [c, g];
    };

    const [c, g] = make();
    const line = (l, wide, tone, cap = 'butt') => {
      trace(g, l);
      g.lineCap = cap;
      g.lineWidth = wide;
      g.strokeStyle = tone;
      g.stroke();
    };

    const disc = (x, z, r, tone, rim) => {
      g.beginPath();
      g.arc(x, z, r, 0, 7);
      g.fillStyle = tone;
      g.fill();
      if (rim) {
        g.lineWidth = 0.4;
        g.strokeStyle = rim;
        g.stroke();
      }
    };

    const box = (x, z, a, w, l, tone, rim) => {
      g.save();
      g.translate(x, z);
      g.rotate(a || 0);
      g.fillStyle = tone;
      g.fillRect(-w / 2, -l / 2, w, l);
      if (rim) {
        g.lineWidth = 0.35;
        g.strokeStyle = rim;
        g.strokeRect(-w / 2, -l / 2, w, l);
      }

      g.restore();
    };

    g.fillStyle = ROAD;
    g.fillRect(X0, Z0, X1 - X0, Z1 - Z0);
    for (const s of def.surfaces) {
      if (s.path) {
        line(s.path, s.wide, '#c9bfa8');
      } else if (!s.r && s.type === 'gravel') {
        g.fillStyle = '#d3c094';
        g.fillRect(s.x0, s.z0, s.x1 - s.x0, s.z1 - s.z0);
      }
    }

    for (const w of walks) {
      trace(g, [...w.wall, ...w.kerb.slice().reverse()], true);
      g.fillStyle = '#f6eed9';
      g.fill();
    }

    // One building nobody asks about gets a plain wall.
    const quiet = def.landmarks.find((l) => l.kind === 'palazzo');
    const plain = (b) =>
      quiet
        ? b.filter((p) => {
            const x = p[0] - quiet.x;
            const z = p[1] - quiet.z;
            const [n, m] = quiet.n;
            return (
              Math.abs(x * m - z * n) > quiet.w / 2 + 0.3 ||
              Math.abs(x * n + z * m) > quiet.step - 0.2
            );
          })
        : b;
    for (const b of def.blocks) {
      trace(g, plain(b), true);
      g.fillStyle = HOUSE;
      g.fill();
      g.lineWidth = 0.5;
      g.strokeStyle = EDGE;
      g.stroke();
    }

    for (const [z, l] of [
      [18.8, 15.4],
      [306, 13],
    ]) {
      box(150, z, 0, 1.4, l, HOUSE);
    } // where the houses around the town were cut in two

    for (const q of def.stairs) {
      const l = Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]);
      const u = [(q.b[0] - q.a[0]) / l, (q.b[1] - q.a[1]) / l];
      const w = q.wide / 2;
      for (let s = 3; s < l - 3; s += 1.7) {
        const x = q.a[0] + u[0] * s;
        const z = q.a[1] + u[1] * s;
        line(
          [
            [x + u[1] * w, z - u[0] * w],
            [x - u[1] * w, z + u[0] * w],
          ],
          0.5,
          '#a08a68',
        );
      }
    }

    for (const l of def.landmarks) {
      if (NAMES[l.kind] && l.kind !== 'station') {
        const [a, b] = l.n;
        const deep = l.kind === 'church' ? 24 : l.kind === 'mostra' ? 4 : 14;
        box(
          l.x - (a * deep) / 2,
          l.z - (b * deep) / 2,
          Math.atan2(a, -b),
          l.w,
          deep,
          '#b06a40',
          INK,
        );
      }
    }

    for (const a of def.arches) {
      line([a.a, a.b], a.deep, 'rgba(141,100,64,.55)');
    }

    for (const p of def.props) {
      if (p.type === 'tree') {
        disc(p.x, p.z, 1.7, '#7f8f58', '#5c6b3e');
      } else if (p.type === 'bed') {
        disc(p.x, p.z, 1.9, '#8c9b62', '#5c6b3e');
      } else if (p.type === 'fountain') {
        disc(p.x, p.z, 1.5, '#8fb1bd', INK);
      } else if (p.type === 'stall') {
        box(
          p.x,
          p.z,
          p.heading,
          2.6,
          1.7,
          ['#5d7a52', '#a8503c', '#b98a4e', '#5f7480'][p.cloth] || '#b98a4e',
          INK,
        );
      }
    }

    // Only the houses along the streets are on the map; behind them is bare paper.
    const [m, h] = make();
    h.strokeStyle = h.fillStyle = '#000';
    h.lineCap = 'round';
    for (const p of [
      ...Object.entries(Plan.path).map(([k, p]) => (Plan.ways[k].out ? p.slice(0, 7) : p)),
      Plan.yard,
      ...def.stairs.map((q) => [q.a, q.b]),
    ]) {
      trace(h, p);
      h.lineWidth = 34;
      h.stroke();
    }

    for (const p of Object.values(Plan.squares)) {
      trace(h, p, true);
      h.lineWidth = 30;
      h.stroke();
      h.fill();
    }

    g.globalCompositeOperation = 'destination-in';
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(m, 0, 0);
    return c;
  }

  // "canvas" fills its parent. show(car, scene) opens the map around the car; it can be dragged and
  // zoomed. north is up.
  class Chart {
    constructor(canvas) {
      this.canvas = canvas;
      this.g = canvas.getContext('2d');
      this.touch = new Map();
      const at = (e) => {
        const r = canvas.getBoundingClientRect();
        return [e.clientX - r.left, e.clientY - r.top];
      };

      canvas.addEventListener('pointerdown', (e) => {
        canvas.setPointerCapture?.(e.pointerId);
        this.touch.set(e.pointerId, at(e));
      });
      canvas.addEventListener('pointermove', (e) => {
        const was = this.touch.get(e.pointerId);
        if (!was) {
          return;
        }

        const now = at(e);
        const other = [...this.touch].find(([id]) => id !== e.pointerId)?.[1];
        if (other) {
          this.zoom(
            Math.hypot(now[0] - other[0], now[1] - other[1]) /
              Math.max(20, Math.hypot(was[0] - other[0], was[1] - other[1])),
            (now[0] + other[0]) / 2,
            (now[1] + other[1]) / 2,
          );
        }

        const part = other ? 2 : 1;
        this.x -= (now[0] - was[0]) / this.k / part;
        this.z -= (now[1] - was[1]) / this.k / part;
        this.touch.set(e.pointerId, now);
        this.draw();
      });
      for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) {
        canvas.addEventListener(n, (e) => this.touch.delete(e.pointerId));
      }

      canvas.addEventListener(
        'wheel',
        (e) => {
          e.preventDefault();
          this.zoom(Math.exp(-clamp(e.deltaY, -200, 200) * 0.0016), ...at(e));
          this.draw();
        },
        { passive: false },
      );
    }

    zoom(f, px, py) {
      const k = clamp(this.k * f, this.least, 9);
      const x = this.x + (px - this.w / 2) / this.k;
      const z = this.z + (py - this.h / 2) / this.k;
      this.x = x - (px - this.w / 2) / k;
      this.z = z - (py - this.h / 2) / k;
      this.k = k;
    }

    size() {
      const r = this.canvas.getBoundingClientRect();
      const d = Math.min(3, devicePixelRatio || 1);
      this.w = r.width;
      this.h = r.height;
      this.d = d;
      this.canvas.width = Math.round(r.width * d);
      this.canvas.height = Math.round(r.height * d);
      this.least = Math.min(r.width / (X1 - X0), r.height / (Z1 - Z0));
    }

    show(city, scene, car) {
      if (this.of !== city.def) {
        this.of = city.def;
        this.paper = sheet(city.def, city.walks);
      }

      this.scene = scene;
      this.car = car;
      this.size();
      this.touch.clear();
      this.k = clamp(Math.max(this.w, this.h) / 210, this.least, 5);
      this.x = car.p[0];
      this.z = car.p[2];
      this.draw();
    }

    draw() {
      const { g, w, h, d, k, car } = this;
      const half = [w / 2 / k, h / 2 / k];
      const keep = (v, a, b, m) => (a + m > b - m ? (a + b) / 2 : clamp(v, a + m, b - m));
      this.x = keep(this.x, X0 - 12, X1 + 12, half[0]);
      this.z = keep(this.z, Z0 - 12, Z1 + 12, half[1]);
      const X = (x) => (x - this.x) * k + w / 2;
      const Z = (z) => (z - this.z) * k + h / 2;
      g.setTransform(d, 0, 0, d, 0, 0);
      g.fillStyle = '#efe4ca';
      g.fillRect(0, 0, w, h);
      g.imageSmoothingQuality = 'high';
      g.drawImage(this.paper, X(X0), Z(Z0), (X1 - X0) * k, (Z1 - Z0) * k);
      const path = this.scene.path.map(([x, z]) => [X(x), Z(z)]);
      const B = this.scene.bay;
      g.lineJoin = g.lineCap = 'round';
      for (const [wide, tone] of [
        [6.5, '#fff6df'],
        [3.2, WAY],
      ]) {
        trace(g, path);
        g.lineWidth = wide;
        g.strokeStyle = tone;
        g.stroke();
      }

      g.save();
      g.translate(X(B.x), Z(B.z));
      g.rotate(B.heading);
      const bw = Math.max(9, B.width * k);
      const bl = Math.max(16, B.length * k);
      g.fillStyle = '#fff6df';
      g.fillRect(-bw / 2, -bl / 2, bw, bl);
      g.setLineDash([4, 3]);
      g.lineWidth = 2;
      g.strokeStyle = WAY;
      g.strokeRect(-bw / 2, -bl / 2, bw, bl);
      g.restore();
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const name = (s, x, z, size) => {
        g.font = `italic 600 ${size}px Georgia, "Noto Serif", serif`;
        g.lineWidth = 4;
        g.strokeStyle = '#efe4cae0';
        g.strokeText(s, X(x), Z(z));
        g.fillStyle = INK;
        g.fillText(s, X(x), Z(z));
      };

      const size = clamp(k * 4, 11, 17);
      for (const l of this.of.landmarks) {
        if (NAMES[l.kind] && (l.kind !== 'office' || k > 2.6)) {
          const deep =
            l.kind === 'church' ? 12 : l.kind === 'station' ? -4 : l.kind === 'mostra' ? -9 : 7;
          name(NAMES[l.kind], l.x - l.n[0] * deep, l.z - l.n[1] * deep, size);
        }
      }

      const m = Plan.squares.mercato;
      name('Mercato', m.reduce((a, p) => a + p[0], 0) / m.length, 206, size);
      // the car
      g.save();
      g.translate(X(car.p[0]), Z(car.p[2]));
      g.beginPath();
      g.arc(0, 0, 19, 0, 7);
      g.fillStyle = '#2f5f8a33';
      g.fill();
      g.rotate(car.heading);
      g.beginPath();
      g.moveTo(0, -14);
      g.lineTo(9.5, 11);
      g.lineTo(0, 6);
      g.lineTo(-9.5, 11);
      g.closePath();
      g.lineWidth = 4;
      g.strokeStyle = '#fffaf0';
      g.stroke();
      g.fillStyle = '#2f5f8a';
      g.fill();
      g.restore();
    }
  }
  window.Chart = Chart;
})();
