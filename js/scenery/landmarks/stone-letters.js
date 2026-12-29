// The names on the fronts: cut into the stone, or in letters of bronze that stand a little off it.

const FONT = 'Georgia, "Noto Serif", "Times New Roman", serif';
const CUT = [
  [1.5, 1.5, '#e6dcc2'],
  [0, 0, '#5b4d38'],
];
const BRONZE = [
  [3, 4, '#8f8468'],
  [0, 0, '#4a3a22'],
  [-1, -1, '#7a6238'],
];

const sum = (list) => list.reduce((a, b) => a + b, 0);

/** "back" is the color of the stone. */
function drawName(text, width, height, { back, isBronze }) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = Math.round((1024 * height) / width);
  const context = canvas.getContext('2d');
  const size = canvas.height * 0.74;
  const middle = canvas.height * 0.55;
  context.fillStyle = back;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.font = `600 ${size}px ${FONT}`;
  context.textAlign = 'left';
  context.textBaseline = 'middle';
  const letters = [...text];
  const widths = letters.map((letter) => context.measureText(letter).width);
  const space = canvas.width * 0.94;
  const gap = Math.min(size * 0.3, (space - sum(widths)) / (text.length - 1));
  const whole = sum(widths) + gap * (text.length - 1);
  const squeeze = Math.min(1, space / whole);
  let x = (canvas.width - whole * squeeze) / 2;
  letters.forEach((letter, i) => {
    for (const [right, down, color] of isBronze ? BRONZE : CUT) {
      context.save();
      context.translate(x + right, middle + down);
      context.scale(squeeze, 1);
      context.fillStyle = color;
      context.fillText(letter, 0, 0);
      context.restore();
    }

    x += (widths[i] + gap) * squeeze;
  });
  return canvas;
}

/** Puts a name on the building with its middle at "place". */
function addName(house, text, [width, height], place, look) {
  const canvas = drawName(text, width, height, look);
  const emissiveIntensity = house.isDark ? 0.07 : 0;
  const material = { roughness: 0.85, emissiveIntensity };
  house.hangPicture(canvas, [width, height], place, material).receiveShadow = true;
}

export { addName };
