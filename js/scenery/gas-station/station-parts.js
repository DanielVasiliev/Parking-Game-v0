// What the parts of the gas station share: its colors, boxes with round corners, and painted signs.
// Places are [to the right, up, out to the street] from the middle of the kiosk's front, at the
// height of its floor.

import { PLAIN } from '../public-buildings/public-front.js';

const T = THREE;
const PIXELS = 256; // for each metre of a sign
const RED = '#97301f';
const CREAM = '#d3c7a6';
const YELLOW = '#c99a35';
const BLUE = '#38586a';
const CHROME = '#a9a79d';
const IRON = '#2b2a27';
const RUBBER = '#191817';

/** A box with round corners as seen from the street. Its middle is at 0, 0, 0. */
function roundedBox(width, height, depth, radius, edge = 0.015) {
  const right = width / 2 - radius;
  const up = height / 2 - radius;
  const outline = new T.Shape();
  [
    [right, up],
    [-right, up],
    [-right, -up],
    [right, -up],
  ].forEach(([x, y], quarter) => {
    const start = (quarter * Math.PI) / 2;
    outline.absarc(x, y, radius - edge, start, start + Math.PI / 2, false);
  });
  return new T.ExtrudeGeometry(outline, {
    depth: depth - edge * 2,
    bevelThickness: edge,
    bevelSize: edge,
    bevelSegments: 2,
    curveSegments: 6,
  }).translate(0, 0, edge - depth / 2);
}

/** A hose or a bar along soft bends through these places. */
const tube = (places, radius, sides = 7) =>
  new T.TubeGeometry(
    new T.CatmullRomCurve3(places.map((place) => new T.Vector3(...place))),
    places.length * 5,
    radius,
    sides,
  );

/**
 * A painted sign. "draw" gets the context, the width and the height in pixels. "glow" is how bright
 * it is after dark, "turn" how far it looks away from the street.
 */
function sign(place, [width, height], draw, { glow = 0, isDark, turn = 0 }) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * PIXELS);
  canvas.height = Math.round(height * PIXELS);
  draw(canvas.getContext('2d'), canvas.width, canvas.height);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  const mesh = new T.Mesh(
    new T.PlaneGeometry(width, height),
    new T.MeshStandardMaterial({
      map,
      roughness: 0.55,
      emissive: '#fff',
      emissiveMap: map,
      emissiveIntensity: isDark ? glow : 0,
      transparent: true,
      alphaTest: 0.1,
    }),
  );
  mesh.position.set(...place);
  mesh.rotation.y = turn;
  mesh.receiveShadow = true;
  return mesh;
}

/** One line of text with its middle at x, y, no wider than "widest". All in pixels. */
function write(context, text, [x, y], size, ink, widest = 4096) {
  context.font = `${PLAIN.weight} ${size}px ${PLAIN.family}`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillStyle = ink;
  context.fillText(text, x, y + size * 0.05, widest);
}

export { BLUE, CHROME, CREAM, IRON, RED, RUBBER, YELLOW, roundedBox, sign, tube, write };
