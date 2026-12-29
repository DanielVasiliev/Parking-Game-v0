// A six-sided street lantern on a curled iron bracket.

import { LAMPLIGHT, LAMP_OFF, made, paint } from '../colors.js';

const IRON = made('metal', '#201f1c');
const REACH = 0.72; // metres from the wall
const SIDES = 6;

function addLantern(house) {
  const { front, groundFloor, groundFloorPlan, isHut, left } = house;
  if (isHut) {
    // no wall is high enough, so it hangs on a post
    const post = made('wood', '#5e4c3a');
    front.tube([left + 0.3, 0, 0.04], [left + 0.3, 3.75, 0.04], 0.05, post, 7);
    buildLantern(house, left + 0.3, 3.2);
    return;
  }

  const { columns, step } = groundFloorPlan;
  const between = left + step * Math.round(columns / 2); // two windows
  const along = between > left + 0.4 && columns > 1 ? between : left + 0.3;
  buildLantern(house, along, groundFloor - 0.55);
}

function buildLantern({ front, town }, along, up) {
  const bracket = up + 0.42;
  const foot = bracket - 0.52;
  addBracket(front, along, bracket);
  const glass = paint(town.isDark ? LAMPLIGHT : LAMP_OFF);
  const shell = (material, from, to, color, lift) =>
    addShell(front, material, along, from, to, color, lift);
  shell('glow', [0.085, foot], [0.135, foot + 0.33], glass, -0.1);
  shell('trim', [0.16, foot + 0.33], [0.05, foot + 0.44], IRON, 1.2);
  shell('trim', [0.05, foot + 0.44], [0.035, foot + 0.5], IRON, 0.5);
  shell('trim', [0.03, foot - 0.05], [0.09, foot], IRON, -0.8);
  for (let i = 0; i < SIDES; i++) {
    const from = corner(along, 0.09, foot, i);
    front.tube(from, corner(along, 0.14, foot + 0.33, i), 0.008, IRON, 4);
  }

  front.tube([along, foot + 0.48, REACH], [along, bracket + 0.02, REACH], 0.009, IRON, 4);
  town.lights.push({
    p: front.at(along, foot + 0.12, REACH),
    wall: front.at(along, up, 0.02),
    n: front.dir(0, 0, 1),
  });
}

function addBracket(front, along, up) {
  front.box('trim', [along - 0.05, along + 0.05], [up - 0.42, up + 0.1], [0, 0.025], IRON);
  front.tube([along, up, 0.02], [along, up + 0.02, REACH], 0.014, IRON, 6);
  const curve = (i) => [
    along,
    up - 0.36 + 0.36 * Math.sin((i / 8) * 1.45),
    0.03 + 0.5 * (1 - Math.cos((i / 8) * 1.5)),
  ];
  for (let i = 1; i < 9; i++) {
    front.tube(curve(i - 1), curve(i), 0.011, IRON, 5);
  }

  const curl = (i) => {
    const angle = i * 0.62;
    const radius = 0.085 - 0.0062 * i;
    return [along, up - 0.1 + Math.sin(angle) * radius, 0.17 + Math.cos(angle) * radius];
  };

  for (let i = 1; i < 12; i++) {
    front.tube(curl(i - 1), curl(i), 0.008, IRON, 4);
  }
}

function corner(along, radius, up, i) {
  const angle = (i / SIDES) * Math.PI * 2 + 0.52;
  return [along + Math.cos(angle) * radius, up, REACH + Math.sin(angle) * radius];
}

/** Six faces between two rings of [radius, up]. "lift" is how much they look upwards. */
function addShell(front, material, along, [lowRadius, low], [highRadius, high], color, lift) {
  for (let i = 0; i < SIDES; i++) {
    const places = [
      corner(along, lowRadius, low, i + 1),
      corner(along, lowRadius, low, i),
      corner(along, highRadius, high, i),
      corner(along, highRadius, high, i + 1),
    ];
    const middle = ((i + 0.5) / SIDES) * Math.PI * 2 + 0.52;
    front.sheet(material, places, [Math.cos(middle), lift, Math.sin(middle)], color);
  }
}

export { addLantern, buildLantern };
