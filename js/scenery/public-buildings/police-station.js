// The police station of the quarter, in an old palazzo beside the theatre: bars on every window near
// the street, a flag over the door and a blue lamp that says what it is.

import { made, shaded } from '../colors.js';
import { PLAIN, SERIF, lettering } from './public-front.js';

const NAME = 'COMMISSARIATO DI PUBBLICA SICUREZZA';
const BLUE = '#1f3f78';
const PAPERS = [
  [-0.24, 0.17, 0.3, 0.42, '#e3dcc6'],
  [0.12, 0.2, 0.26, 0.36, '#d8cfb4'],
  [-0.2, -0.24, 0.34, 0.3, '#e8e2d0'],
  [0.2, -0.22, 0.3, 0.4, '#dcd2b8'],
];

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

/** Notices and wanted people, behind glass. */
function addNoticeBoard(front, middle) {
  const wood = made('wood', '#3f2a1e');
  const up = 1.95;
  front.box([middle - 0.52, middle + 0.52], [up - 0.55, up + 0.55], [0, 0.07], wood);
  const cloth = made('cloth', '#4c5a48');
  front.box([middle - 0.46, middle + 0.46], [up - 0.49, up + 0.49], [0.07, 0.072], cloth, 'f');
  for (const [along, higher, width, height, color] of PAPERS) {
    const across = [middle + along - width / 2, middle + along + width / 2];
    const paper = made('paper', color);
    const heights = [up + higher - height / 2, up + higher + height / 2];
    front.box(across, heights, [0.072, 0.075], paper, 'f');
    const line = [up + higher + height * 0.22, up + higher + height * 0.32];
    front.box([across[0] + 0.05, across[1] - 0.05], line, [0.075, 0.076], shaded(paper, 0.3), 'f');
  }
}

export { buildPoliceStation };
