// Draws the places where a kerb has broken away. Their shape comes from js/town/broken-kerbs.js,
// which also explains "s" and "d".

import { clamp } from '../numbers.js';
import { EARTH_HEIGHT, STONE_WIDTH } from '../town/broken-kerbs.js';

const AXES = [0, 1, 2];
const CORNERS = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
];

// Adds a flat face that looks away from the point "behind".
function addFace(skin, [a, b, c, d], behind, colour) {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
  const cross = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const length = Math.hypot(...cross) || 1;
  const normal = cross.map((value) => value / length);
  const away = AXES.map((i) => (a[i] + b[i] + c[i] + d[i]) / 4 - behind[i]);
  if (normal[0] * away[0] + normal[1] * away[1] + normal[2] * away[2] < 0) {
    const turned = normal.map((value) => -value);
    skin.quad(d, c, b, a, turned, colour);
  } else {
    skin.quad(a, b, c, d, normal, colour);
  }
}

// Adds a rough block without its underside. "corner" gives the place of a corner for i, y and j,
// each -1 or 1.
function addBlock(skin, corner, topColour, sideColour) {
  const points = [-1, 1].flatMap((y) => CORNERS.map(([i, j]) => corner(i, y, j)));
  const middle = AXES.map((i) => points.reduce((sum, point) => sum + point[i], 0) / 8);
  addFace(skin, points.slice(4), middle, topColour);
  for (let i = 0; i < 4; i++) {
    const next = (i + 1) % 4;
    const side = [points[i], points[next], points[next + 4], points[i + 4]];
    addFace(skin, side, middle, sideColour);
  }
}

// What is left of the slabs, from the torn edge to the wall, and the broken face below it.
function drawSlabs(place, { slab, kerb, lift, up, run, white, height }, colours) {
  const rim = height - 0.055; // below it one sees the earth
  const textureAt = (s, d) => [(run + s) / 2, (d - STONE_WIDTH) / 2];
  for (let i = 1; i < place.edge.length; i++) {
    const [s0, d0] = place.edge[i - 1];
    const [s1, d1] = place.edge[i];
    const outline = [
      [s0, d0],
      [s1, d1],
      [s1, place.widthAt(s1)],
      [s0, place.widthAt(s0)],
    ];
    const flat = outline.map(([s, d]) => place.spotAt(s, d));
    const [a, b, , d] = flat;
    const points = flat.map((point) => lift(point, height));
    const texture = outline.map((point) => textureAt(...point));
    if ((b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]) > 0) {
      points.reverse();
      texture.reverse();
    }

    slab.fan(points, up(...a), white, texture);
    const back = place.spotAt((s0 + s1) / 2, Math.max(d0, d1) + 0.5);
    const behind = [back[0], lift(back, 0)[1], back[1]];
    const band = (low, high, colour) =>
      addFace(kerb, [lift(a, low), lift(b, low), lift(b, high), lift(a, high)], behind, colour);
    band(rim, height, colours.pale);
    band(-0.02, rim, colours.earth);
  }
}

// The ends of the stones on both sides that still stand.
function drawKerbEnds(place, { kerb, lift, height }, colours) {
  const at = (s, d, h) => lift(place.spotAt(s, d), h);
  for (const s of [0, place.length]) {
    const inTheStone = lift(place.spotAt(s ? s + 0.3 : -0.3, 0.08), 0.05);
    const end = [
      at(s, 0, -0.06),
      at(s, STONE_WIDTH, -0.06),
      at(s, STONE_WIDTH, height),
      at(s, 0, height),
    ];
    addFace(kerb, end, inTheStone, colours.pale);
  }
}

function drawKerbStones(place, { kerb, lift, height }, colours) {
  for (const stone of place.stones) {
    const middle = (stone.start + stone.end) / 2;
    const half = (stone.end - stone.start) / 2;
    const cos = Math.cos(stone.roll); // it leans over its lower outer edge
    const sin = Math.sin(stone.roll);
    const corner = (i, y, j) => {
      const wear = y > 0 ? 0.008 : 0;
      const d = j > 0 ? STONE_WIDTH - wear : wear;
      const h = y > 0 ? height + 0.06 : 0;
      const spot = place.spotAt(
        middle + i * (half - wear),
        d * cos - h * sin - stone.out + i * half * stone.turn,
      );
      return lift(spot, d * sin + h * cos - 0.06 - stone.down);
    };

    addBlock(kerb, corner, stone.tone < 0.5 ? colours.grey : colours.dark, colours.dark);
  }
}

function drawRubble(place, { kerb, lift }, colours) {
  for (const [i, piece] of place.rubble.entries()) {
    const cos = Math.cos(piece.turn);
    const sin = Math.sin(piece.turn);
    const base = piece.d > 0 ? EARTH_HEIGHT - 0.006 : -0.004;
    // from -.5 to .5, always the same for the same corner of the same piece
    const odd = (corner, number) => {
      const value = Math.sin((i * 7.3 + corner * 3.1 + number * 12.7 + place.x) * 91.7) * 43758.5;
      return value - Math.floor(value) - 0.5;
    };

    const cornerOf = (x, y, z) => {
      const corner = x * 2 + z * 3 + y * 5;
      const isTop = y > 0;
      const along = piece.l * (x * (isTop ? 0.82 : 1) + odd(corner, 1) * 0.4);
      const across = piece.w * (z * (isTop ? 0.8 : 1) + odd(corner, 2) * 0.4);
      const spot = [piece.x + along * cos + across * sin, piece.z - along * sin + across * cos];
      const thickness = (y + 1) * piece.h * (1 + odd(corner, 3) * 0.35);
      return lift(spot, base + thickness + along * Math.sin(piece.tilt) * (isTop ? 1 : 0.6));
    };

    const stoneColour = i % 3 ? colours.grey : colours.dark;
    addBlock(kerb, cornerOf, piece.isSlab ? colours.pale : stoneColour, colours.dark);
  }
}

function drawCracks(place, { kerb, lift, height }, colours) {
  const at = (s, d, h) => lift(place.spotAt(s, d), h);
  for (const line of place.cracks) {
    const halfWidth = (i) => 0.0075 * (1 - i / line.length);
    for (let i = 1; i < line.length; i++) {
      const [s0, d0] = line[i - 1];
      const [s1, d1] = line[i];
      const length = Math.hypot(s1 - s0, d1 - d0);
      const side = [(d1 - d0) / length, -(s1 - s0) / length];
      const [w0, w1] = [halfWidth(i - 1), halfWidth(i)];
      const corners = [
        [s0 - side[0] * w0, d0 - side[1] * w0],
        [s1 - side[0] * w1, d1 - side[1] * w1],
        [s1 + side[0] * w1, d1 + side[1] * w1],
        [s0 + side[0] * w0, d0 + side[1] * w0],
      ].map(([s, d]) => at(s, d, height + 0.004));
      addFace(kerb, corners, at(s0, d0, 0), colours.crack);
    }
  }
}

/**
 * Draws one broken place into the skins "slab" and "kerb". lift(point, h) gives a point h above
 * the street, up(x, z) the way up from it, colour(hex) a stone colour. "run" is how far along the
 * sidewalk the place starts, for the texture of the slabs.
 */
function drawBrokenKerb(place, tools) {
  const { colour } = tools;
  const colours = {
    pale: colour('#b9ae9a'),
    grey: colour('#a69e8f'),
    dark: colour('#8b8375'),
    earth: colour('#5f5344'),
    crack: colour('#3b352d'),
  };
  drawSlabs(place, tools, colours);
  drawKerbEnds(place, tools, colours);
  drawKerbStones(place, tools, colours);
  drawRubble(place, tools, colours);
  drawCracks(place, tools, colours);
}

/**
 * The earth in the hole and what has spilled into the street, as flat pieces: { corners, height,
 * tone }. Each corner is [x, z, how thin the gravel lies there].
 */
function spilledEarth(place) {
  const pieces = [];
  const add = (corners, height, tone) => {
    const [a, b, , d] = corners;
    const facesUp = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]) < 0;
    pieces.push({ corners: facesUp ? corners : corners.reverse(), height, tone });
  };

  const corner = (s, d, thin = 0) => [...place.spotAt(s, d), thin];
  const spillEdge = (s) =>
    -(0.1 + 0.3 * Math.sin(Math.PI * clamp(s / place.length, 0, 1)) ** 0.7) *
    (0.75 + 0.5 * Math.abs(Math.sin(s * 7 + place.x)));
  for (let i = 1; i < place.edge.length; i++) {
    const [s0, d0] = place.edge[i - 1];
    const [s1, d1] = place.edge[i];
    const hole = [corner(s0, -0.01), corner(s1, -0.01), corner(s1, d1), corner(s0, d0)];
    add(hole, EARTH_HEIGHT, 0.5);
    const spill = [
      corner(s0, spillEdge(s0), 1),
      corner(s1, spillEdge(s1), 1),
      corner(s1, 0, 0.35),
      corner(s0, 0, 0.35),
    ];
    add(spill, 0.016, 0.8);
  }

  return pieces;
}

export { drawBrokenKerb, spilledEarth };
