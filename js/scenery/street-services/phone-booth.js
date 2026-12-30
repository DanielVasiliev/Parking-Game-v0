// A phone booth of metal and glass, with a telephone for tokens on its back wall. The front, with
// the door, is z.

import { placeAt } from '../../picture/shapes.js';
import { SIZES } from '../../town/street-services.js';
import { sign, tube, write } from '../gas-station/station-parts.js';

const HALF = SIZES.booth.halfWidth;
const FLOOR = 0.07; // metres above the ground
const SILL = 0.42; // the glass begins here
const HEAD = 2.05; // and ends here
const TOP = 2.32;
const POST = 0.05;
const DEEP = 0.4; // how far the foot goes into the ground, for slopes
const FRAME = '#a5a69f';
const PANEL = '#8e3022';
const YELLOW = '#d0a02c';
const STONE = '#8f897b';
const BLACK = '#1b1a19';
const GREY = '#6d716e';
const PAPER = '#d8cfae';
const EDGE = HALF - POST / 2;

function buildFrame(shapes) {
  shapes.madeOf('stone');
  const foot = FLOOR + DEEP;
  shapes.box(0, FLOOR - foot / 2, 0, HALF * 2 + 0.04, foot, HALF * 2 + 0.04, STONE);
  shapes.madeOf('metal');
  for (const x of [-EDGE, EDGE]) {
    for (const z of [-EDGE, EDGE]) {
      shapes.box(x, (FLOOR + HEAD) / 2, z, POST, HEAD - FLOOR, POST, FRAME);
    }
  }

  for (const [turn, bars] of [
    [Math.PI / 2, [SILL, 1.2]],
    [-Math.PI / 2, [SILL, 1.2]],
    [0, [FLOOR + 0.1, 1.2]],
  ]) {
    const [outX, outZ] = [Math.sin(turn) * EDGE, Math.cos(turn) * EDGE];
    for (const up of bars) {
      shapes.box(outX, up, outZ, EDGE * 2, 0.04, 0.035, FRAME, turn);
    }
  }

  // painted panels at the sides below the glass, and all the way up at the back
  shapes.madeOf('none');
  for (const side of [-1, 1]) {
    shapes.box(side * EDGE, (FLOOR + SILL) / 2, 0, 0.025, SILL - FLOOR, EDGE * 2, PANEL);
  }

  shapes.box(0, (FLOOR + HEAD) / 2, -EDGE, EDGE * 2, HEAD - FLOOR, 0.025, PANEL);
  // the door: its own thin frame, and a handle
  shapes.madeOf('metal');
  for (const x of [-EDGE + 0.055, EDGE - 0.055]) {
    shapes.box(x, (FLOOR + HEAD) / 2, EDGE + 0.012, 0.035, HEAD - FLOOR - 0.03, 0.03, FRAME);
  }

  shapes.box(EDGE - 0.055, 1.08, EDGE + 0.05, 0.022, 0.24, 0.022, BLACK);
  // the box with the writing, and the roof
  shapes.madeOf('none');
  shapes.box(0, (HEAD + TOP) / 2, 0, HALF * 2, TOP - HEAD, HALF * 2, YELLOW);
  shapes.madeOf('metal');
  shapes.box(0, HEAD, 0, HALF * 2 + 0.03, 0.03, HALF * 2 + 0.03, FRAME);
  shapes.box(0, TOP + 0.015, 0, HALF * 2 + 0.07, 0.035, HALF * 2 + 0.07, FRAME);
}

/** The telephone, the shelf with the directories and the floor: what the lamp shines on. */
function buildInside(shapes) {
  const back = -EDGE + 0.014;
  shapes.madeOf('none');
  shapes.box(0, FLOOR + 0.005, 0, EDGE * 2, 0.01, EDGE * 2, '#6b665c');
  shapes.box(0, (FLOOR + HEAD) / 2, back + 0.003, EDGE * 2 - 0.02, HEAD - FLOOR, 0.006, '#c4bda5');
  // the telephone: a grey case, a dial, the slot for tokens, and where they come back
  const [x, up, front] = [0.02, 1.42, back + 0.16];
  shapes.box(x, up, back + 0.08, 0.3, 0.44, 0.15, GREY);
  shapes.disc(x + 0.03, up - 0.05, front, 0.085, 0.018, BLACK);
  shapes.disc(x + 0.03, up - 0.05, front + 0.011, 0.035, 0.008, PAPER);
  for (let i = 0; i < 10; i++) {
    const angle = 0.9 + (i / 12) * Math.PI * 2;
    const [holeX, holeY] = [Math.cos(angle) * 0.062, Math.sin(angle) * 0.062];
    shapes.disc(x + 0.03 + holeX, up - 0.05 + holeY, front + 0.01, 0.012, 0.004, PAPER, 'z', 8);
  }

  shapes.box(x + 0.05, up + 0.16, front - 0.004, 0.12, 0.02, 0.012, BLACK);
  shapes.box(x + 0.03, up - 0.185, front - 0.004, 0.09, 0.05, 0.014, BLACK);
  // the receiver on its hook, and the cord
  shapes.box(x - 0.2, up + 0.04, back + 0.09, 0.035, 0.2, 0.035, BLACK);
  shapes.ball(x - 0.2, up + 0.13, back + 0.105, 0.034, BLACK, [1, 0.8, 1.2]);
  shapes.ball(x - 0.2, up - 0.05, back + 0.105, 0.034, BLACK, [1, 0.8, 1.2]);
  const cord = [
    [x - 0.2, up - 0.07, back + 0.1],
    [x - 0.21, up - 0.36, back + 0.12],
    [x - 0.12, up - 0.43, back + 0.12],
    [x - 0.06, up - 0.21, back + 0.1],
  ];
  shapes.add(tube(cord, 0.008, 5), BLACK);
  // directories on a shelf
  shapes.madeOf('metal').box(0.03, 0.93, back + 0.13, 0.6, 0.02, 0.24, GREY);
  shapes.madeOf('none');
  shapes.box(0.17, 0.965, back + 0.13, 0.21, 0.045, 0.2, PAPER, 0.08);
  shapes.box(0.16, 1.0, back + 0.13, 0.2, 0.03, 0.19, '#8a9aa0', -0.1);
}

/** Two sheets of glass at the sides and one in the door. */
function buildGlass(shapes) {
  const width = EDGE * 2 - POST;
  shapes.madeOf('none');
  for (const [turn, from] of [
    [Math.PI / 2, SILL],
    [-Math.PI / 2, SILL],
    [0, FLOOR + 0.12],
  ]) {
    const place = placeAt(Math.sin(turn) * EDGE, (from + HEAD) / 2, Math.cos(turn) * EDGE, 0, turn);
    shapes.add(new THREE.PlaneGeometry(width, HEAD - from), '#ffffff', place);
  }
}

function drawName(context, width, height) {
  context.fillStyle = YELLOW;
  context.fillRect(0, 0, width, height);
  write(context, 'TELEFONO', [width / 2, height * 0.5], height * 0.6, '#1f1c18', width * 0.86);
}

function drawTokens(context, width, height) {
  context.fillStyle = '#e6dfca';
  context.fillRect(0, 0, width, height);
  write(
    context,
    'TELEFONO PUBBLICO',
    [width / 2, height * 0.25],
    height * 0.2,
    '#8e3022',
    width * 0.9,
  );
  write(context, 'A GETTONI', [width / 2, height * 0.65], height * 0.34, '#1f1c18', width * 0.9);
}

/** The name on three sides under the roof, and a notice over the telephone. */
function boothSigns(isDark) {
  const up = (HEAD + TOP) / 2;
  const out = HALF + 0.003;
  const names = [0, Math.PI / 2, -Math.PI / 2].map((turn) =>
    sign([Math.sin(turn) * out, up, Math.cos(turn) * out], [HALF * 2 - 0.04, 0.2], drawName, {
      glow: 0.8,
      isDark,
      turn,
    }),
  );
  const notice = sign([0.02, 1.8, -EDGE + 0.024], [0.4, 0.15], drawTokens, { glow: 0.5, isDark });
  return [...names, notice];
}

/** The lamp under the ceiling. */
function boothLamp(isDark) {
  const lamp = new THREE.Mesh(
    new THREE.BoxGeometry(0.34, 0.03, 0.34),
    new THREE.MeshBasicMaterial({ color: isDark ? '#ffe6b4' : '#c9c5b6' }),
  );
  lamp.position.y = HEAD - 0.035;
  return lamp;
}

export { boothLamp, boothSigns, buildFrame, buildGlass, buildInside };
