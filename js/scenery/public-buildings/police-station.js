// The police station of the quarter, in an old palazzo beside the theatre: bars on every window near
// the street, a flag over the door and a blue lamp that says what it is.

import { made } from '../colors.js';
import { addNoticeBoard } from './notice-board.js';
import { PLAIN, SERIF, lettering } from './public-front.js';

const NAME = 'COMMISSARIATO DI PUBBLICA SICUREZZA';
const BLUE = '#1f3f78';

function buildPoliceStation(front) {
  const { door, house } = front;
  const { groundFloor, groundFloorPlan, left, right, top } = house;
  const alongs = groundFloorPlan.openings.map(({ c }) => c);
  const street = house.streetAt(door.c);
  for (const along of alongs) {
    if (along !== door.c) {
      house.chances.startPart(200 + Math.round(along));
      const curtain = house.chances.random();
      front.addWindow(along, 1.15, [1.35, 2.95], { curtain, hasBars: true });
    }
  }

  front.addUpperRows(alongs, 1.1, 1.75);
  front.addPortal(street + 3.05);
  front.addBase(0.95);
  const band = [groundFloor - 0.45, groundFloor + 0.1];
  front.addBand(band);
  front.addQuoins([band[1] + 0.15, top - 0.35]);
  const look = { font: SERIF, ink: '#4a3a22', shade: '#a2946f' };
  const middle = (left + right) / 2;
  const height = (band[0] + band[1]) / 2;
  front.hangPicture([middle, height, 0.056], [9.4, 0.46], lettering([NAME], look));

  const lamp = lettering(['POLIZIA'], { back: BLUE, edge: '#e9edf2', font: PLAIN, ink: '#f4f6f8' });
  const beside = door.c + 1.32;
  front.addLightBox([beside, street + 2.72], [1.05, 0.36], lamp, made('metal', '#26436f'));
  addNoticeBoard(front, (alongs[1] + alongs[2]) / 2);
  front.addLantern((alongs[2] + alongs[3]) / 2, groundFloor - 0.95);
}

export { buildPoliceStation };
