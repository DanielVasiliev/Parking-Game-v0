// The doctors of the health insurance, beside the small square in the upper town: clean pale plaster,
// milk glass below, the staff and the snake over the door, and a lit sign for emergencies.

import { made } from '../colors.js';
import { PLAIN, SERIF, lettering } from './public-front.js';

const GREEN = '#2f5a4c';

function buildClinic(front) {
  const { door, house } = front;
  const { groundFloor, groundFloorPlan, left, right, top } = house;
  const alongs = groundFloorPlan.openings.map(({ c }) => c);
  const street = house.streetAt(door.c);
  for (const along of alongs) {
    if (along !== door.c) {
      // curtains keep out who looks in from the street
      front.addWindow(along, 1.7, [1.4, 2.95], { curtain: 0.02, rows: 2 });
    }
  }

  front.addUpperRows(alongs, 1.5, 1.7);
  front.addPortal(street + 3.05);
  front.addBase(0.95);
  const band = [groundFloor - 0.45, groundFloor + 0.1];
  front.addBand(band);
  front.addQuoins([band[1] + 0.15, top - 0.35]);
  const look = { font: SERIF, gap: 0.2, ink: GREEN, shade: '#a2946f' };
  const height = (band[0] + band[1]) / 2;
  const name = lettering(['POLIAMBULATORIO I.N.A.M.'], look);
  front.hangPicture([(left + right) / 2, height, 0.056], [7.6, 0.46], name);

  const sign = { back: '#f1efe4', edge: '#a8281e', font: PLAIN, gap: 0.08, ink: '#a8281e' };
  const lamp = lettering(['PRONTO', 'SOCCORSO'], sign);
  const beside = door.c + 1.36;
  front.addLightBox([beside, street + 2.6], [0.95, 0.52], lamp, made('metal', '#d8d4c6'));
  const [first] = house.openings;
  // between the windows of the first floor
  const between = [(alongs[0] + alongs[1]) / 2, groundFloor + 1.75, 0.02];
  front.hangPicture(between, [1.05, 1.05], drawStaff);
  addHours(front, first.left - 0.95);
}

/** A round stone with the staff of the god of healing and the snake around it. */
function drawStaff(context, size) {
  const middle = size / 2;
  const disc = (radius, color) => {
    context.fillStyle = color;
    context.beginPath();
    context.arc(middle, middle, size * radius, 0, Math.PI * 2);
    context.fill();
  };

  disc(0.49, '#8f8468');
  disc(0.47, '#d8ccb0');
  disc(0.41, '#8f8468');
  disc(0.4, '#c6b896');
  context.lineCap = 'round';
  const stroke = (width, color, shift, draw) => {
    context.strokeStyle = color;
    context.lineWidth = size * width;
    context.save();
    context.translate(shift, shift);
    context.beginPath();
    draw();
    context.stroke();
    context.restore();
  };

  const staff = () => {
    context.moveTo(middle, size * 0.2);
    context.lineTo(middle, size * 0.82);
  };

  const snake = () => {
    for (let i = 0; i <= 60; i++) {
      const part = i / 60;
      const swing = Math.sin(part * Math.PI * 3.6) * (0.13 - 0.05 * part);
      const x = middle + size * swing;
      const y = size * (0.27 + 0.5 * part);
      context[i ? 'lineTo' : 'moveTo'](x, y);
    }
  };

  for (const [shift, dark, light] of [
    [size * 0.012, '#7c7054', '#7c7054'],
    [0, '#efe6cd', '#e2d7b9'],
  ]) {
    stroke(0.035, dark, shift, staff);
    stroke(0.05, light, shift, snake);
  }
}

/** A marble plate with the hours, where there is room for it beside the door. */
function addHours(front, along) {
  if (along - 0.3 < front.house.left) {
    return;
  }

  const look = { back: '#e6e2d6', font: SERIF, gap: 0.05, ink: '#3a372f' };
  const plate = lettering(['ORARIO', '8 - 13', '15 - 19'], look);
  front.box([along - 0.2, along + 0.2], [1.5, 1.95], [0, 0.03], made('stone', '#dcd8cc'));
  front.hangPicture([along, 1.725, 0.035], [0.38, 0.43], plate);
}

export { buildClinic };
