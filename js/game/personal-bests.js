// The player's own best runs, kept in this browser: one for each car, weather and time of day.
// "settings.bests" holds them as { 'home3': { 'city65 clear noon': { score, time } } }.

// Raise a scenario's number when its route changes, so that old scores are not compared with new
// ones.
const ROUTE_VERSION = { home: 3, delivery: 2 };

const scenarioKey = (scenario) => scenario.id + (ROUTE_VERSION[scenario.id] || 1);
const pickKey = ({ car, weather, time }) => [car, weather, time].join(' ');

// The browser's storage may hold anything, so nothing in it is taken for granted.
const isObject = (value) => !!value && typeof value === 'object';
const ownValue = (object, key) =>
  isObject(object) && Object.hasOwn(object, key) ? object[key] : undefined;
const isRun = (run) =>
  !!run && Number.isFinite(run.score) && Number.isFinite(run.time) && run.score > 0;

const beats = (run, other) =>
  !isRun(other) || run.score > other.score || (run.score === other.score && run.time < other.time);

/** The best run with this car, weather and time of day, or null. */
function get(settings, scenario, pick) {
  const run = ownValue(ownValue(settings.bests, scenarioKey(scenario)), pickKey(pick));
  return isRun(run) ? run : null;
}

/** The best run of all in this scenario, with the pick it was driven with, or null. */
function top(settings, scenario) {
  const runs = ownValue(settings.bests, scenarioKey(scenario));
  let best = null;
  for (const [key, run] of Object.entries(isObject(runs) ? runs : {})) {
    if (isRun(run) && beats(run, best)) {
      const [car, weather, time] = key.split(' ');
      best = { score: run.score, time: run.time, pick: { car, weather, time } };
    }
  }

  return best;
}

/**
 * Notes a finished run. Says what it beat: "fresh" means a new best with this pick, "before" was
 * the best with it until now, "overall" means the best with any pick.
 */
function add(settings, scenario, pick, run) {
  const before = get(settings, scenario, pick);
  const topBefore = top(settings, scenario);
  const fresh = isRun(run) && beats(run, before);
  if (fresh) {
    if (!isObject(settings.bests)) {
      settings.bests = {};
    }

    const key = scenarioKey(scenario);
    if (!isObject(ownValue(settings.bests, key))) {
      settings.bests[key] = {};
    }

    const time = Math.round(run.time * 10) / 10;
    settings.bests[key][pickKey(pick)] = { score: run.score, time };
  }

  return { fresh, before, overall: fresh && beats(run, topBefore) };
}

const runText = (run) => `${run.score} in ${run.time.toFixed(1)} s`;

export { get, top, add, runText };
