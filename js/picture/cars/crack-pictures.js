// Pictures of cracked glass, one for each level: a small star, a web, and glass that is cracked all
// over. They are drawn once and shared by all cars.

import { dice } from '../../numbers.js';

const T = THREE;
const PIXELS = 1024;
const WIDTHS = [0, 0.5, 1.5, 1.9]; // metres that the picture of a level covers
// How many cracks run outwards, how far (1 is the edge of the picture), and how many run across.
const LEVELS = [
  null,
  { rays: 9, reach: 0.75, rings: 3 },
  { rays: 17, reach: 0.8, rings: 9 },
  { rays: 34, reach: 1, rings: 26 },
];
const pictures = [];

/** For each crack that runs outwards its points [x, y], from the middle to its end. */
function drawRays({ rays, reach }, random) {
  return Array.from({ length: rays }, (_, i) => {
    let angle = ((i + random() * 0.7) / rays) * Math.PI * 2;
    const length = reach * (0.45 + 0.55 * random()) * (PIXELS / 2);
    const points = [[PIXELS / 2, PIXELS / 2]];
    for (let out = 0; out < length;) {
      const step = 14 + random() * 34;
      const [x, y] = points.at(-1);
      points.push([x + Math.cos(angle) * step, y + Math.sin(angle) * step]);
      angle += (random() - 0.5) * 0.3;
      out += step;
    }

    return points;
  });
}

const line = (context, points) => {
  context.beginPath();
  points.forEach(([x, y]) => context.lineTo(x, y));
  context.stroke();
};

/** A bright edge with a dark one beside it, as light catches in a crack. */
function crack(context, points, width) {
  context.lineWidth = width;
  context.strokeStyle = 'rgba(30,36,36,.4)';
  line(
    context,
    points.map(([x, y]) => [x + width * 0.8, y + width * 0.8]),
  );
  context.strokeStyle = 'rgba(240,246,242,.92)';
  line(context, points);
}

function drawCracks(level) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = PIXELS;
  const context = canvas.getContext('2d');
  const random = dice(41 + level);
  const { rings } = LEVELS[level];
  const rays = drawRays(LEVELS[level], random);
  const middle = PIXELS / 2;
  const mist = context.createRadialGradient(middle, middle, 0, middle, middle, 60 + level * 45);
  mist.addColorStop(0, 'rgba(235,242,238,.75)');
  mist.addColorStop(0.25, 'rgba(235,242,238,.3)');
  mist.addColorStop(1, 'rgba(235,242,238,0)');
  context.fillStyle = mist;
  context.fillRect(0, 0, PIXELS, PIXELS);
  for (const ray of rays) {
    crack(context, ray, level === 1 ? 4 : 1.7);
  }

  // Across, from one crack to the next, closer together in the middle.
  for (let ring = 1; ring <= rings; ring++) {
    const out = (ring / rings) ** 1.5;
    rays.forEach((ray, i) => {
      const next = rays[(i + 1) % rays.length];
      const place = Math.round(out * 20 + random() * 1.5);
      if (random() < 0.2 || place >= ray.length || place >= next.length) {
        return;
      }

      const [[x0, y0], [x1, y1]] = [ray[place], next[place]];
      const bend = [(x0 + x1) / 2 + (random() - 0.5) * 12, (y0 + y1) / 2 + (random() - 0.5) * 12];
      crack(context, [ray[place], bend, next[place]], level === 1 ? 2.4 : 1.2);
    });
  }

  return canvas;
}

/** { map, width }: the picture of a level, 1 to 3, and how many metres it covers. */
function crackPicture(level) {
  if (!pictures[level]) {
    const map = new T.CanvasTexture(drawCracks(level));
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    pictures[level] = { map, width: WIDTHS[level] };
  }

  return pictures[level];
}

export { crackPicture };
