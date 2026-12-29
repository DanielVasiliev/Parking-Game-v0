// Colors that also say what a part is made of. The shader adds the close-up detail that belongs to
// the material, see js/picture/materials.js.

import { MATERIAL } from '../picture/materials.js';

const T = THREE;

/** A color without a material; it is guessed from the tone. */
const paint = (color) => new T.Color(color);

function made(material, color) {
  const result = new T.Color(color);
  result.what = MATERIAL[material];
  return result;
}

/** Without close-up detail, whatever the tone looks like. */
function plain(color) {
  const result = new T.Color(color);
  result.what = 0;
  return result;
}

/** The same stuff, darker (below 1) or lighter (above 1). */
function shaded(color, light) {
  const result = color.clone().multiplyScalar(light);
  result.what = color.what;
  return result;
}

/**
 * For the window shader: is a lamp on behind it, which curtain hangs there, and its own chance,
 * both from 0 to 1.
 */
function windowGlass(isLit, curtain, chance = 0.4) {
  const result = new T.Color(isLit ? 1 : 0, curtain, chance);
  result.what = MATERIAL.stone;
  return result;
}

const STONE = made('stone', '#c3b594');
const PALE_STONE = made('stone', '#cfc3a6');
const GREY_STONE = made('stone', '#a89c84');
const BLACK = paint('#0d0b0a');
const ROOF_TILES = paint('#ffffff'); // the picture has the color
const LAMPLIGHT = '#ffcf85';
const LAMP_OFF = '#d8cfb4';

export {
  BLACK,
  GREY_STONE,
  LAMPLIGHT,
  LAMP_OFF,
  PALE_STONE,
  ROOF_TILES,
  STONE,
  made,
  paint,
  plain,
  shaded,
  windowGlass,
};
