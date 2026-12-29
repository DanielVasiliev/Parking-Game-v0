// The fire station on the market square: two red gates, one of them open with the engine behind it,
// and a tower on the roof where the wet hoses hang to dry.

import { BLACK, LAMPLIGHT, LAMP_OFF, made, paint, shaded } from '../colors.js';
import { addFireEngine } from './fire-engine.js';
import { PLAIN, lettering } from './public-front.js';

const GATE_HEIGHT = 3.3; // metres
const GATES = [
  [3.98, 6.2],
  [6.5, 8.72],
]; // along the wall
const ROOM_DEPTH = 7.2;
const RED = made('wood', '#9c2a20');
const WALL = made('stone', '#b8b09c');
const TILES = made('stone', '#8b3a2e');
const IRON = made('metal', '#2b2a27');
const TOWER = { across: [0.7, 3.2], out: [-6.2, -3.7], height: 6.2 };

function buildFireStation(front) {
  const { door, house } = front;
  const { groundFloor, left, right, top } = house;
  const street = house.streetAt(door.c);
  front.addWindow(3.05, 0.86, [1.5, 2.85], { hasBars: true });
  const [open, shut] = GATES.map((across) => addGateway(front, across));
  addRoom(front, open);
  addFireEngine(front, (open.left + open.right) / 2, open.floor);
  addShutGate(front, shut);
  front.addUpperRows([1.45, 4.62, 7.78], 1.5, 1.7);
  front.addPortal(street + 3.05);
  front.addBase(0.95);
  const band = [groundFloor - 0.75, groundFloor + 0.05];
  front.addBand(band);
  front.addQuoins([band[1] + 0.15, top - 0.35]);
  const look = { font: PLAIN, gap: 0.24, ink: '#8e2419', shade: '#8d8063' };
  const middle = [(left + right) / 2, (band[0] + band[1]) / 2, 0.056];
  front.hangPicture(middle, [6.9, 0.66], lettering(['VIGILI DEL FUOCO'], look));
  addAlarmBell(front, 6.35, 3.3);
  addKeepClear(front, 6.35);
  front.addLantern(0.42, 3.4);
  addHoseTower(front);
}

function addGateway(front, [left, right]) {
  const { house } = front;
  const middle = (left + right) / 2;
  const floor =
    Math.max(house.streetAt(left), house.streetAt(right), house.streetAt(middle)) + 0.02;
  const opening = { left, right, bottom: floor - 0.35, top: floor + GATE_HEIGHT };
  house.addOpening(opening);
  front.front.lineOpening(opening, 0.26, 'trim', shaded(front.stone, 0.8));
  const wide = 0.15;
  front.box([left - wide, left], [opening.bottom, opening.top], [0, 0.07], front.stone);
  front.box([right, right + wide], [opening.bottom, opening.top], [0, 0.07], front.stone);
  const beam = [opening.top, opening.top + 0.24];
  front.box([left - wide, right + wide], beam, [0, 0.09], front.stone);
  front.box([left, right], [floor - 0.4, floor], [-0.3, 0.06], shaded(front.stone, 0.7), 'tf');
  return { ...opening, floor };
}

/** What one sees behind the open gate: white tiles below, whitewash above, and a lamp. */
function addRoom({ front, house }, { floor, left, right, top }) {
  const back = -ROOM_DEPTH;
  const { isDark, lights } = house.town;
  const from = left - 0.25;
  const to = right + 0.25;
  const face = (places, normal, color) => front.sheet('trim', places, normal, color);
  const level = (up) => [
    [from, up, -0.02],
    [to, up, -0.02],
    [to, up, back],
    [from, up, back],
  ];
  face(level(floor), [0, 1, 0], shaded(WALL, 0.5));
  face(level(top + 0.1).reverse(), [0, -1, 0], shaded(WALL, 0.55));
  for (const [low, high, color] of [
    [floor, floor + 1.4, TILES],
    [floor + 1.4, top + 0.1, WALL],
  ]) {
    front.box('trim', [from, to], [low, high], [back - 0.1, back], shaded(color, 0.7), 'f');
    const side = (along) => [
      [along, low, -0.02],
      [along, low, back],
      [along, high, back],
      [along, high, -0.02],
    ];
    face(side(from), [1, 0, 0], shaded(color, 0.8));
    face(
      side(to).map((_, i, places) => places[[1, 0, 3, 2][i]]),
      [-1, 0, 0],
      shaded(color, 0.8),
    );
  }

  // the leaves of the gate, folded back against the walls inside
  for (const along of [left - 0.06, right + 0.06]) {
    const leaf = [along - 0.05, along + 0.05];
    front.box('trim', leaf, [floor + 0.03, top - 0.05], [-1.25, -0.05], RED, 'lrf');
  }

  const middle = (left + right) / 2;
  const lamp = paint(isDark ? LAMPLIGHT : LAMP_OFF);
  front.box('glow', [middle - 0.45, middle + 0.45], [top - 0.02, top + 0.04], [-1.6, -1.45], lamp);
  lights.push({
    p: front.at(middle, top - 0.3, 0.5),
    wall: front.at(middle, 2, -1),
    n: front.dir(0, 0, 1),
  });
}

/** Four leaves with small windows at the top. */
function addShutGate(front, { floor, left, right, top }) {
  const width = (right - left) / 4;
  front.box([left, right], [floor - 0.3, top], [-0.24, -0.2], shaded(RED, 0.35), 'f');
  for (let i = 0; i < 4; i++) {
    const across = [left + width * i + 0.015, left + width * (i + 1) - 0.015];
    front.box(across, [floor + 0.03, top - 0.02], [-0.2, -0.14], RED);
    const inside = [across[0] + 0.09, across[1] - 0.09];
    for (const [low, high] of [
      [0.16, 1.05],
      [1.2, 2.15],
    ]) {
      const panel = [floor + low, floor + high];
      front.box(inside, panel, [-0.14, -0.138], shaded(RED, 0.5), 'f');
      const raised = [inside[0] + 0.03, inside[1] - 0.03];
      front.box(raised, [panel[0] + 0.03, panel[1] - 0.03], [-0.14, -0.12], shaded(RED, 1.1));
    }

    const pane = [floor + 2.32, floor + 3.05];
    front.box(inside, pane, [-0.14, -0.136], BLACK, 'f');
    front.front.glass(inside, pane, -0.13, front.house.town.isDark, 0.95, 0.3 + i * 0.1);
    const bar = [(pane[0] + pane[1]) / 2 - 0.015, (pane[0] + pane[1]) / 2 + 0.015];
    front.box(inside, bar, [-0.13, -0.11], RED);
    const post = (inside[0] + inside[1]) / 2;
    front.box([post - 0.012, post + 0.012], pane, [-0.13, -0.11], RED);
  }

  const middle = (left + right) / 2;
  front.box([middle - 0.09, middle - 0.05], [floor + 1.05, floor + 1.3], [-0.14, -0.06], IRON);
  front.box([middle + 0.05, middle + 0.09], [floor + 1.05, floor + 1.3], [-0.14, -0.06], IRON);
}

/** The bell that calls the men. */
function addAlarmBell(front, along, up) {
  const brass = made('metal', '#c09a4c');
  front.box([along - 0.04, along + 0.04], [up - 0.16, up + 0.16], [0.07, 0.12], IRON);
  front.dome([along, up, 0.12], 0.13, brass);
}

/** A small enamel plate between the gates: a drive for vehicles. */
function addKeepClear(front, along) {
  const look = { back: '#eceade', edge: '#24427a', font: PLAIN, ink: '#24427a' };
  const plate = lettering(['PASSO', 'CARRABILE'], look);
  front.hangPicture([along, 1.95, 0.085], [0.27, 0.19], plate);
}

// ---------- the tower

function addHoseTower({ front, house, stone }) {
  const { plaster, top } = house;
  const { across, height, out } = TOWER;
  const foot = top - 0.4;
  const head = top + height;
  const walls = 'lrf';
  addTowerBox(front, 'wall', across, [foot, head], out, plaster);
  const wider = (more) => [across[0] - more, across[1] + more];
  const deeper = (more) => [out[0] - more, out[1] + more];
  const ring = (more, up, color) =>
    addTowerBox(front, 'trim', wider(more), up, deeper(more), color);
  ring(0.07, [head - 1.95, head - 1.8], stone);
  ring(0.1, [head - 0.14, head], stone);
  ring(0.24, [head, head + 0.14], shaded(stone, 1.04));

  // tall openings with slats on every side, for the wind
  const slats = made('louver', '#5d5b4c');
  const middle = (across[0] + across[1]) / 2;
  const depth = (out[0] + out[1]) / 2;
  const up = [head - 1.65, head - 0.35];
  for (const shift of [-0.62, 0, 0.62]) {
    const opening = [middle + shift - 0.21, middle + shift + 0.21];
    front.box('trim', opening, up, [out[1], out[1] + 0.015], slats, 'f');
    const beside = [depth + shift - 0.21, depth + shift + 0.21];
    front.box('trim', wider(0.015), up, beside, slats, walls);
  }

  // a low pyramid of tiles
  const tip = [middle, head + 1.05, depth];
  const [low, high] = wider(0.3);
  const [back, near] = deeper(0.3);
  const tiles = paint('#c9beb0');
  const edge = head + 0.14;
  for (const [a, b, normal] of [
    [
      [low, edge, near],
      [high, edge, near],
      [0, 0.8, 0.6],
    ],
    [
      [high, edge, back],
      [low, edge, back],
      [0, 0.8, -0.6],
    ],
    [
      [high, edge, near],
      [high, edge, back],
      [0.6, 0.8, 0],
    ],
    [
      [low, edge, back],
      [low, edge, near],
      [-0.6, 0.8, 0],
    ],
  ]) {
    front.sheet('roof', [a, b, tip, tip], normal, tiles, [0, 0, 0.85, 0.5]);
  }

  front.tube(tip, [middle, head + 2.3, depth], 0.02, IRON, 5);
}

/** A box that can be seen from all sides. The houses' own boxes have no back. */
function addTowerBox(front, material, [left, right], up, [back, near], color) {
  front.box(material, [left, right], up, [back, near], color);
  const behind = [
    [right, up[0], back],
    [left, up[0], back],
    [left, up[1], back],
    [right, up[1], back],
  ];
  front.sheet(material, behind, [0, 0, -1], color, front.plasterAt([left, right], up));
}

export { buildFireStation };
