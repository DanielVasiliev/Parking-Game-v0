// The two daycares: the nursery of the mothers' and infants' welfare on the small western square, and
// the kindergarten on the way home. Paper flowers and the children's drawings hang in their windows.

import {
  addDrawing,
  addPaperFlower,
  addSchoolSign,
  drawInfant,
  drawRing,
} from './children-things.js';
import { PLAIN, lettering } from './public-front.js';
import { addStreetWindows } from './schools.js';

const BLUE = '#2f5577';
const GREEN = '#3f6a4c';
const WINDOW = [1.25, 1.55]; // metres
const ON_GLASS = -0.172; // between the glass and the bars of the window

/** What the children made, stuck to the glass from inside. Every window has something else. */
function decorateWindows({ house }, alongs, floors) {
  const { chances, front, groundFloor, storey } = house;
  for (let floor = 0; floor < floors; floor++) {
    const foot = groundFloor + floor * storey + 0.85;
    alongs.forEach((along, column) => {
      chances.startPart(400 + floor * 20 + column);
      for (const side of [-1, 1]) {
        const middle = along + side * 0.3;
        const low = [middle, foot + 0.3 + chances.random() * 0.12, ON_GLASS];
        const high = [middle + 0.04, foot + 0.78 + chances.random() * 0.1, ON_GLASS];
        addDrawing(front, low, chances);
        addPaperFlower(front, high, 0.13 + chances.random() * 0.05, chances);
      }
    });
  }
}

function addWindows(front) {
  const { house } = front;
  const { floors, left, width } = house;
  addStreetWindows(house);
  const alongs = [1, 3, 5].map((sixth) => left + (width * sixth) / 6);
  front.addUpperRows(alongs, ...WINDOW, true);
  decorateWindows(front, alongs, floors);
}

/** The name over the whole front. */
function addName(front, lines, ink, [width, height]) {
  const { groundFloor, left, right } = front.house;
  const band = [groundFloor - 0.55, groundFloor + 0.05];
  front.addBase(0.75);
  front.addBand(band);
  const look = { font: PLAIN, gap: 0.16, ink };
  const middle = [(left + right) / 2, (band[0] + band[1]) / 2, 0.056];
  front.hangPicture(middle, [width, height], lettering(lines, look));
}

function buildNursery(front) {
  const { door, house } = front;
  const { left } = house;
  const street = house.streetAt(door.c);
  addWindows(front);
  addName(front, ['ASILO NIDO O.N.M.I.'], BLUE, [6.4, 0.46]);
  front.hangPicture([door.c, street + 3.17, 0.03], [0.62, 0.62], drawInfant);
  addSchoolSign(front, [left + 0.25, house.streetAt(left + 0.25) + 2.7]);
  front.addLanternOfHouse();
}

function buildKindergarten(front) {
  const { house } = front;
  const { left, right } = house;
  const street = Math.max(house.streetAt(left), house.streetAt(right));
  addWindows(front);
  addName(front, ['SCUOLA MATERNA'], GREEN, [5.2, 0.46]);
  front.hangPicture([(left + right) / 2, street + 3.05, 0.02], [6.6, 0.55], drawRing);
  addSchoolSign(front, [left + 0.25, house.streetAt(left + 0.25) + 2.7]);
  front.addLanternOfHouse();
}

export { buildKindergarten, buildNursery };
