// The player's own best runs, kept in this browser: one for each car, weather and time of day. A
// run is { score, time }.
(function (root) {
  // raise a scene's number when its route changes, so that old scores are not compared with new
  // ones
  const ROUTE = { home: 3, delivery: 2 };
  const scene = (sc) => sc.id + (ROUTE[sc.id] || 1);
  const slot = (p) => [p.car, p.weather, p.time].join(' ');
  const good = (r) => !!r && Number.isFinite(r.score) && Number.isFinite(r.time) && r.score > 0;
  const beats = (a, b) => !good(b) || a.score > b.score || (a.score === b.score && a.time < b.time);
  const own = (o, k) => (o && typeof o === 'object' && Object.hasOwn(o, k) ? o[k] : undefined);

  function get(save, sc, pick) {
    const r = own(own(save.bests, scene(sc)), slot(pick));
    return good(r) ? r : null;
  }

  // The best run of all in this scene, with the car, weather and time of day it was driven in.
  function top(save, sc) {
    const all = own(save.bests, scene(sc));
    let best = null;
    if (all && typeof all === 'object') {
      for (const [k, r] of Object.entries(all)) {
        if (good(r) && beats(r, best)) {
          const [car, weather, time] = k.split(' ');
          best = { score: r.score, time: r.time, pick: { car, weather, time } };
        }
      }
    }

    return best;
  }

  // Notes a finished run. Says what it beat: { fresh, before, overall }, where fresh means a new
  // best for these conditions.
  function add(save, sc, pick, run) {
    const before = get(save, sc, pick);
    const first = top(save, sc);
    const fresh = good(run) && beats(run, before);
    if (fresh) {
      if (!save.bests || typeof save.bests !== 'object') {
        save.bests = {};
      }

      const s = scene(sc);
      if (!own(save.bests, s) || typeof save.bests[s] !== 'object') {
        save.bests[s] = {};
      }

      save.bests[s][slot(pick)] = { score: run.score, time: Math.round(run.time * 10) / 10 };
    }

    return { fresh, before, overall: fresh && beats(run, first) };
  }

  root.Bests = { get, top, add };
})(typeof module === 'undefined' ? window : module.exports);
