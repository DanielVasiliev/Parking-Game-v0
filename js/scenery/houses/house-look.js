// What can be told of a house from far away: how high it is, how many floors, which color.

import { styleOf, wealthOf } from '../../town/house-styles.js';
import { paint } from '../colors.js';
import { PUBLIC_LOOKS } from '../public-buildings/public-looks.js';
import { HouseDice } from './house-dice.js';

const PLASTER = [
  '#c79a62',
  '#bf8450',
  '#b5745c',
  '#c6ab82',
  '#d6c8a6',
  '#bb8a6c',
  '#ceb47e',
  '#b7a082',
  '#ab9780',
  '#cbb092',
  '#c08e74',
  '#d2b98c',
];

/** The place "along" a wall, a hand's breadth in front of it. */
function groundAt(city, wall, along) {
  const x = wall.a[0] + wall.u[0] * along;
  const z = wall.a[1] + wall.u[1] * along;
  return city.ground(x + wall.n[0] * 0.3, z + wall.n[1] * 0.3);
}

function floorCount({ floorChances, isHut }, luck) {
  if (isHut) {
    return 0;
  }

  const [one, two] = floorChances;
  return luck < one ? 1 : luck < two ? 2 : 3;
}

/** The ground floor must be high enough for what is in it. */
function leastGroundFloor(isHut, own) {
  if (own.some((thing) => thing.kind === 'court')) {
    return 3.75;
  }

  return isHut && own.length ? 3.3 : 0;
}

/** The dice are thrown for every house, so that what comes after stays the same. */
function plasterOf(style, chances, ofPublic) {
  const usual = chances.color(chances.pick(style.plaster || PLASTER), 0.06);
  return ofPublic ? paint(ofPublic.plaster) : usual;
}

/**
 * Gives { seed, luck, foot, groundFloor, storey, floors, top, style, plaster, plasterShift, isSite }.
 * "foot" is the height of the street, and all others are heights above it. "floors" are those above
 * the ground floor, and "storey" is how high each of them is.
 */
function lookOf(city, plot, chances = new HouseDice(plot)) {
  const { from, own, to, wall } = plot;
  const style = styleOf(city, plot);
  const height = style.isHut ? 2.35 + chances.random() * 0.75 : 3.45 + chances.random() * 0.35;
  const ofPublic = PUBLIC_LOOKS[plot.publicKind];
  const groundFloor = ofPublic?.groundFloor ?? Math.max(height, leastGroundFloor(style.isHut, own));
  const storey = style.floorHeight + chances.random() * 0.3;
  const usualFloors = floorCount(style, chances.random());
  const floors = ofPublic?.floors ?? usualFloors;
  return {
    seed: chances.seed,
    luck: wealthOf(city, plot).luck,
    foot: groundAt(city, wall, (from + to) / 2),
    groundFloor,
    storey,
    floors,
    top: groundFloor + floors * storey + 0.35,
    style,
    plasterShift: [chances.random() * 5, chances.random() * 5], // so that no two walls look the same
    plaster: plasterOf(style, chances, ofPublic),
    isSite: own.some((thing) => thing.kind === 'site'),
  };
}

/** The house that this one is part of, or the house itself. */
const headOf = (plot) => (plot.like ? headOf(plot.like) : plot);

/** The same for a house round the corner of another one: they look like one building. */
function sharedLook(city, plot, chances) {
  const look = lookOf(city, plot, chances);
  const head = headOf(plot);
  if (head === plot) {
    return look;
  }

  const { floors, foot, groundFloor, plaster, seed, storey, style, top } = lookOf(city, head);
  const higher = foot - look.foot;
  return {
    ...look,
    floors,
    groundFloor: groundFloor + higher,
    plaster,
    seed,
    storey,
    style,
    top: top + higher,
  };
}

export { groundAt, headOf, lookOf, sharedLook };
