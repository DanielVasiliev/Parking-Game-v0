// The two small signs beside the lanes of the gas station: where to drive in, and where out.

import { LANE_SIGNS } from '../../town/gas-station.js';
import { placeAt } from '../../picture/shapes.js';
import { BLUE, IRON, sign, write } from './station-parts.js';

const T = THREE;
const HEIGHT = 1.75; // metres, of the middle of the board
const BOARD = [0.78, 0.26];
const WORDS = { in: 'ENTRATA', out: 'USCITA' };

function addLaneSigns({ isDark, shapes, signs }, groundAt) {
  const [width, height] = BOARD;
  for (const [lane, word] of Object.entries(WORDS)) {
    const { place, turn } = LANE_SIGNS[lane];
    const [x, out] = place;
    const inFront = (by) => [x + Math.sin(turn) * by, foot + HEIGHT, out + Math.cos(turn) * by];
    const foot = groundAt(place);
    const draw = (context, wide, tall) => {
      context.fillStyle = BLUE;
      context.fillRect(0, 0, wide, tall);
      context.strokeStyle = '#eee8d6';
      context.lineWidth = tall * 0.05;
      context.strokeRect(tall * 0.07, tall * 0.07, wide - tall * 0.14, tall * 0.86);
      write(context, word, [wide / 2, tall / 2], tall * 0.56, '#eee8d6', wide * 0.84);
    };

    shapes.madeOf('metal').disc(x, foot + 0.95, out, 0.026, 1.95, IRON, 'y', 10);
    const board = new T.BoxGeometry(width + 0.02, height + 0.02, 0.02);
    shapes.add(board, IRON, placeAt(...inFront(0.035), 0, turn));
    signs.push(sign(inFront(0.048), BOARD, draw, { glow: 0.12, isDark, turn }));
  }
}

export { addLaneSigns };
