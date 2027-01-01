// The tools that build one of the town's special buildings out of flat faces, in the materials of
// the ordinary houses. A place is [along, up, out]: metres along the front from its middle, up from
// the street, and out towards it. A material is one of 'wall' (plaster), 'roof', 'trim' (stone,
// wood, iron), 'pane' (window glass) and 'glow' (lamps).

import { Skin } from '../skin.js';
import { LAMPLIGHT, LAMP_OFF, made, paint, shaded } from '../colors.js';

const T = THREE;
const MATERIALS = ['wall', 'roof', 'trim', 'pane', 'glow'];
const HAS_NO_SHADOW = ['pane', 'glow'];
const PLASTER_SIZE = 6; // metres that the picture of plaster covers
const ARCH_STEPS = 16;
const STAIR_HEIGHT = 0.15;

/** A point [along, up] on a circle around "along" and "up". */
const onCircle = (along, up, radius, angle) => [
  along + Math.cos(angle) * radius,
  up + Math.sin(angle) * radius,
];

/** Cuts a half circle (or the "whole" angle that is given) into pieces: a list of [from, to]. */
const arcSteps = (count, whole = Math.PI) =>
  Array.from({ length: count }, (_, i) => [(whole * i) / count, (whole * (i + 1)) / count]);

class Masonry {
  /** "options" is { city, isDark, isSnowy, lights, materials }, "place" is from the town's data. */
  constructor(options, place) {
    const { city, isDark, isSnowy, lights, materials, timeName } = options;
    const [outX, outZ] = place.n;
    this.isDark = isDark;
    this.isSnowy = isSnowy;
    this.timeName = timeName;
    this.lights = lights;
    this.materials = materials;
    this.place = place;
    this.group = new T.Group();
    this.half = place.w / 2; // of the width
    this.alongX = outZ;
    this.alongZ = -outX;
    this.outX = outX;
    this.outZ = outZ;
    this.heading = Math.atan2(outX, outZ);
    const [x, z] = place.level || [place.x, place.z];
    const toStreet = place.step + 0.4;
    this.floor = city.ground(x + outX * toStreet, z + outZ * toStreet);
    this.skins = Object.fromEntries(MATERIALS.map((material) => [material, new Skin()]));
  }

  /** A place in the town. */
  at(along, up, out) {
    const { alongX, alongZ, floor, outX, outZ, place } = this;
    return [
      place.x + alongX * along + outX * out,
      floor + up,
      place.z + alongZ * along + outZ * out,
    ];
  }

  /** A direction in the town, with length 1. */
  dir(along, up, out) {
    const { alongX, alongZ, outX, outZ } = this;
    const length = Math.hypot(along, up, out) || 1;
    return [
      (alongX * along + outX * out) / length,
      up / length,
      (alongZ * along + outZ * out) / length,
    ];
  }

  /** The heights between which walls are lighter; they are dark near the street and the roof. */
  setHeights(top, foot = 0) {
    for (const material of ['wall', 'trim', 'pane']) {
      this.skins[material].foot = this.floor + foot;
      this.skins[material].top = this.floor + top;
    }
  }

  // ---------- faces

  /**
   * A face with four corners (places in the town), in any order round it. "normal" says which way
   * it looks: one direction, or one for each corner of a round shape.
   */
  quad(material, corners, normal, color, uv) {
    const isInOrder = this.skins[material].quadFacing(corners, normal, color, uv);
    if (material === 'wall') {
      const [a, b, c, d] = corners;
      const isRound = Array.isArray(normal[0]);
      const looks = isRound ? normal[0].map((value, i) => value + normal[2][i]) : normal;
      this.spreadPlaster(isInOrder ? corners : [b, a, d, c], looks);
    }
  }

  /** Lays the picture on the newest face by its place, so that plaster runs on over every shape. */
  spreadPlaster(corners, looks) {
    const { alongX, alongZ, floor, outX, outZ, place } = this;
    const { uvs } = this.skins.wall;
    const isLevel = Math.abs(looks[1]) > 0.7;
    const isSide = Math.abs(looks[0] * alongX + looks[2] * alongZ) > 0.6;
    corners.forEach(([x, y, z], i) => {
      const along = (x - place.x) * alongX + (z - place.z) * alongZ;
      const out = (x - place.x) * outX + (z - place.z) * outZ;
      const point = uvs.length - 8 + i * 2;
      uvs[point] = (isSide ? out : along) / PLASTER_SIZE;
      uvs[point + 1] = (isLevel ? out : y - floor) / PLASTER_SIZE;
    });
  }

  /** The same with places and a direction as seen from the building. */
  sheet(material, places, normal, color, uv) {
    this.quad(
      material,
      places.map((place) => this.at(...place)),
      this.dir(...normal),
      color,
      uv,
    );
  }

  triangle(material, [a, b, c], normal, color, uv) {
    this.sheet(material, [a, b, c, c], normal, color, uv);
  }

  /** An upright face that looks at the street. */
  face(material, [left, right], [bottom, top], out, color) {
    const places = [
      [left, bottom, out],
      [right, bottom, out],
      [right, top, out],
      [left, top, out],
    ];
    this.sheet(material, places, [0, 0, 1], color);
  }

  /** "sides" names the faces to make: front, back, top, down, left, right. */
  box(material, [left, right], [bottom, top], [back, front], color, sides = 'fbtdlr') {
    for (const side of sides) {
      const [places, normal] = {
        f: [this.upright([left, front], [right, front], bottom, top), [0, 0, 1]],
        b: [this.upright([left, back], [right, back], bottom, top), [0, 0, -1]],
        t: [this.level([left, right], top, [back, front]), [0, 1, 0]],
        d: [this.level([left, right], bottom, [back, front]), [0, -1, 0]],
        l: [this.upright([left, back], [left, front], bottom, top), [-1, 0, 0]],
        r: [this.upright([right, back], [right, front], bottom, top), [1, 0, 0]],
      }[side];
      this.sheet(material, places, normal, color);
    }
  }

  /** The corners of an upright face between two points [along, out]. */
  upright([along0, out0], [along1, out1], bottom, top) {
    return [
      [along0, bottom, out0],
      [along1, bottom, out1],
      [along1, top, out1],
      [along0, top, out0],
    ];
  }

  level([left, right], up, [back, front]) {
    return [
      [left, up, back],
      [right, up, back],
      [right, up, front],
      [left, up, front],
    ];
  }

  // ---------- bars, for window frames and grilles

  /** Posts side by side at each of "alongs". */
  posts(alongs, halfWidth, up, out, color, sides) {
    for (const along of alongs) {
      this.box('trim', [along - halfWidth, along + halfWidth], up, out, color, sides);
    }
  }

  /** Bars across, with their undersides at each of "ups". */
  bars(along, ups, height, out, color, sides) {
    for (const up of ups) {
      this.box('trim', along, [up, up + height], out, color, sides);
    }
  }

  // ---------- the body of a house

  /** The back of the house. */
  backWall([bottom, top], depth, color) {
    const { half } = this;
    this.sheet(
      'wall',
      this.upright([-half, -depth], [half, -depth], bottom, top),
      [0, 0, -1],
      color,
    );
  }

  /** The left (-1) or right (1) wall, from the front to the back. */
  sideWall(side, [bottom, top], depth, color) {
    const along = side * this.half;
    this.sheet('wall', this.upright([along, 0], [along, -depth], bottom, top), [side, 0, 0], color);
  }

  /** The triangle on a side wall, under the ridge in the middle of the house. */
  sideGable(side, eaves, ridge, [front, back], color) {
    const along = side * this.half;
    const places = [
      [along, eaves, front],
      [along, eaves, back],
      [along, ridge, back / 2],
    ];
    this.triangle('wall', places, [side, 0, 0], color);
  }

  /** Two slopes that meet over the middle of the house. */
  roofAlong(eaves, ridge, [front, back], color, uv) {
    const { half } = this;
    for (const [out, slope] of [
      [front, 0.4],
      [back, -0.4],
    ]) {
      const places = [
        [-half, eaves, out],
        [half, eaves, out],
        [half, ridge, back / 2],
        [-half, ridge, back / 2],
      ];
      this.sheet('roof', places, [0, 0.9, slope], color, uv);
    }
  }

  // ---------- stonework

  /**
   * A moulding in three steps that grows outwards as it rises. "isFlush" cuts it off straight at
   * the left, against the next building.
   */
  cornice([left, right], up, out, size, color, isFlush) {
    for (const [bottom, top, reach] of [
      [0, 0.12, 0.35],
      [0.12, 0.3, 0.7],
      [0.3, 0.4, 1],
    ]) {
      this.box(
        'trim',
        [isFlush ? left : left - size * reach, right + size * reach],
        [up + bottom * size * 2.2, up + top * size * 2.2],
        [out - 0.3, out + size * reach],
        color,
      );
    }
  }

  /** A flat column on the wall. "depth" is how far it stands out. */
  pilaster(along, width, [bottom, top], out, depth, color) {
    const across = (more) => [along - width / 2 - more, along + width / 2 + more];
    const deep = (more) => [out, out + depth + more];
    const capital = shaded(color, 0.96);
    this.box('trim', across(0.09), [bottom, bottom + 0.42], deep(0.09), color, 'ftlr');
    this.box('trim', across(0), [bottom + 0.42, top - 0.5], deep(0), color, 'flr');
    this.box('trim', across(0.06), [top - 0.5, top - 0.38], deep(0.05), color);
    this.box('trim', across(0), [top - 0.38, top - 0.16], deep(0), capital, 'flr');
    this.box('trim', across(0.13), [top - 0.16, top], deep(0.12), color);
  }

  /** Steps down to the street. Gives the height of the top one. */
  stairs(half, count, color) {
    for (let i = 0; i < count; i++) {
      this.box(
        'trim',
        [-half, half],
        [i ? i * STAIR_HEIGHT - 0.02 : -0.6, (i + 1) * STAIR_HEIGHT],
        [-0.4, this.place.step * (1 - i / count)],
        shaded(color, 1 - i * 0.03),
        'ftlr',
      );
    }

    return count * STAIR_HEIGHT;
  }

  // ---------- openings with a round top. An "opening" is { across: [left, right], foot, spring },
  // where "spring" is the height at which the arch begins. The arch is as wide as the opening.

  /**
   * The wall around an opening, from "across" and "up". "depth" is how thick the wall is, and
   * "back" may be [material, color] for what closes the opening behind it.
   */
  archedWall(material, across, up, out, color, opening, depth, back) {
    const [left, right] = opening.across;
    const { foot, spring } = opening;
    const [bottom, top] = up;
    const middle = (left + right) / 2;
    const radius = (right - left) / 2;
    const inside = [out, out - depth];
    this.face(material, [across[0], left], up, out, color);
    this.face(material, [right, across[1]], up, out, color);
    if (foot > bottom) {
      this.face(material, [left, right], [bottom, foot], out, color);
    }

    for (const [from, to] of arcSteps(ARCH_STEPS)) {
      const [along0, up0] = onCircle(middle, spring, radius, from);
      const [along1, up1] = onCircle(middle, spring, radius, to);
      const above = [
        [along1, up1, out],
        [along0, up0, out],
        [along0, top, out],
        [along1, top, out],
      ];
      this.sheet(material, above, [0, 0, 1], color);
      const under = [
        [along0, up0, inside[0]],
        [along1, up1, inside[0]],
        [along1, up1, inside[1]],
        [along0, up0, inside[1]],
      ];
      this.sheet(material, under, [-Math.cos(from), -Math.sin(from), 0], shaded(color, 0.8));
      if (back) {
        const behind = [
          [along0, up0, inside[1]],
          [along1, up1, inside[1]],
          [along1, spring, inside[1]],
          [along0, spring, inside[1]],
        ];
        this.sheet(back[0], behind, [0, 0, 1], back[1]);
      }
    }

    for (const [along, looks] of [
      [left, 1],
      [right, -1],
    ]) {
      const places = [
        [along, foot, inside[0]],
        [along, spring, inside[0]],
        [along, spring, inside[1]],
        [along, foot, inside[1]],
      ];
      this.sheet(material, places, [looks, 0, 0], shaded(color, 0.84));
    }

    if (back) {
      this.face(back[0], [left, right], [foot, spring], inside[1], back[1]);
    }
  }

  /** A stone frame around an opening. */
  archFrame(opening, out, width, depth, color) {
    const { across, foot, spring } = opening;
    const [left, right] = across;
    const middle = (left + right) / 2;
    const inner = (right - left) / 2;
    const outer = inner + width;
    const front = out + depth;
    this.box('trim', [left - width, left], [foot, spring], [out, front], color, 'flr');
    this.box('trim', [right, right + width], [foot, spring], [out, front], color, 'flr');
    for (const [from, to] of arcSteps(ARCH_STEPS)) {
      const on = (radius, angle, z) => [...onCircle(middle, spring, radius, angle), z];
      const face = [on(inner, from, front), on(outer, from, front)];
      this.sheet('trim', [...face, on(outer, to, front), on(inner, to, front)], [0, 0, 1], color);
      const edge = [on(outer, from, out), on(outer, to, out)];
      this.sheet(
        'trim',
        [...edge, on(outer, to, front), on(outer, from, front)],
        [Math.cos(from), Math.sin(from), 0],
        color,
      );
    }
  }

  /** Fills the round top of an opening. */
  halfDisc(material, opening, out, color) {
    const [left, right] = opening.across;
    const middle = (left + right) / 2;
    const radius = (right - left) / 2;
    for (const [from, to] of arcSteps(ARCH_STEPS)) {
      const places = [
        [middle, opening.spring, out],
        [...onCircle(middle, opening.spring, radius, from), out],
        [...onCircle(middle, opening.spring, radius, to), out],
      ];
      this.triangle(material, places, [0, 0, 1], color);
    }
  }

  /** A door with two leaves, each with "panels" above each other and a metal plate at the foot. */
  door([left, right], [foot, top], out, color, panels = 4) {
    const middle = (left + right) / 2;
    const height = (top - foot - 0.1) / panels;
    this.face('trim', [left, right], [foot, top], out, shaded(color, 0.6));
    for (const [a, b] of [
      [left + 0.03, middle - 0.02],
      [middle + 0.02, right - 0.03],
    ]) {
      this.box('trim', [a, b], [foot + 0.02, top - 0.03], [out, out + 0.05], color, 'ftlr');
      for (let i = 0; i < panels; i++) {
        const up = foot + 0.05 + height * i;
        this.box(
          'trim',
          [a + 0.12, b - 0.12],
          [up + 0.07, up + height - 0.07],
          [out + 0.05, out + 0.09],
          shaded(color, 1.18),
          'ftdlr',
        );
      }

      this.box(
        'trim',
        [a + 0.1, b - 0.1],
        [foot + 0.05, foot + 0.25],
        [out + 0.09, out + 0.1],
        made('metal', '#6f5a34'),
        'f',
      );
    }
  }

  // ---------- lamps and pictures

  /** Lights up the street at a place, and the wall at another one. */
  addLight(place, onWall, more = {}) {
    this.lights.push({
      p: this.at(...place),
      wall: this.at(...onWall),
      n: this.dir(0, 0, 1),
      ...more,
    });
  }

  /** A lantern on an iron arm. */
  lantern(along, up) {
    const iron = made('metal', '#201f1c');
    const out = 0.42;
    const box = (material, half, [bottom, top], outs, color) =>
      this.box(material, [along - half, along + half], [up + bottom, up + top], outs, color);
    box('trim', 0.03, [0, 0.05], [0, out], iron);
    box('trim', 0.05, [-0.3, 0.15], [0, 0.03], iron);
    const glass = paint(this.isDark ? LAMPLIGHT : LAMP_OFF);
    box('glow', 0.09, [-0.42, -0.08], [out - 0.09, out + 0.09], glass);
    box('trim', 0.13, [-0.08, -0.02], [out - 0.13, out + 0.13], iron);
    box('trim', 0.11, [-0.46, -0.42], [out - 0.11, out + 0.11], iron);
    if (this.isDark) {
      this.addLight([along, up - 0.25, out], [along, up - 0.25, 0.02]);
    }
  }

  /**
   * Hangs a canvas up as a flat picture with its middle at "place". "look" is for the material;
   * with "emissiveIntensity" the picture itself gives light.
   */
  hangPicture(canvas, [width, height], place, look, { isTurned = false } = {}) {
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 8;
    const glows = 'emissiveIntensity' in look;
    const picture = new T.Mesh(
      new T.PlaneGeometry(width, height),
      new T.MeshStandardMaterial({
        map,
        ...(glows && { emissive: '#fff', emissiveMap: map }),
        ...look,
      }),
    );
    picture.position.set(...this.at(...place));
    picture.rotation.y = this.heading + (isTurned ? Math.PI : 0);
    this.group.add(picture);
    return picture;
  }

  /** Everything as a group of meshes, one for each material. */
  finish() {
    for (const [material, skin] of Object.entries(this.skins)) {
      if (skin.triangles.length) {
        this.group.add(skin.mesh(this.materials[material], !HAS_NO_SHADOW.includes(material)));
      }
    }

    return this.group;
  }
}

export { ARCH_STEPS, Masonry, arcSteps, onCircle };
