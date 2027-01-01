// The two small signs beside the lanes of the gas station: where to drive in, and where out.

import { LANE_SIGNS } from '../../town/gas-station.js';
import { BLUE, IRON, sign, write } from './station-parts.js';

const HEIGHT = 1.75; // metres, of the middle of the board
const BOARD = [0.78, 0.26];
const WORDS = { in: 'ENTRATA', out: 'USCITA' };

function addLaneSigns({ isDark, shapes, signs }, groundAt) {
  const [width, height] = BOARD;
  for (const [lane, word] of Object.entries(WORDS)) {
    const place = LANE_SIGNS[lane];
    const [x, out] = place;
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
    shapes.box(x, foot + HEIGHT, out + 0.035, width + 0.02, height + 0.02, 0.02, IRON);
    signs.push(sign([x, foot + HEIGHT, out + 0.048], BOARD, draw, { glow: 0.12, isDark }));
  }
}

export { addLaneSigns };
