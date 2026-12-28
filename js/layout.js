// Tools for drawing streets: soft curves, lines beside them, and ways that join one street to the
// next.
(function (root) {
  'use strict';
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const ease = (x, a, b) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };

  const within = (poly, x, z) => {
    let c = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [a, b] = poly[i];
      const [p, q] = poly[j];
      if (b > z !== q > z && x < ((p - a) * (z - b)) / (q - b) + a) {
        c = !c;
      }
    }

    return c;
  };

  // A soft curve through a few points, one point about every "step" metres.
  function curve(pts, step = 6) {
    const out = [];
    const at = (i) => pts[clamp(i, 0, pts.length - 1)];
    for (let i = 0; i < pts.length - 1; i++) {
      const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      const n = Math.max(1, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / step));
      for (let k = 0; k < n; k++) {
        const t = k / n;
        const u = t * t;
        const v = u * t;
        out.push(
          [0, 1].map(
            (j) =>
              0.5 *
              (2 * b[j] +
                (c[j] - a[j]) * t +
                (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u +
                (3 * b[j] - a[j] - 3 * c[j] + d[j]) * v),
          ),
        );
      }
    }

    out.push(pts.at(-1).slice());
    return out;
  }

  // The same line moved "off" metres to the right of the way it runs.
  function beside(path, off) {
    const side = (a, b) => {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
    };

    return path.map((p, i) => {
      const a = i ? side(path[i - 1], p) : null;
      const b = i < path.length - 1 ? side(p, path[i + 1]) : null;
      const n = a && b ? [a[0] + b[0], a[1] + b[1]] : a || b;
      const k = a && b ? (off * 2) / Math.max(0.5, n[0] ** 2 + n[1] ** 2) : off;
      return [p[0] + n[0] * k, p[1] + n[1] * k];
    });
  }

  // A line with a point at least every "step" metres.
  const fine = (path, step = 4) =>
    path.flatMap((p, i) => {
      if (!i) {
        return [p];
      }

      const q = path[i - 1];
      const n = Math.ceil(Math.hypot(p[0] - q[0], p[1] - q[1]) / step);
      return Array.from({ length: n }, (_, k) => [
        q[0] + ((p[0] - q[0]) * (k + 1)) / n,
        q[1] + ((p[1] - q[1]) * (k + 1)) / n,
      ]);
    });
  const long = (p) => {
    const d = [0];
    for (let i = 1; i < p.length; i++) {
      d.push(d[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
    }

    return d;
  };

  // The part of a line between two distances along it.
  function part(p, from, to) {
    const d = long(p);
    const at = (s) => {
      let i = 1;
      while (i < p.length - 1 && d[i] < s) {
        i++;
      }

      const k = (s - d[i - 1]) / (d[i] - d[i - 1]);
      return [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * k, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * k];
    };

    return [at(from), ...p.filter((_, i) => d[i] > from + 0.05 && d[i] < to - 0.05), at(to)];
  }

  // How far along a line the nearest place to a point is.
  function nearest(p, [x, z]) {
    const d = long(p);
    let best = 1e9;
    let s = 0;
    for (let i = 1; i < p.length; i++) {
      const [a, b] = p[i - 1];
      const [c, e] = p[i];
      const l = d[i] - d[i - 1];
      const t = clamp(((x - a) * (c - a) + (z - b) * (e - b)) / l / l, 0, 1);
      const q = Math.hypot(a + (c - a) * t - x, b + (e - b) * t - z);
      if (q < best) {
        best = q;
        s = d[i - 1] + t * l;
      }
    }

    return s;
  }

  // Joins pieces of road with soft turns. Each piece is cut back a little at both ends and a curve
  // is laid between them.
  function join(list, closed) {
    const out = [];
    const n = list.length;
    for (let i = 0; i < n; i++) {
      const p = list[i];
      out.push(...p);
      if (i === n - 1 && !closed) {
        break;
      }

      const q = list[(i + 1) % n];
      const a = p.at(-1);
      const b = q[0];
      const u = p.at(-2);
      const v = q[1];
      const far = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const l = Math.hypot(a[0] - u[0], a[1] - u[1]) || 1;
      const m = Math.hypot(v[0] - b[0], v[1] - b[1]) || 1;
      const turn = Math.acos(
        clamp(((a[0] - u[0]) * (v[0] - b[0]) + (a[1] - u[1]) * (v[1] - b[1])) / l / m, -1, 1),
      );
      const h = far * (turn > 0.1 ? ((Math.tan(turn / 4) / Math.sin(turn / 2)) * 2) / 3 : 1 / 3);
      // what makes it part of a circle
      const c = [a[0] + ((a[0] - u[0]) / l) * h, a[1] + ((a[1] - u[1]) / l) * h];
      const e = [b[0] - ((v[0] - b[0]) / m) * h, b[1] - ((v[1] - b[1]) / m) * h];
      const k = Math.max(2, Math.ceil(far / 1.1));
      for (let j = 1; j < k; j++) {
        const t = j / k;
        const w = 1 - t;
        out.push(
          [0, 1].map(
            (o) =>
              w * w * w * a[o] + 3 * w * w * t * c[o] + 3 * w * t * t * e[o] + t * t * t * b[o],
          ),
        );
      }
    }

    if (closed) {
      out.push(out[0]);
    }

    return out;
  }

  root.Layout = { curve, beside, fine, within, ease, long, part, nearest, join };
})(typeof module === 'undefined' ? window : module.exports);
