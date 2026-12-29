// What the parts that the game colours itself are made of. The number goes with every point of a
// shape, and the shader adds the close-up detail that belongs to it. 0 is plain.
export const MATERIAL = {
  boards: 1, // painted
  wood: 2,
  stone: 3,
  metal: 4, // painted
  cloth: 5,
  bark: 6,
  louver: 7, // the slats of a shutter
  ribs: 8, // a ribbed metal gate
  paper: 9, // a poster
};

const hsl = {};

/** A guess from the colour alone, for the many small parts that nobody labelled. */
export function guessMaterial(colour) {
  const { h: hue, l: lightness, s: saturation } = colour.getHSL(hsl);
  const isBrown = hue > 0.02 && hue < 0.15 && saturation > 0.16;
  if (isBrown && lightness < 0.42) {
    return MATERIAL.wood;
  }

  return saturation < 0.13 && lightness < 0.4 ? MATERIAL.metal : 0;
}
