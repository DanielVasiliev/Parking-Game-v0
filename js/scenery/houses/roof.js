// Builds a roof: two slopes, boards under the overhang, and closed walls on every open side, for
// where it stands higher than its neighbour.

import { distanceToLine } from '../../town/doors.js';
import { shaded } from '../colors.js';
import { ROOM_HEIGHT } from '../shops/shop-fittings.js';
import { facing } from '../skin.js';
import { OVERHANG, PITCH, REAR_OVERHANG } from './roof-shape.js';

const TILES_SIZE = 3.6; // metres that the picture of tiles covers
const PLASTER_SIZE = 6;
const CAP_LENGTH = 0.42; // metres
const UNDER_ROOF = -0.3; // metres: a little behind the wall

const SHOP_REACH = 3.5; // metres from the middle of a shop front to the corners of its room
const SHOP_STEP = 0.5; // how much higher its floor can be than the street in front

const isLevel = (a, b) => Math.abs(a[1] - b[1]) < 1e-3;

/** "tiles" is their color, "timber" that of the boards. */
function addRoof(house, tiles, timber) {
  new RoofBuilder(house, tiles, timber).build();
}

class RoofBuilder {
  constructor(house, tiles, timber) {
    this.house = house;
    this.front = house.front;
    this.shape = house.roof;
    this.tiles = tiles;
    this.timber = timber;
  }

  build() {
    const { house, shape } = this;
    const { back, ridge } = shape;
    const hasBack = back > ridge; // otherwise it is only half a roof
    const front = this.addSlope(-ridge, OVERHANG, 1);
    if (hasBack) {
      this.addSlope(-back - REAR_OVERHANG, -ridge, -1);
    }

    this.addUnderside();
    const { wall } = house.front.skins;
    const wallTop = wall.top;
    wall.top = house.top + 2.8; // these walls are not dark at the top
    this.addWalls(hasBack);
    wall.top = wallTop;
    this.addRidge();
    if (shape.hasHip && !house.isHut) {
      this.addHips(front);
    }
  }

  /** A flat shape in the town, whichever way round its places go. */
  addFlat(material, places, normal, color, uvs) {
    const corners = places.map((place) => this.front.at(...place));
    const looks = this.front.dir(...normal);
    const [a, b, c] = corners;
    if (facing(a, b, c, looks) < 0) {
      this.front.skins[material].fan(corners.toReversed(), looks, color, uvs.toReversed());
    } else {
      this.front.skins[material].fan(corners, looks, color, uvs);
    }
  }

  /** "way" is 1 for the slope to the street and -1 for the one behind. Gives its outline. */
  addSlope(outFrom, outTo, way) {
    const { shape } = this;
    const outline = shape.outline(outFrom, outTo);
    if (outline.length > 2) {
      this.addFlat(
        'roof',
        outline.map(([along, out]) => [along, shape.heightAt(out), out]),
        [0, 1, PITCH * way],
        this.tiles,
        outline.map(([along, out]) => [along / TILES_SIZE, (OVERHANG - out) / TILES_SIZE]),
      );
    }

    return outline;
  }

  addUnderside() {
    const outline = this.shape.outline(0, OVERHANG);
    if (outline.length > 2) {
      const places = outline.map(([along, out]) => [along, this.house.top - 0.06, out]);
      this.addFlat('trim', places, [0, -1, 0], this.timber, outline);
    }
  }

  // ---------- the walls under it

  addWalls(hasBack) {
    const { house, shape, timber } = this;
    const { back, ridge } = shape;
    const { plaster, top } = house;
    const foot = shape.isCourtyard ? 4.2 : house.isHut ? top - 1 : 3.4;
    this.addSides(0, OVERHANG, 'trim', top - 0.06, timber);
    this.addSides(-ridge, 0, 'wall', foot, plaster);
    if (hasBack) {
      const edge = -back - REAR_OVERHANG;
      this.addSides(-back, -ridge, 'wall', foot, plaster);
      this.addSides(edge, -back, 'trim', shape.heightAt(edge) - 0.05, timber);
    }

    const out = hasBack ? -back : -ridge + 0.06;
    const [left, right] = shape.rangeAt(out);
    if (right - left > 0.05) {
      this.addUpright([left, out], [right, out], 'wall', hasBack ? -1 : foot, plaster);
    }
  }

  /** Under all edges between two distances from the wall, but not those that go along it. */
  addSides(outFrom, outTo, material, foot, color) {
    const outline = this.shape.outline(outFrom, outTo);
    if (outline.length < 3) {
      return;
    }

    outline.forEach((point, i) => {
      const next = outline[(i + 1) % outline.length];
      const isAt = (out) => Math.abs(point[1] - out) < 1e-3;
      if (!isLevel(point, next) || (!isAt(outFrom) && !isAt(outTo))) {
        this.addUpright(point, next, material, foot, color);
      }
    });
  }

  /**
   * On a hill the ceiling of a shop next door can be higher than the foot of a wall up here, which
   * must not hang into that room. Gives the height above the ceilings of all shops it passes.
   */
  aboveShops(from, to) {
    const { city } = this.house.town;
    const line = [from, to].map(([along, out]) => {
      const [x, , z] = this.front.at(along, 0, out);
      return [x, z];
    });
    const heights = (city.def.shops || [])
      .filter(({ x, z }) => distanceToLine(line, x, z) < SHOP_REACH)
      .map(({ x, z }) => city.ground(x, z) - this.house.foot + ROOM_HEIGHT + SHOP_STEP);
    return Math.max(-Infinity, ...heights);
  }

  /** From "foot" up to the roof. It looks away from the middle of the house. */
  addUpright(from, to, material, lowest, color) {
    const { house, shape } = this;
    const isUpstairs = material === 'wall' && lowest > 0; // the back of a house goes to the ground
    const foot = isUpstairs ? Math.max(lowest, this.aboveShops(from, to)) : lowest;
    const along = to[0] - from[0];
    const out = to[1] - from[1];
    const length = Math.hypot(along, out);
    if (length < 0.02) {
      return;
    }

    let normal = [out / length, -along / length];
    const fromMiddle = [(from[0] + to[0]) / 2 - house.middle, (from[1] + to[1]) / 2 - UNDER_ROOF];
    if (fromMiddle[0] * normal[0] + fromMiddle[1] * normal[1] < 0) {
      normal = normal.map((value) => -value);
    }

    const heights = [from, to].map((point) => shape.heightAt(point[1]));
    this.addFlat(
      material,
      [
        [from[0], foot, from[1]],
        [to[0], foot, to[1]],
        [to[0], heights[1] - 0.01, to[1]],
        [from[0], heights[0] - 0.01, from[1]],
      ],
      [normal[0], 0, normal[1]],
      color,
      [
        [0, foot / PLASTER_SIZE],
        [length / PLASTER_SIZE, foot / PLASTER_SIZE],
        [length / PLASTER_SIZE, heights[1] / PLASTER_SIZE],
        [0, heights[0] / PLASTER_SIZE],
      ],
    );
  }

  // ---------- half-round tiles over the edges

  addRidge() {
    const { ridge } = this.shape;
    const [left, right] = this.shape.rangeAt(-ridge);
    if (right - left > 0.3) {
      this.addCaps([left, -ridge], [right, -ridge]);
    }
  }

  /** Down the slanting edge where both sides are one house. */
  addHips(outline) {
    outline.forEach((point, i) => {
      const next = outline[(i + 1) % outline.length];
      const isSlanting = Math.abs(point[1] - next[1]) > 0.3 && Math.abs(point[0] - next[0]) > 0.02;
      if (isSlanting && (point[0] + next[0]) / 2 > this.house.middle) {
        const [high, low] = point[1] > next[1] ? [point, next] : [next, point];
        this.addCaps(high, low);
      }
    });
  }

  addCaps(from, to) {
    const { front, house, shape, tiles } = this;
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const count = Math.max(1, Math.round(length / CAP_LENGTH));
    const place = (i) => {
      const along = from[0] + ((to[0] - from[0]) * i) / count;
      const out = from[1] + ((to[1] - from[1]) * i) / count;
      return [along, shape.heightAt(out), out];
    };

    for (let i = 0; i < count; i++) {
      const color = shaded(tiles, 0.8 + house.shellDice() * 0.35);
      front.tube(place(i), place(i + 1.08), 0.1 + (i % 2) * 0.006, color, 6, 'roof');
    }
  }
}

export { addRoof };
