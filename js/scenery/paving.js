// The streets: cobbles, tar, gravel, and the treads of the stairs. In pieces, so that streets out
// of sight are not drawn.

import { photoMaterial } from '../picture/photo-material.js';
import { placeAlong } from '../town/tram-line.js';
import { waves } from '../town/unevenness.js';
import { spilledEarth } from './broken-kerbs.js';
import { Skin } from './skin.js';
import { lineOfBed } from './tram/track-bed.js';

const T = THREE;
const PIECE = 40; // metres
const TEXTURE_SIZE = { cobble: 2.7, asphalt: 3.2, gravel: 1.6 }; // metres covered by one texture
const ABOVE_COBBLES = { asphalt: 0.012, gravel: 0.018 };
const ABOVE_TAR = 0.024;
const BETWEEN_RAILS = 0.7; // metres from the middle
const EARTH = [0.78, 0.66, 0.52];
const COBBLED = 1.1; // metres to either side of the middle of a tram track
const TREAD_JOINT = 0.2; // metres; how wide the stone edge of a step is
const SQUARE = [
  [0, 0],
  [1, 0],
  [1, 1],
  [0, 1],
];
const SQUARE_AROUND = [
  [-1, -1],
  [2, -1],
  [2, 2],
  [-1, 2],
];

function groundMaterials(conditions) {
  const flags = { floor: true };
  return {
    cobble: photoMaterial('cobble', 'ground', conditions, {
      options: { color: new T.Color(2.35, 2.32, 2.3), roughness: 0.78 },
      relief: 1.35,
      flags,
    }),
    asphalt: photoMaterial('asphalt', 'ground', conditions, {
      options: { color: new T.Color(0.62, 0.6, 0.57), roughness: 0.9 },
      relief: 1.2,
      flags,
    }),
    gravel: photoMaterial('gravel', 'ground', conditions, {
      options: { color: new T.Color(0.6, 0.55, 0.47), roughness: 1 },
      relief: 1.2,
      flags: { floor: true, loose: true },
    }),
  };
}

/** The way up from the slope at a place. */
function slopeNormal(city, x, z) {
  const REACH = 0.5;
  const slopeX = (city.smooth(x + REACH, z) - city.smooth(x - REACH, z)) / (2 * REACH);
  const slopeZ = (city.smooth(x, z + REACH) - city.smooth(x, z - REACH)) / (2 * REACH);
  const length = Math.hypot(slopeX, 1, slopeZ);
  return [-slopeX / length, 1 / length, -slopeZ / length];
}

const mix = (a, b, part) => [a[0] + (b[0] - a[0]) * part, a[1] + (b[1] - a[1]) * part];

class Paving {
  constructor(city) {
    this.city = city;
    this.pieces = new Map(); // each { kind, skin }
    this.stairEdges = []; // for the sidewalks, which have the same stone
  }

  skinFor(kind, x, z) {
    const id = kind + ' ' + Math.floor(x / PIECE) + ' ' + Math.floor(z / PIECE);
    if (!this.pieces.has(id)) {
      this.pieces.set(id, { kind, skin: new Skin() });
    }

    return this.pieces.get(id).skin;
  }

  /** Four corners [x, z, how thin the material lies there] that follow the slope. */
  addPatch(skin, corners, kind, height, light = [1, 1, 1]) {
    const { city } = this;
    const first = skin.count;
    const size = TEXTURE_SIZE[kind];
    for (const [x, z, thinness = 0] of corners) {
      skin.addPoint({
        place: [x, city.smooth(x, z) + height, z],
        normal: slopeNormal(city, x, z),
        color: light,
        shade: [1, thinness],
        uv: [x / size, z / size],
      });
    }

    skin.addQuadTriangles(first);
  }

  /** Square metre by square metre. Yields how far it has come, from 0 to 1. */
  *addStreets() {
    const [left, top, right, bottom] = this.city.def.bounds;
    for (let x = left; x < right; x++) {
      if (x % 12 === 0) {
        yield (x - left) / (right - left);
      }

      for (let z = top; z < bottom; z++) {
        if (this.isStreet(x, z)) {
          const kind = this.city.floorAt(x + 0.5, z + 0.5);
          const corners = [
            [x, z],
            [x, z + 1],
            [x + 1, z + 1],
            [x + 1, z],
          ];
          this.addPatch(this.skinFor(kind, x, z), corners, kind, 0);
        }
      }
    }
  }

  isStreet(x, z) {
    const { city } = this;
    const isInHouses = SQUARE_AROUND.every(([i, j]) => city.inside(x + i, z + j));
    if (isInHouses && !this.isNarrowAlley(x + 0.5, z + 0.5)) {
      return false;
    }

    // Steps and tar are laid by the functions below.
    return !this.isOnStairs(x, z) && !SQUARE.every(([i, j]) => city.isTarred(x + i, z + j));
  }

  /** Some alleys are too narrow to be found by the corners of a square. */
  isNarrowAlley(x, z) {
    const { gaps = [] } = this.city.def;
    return gaps.some((gap) => gap.some(([gapX, gapZ]) => Math.hypot(gapX - x, gapZ - z) < 1.6));
  }

  isOnStairs(x, z) {
    const { city } = this;
    if (!city.stairs.length) {
      return false;
    }

    return SQUARE.every(([i, j]) => {
      const spot = city.stairsAt(x + i, z + j);
      return spot
        ? spot.along > 2 && spot.along < spot.stairs.length - 2
        : city.inside(x + i, z + j);
    });
  }

  /** Tar lies on the old stones as a thin sheet with an edge of its own, whichever way it runs. */
  addTar() {
    const height = ABOVE_COBBLES.asphalt;
    for (const { poly } of this.city.tarPieces) {
      const [a, b, c, d] = poly;
      const columns = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]));
      const rows = Math.ceil(Math.hypot(d[0] - a[0], d[1] - a[1]));
      const pointAt = (column, row) =>
        mix(mix(a, b, column / columns), mix(d, c, column / columns), row / rows);
      for (let i = 0; i < columns; i++) {
        for (let k = 0; k < rows; k++) {
          const corners = [
            pointAt(i, k),
            pointAt(i, k + 1),
            pointAt(i + 1, k + 1),
            pointAt(i + 1, k),
          ];
          const skin = this.skinFor('asphalt', ...corners[0]);
          this.addPatch(skin, corners, 'asphalt', height);
        }
      }
    }
  }

  /** Oval patches of gravel that get thin towards the edge. */
  addGravel() {
    const SIDES = 26;
    for (const place of this.city.def.surfaces) {
      if (!place.r) {
        continue;
      }

      const rings = gravelRings(place, SIDES);
      const skin = this.skinFor('gravel', place.x, place.z);
      for (let k = 0; k < rings.length - 1; k++) {
        for (let i = 0; i < SIDES; i++) {
          const next = (i + 1) % SIDES;
          const corners = [rings[k][i], rings[k][next], rings[k + 1][next], rings[k + 1][i]];
          this.addPatch(skin, corners, 'gravel', ABOVE_COBBLES.gravel);
        }
      }
    }
  }

  /** Cobbled treads behind a worn stone edge. */
  addStairs() {
    for (const stairs of this.city.stairs) {
      const { bottom, length, rise, starts } = stairs;
      const steps = [2, ...starts, length - 2];
      for (let i = 0; i < steps.length - 1; i++) {
        const y = bottom + rise * i + 0.004;
        if (i) {
          this.addStairEdge(stairs, steps[i], y);
        }

        this.addTread(stairs, steps[i] + (i ? TREAD_JOINT : 0), steps[i + 1] + 0.02, y);
      }
    }
  }

  addStairEdge(stairs, start, y) {
    const half = halfWidthOf(stairs);
    this.stairEdges.push({
      corners: [
        [start, -half],
        [start, half],
        [start + TREAD_JOINT, half],
        [start + TREAD_JOINT, -half],
      ].map(([along, right]) => stairsPoint(stairs, along, right, 0)),
      y,
      low: y - stairs.rise,
      normal: [-stairs.u[0], 0, -stairs.u[1]],
    });
  }

  addTread(stairs, start, end, y) {
    const COLUMNS = 4;
    const half = halfWidthOf(stairs);
    const rows = Math.max(1, Math.round((end - start) / 1));
    for (let k = 0; k < rows; k++) {
      const from = start + ((end - start) * k) / rows;
      const to = start + ((end - start) * (k + 1)) / rows;
      const [x, , z] = stairsPoint(stairs, (from + to) / 2, 0, 0);
      const skin = this.skinFor('cobble', x, z);
      for (let j = 0; j < COLUMNS; j++) {
        const left = -half + (half / 2) * j;
        const right = left + half / 2;
        const first = skin.count;
        for (const [along, side] of [
          [from, left],
          [from, right],
          [to, right],
          [to, left],
        ]) {
          const place = stairsPoint(stairs, along, side, y);
          skin.addPoint({
            place,
            normal: [0, 1, 0],
            color: [1, 1, 1],
            shade: [1, 0],
            uv: [place[0] / TEXTURE_SIZE.cobble, place[2] / TEXTURE_SIZE.cobble],
          });
        }

        skin.addQuadTriangles(first);
      }
    }
  }

  /** Where the street is tarred: cobbles between the rails of a tram and beside them. */
  addTramTrack({ track }) {
    const PIECES = 3; // across
    const width = (2 * COBBLED) / PIECES;
    for (let s = 0; s < track.len; s++) {
      const isOnTar = [s, s + 1].some((place) => this.city.isTarred(...track.at(place)));
      if (!isOnTar || this.isOnTrackBed(...track.at(s + 0.5))) {
        continue;
      }

      const next = Math.min(s + 1, track.len);
      for (let i = 0; i < PIECES; i++) {
        const right = COBBLED - i * width;
        const corners = [
          placeAlong(track, s, right),
          placeAlong(track, s, right - width),
          placeAlong(track, next, right - width),
          placeAlong(track, next, right),
        ];
        this.addPatch(this.skinFor('cobble', ...corners[0]), corners, 'cobble', ABOVE_TAR);
      }
    }
  }

  isOnTrackBed(x, z) {
    const { trackBed } = this.city.def;
    if (!trackBed) {
      return false;
    }

    const { a, hz, x: middleX, z: middleZ } = trackBed.solid;
    const along = (x - middleX) * Math.sin(a) - (z - middleZ) * Math.cos(a);
    return Math.abs(along) < hz && Math.hypot(x - middleX, z - middleZ) < hz + 1;
  }

  /** At the road works the paving is gone between the rails and beside them. */
  addTrackBed() {
    const { trackBed } = this.city.def;
    if (!trackBed) {
      return;
    }

    const line = lineOfBed(trackBed);
    const ragged = (s) => trackBed.halfWidth + 0.12 * Math.sin(s * 2.7) + 0.08 * Math.sin(s * 5.9);
    for (let s = 0; s < line.len - 0.01; s += 0.5) {
      const next = Math.min(s + 0.5, line.len);
      const edges = [
        [-ragged(s), -ragged(next)],
        [-BETWEEN_RAILS, -BETWEEN_RAILS],
        [0, 0],
        [BETWEEN_RAILS, BETWEEN_RAILS],
        [ragged(s), ragged(next)],
      ];
      for (let i = 1; i < edges.length; i++) {
        const [left, nextLeft] = edges[i - 1];
        const [right, nextRight] = edges[i];
        const corners = [
          placeAlong(line, s, left),
          placeAlong(line, next, nextLeft),
          placeAlong(line, next, nextRight),
          placeAlong(line, s, right),
        ];
        const skin = this.skinFor('gravel', ...corners[0]);
        this.addPatch(skin, corners, 'gravel', ABOVE_TAR, EARTH);
      }
    }
  }

  /** The earth under the broken kerbs. */
  addSpilledEarth() {
    for (const broken of this.city.broken) {
      for (const { corners, height, tone } of spilledEarth(broken)) {
        const skin = this.skinFor('gravel', broken.x, broken.z);
        const light = [tone * 1.08, tone * 0.96, tone * 0.82];
        this.addPatch(skin, corners, 'gravel', height, light);
      }
    }
  }

  meshes(conditions) {
    const materials = groundMaterials(conditions);
    return [...this.pieces.values()].map(({ kind, skin }) => {
      const mesh = skin.mesh(materials[kind]);
      mesh.castShadow = false;
      return mesh;
    });
  }
}

const halfWidthOf = (stairs) => stairs.wide / 2 + 0.12;

/** "along" the stairs from their foot, and to the right of their middle. */
const stairsPoint = ({ a, u }, along, right, y) => [
  a[0] + u[0] * along - u[1] * right,
  y,
  a[1] + u[1] * along + u[0] * right,
];

/** Points [x, z, thinness] on rings from the middle to the edge. */
function gravelRings({ ragged, r, x, z }, sides) {
  const RINGS = [
    { size: 0, thinness: 0 },
    { size: 0.5, thinness: 0 },
    { size: 0.8, thinness: 0.45 },
    { size: 1, thinness: 1, isEdge: true },
  ];
  return RINGS.map(({ isEdge, size, thinness }) =>
    Array.from({ length: sides }, (_, i) => {
      const angle = (i / sides) * Math.PI * 2;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const frayed = isEdge ? 1.08 + 0.18 * waves(cos * 3 + 9, sin * 3 + x) : 1;
      const bulges = ragged ? 0.62 + 0.7 * waves(cos * 1.6 + x, sin * 1.6 + z) : 1;
      const reach = size * frayed * bulges;
      return [x + cos * r[0] * reach, z + sin * r[1] * reach, thinness];
    }),
  );
}

export { Paving, TEXTURE_SIZE, slopeNormal };
