// The station's signs with painted letters on enamel, and its clocks.

import { PALE_STONE, STONE, made, paint } from '../colors.js';
import { arcSteps } from './masonry.js';

const FONT = '"Gill Sans", "Trebuchet MS", "Liberation Sans", Arial, sans-serif';
const FULL_TURN = Math.PI * 2;

/** "isTurned" is for a sign that looks away from the square. */
function addStationSign(house, text, size, place, look = {}) {
  const { back = '#ddd3b8', ink = '#3a3128', isTurned = false } = look;
  const canvas = drawSign(text, size, back, ink);
  const material = { roughness: 0.6, emissiveIntensity: house.isDark ? 0.07 : 0 };
  house.hangPicture(canvas, size, place, material, { isTurned }).receiveShadow = true;
}

function drawSign(text, [width, height], back, ink) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = Math.round((512 * height) / width);
  const context = canvas.getContext('2d');
  context.fillStyle = back;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.strokeStyle = ink;
  context.lineWidth = 5;
  context.strokeRect(6, 6, canvas.width - 12, canvas.height - 12);
  context.fillStyle = ink;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  let size = canvas.height * 0.6;
  context.font = `600 ${size}px ${FONT}`;
  while (context.measureText(text).width > canvas.width * 0.88) {
    size *= 0.95;
    context.font = `600 ${size}px ${FONT}`;
  }

  context.fillText(text, canvas.width / 2, canvas.height * 0.53);
  return canvas;
}

// The next trains, by time of day: where to, or in the evening where from.
const TRAINS = {
  sunrise: ['Terni 5.20', 'Avezzano 5.50', 'Chiusi 6.20', 'Terni 6.55'],
  noon: ['Chiusi 12.10', 'Terni 13.05', 'Avezzano 13.40', 'Orte 14.15'],
  sunset: ['Chiusi 17.40', 'Avezzano 18.10', 'Terni 18.45', 'Terni 19.20'],
  night: ['Orte 21.50', 'Terni 22.35', '', ''],
};
const BOARD = [1.36, 0.84];

/** A black board with the next trains in white paint and chalk. */
function addTrainBoard(house, place) {
  const time = house.timeName ?? 'noon';
  const canvas = drawTrains(time === 'sunset' ? 'ARRIVI' : 'PARTENZE', TRAINS[time]);
  const look = { roughness: 0.85, emissiveIntensity: house.isDark ? 0.07 : 0 };
  house.hangPicture(canvas, BOARD, place, look).receiveShadow = true;
}

function drawTrains(title, trains) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = Math.round((512 * BOARD[1]) / BOARD[0]);
  const { height, width } = canvas;
  const context = canvas.getContext('2d');
  context.fillStyle = '#4a3423';
  context.fillRect(0, 0, width, height);
  context.fillStyle = '#23261f';
  context.fillRect(14, 14, width - 28, height - 28);
  context.fillStyle = '#e8dfc8';
  context.textBaseline = 'middle';
  context.textAlign = 'center';
  context.font = `600 46px ${FONT}`;
  context.fillText(title, width / 2, 46);
  context.fillRect(40, 74, width - 80, 3);
  context.font = `40px ${FONT}`;
  trains.forEach((train, row) => {
    const [town, hour = ''] = train.split(' ');
    const up = 106 + row * 53;
    context.textAlign = 'left';
    context.fillText(town, 44, up);
    context.textAlign = 'right';
    context.fillText(hour, width - 44, up);
  });
  return canvas;
}

/**
 * A clock face with its hands; nobody has checked it against the time of day. "side" is 1 when it
 * looks at the square, -1 when it looks at the platform.
 */
function addClock(house, [along, up, out], radius, side) {
  const { isDark } = house;
  const looks = [0, 0, side];
  const on = (angle, distance, lift) => [
    along + Math.sin(angle) * distance * side,
    up + Math.cos(angle) * distance,
    out + side * lift,
  ];
  const rim = radius + 0.13;
  const dial = isDark ? paint('#e8cf98') : made('paper', '#ece4cf');
  for (const [from, to] of arcSteps(28, FULL_TURN)) {
    const ring = [on(from, radius, 0), on(to, radius, 0), on(to, rim, 0), on(from, rim, 0)];
    house.sheet('trim', ring, looks, PALE_STONE);
    const edge = [on(from, rim, 0), on(to, rim, 0), on(to, rim, -0.12), on(from, rim, -0.12)];
    house.sheet('trim', edge, [Math.sin(from) * side, Math.cos(from), 0], STONE);
    const slice = [on(0, 0, -0.02), on(from, radius, -0.02), on(to, radius, -0.02)];
    house.triangle(isDark ? 'glow' : 'trim', slice, looks, dial);
  }

  const ink = paint('#26211c');
  // A straight mark on the dial, from one distance to the other.
  const addBar = (angle, start, end, halfWidth, lift) => {
    const [x, y] = [Math.sin(angle) * side, Math.cos(angle)];
    const corner = (distance, aside) => [
      along + x * distance + y * aside,
      up + y * distance - x * aside,
      out + side * lift,
    ];
    const bar = [
      corner(start, -halfWidth),
      corner(start, halfWidth),
      corner(end, halfWidth),
      corner(end, -halfWidth),
    ];
    house.sheet('trim', bar, looks, ink);
  };

  for (let hour = 0; hour < 12; hour++) {
    const isQuarter = hour % 3 === 0;
    const start = radius * (isQuarter ? 0.78 : 0.86);
    const width = radius * (isQuarter ? 0.032 : 0.018);
    addBar((hour * Math.PI) / 6, start, radius * 0.95, width, 0);
  }

  addBar(4.05, -radius * 0.15, radius * 0.52, radius * 0.045, 0.012);
  addBar(1.05, -radius * 0.18, radius * 0.8, radius * 0.03, 0.02);
}

export { addClock, addStationSign, addTrainBoard };
