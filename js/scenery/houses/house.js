// One house: what is known of it, and the tools that all its parts are built with. The parts have
// files of their own, and house-rows.js puts them together.

import { dice } from '../../numbers.js';
import { groundFloor } from '../../town/house-fronts.js';
import { made, shaded } from '../colors.js';
import { Front } from './front.js';
import { HouseDice } from './house-dice.js';
import { groundAt, sharedLook } from './house-look.js';
import { RoofShape } from './roof-shape.js';

const SHUTTERS = ['#4d3427', '#5d4030', '#42302a', '#66503c', '#4a5746', '#3e4a42', '#6b5a48'];
const HUT_COATS = [null, null, 'boards', 'sheets', null, 'sheets'];
const BOARDS = ['#8a7a64', '#5f5344', '#94826a', '#6e6a5e'];
const ROOF_SHEETS = ['#8a8478', '#7d6a58', '#8b6a50', '#767872', '#94897a'];

class House {
  /**
   * "town" is { city, isDark, doorsInTown, doors, lights, plants, shops, washing, windowPlaces },
   * see house-rows.js. "plot" is from js/town/house-fronts.js, "skins" has a Skin for each material.
   */
  constructor(town, plot, skins) {
    this.town = town;
    this.plot = plot;
    this.wall = plot.wall;
    this.left = plot.from; // along the wall
    this.right = plot.to;
    this.width = plot.to - plot.from;
    this.middle = (plot.from + plot.to) / 2;
    this.own = plot.own; // the shops, courtyards and scaffolding
    this.chances = new HouseDice(plot);
    Object.assign(this, sharedLook(town.city, plot, this.chances));
    this.shellDice = dice(this.seed + 3); // for what covers the walls, and the roof
    this.isHut = !!this.style.isHut;
    this.front = new Front(plot.wall, skins, this.foot, this.plasterShift);
    this.bottom = Math.min(this.streetAt(this.left), this.streetAt(this.right)) - 0.4;
    this.setWear(skins);
    this.chooseMaterials();
    this.coat = this.isHut ? this.chooseCoat() : null;
    this.roof = new RoofShape(plot.roof, this.top, [this.left, this.right]);
    this.openings = []; // the holes in the wall: { left, right, bottom, top, isShop }
    this.groundFloorPlan = groundFloor(town.city, plot);
  }

  /** The height of the street in front of the wall, from the foot of the house. */
  streetAt(along) {
    return groundAt(this.town.city, this.wall, along) - this.foot;
  }

  /** Walls are darker near the street and under the roof, and the poorer the more worn. */
  setWear({ pane, trim, wall }) {
    for (const skin of [wall, trim, pane]) {
      skin.foot = this.foot;
      skin.top = this.top;
    }

    const { poor, rich } = this.style;
    const wear = this.isHut
      ? 0.95
      : Math.min(1, Math.max(0, 0.5 - 0.5 * rich + 0.5 * poor + (this.shellDice() - 0.5) * 0.24));
    wall.wear = 100 + Math.round(100 * wear);
  }

  chooseMaterials() {
    const { chances, style } = this;
    this.plinth = shaded(this.plaster, 0.74);
    this.stone = chances.made('stone', chances.pick(['#cdc1a8', '#c5b79c', '#d3cab6']), 0.05);
    this.greyStone = chances.made('stone', '#a79c88', 0.05);
    this.iron = made('metal', '#2a2826');
    this.shutterWood = chances.made('louver', chances.pick(style.shutter || SHUTTERS), 0.04);
    const frames = ['#d9d0bc', '#cfc4ac', '#6a4c36', '#8a7a62'];
    this.frame = chances.made('wood', chances.pick(frames), 0.05); // of the windows
    this.hasStoneBands = chances.chance(style.stoneBands);
    this.hasFramedWindows = chances.chance(style.framedWindows);
    this.isBare = chances.chance(style.bareWalls); // no shutters and no balconies
    this.hasStoneBlocks = chances.chance(0.3); // round the doors
  }

  /** What a hut is nailed over with, { color, width } in metres, or null. */
  chooseCoat() {
    const { chances, luck, shellDice } = this;
    const kind = HUT_COATS[Math.floor((luck * 7 + shellDice() * 3) % 6)];
    if (kind === 'boards') {
      const color = BOARDS[Math.floor(shellDice() * BOARDS.length)];
      return { color: chances.made('boards', color, 0.05), width: 0.19 };
    }

    if (kind === 'sheets') {
      const color = ROOF_SHEETS[Math.floor(shellDice() * ROOF_SHEETS.length)];
      return { color: chances.made('ribs', color, 0.05), width: 0.82 };
    }

    return null;
  }

  // ---------- for the parts

  addOpening(opening) {
    this.openings.push(opening);
    return opening;
  }

  /** One bunch of leaves or blossoms. "picture" and the rest are those of plants.js. */
  addLeaf(place, size, color, picture, count, looks) {
    this.town.plants.add(...this.front.at(...place), size, color, picture, count, looks);
  }
}

export { House, ROOF_SHEETS };
