// Where a house is being repaired. scenery/scaffolding.js builds what stands there.
const DEEP = 1.3; // how far it stands out from the wall, in metres
const LIFT = 2; // metres from deck to deck

// The front each scaffold belongs to: they are written down roughly, and moved to the nearest
// wall.
function find(def, walls) {
  return (def.sites || []).map((q) => {
    let best = null;
    for (const e of walls) {
      const s = Math.min(
        e.len - q.w / 2 - 0.4,
        Math.max(q.w / 2 + 0.4, (q.x - e.a[0]) * e.u[0] + (q.z - e.a[1]) * e.u[1]),
      );
      const d = Math.hypot(q.x - e.a[0] - e.u[0] * s, q.z - e.a[1] - e.u[1] * s);
      if (e.len > q.w + 0.8 && (!best || d < best.d)) {
        best = { d, e, s };
      }
    }

    const { e, s } = best;
    return { ...q, x: e.a[0] + e.u[0] * s, z: e.a[1] + e.u[1] * s, u: e.u, n: e.n, kind: 'site' };
  });
}

export { find, DEEP, LIFT };
