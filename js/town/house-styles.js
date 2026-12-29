// How people build and live in each part of town, and what money does to a house.

import { between, ease } from '../numbers.js';

// Shares are chances from 0 to 1. "floorChances" is how likely a house has only one floor above
// the ground floor, and how likely at most two; the others have three. "floorHeight" is in metres.
const STYLES = {
  // the streets with the shops: tall and proper, narrow railings in front of long windows
  main: {
    floorChances: [0.04, 0.3],
    floorHeight: 3.1,
    framedWindows: 0.92,
    stoneBands: 0.8,
    windowHoods: 0.5,
    windowRailings: 0.2,
    windowBars: 0,
    washing: 0,
    flowers: 0.22,
    climbingPlants: 0.07,
    gates: 0.1,
    mouldedEaves: 0.75,
    bareWalls: 0,
  },
  // around the church: old, low and overgrown, iron bars downstairs
  hill: {
    floorChances: [0.2, 0.8],
    floorHeight: 2.9,
    framedWindows: 0.5,
    stoneBands: 0.4,
    windowHoods: 0.1,
    windowRailings: 0.07,
    windowBars: 0.16,
    washing: 0.1,
    flowers: 0.4,
    climbingPlants: 0.34,
    gates: 0.04,
    mouldedEaves: 0.3,
    bareWalls: 0.05,
    plaster: ['#c79a62', '#d6c8a6', '#ceb47e', '#cbb092', '#d2b98c', '#c6ab82'],
    shutter: ['#4d3427', '#5d4030', '#4a5746', '#66503c'],
  },
  // where families live
  upper: {
    floorChances: [0.08, 0.55],
    floorHeight: 2.95,
    framedWindows: 0.6,
    stoneBands: 0.55,
    windowHoods: 0.16,
    windowRailings: 0.13,
    windowBars: 0.05,
    washing: 0.2,
    flowers: 0.45,
    climbingPlants: 0.24,
    gates: 0.04,
    mouldedEaves: 0.45,
    bareWalls: 0,
  },
  // behind the market: many floors, little plaster work, washing at every other window
  folk: {
    floorChances: [0.05, 0.3],
    floorHeight: 2.75,
    framedWindows: 0.28,
    stoneBands: 0.3,
    windowHoods: 0.04,
    windowRailings: 0.1,
    windowBars: 0.1,
    washing: 0.34,
    flowers: 0.22,
    climbingPlants: 0.1,
    gates: 0.14,
    mouldedEaves: 0.15,
    bareWalls: 0.1,
    plaster: ['#b5745c', '#bf8450', '#c08e74', '#bb8a6c', '#c79a62', '#b7a082', '#b0654c'],
    shutter: ['#4a5746', '#3e4a42', '#4d3427', '#6b5a48'],
  },
  // under repair: shutters taken off, old plaster knocked away
  site: {
    floorChances: [0, 1],
    floorHeight: 2.95,
    framedWindows: 0,
    stoneBands: 0,
    windowHoods: 0,
    windowRailings: 0,
    windowBars: 0,
    washing: 0,
    flowers: 0,
    climbingPlants: 0,
    gates: 0,
    mouldedEaves: 1,
    bareWalls: 1,
    plaster: ['#cdb48a'],
  },
  // workshops: low, plain, bars instead of shutters, wide gates
  works: {
    floorChances: [0.55, 0.95],
    floorHeight: 2.8,
    framedWindows: 0.08,
    stoneBands: 0.2,
    windowHoods: 0,
    windowRailings: 0,
    windowBars: 0.5,
    washing: 0.07,
    flowers: 0.05,
    climbingPlants: 0.06,
    gates: 0.42,
    mouldedEaves: 0.05,
    bareWalls: 0.6,
    plaster: ['#ab9780', '#b7a082', '#a8957a', '#b08a6c', '#9f927e'],
    shutter: ['#42302a', '#4a5746', '#5b5a52'],
  },
  // built overnight along the southern edge: loose blocks, boards and roofing sheets
  shack: {
    isHut: true,
    floorChances: [1, 1],
    floorHeight: 2.8,
    framedWindows: 0,
    stoneBands: 0,
    windowHoods: 0,
    windowRailings: 0,
    windowBars: 0,
    washing: 0,
    flowers: 0,
    climbingPlants: 0,
    gates: 0.16,
    mouldedEaves: 0,
    bareWalls: 1,
    plaster: ['#a08f78', '#9a8d7a', '#ab9474'],
    shutter: ['#5b5a52'],
  },
};
// What money does to a house, whatever its kind. A town says how well off each place is, from 0
// to 1 ("wealth"); between the ends rich and poor houses stand side by side.
const RICH = {
  framedWindows: 0.97,
  stoneBands: 0.9,
  windowHoods: 0.45,
  windowRailings: 0.3,
  windowBars: 0.02,
  washing: 0,
  flowers: 0.55,
  climbingPlants: 0.12,
  mouldedEaves: 0.95,
  bareWalls: 0,
};
const POOR = {
  framedWindows: 0.06,
  stoneBands: 0.08,
  windowHoods: 0,
  windowRailings: 0.03,
  windowBars: 0.2,
  washing: 0.55,
  flowers: 0.06,
  climbingPlants: 0.03,
  mouldedEaves: 0.03,
  bareWalls: 0.3,
};
const NEAT = {
  plaster: [
    '#e2d2ac',
    '#d9b98a',
    '#d8a986',
    '#e6dcc6',
    '#d3b083',
    '#cf9c80',
    '#d5cdb8',
    '#dcc9a8',
    '#c9b79c',
  ],
  shutter: ['#40584a', '#56685c', '#66553f', '#4a5a54'],
};
const WORN = {
  plaster: ['#a8957a', '#9f8a70', '#a67f62', '#9c8f7c', '#ad8a66', '#978671', '#a47660'],
  shutter: ['#4d4036', '#59584c', '#4b5148', '#6b5f50'],
};

const middleOf = ({ wall, from, to }) => {
  const s = (from + to) / 2;
  return [wall.a[0] + wall.u[0] * s, wall.a[1] + wall.u[1] * s];
};

/**
 * How far a house stands to either side: { rich, poor } from 0 to 1, and "luck", which makes two
 * neighbours differ. "house" needs a wall, from and to, see house-fronts.js.
 */
export function wealthOf(city, house) {
  const { wall, from } = house;
  const wealth = city.def.wealth?.(...middleOf(house)) ?? 0.5;
  const number = Math.sin(wall.a[0] * 12.9 + wall.a[1] * 78.2 + from * 37.7) * 43758.5;
  const luck = number - Math.floor(number);
  const spread = (luck - 0.5) * 0.35;
  return {
    luck,
    rich: ease((wealth - 0.56) / 0.36 + spread * (wealth > 0.56)),
    poor: ease((0.46 - wealth) / 0.36 + spread * (wealth < 0.46)),
  };
}

/** One of STYLES, changed by the wealth of the house: also has "rich" and "poor". */
export function styleOf(city, house) {
  const { from, to, own } = house;
  const has = (kind) => own.some((thing) => thing.kind === kind);
  if (has('site')) {
    return { ...STYLES.site, rich: 0, poor: 0 };
  }

  const isShackLand = city.def.district?.(...middleOf(house)) === 'shack';
  const { luck, rich, poor } = wealthOf(city, house);
  // here and there a real house stands among the shacks
  const isRealHouse = luck < 0.17 && to - from > 4.4 && !own.length;
  if (isShackLand && !has('court') && !has('osteria') && !isRealHouse) {
    return { ...STYLES.shack, rich: 0, poor: 1 };
  }

  const district = city.def.district?.(...middleOf(house));
  const base = STYLES[isShackLand ? 'works' : district] || STYLES.main;
  const style = { ...base, rich, poor, ...(isShackLand ? { floorChances: [1, 1] } : {}) };
  const isRich = rich > 0;
  const change = Math.max(rich, poor);
  const extreme = isRich ? RICH : POOR;
  for (const key in extreme) {
    style[key] = between(base[key], extreme[key], change * 0.9);
  }

  if (change > 0.15 + luck * 0.6) {
    Object.assign(style, isRich ? NEAT : WORN);
  }

  return style;
}
