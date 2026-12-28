// Courtyards: where they are, and how large. A carriage passage leads through a house into a yard
// behind it that is open to the sky. scenery/courtyards.js builds them.
const HALF = 1.3;
const SPRING = 2.25;
const RISE = 0.8;
const DEEP = 5;
const WIDE = 4;
// the opening, how long the passage is, and the yard: half its width and where it ends
const BACK = 13;

// Is this place in one of the yards? (For the light, which has to know where the sky is open.)
function open(city, x, z) {
  return (city.courts || []).some((c) => {
    const a = x - c.x;
    const b = z - c.z;
    const s = Math.abs(a * c.u[0] + b * c.u[1]);
    const o = -(a * c.n[0] + b * c.n[1]);
    return s < WIDE - 0.2 && o > DEEP + 0.2 && o < BACK - 0.2;
  });
}

// The wall each yard lies behind: courts are written down roughly, and moved to the nearest
// front.
function find(def, walls) {
  return (def.courts || []).map((q) => {
    let best = null;
    for (const e of walls) {
      const x = q.x - e.a[0];
      const z = q.z - e.a[1];
      const s = Math.min(e.len - 2, Math.max(2, x * e.u[0] + z * e.u[1]));
      const d = Math.hypot(x - e.u[0] * s, z - e.u[1] * s);
      if (e.len > 4.4 && (!best || d < best.d)) {
        best = { d, e, s };
      }
    }

    const { e, s } = best;
    return {
      ...q,
      x: e.a[0] + e.u[0] * s,
      z: e.a[1] + e.u[1] * s,
      u: e.u,
      n: e.n,
      w: HALF * 2 + 0.7,
      kind: 'court',
    };
  });
}

export const HIGH = SPRING + RISE;
export { find, open, HALF, SPRING, RISE, DEEP, BACK, WIDE };
