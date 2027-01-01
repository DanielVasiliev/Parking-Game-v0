// The two schools. The elementary school has the whole east side of the square with the bank: three
// houses under one roof line, with a door for the boys and one for the girls, as they still had then.
// The middle school stands on the main street. Nobody is in them at night.

import { addBarredWindow } from '../houses/ground-floor.js';
import { addHopscotch, addSchoolSign } from './children-things.js';
import { addNoticeBoard } from './notice-board.js';
import { SERIF, lettering } from './public-front.js';

const CARVED = { font: SERIF, gap: 0.18, ink: '#4a3a22', shade: '#a2946f' };
const CLASS_WINDOW = [1.5, 1.9]; // metres: light for the classrooms
const CHALK = [3, 2.9]; // metres from the left end of the wall and away from it

/** Three rows of classroom windows with the same space between them, whatever the ground floor has. */
function addClassrooms(front) {
  const { left, width } = front.house;
  const alongs = [1, 3, 5].map((sixth) => left + (width * sixth) / 6);
  front.addUpperRows(alongs, ...CLASS_WINDOW, true);
}

/** Everything at the street stays where the house had it. */
function addStreetWindows(house) {
  house.groundFloorPlan.openings.forEach(({ c, kind }, i) => {
    if (kind === 'window') {
      house.chances.startPart(200 + i);
      addBarredWindow(house, c);
    }
  });
}

function addStonework(front, band) {
  front.addBase(0.95);
  front.addBand(band);
  front.addQuoins([band[1] + 0.15, front.house.top - 0.35]);
}

/** A name carved over a door. */
function nameDoor(front, door, name) {
  const { house } = front;
  const opening = house.openings.find(({ left, right }) => left < door.c && right > door.c);
  const top = house.streetAt(door.c) + 3.05;
  front.addPortal(top, opening);
  const plate = [door.c, top + 0.2, 0.02];
  front.hangPicture(plate, [1.7, 0.3], lettering([name], CARVED));
}

function buildSchool(front) {
  const { house } = front;
  const { groundFloor, groundFloorPlan, left, plot, right } = house;
  const doors = groundFloorPlan.openings.filter(({ kind }) => kind === 'door');
  const part = plot.publicPart;
  const band = [groundFloor - 0.6, groundFloor + 0.05];
  addStreetWindows(house);
  addClassrooms(front);
  addStonework(front, band);
  if (part === 1) {
    const name = lettering(['SCUOLA ELEMENTARE E. DE AMICIS'], CARVED);
    const middle = [(left + right) / 2, (band[0] + band[1]) / 2, 0.056];
    front.hangPicture(middle, [7.4, 0.5], name);
    addNoticeBoard(front, (doors[0].c + doors[1].c) / 2);
  } else {
    // from the street the boys go in on the right and the girls on the left
    nameDoor(front, doors[0], part === 0 ? 'MASCHILE' : 'FEMMINILE');
  }

  if (part === 2) {
    addHopscotch(front, [left + CHALK[0], CHALK[1]]);
  }

  if (part === 0) {
    addSchoolSign(front, [left + 0.3, house.streetAt(left + 0.3) + 3.5]);
  }

  front.addLanternOfHouse();
}

function buildMiddleSchool(front) {
  const { door, house } = front;
  const { groundFloor, groundFloorPlan, left, right } = house;
  const band = [groundFloor - 0.55, groundFloor + 0.05];
  addStreetWindows(house);
  addClassrooms(front);
  addStonework(front, band);
  front.addPortal(house.streetAt(door.c) + 3.05);
  const middle = [(left + right) / 2, (band[0] + band[1]) / 2, 0.056];
  front.hangPicture(middle, [7.2, 0.5], lettering(['SCUOLA MEDIA STATALE'], CARVED));
  const [first, second] = groundFloorPlan.openings.filter(({ kind }) => kind === 'window');
  addNoticeBoard(front, (first.c + second.c) / 2);
  addSchoolSign(front, [right - 0.25, house.streetAt(right - 0.25) + 2.7]);
  front.addLanternOfHouse();
}

export { addStreetWindows, buildMiddleSchool, buildSchool };
