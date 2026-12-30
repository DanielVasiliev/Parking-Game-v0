// Draws what is painted on the roads (js/town/road-markings.js). The stones of the street show
// through, and the paint is worn most where the wheels of the traffic run. How each coat looks is
// in COLOR.paint in js/picture/shader-code.js.

import { clamp } from '../numbers.js';
import { photoMaterial } from '../picture/photo-material.js';
import { TEXTURE_SIZE, slopeNormal } from './paving.js';
import { Skin } from './skin.js';

const HEIGHT = 0.02; // metres above the ground
const COATS = { fresh: 0, worn: 1, flaked: 2, faded: 3, ghost: 4, grimy: 5 };
const YELLOW = 8; // added to the number of the coat
const FINEST = 0.25; // metres between two points of a strip
const WHEEL = 0.62; // metres from the middle of a car to its wheels
const TRACK = 0.42; // metres from the middle of a wheel's track to where it ends
const WORN_BY_TRAFFIC = 0.34;
const FAR_FROM_TRAFFIC = 5; // metres

/** The pieces of all traffic lines, [x1, z1, x2, z2]. */
function trafficPieces(lines) {
  return Object.values(lines).flatMap((line) =>
    line.slice(1).map(([x, z], i) => [line[i][0], line[i][1], x, z]),
  );
}

function distanceTo([x1, z1, x2, z2], x, z) {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const part = clamp(((x - x1) * dx + (z - z1) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  return Math.hypot(x - x1 - dx * part, z - z1 - dz * part);
}

/** How much of the paint the wheels of these lines have taken here, from 0 to 1. */
function wearAt(pieces, x, z) {
  if (!pieces.length) {
    return 0;
  }

  const nearest = pieces.reduce((least, piece) => Math.min(least, distanceTo(piece, x, z)), 9);
  return WORN_BY_TRAFFIC * clamp(1 - Math.abs(nearest - WHEEL) / TRACK, 0, 1);
}

/** Rows of points across and along a strip, with one row in the middle, from -half to half. */
function rowsOf(size) {
  const count = 2 * Math.max(1, Math.ceil(size / 2 / FINEST));
  return Array.from({ length: count + 1 }, (_, i) => (i / count - 0.5) * size);
}

function addStrip(skin, city, traffic, floor, strip) {
  const { coat, heading, isTip, isYellow, length, wear } = strip;
  const cos = Math.cos(heading);
  const sin = Math.sin(heading);
  const near = traffic.filter(
    (piece) => distanceTo(piece, strip.x, strip.z) < FAR_FROM_TRAFFIC + length / 2,
  );
  const normal = slopeNormal(city, strip.x, strip.z);
  const size = TEXTURE_SIZE[floor];
  const columns = rowsOf(strip.width);
  const rows = rowsOf(length);
  const first = skin.count;
  for (const forward of rows) {
    const width = strip.width * (isTip ? 0.5 - forward / length : 1);
    for (const column of columns) {
      const right = (column / strip.width) * width;
      const x = strip.x + right * cos + forward * sin;
      const z = strip.z + right * sin - forward * cos;
      skin.addPoint({
        place: [x, city.smooth(x, z) + HEIGHT, z],
        normal,
        color: [
          width / 2 - Math.abs(right),
          length / 2 - Math.abs(forward),
          wear + wearAt(near, x, z),
        ],
        shade: [1, 0],
        uv: [x / size, z / size],
        material: COATS[coat] + (isYellow ? YELLOW : 0),
      });
    }
  }

  for (let row = 0; row < rows.length - 1; row++) {
    for (let column = 0; column < columns.length - 1; column++) {
      const corner = first + row * columns.length + column;
      const next = corner + columns.length;
      skin.triangles.push(corner, corner + 1, next + 1, corner, next + 1, next);
    }
  }
}

/** One mesh for the paint on tar and one for that on cobbles, because the stones show through. */
function makeRoadPaint(city, conditions) {
  const traffic = trafficPieces(city.def.traffic.lines);
  const skins = { asphalt: new Skin(), cobble: new Skin() };
  for (const strip of city.def.markings) {
    const floor = city.isTarred(strip.x, strip.z) ? 'asphalt' : 'cobble';
    addStrip(skins[floor], city, traffic, floor, strip);
  }

  return Object.entries(skins)
    .filter(([, skin]) => skin.count)
    .map(([floor, skin]) => {
      const mesh = skin.mesh(
        photoMaterial(floor, 'paint', conditions, {
          options: {
            roughness: 0.82,
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide,
            polygonOffset: true,
            polygonOffsetFactor: -2,
            polygonOffsetUnits: -2,
          },
          relief: floor === 'cobble' ? 0.9 : 0.8,
          flags: { floor: true },
        }),
      );
      mesh.castShadow = false;
      return mesh;
    });
}

export { COATS, makeRoadPaint };
