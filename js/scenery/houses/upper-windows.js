// The windows above the ground floor, and what people do with them.

import { NARROW } from '../../town/house-fronts.js';
import { paint, shaded } from '../colors.js';
import { addBars, addCasement, addShutter, addStoneFrame } from './window-parts.js';
import { addBalcony, addFlowerBox, addRailing, addWashingLine } from './window-extras.js';

const BEHIND_SHUTTERS = paint('#0c0a08');
const LIES_FLAT = 2.9; // radians: a shutter that is open further than this
const FLOORS_WITH_PEOPLE = 2; // at higher windows nobody would see them

function addUpperFloors(house) {
  const { chances, floors, front, groundFloor, groundFloorPlan, stone, storey, style } = house;
  // What all windows of the house have in common.
  const pattern = {
    width: 0.88 + chances.random() * 0.14,
    hasHoods: house.hasFramedWindows && chances.chance(style.windowHoods),
    rows: chances.chance(0.5) ? 3 : 4,
    areShuttersTight: chances.chance(0.3), // closed ones are never ajar
  };
  for (let floor = 0; floor < floors; floor++) {
    const isAttic = floor === floors - 1 && floors > 1 && chances.chance(0.55);
    const foot = groundFloor + floor * storey;
    const bottom = foot + (isAttic ? 0.95 : 0.72);
    if (house.hasStoneBands) {
      const across = [house.left, house.right];
      front.box('trim', across, [foot - 0.07, foot + 0.05], [0, 0.055], stone, 'tbf');
      if (chances.chance(0.5)) {
        front.box('trim', across, [bottom - 0.13, bottom - 0.07], [0, 0.035], stone, 'tbf');
      }
    }

    for (let column = 0; column < groundFloorPlan.columns; column++) {
      chances.startPart(1 + floor * 20 + column);
      if (house.width >= NARROW) {
        new UpperWindow(house, pattern, { bottom, column, floor, foot, isAttic }).build();
      }
    }
  }
}

class UpperWindow {
  constructor(house, pattern, { bottom, column, floor, foot, isAttic }) {
    const { groundFloorPlan, left } = house;
    const middle = left + groundFloorPlan.step * (column + 0.5);
    this.house = house;
    this.pattern = pattern;
    this.column = column;
    this.floor = floor;
    this.isAttic = isAttic;
    this.middle = middle;
    this.height = isAttic ? 1.05 : 1.5 + (floor === 0 ? 0.1 : 0);
    this.decide();
    this.opening = house.addOpening({
      left: middle - pattern.width / 2,
      right: middle + pattern.width / 2,
      bottom: this.isLong ? foot + 0.12 : bottom,
      top: bottom + this.height,
    });
    // What somebody at this window could do: open or close the shutters, wash, water. See
    // people/window-life.js.
    this.deed = this.isShut ? 'open' : 'close';
  }

  decide() {
    const { chances, floors, groundFloorPlan, isBare, isSite, style, town, width } = this.house;
    const isLowest = this.floor === 0;
    this.isLit = chances.chance(town.isDark ? 0.36 : 0.05);
    this.isShut = !this.isLit && chances.chance(0.27);
    const isPlain = this.isShut || isBare;
    this.hasBalcony =
      !isPlain &&
      isLowest &&
      floors > 1 &&
      width > 5 &&
      this.column === Math.floor(groundFloorPlan.columns / 2) &&
      chances.chance(0.16 + 0.2 * style.rich);
    this.hasRailing =
      !this.hasBalcony && !isPlain && !this.isAttic && chances.chance(style.windowRailings);
    this.isLong = this.hasBalcony || this.hasRailing; // down to the floor
    this.hasBars =
      !this.isLong && !isSite && isLowest && (isBare || chances.chance(style.windowBars));
  }

  build() {
    const { house, opening } = this;
    house.front.lineOpening(opening, 0.2, 'wall', shaded(house.plaster, 0.92));
    this.glazing = this.record(['trim', 'pane'], () => this.fillOpening());
    this.addStone();
    if (this.hasBars) {
      addBars(house, opening);
    }

    if (this.hasRailing) {
      addRailing(house, opening);
    }

    this.addShutters();
    this.addExtras();
    this.offerToPeople();
  }

  /**
   * Remembers where the faces are that "draw" adds: people who move the window blank them out, see
   * people/window-life-view.js.
   */
  record(materials, draw) {
    const parts = materials.map((material) => {
      const skin = this.house.front.skins[material];
      return { skin, part: [skin.triangles.length] };
    });
    draw();
    for (const { part, skin } of parts) {
      part.push(skin.triangles.length);
    }

    return parts.filter(({ part: [from, to] }) => to > from);
  }

  fillOpening() {
    const { house, opening, pattern } = this;
    const { bottom, left, right, top } = opening;
    if (this.isShut) {
      house.front.panel('trim', [left, right], [bottom, top], -0.1, BEHIND_SHUTTERS);
      return;
    }

    const curtain = house.chances.random();
    const rows = this.isLong ? pattern.rows + 1 : pattern.rows;
    addCasement(house, opening, 0.19, { curtain, isLit: this.isLit, rows });
  }

  addStone() {
    const { house, opening, pattern } = this;
    const { front, stone } = house;
    const { bottom, left, right, top } = opening;
    if (house.hasFramedWindows) {
      addStoneFrame(house, opening, 0.12, 0.035, !this.hasBalcony);
    } else {
      front.box('trim', [left - 0.05, right + 0.05], [bottom - 0.07, bottom], [0, 0.1], stone);
    }

    if (pattern.hasHoods && !this.isAttic) {
      front.box('trim', [left - 0.2, right + 0.2], [top + 0.2, top + 0.27], [0, 0.17], stone);
      front.box('trim', [left - 0.15, right + 0.15], [top + 0.12, top + 0.2], [0, 0.1], stone);
    }
  }

  addShutters() {
    const { house, isShut, opening } = this;
    this.angles = null; // left and right
    this.shutterFaces = null;
    const hasNone = (this.hasBars || house.isBare) && !isShut;
    if (hasNone || (this.isAttic && house.chances.chance(0.3) && !isShut)) {
      return;
    }

    this.shutterFaces = this.record(['trim'], () => {
      this.angles = [true, false].map((isLeft) => {
        const angle = isShut ? this.angleWhenShut() : this.angleWhenOpen();
        addShutter(house, opening, isLeft, angle);
        return angle;
      });
    });
  }

  angleWhenShut() {
    const { chances } = this.house;
    const isAjar = !this.pattern.areShuttersTight && chances.chance(0.3);
    return isAjar ? 0.12 + chances.random() * 0.3 : 0;
  }

  angleWhenOpen() {
    const { chances } = this.house;
    const fromWall = chances.chance(0.22)
      ? 0.5 + chances.random() * 1.15
      : 0.05 + chances.random() * 0.13;
    return Math.PI - fromWall;
  }

  addExtras() {
    const { house, opening } = this;
    const { chances, style, town } = house;
    this.line = null;
    if (this.hasBalcony) {
      addBalcony(house, opening);
    } else if (this.isShut || this.isLong || this.hasBars) {
      return;
    } else if (town.washing && chances.chance(style.washing)) {
      this.line = addWashingLine(house, opening);
      this.deed = 'wash';
    } else if (!this.isAttic && chances.chance(style.flowers)) {
      addFlowerBox(house, opening);
      this.deed = 'water';
    }
  }

  canHavePeople() {
    const { angles, deed } = this;
    if (this.floor >= FLOORS_WITH_PEOPLE || this.isLit || this.isLong) {
      return false;
    }

    if (this.hasBars || this.isAttic) {
      return false;
    }

    return (
      deed === 'wash' ||
      deed === 'water' ||
      (!!angles && (this.isShut || angles.every((angle) => angle > LIES_FLAT)))
    );
  }

  offerToPeople() {
    const { angles, house, opening, pattern } = this;
    const { front, town, wall } = house;
    if (!town.windowPlaces || !this.canHavePeople()) {
      return;
    }

    const [x, y, z] = front.at(this.middle, opening.bottom, 0);
    town.windowPlaces.push({
      kind: this.deed,
      x,
      y,
      z,
      n: wall.n,
      w: pattern.width,
      h: this.height,
      bars: pattern.rows,
      framed: house.hasFramedWindows,
      frame: house.frame,
      tint: house.shutterWood,
      angles: angles && (front.isMirrored ? [...angles].reverse() : angles),
      glass: this.glazing,
      leaves: this.shutterFaces,
      line: this.line,
    });
  }
}

export { addUpperFloors };
