// The tools that the public buildings share: strict rows of windows, stone round the door and along
// the wall, and signs. Places are [along, up, out] as in js/scenery/houses/front.js.

import { made, shaded } from '../colors.js';
import { buildLantern } from '../houses/street-lantern.js';
import { addBars, addCasement, addStoneFrame } from '../houses/window-parts.js';

const T = THREE;
const PIXELS = 256; // for each metre of a sign
const TRAVERTINE = made('stone', '#cdbf9f');
const QUOIN = 0.42; // metres: the height of the stones at the ends of the front
const SIGN_IRON = made('metal', '#2b2a27');

class PublicFront {
  /** "door" is the front door of the house in its groundFloorPlan. */
  constructor(house, door) {
    this.house = house;
    this.front = house.front;
    this.door = door;
    this.stone = TRAVERTINE;
    this.pictures = [];
    house.stone = TRAVERTINE;
    // "along" runs to the left on some walls, as one looks at them.
    this.toRight = house.front.isMirrored ? -1 : 1;
  }

  box(across, up, out, color, sides) {
    this.front.box('trim', across, up, out, color, sides);
  }

  /** Half a ball on something flat that looks at the street, such as a headlight. */
  dome([along, up, out], radius, color) {
    const around = 12;
    const steps = 4;
    const looks = (i, step) => {
      const angle = (i / around) * Math.PI * 2;
      const rise = (step / steps) * (Math.PI / 2);
      return [Math.cos(angle) * Math.cos(rise), Math.sin(angle) * Math.cos(rise), Math.sin(rise)];
    };

    for (let i = 0; i < around; i++) {
      for (let step = 0; step < steps; step++) {
        const normals = [
          looks(i, step),
          looks(i + 1, step),
          looks(i + 1, step + 1),
          looks(i, step + 1),
        ];
        const places = normals.map(([x, y, z]) => [
          along + x * radius,
          up + y * radius,
          out + z * radius * 0.8,
        ]);
        this.front.sheet('trim', places, normals, color);
      }
    }
  }

  // ---------- stonework

  /** Stone along the foot of the wall, except at openings that reach down to it. */
  addBase(top) {
    const { bottom, left, openings, right } = this.house;
    const gaps = openings
      .filter((hole) => hole.bottom < top)
      .sort((one, other) => one.left - other.left)
      .map((hole) => [hole.left - 0.17, hole.right + 0.17]);
    let from = left;
    for (const [start, end] of [...gaps, [right, right]]) {
      if (start - from > 0.05) {
        this.box([from, start], [bottom, top], [0, 0.05], this.stone);
        this.box([from, start], [top, top + 0.07], [0, 0.08], shaded(this.stone, 1.05));
      }

      from = end;
    }
  }

  /** A band of stone across the whole front, with a small moulding above it. */
  addBand([bottom, top], color = this.stone) {
    const across = [this.house.left, this.house.right];
    this.box(across, [bottom, top], [0, 0.05], color);
    this.box(across, [top, top + 0.06], [0, 0.11], shaded(color, 1.05));
    this.box(across, [top + 0.06, top + 0.13], [0, 0.17], shaded(color, 0.97));
  }

  /** Long and short stones at both ends of the front. */
  addQuoins([bottom, top]) {
    const { left, right } = this.house;
    for (let i = 0, up = bottom; up < top - 0.1; i++, up += QUOIN) {
      const width = i % 2 ? 0.34 : 0.52;
      const height = [up + 0.012, Math.min(top, up + QUOIN)];
      const color = shaded(this.stone, 0.92 + ((i * 53) % 5) * 0.035);
      this.box([left, left + width], height, [0, 0.045], color);
      this.box([right - width, right], height, [0, 0.045], color);
    }
  }

  /** Pillars beside a door that carry a beam. "opening" is its hole in the wall. */
  addPortal(top, opening = this.house.openings[0]) {
    const { bottom, left, right } = opening;
    for (const [from, to] of [
      [left - 0.47, left - 0.19],
      [right + 0.19, right + 0.47],
    ]) {
      this.box([from, to], [bottom, top - 0.42], [0, 0.13], this.stone);
      this.box([from - 0.05, to + 0.05], [bottom, bottom + 0.62], [0, 0.18], this.stone);
      this.box([from - 0.04, to + 0.04], [top - 0.54, top - 0.42], [0, 0.18], this.stone);
    }

    this.box([left - 0.5, right + 0.5], [top - 0.42, top - 0.12], [0, 0.15], this.stone);
    this.box([left - 0.6, right + 0.6], [top - 0.12, top], [0, 0.3], shaded(this.stone, 1.04));
  }

  // ---------- windows

  /**
   * One window. "blind" is how far a roller blind is down, from 0 to 1. "isEmpty" says that nobody is
   * there at night.
   */
  addWindow(
    middle,
    width,
    [bottom, top],
    { blind = 0, curtain = 0.6, hasBars, isEmpty, rows = 3 } = {},
  ) {
    const { front, house } = this;
    const { chances, plaster, town } = house;
    const across = [middle - width / 2, middle + width / 2];
    const opening = house.addOpening({ left: across[0], right: across[1], bottom, top });
    front.lineOpening(opening, 0.2, 'wall', shaded(plaster, 0.9));
    const isLit = chances.chance(town.isDark && !isEmpty ? 0.4 : 0);
    addCasement(house, opening, 0.19, { curtain, isLit, rows });
    addStoneFrame(house, opening, 0.13, 0.05);
    if (hasBars) {
      addBars(house, opening);
    }

    if (blind) {
      const down = [top - (top - bottom) * blind, top];
      front.panel('trim', across, down, -0.1, made('louver', '#75735a'), [0, 0, 1, 1]);
    }
  }

  /** The same windows on every floor above the ground floor. "alongs" are their middles. */
  addUpperRows(alongs, width, height, isEmpty = false) {
    const { chances, floors, groundFloor, storey } = this.house;
    for (let floor = 0; floor < floors; floor++) {
      const foot = groundFloor + floor * storey + 0.85;
      alongs.forEach((along, column) => {
        chances.startPart(1 + floor * 20 + column);
        const blind = chances.pick([0, 0, 0.25, 0.4, 0.7]);
        const curtain = chances.random();
        this.addWindow(along, width, [foot, foot + height], { blind, curtain, isEmpty });
      });
    }
  }

  // ---------- signs

  /**
   * A picture flat on the wall with its middle at "place". "paint" draws it: it gets the context and
   * the width and the height in pixels. "glow" is how bright it is after dark.
   */
  hangPicture([along, up, out], [width, height], paint, { glow = 0, turn = 0 } = {}) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * PIXELS);
    canvas.height = Math.round(height * PIXELS);
    paint(canvas.getContext('2d'), canvas.width, canvas.height);
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 8;
    const { isDark } = this.house.town;
    const material = new T.MeshStandardMaterial({
      map,
      roughness: 0.8,
      emissive: '#fff',
      emissiveMap: map,
      emissiveIntensity: isDark ? glow : 0,
      transparent: true,
      alphaTest: 0.1,
    });
    const mesh = new T.Mesh(new T.PlaneGeometry(width, height), material);
    const { n } = this.house.wall;
    mesh.position.set(...this.front.at(along, up, out));
    mesh.rotation.y = Math.atan2(n[0], n[1]) + turn;
    mesh.receiveShadow = true;
    this.pictures.push(mesh);
  }

  /** A box with a lamp in it that sticks out from the wall and can be read from both sides. */
  addLightBox([along, up], [width, height], paint, color) {
    const out = [0.22, 0.22 + width];
    const half = 0.08;
    this.box([along - half, along + half], [up - height / 2, up + height / 2], out, color);
    for (const bar of [up - height * 0.3, up + height * 0.3]) {
      this.box([along - 0.02, along + 0.02], [bar - 0.02, bar + 0.02], [0, out[0]], SIGN_IRON);
    }

    for (const side of [-1, 1]) {
      const place = [along + side * (half + 0.006), up, out[0] + width / 2];
      const turn = (side * this.toRight * Math.PI) / 2;
      this.hangPicture(place, [width - 0.05, height - 0.05], paint, { glow: 0.9, turn });
    }

    const { lights } = this.house.town;
    lights.push({
      p: this.front.at(along, up - height / 2 - 0.1, out[1]),
      wall: this.front.at(along, up, 0.02),
      n: this.front.dir(0, 0, 1),
    });
  }

  /** The lantern that the house had, if any, hung lower so that it doesn't cover the name above it. */
  addLanternOfHouse() {
    const { groundFloor, groundFloorPlan, left, plot } = this.house;
    if (plot.hasLamp) {
      const { columns, step } = groundFloorPlan;
      this.addLantern(left + step * Math.round(columns / 2), groundFloor - 1.15);
    }
  }

  addLantern(along, up) {
    buildLantern(this.house, along, up);
  }
}

/** Gives a function that writes lines of capitals, as large as they fit. */
function lettering(lines, { back, edge, font, gap = 0.12, ink, shade }) {
  return (context, width, height) => {
    if (back) {
      context.fillStyle = back;
      context.fillRect(0, 0, width, height);
    }

    if (edge) {
      context.strokeStyle = edge;
      context.lineWidth = height * 0.05;
      context.strokeRect(height * 0.05, height * 0.05, width - height * 0.1, height * 0.9);
    }

    const row = height / lines.length;
    lines.forEach((line, i) => {
      const size = row * 0.66;
      context.font = `${font.weight} ${size}px ${font.family}`;
      context.textBaseline = 'middle';
      const letters = [...line];
      const widths = letters.map((letter) => context.measureText(letter).width + size * gap);
      const whole = widths.reduce((sum, one) => sum + one, -size * gap);
      const squeeze = Math.min(1, (width * 0.9) / whole);
      context.save();
      context.translate((width - whole * squeeze) / 2, row * (i + 0.54));
      context.scale(squeeze, 1);
      let x = 0;
      letters.forEach((letter, j) => {
        if (shade) {
          context.fillStyle = shade;
          context.fillText(letter, x + size * 0.035, size * 0.045);
        }

        context.fillStyle = ink;
        context.fillText(letter, x, 0);
        x += widths[j];
      });
      context.restore();
    });
  };
}

const SERIF = { weight: 600, family: 'Georgia, "Noto Serif", "Times New Roman", serif' };
const PLAIN = {
  weight: 700,
  family: 'Futura, "Century Gothic", "Trebuchet MS", "Noto Sans", sans-serif',
};

export { PLAIN, PublicFront, SERIF, lettering };
