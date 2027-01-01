// The church door, open by day: both leaves are folded back, and behind them is a small lobby of
// wood with a leather curtain, which keeps the draught out and the light of the candles in. People
// go through the curtain, see js/people/town-rounds.js.

import { made, paint, shaded } from '../colors.js';

const LEATHER = made('cloth', '#a8483a');
const PANELS = made('wood', '#5a3f2a');
const FLOOR = paint('#5f574a');
const CANDLE = paint('#d9a860');
const WALL = -0.55; // the inner side of the front
const BACK = -1.45; // where the curtain hangs
const FOLDS = 9;
const SIDES = [-1, 1];

/** "across" is the doorway, "up" from its step to its lintel. */
function addOpenDoor(house, [left, right], [foot, top], wood) {
  const deep = [BACK, WALL + 0.06];
  house.box('trim', [left - 0.1, right + 0.1], [foot - 0.1, foot], [BACK, 0], FLOOR, 'ft');
  house.box('trim', [left - 0.1, right + 0.1], [top, top + 0.1], deep, shaded(PANELS, 0.5), 'd');
  for (const side of SIDES) {
    const wall = side < 0 ? left : right;
    // the leaf, which hides the side of the lobby
    const leaf = [wall - side * 0.06, wall].sort((a, b) => a - b);
    house.box('trim', leaf, [foot + 0.02, top], deep, shaded(wood, 0.75));
    for (let i = 0; i < 4; i++) {
      const panel = [wall - side * 0.085, wall - side * 0.06].sort((a, b) => a - b);
      const up = foot + 0.2 + i * 0.77;
      house.box('trim', panel, [up, up + 0.6], [BACK + 0.15, WALL - 0.1], shaded(wood, 0.95));
    }
  }

  addCurtain(house, [left, right], [foot, top]);
}

function addCurtain(house, [left, right], [foot, top]) {
  const head = top - 0.75;
  house.box('trim', [left, right], [head, top], [BACK - 0.05, BACK + 0.02], PANELS, 'fd');
  const width = (right - left) / FOLDS;
  for (let i = 0; i < FOLDS; i++) {
    const fold = [left + i * width, left + (i + 1) * width];
    const out = BACK + (i % 2 ? 0.02 : -0.02);
    const light = i % 2 ? 1 : 0.72;
    house.box('trim', fold, [foot - 0.02, head], [out - 0.06, out], shaded(LEATHER, light), 'flr');
  }

  // the light of the candles over the curtain
  const middle = (left + right) / 2;
  for (const side of SIDES) {
    const pane = [middle + side * 0.45 - 0.3, middle + side * 0.45 + 0.3];
    house.face('glow', pane, [head + 0.16, top - 0.16], BACK + 0.03, CANDLE);
  }
}

export { addOpenDoor };
