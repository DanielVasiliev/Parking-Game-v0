// The bell tower of the church: plain below, an open belfry on top, and a bell that swings.

import { Skin } from '../skin.js';
import { PALE_STONE, STONE, made, paint, shaded } from '../colors.js';
import { ARCH_STEPS, arcSteps, onCircle } from './masonry.js';

const T = THREE;
const OUT = -5.4; // the middle of the tower
const HALF = 2.1; // of its width
const FOOT = 5; // it begins inside the church
const WALL = 0.5; // how thick the belfry's walls are
const FULL_TURN = 6.283;
const SIDES = [-1, 1];
// [radius, height] of the bell, from the top.
const BELL = [
  [0.12, 1.15],
  [0.26, 1.05],
  [0.34, 0.7],
  [0.42, 0.3],
  [0.58, 0],
];

/**
 * The four sides of a square tower: for each one a tool that takes places as seen from that side,
 * from the middle of the tower.
 */
function fourSides(house, along, out) {
  return [0, 1, 2, 3].map((quarter) => {
    const cos = Math.round(Math.cos((quarter * Math.PI) / 2));
    const sin = Math.round(Math.sin((quarter * Math.PI) / 2));
    const place = ([s, up, o]) => [along + s * cos + o * sin, up, out - s * sin + o * cos];
    const direction = ([s, up, o]) => [s * cos + o * sin, up, -s * sin + o * cos];
    return {
      quarter,
      sheet: (material, places, normal, color, uv) =>
        house.sheet(material, places.map(place), direction(normal), color, uv),
    };
  });
}

function addChurchTower(house, floor, plaster, sidePlaster) {
  const along = house.half - 2.35;
  const belfry = floor + 16.2;
  const top = belfry + 4.6;
  house.setHeights(top + 6, 6);
  for (const side of fourSides(house, along, OUT)) {
    addShaft(side, belfry, plaster);
    for (const up of [belfry - 6, belfry, top]) {
      addMoulding(side, up);
    }

    addOpening(side, belfry, top, plaster, sidePlaster);
    const roof = [
      [-HALF - 0.4, top + 0.36, HALF + 0.4],
      [HALF + 0.4, top + 0.36, HALF + 0.4],
      [0, top + 3.4, 0],
      [0, top + 3.4, 0],
    ];
    side.sheet('roof', roof, [0, 0.6, 0.8], paint('#f4ece4'), [0, 0, 1.2, 1]);
  }

  const inside = [along - HALF + 0.1, along + HALF - 0.1];
  const deep = [OUT - HALF + 0.1, OUT + HALF - 0.1];
  const floorColor = shaded(sidePlaster, 0.5);
  house.box('trim', inside, [belfry + 0.4, belfry + 0.5], deep, floorColor, 't');
  house.box('trim', inside, [top + 0.1, top + 0.2], deep, shaded(sidePlaster, 0.4), 'd');
  const beam = [along - 1.6, along + 1.6];
  house.box('trim', beam, [top - 1, top - 0.8], [OUT - 0.1, OUT + 0.1], made('wood', '#4a3626'));
  addBell(house, along, top);
  const iron = made('metal', '#2a2722');
  const thin = [OUT - 0.03, OUT + 0.03];
  house.box('trim', [along - 0.03, along + 0.03], [top + 3.2, top + 4.9], thin, iron);
  house.box('trim', [along - 0.3, along + 0.3], [top + 4.2, top + 4.26], thin, iron);
}

/** An upright face on one side of the tower. */
function addFlat(side, [left, right], [bottom, top], out, color, material = 'wall') {
  const places = [
    [left, bottom, out],
    [right, bottom, out],
    [right, top, out],
    [left, top, out],
  ];
  side.sheet(material, places, [0, 0, 1], color);
}

function addShaft(side, top, plaster) {
  const up = [FOOT, top];
  addFlat(side, [-HALF, HALF], up, HALF, plaster);
  addFlat(side, [-HALF, -HALF + 0.5], up, HALF + 0.06, STONE, 'trim');
  addFlat(side, [HALF - 0.5, HALF], up, HALF + 0.06, STONE, 'trim');
}

function addMoulding(side, up) {
  for (const [bottom, top, reach] of [
    [0, 0.16, 0.12],
    [0.16, 0.36, 0.3],
  ]) {
    const edge = HALF + reach;
    addFlat(side, [-edge, edge], [up + bottom, up + top], edge, PALE_STONE, 'trim');
    const level = (height, inner) => [
      [-edge, up + height, edge],
      [edge, up + height, edge],
      [HALF, up + height, inner],
      [-HALF, up + height, inner],
    ];
    side.sheet('trim', level(top, HALF - 0.2), [0, 1, 0], PALE_STONE);
    side.sheet('trim', level(bottom, HALF), [0, -1, 0], shaded(PALE_STONE, 0.8));
  }
}

/** One wall of the belfry, with the tall opening through which the bell is heard. */
function addOpening(side, belfry, top, plaster, sidePlaster) {
  const half = 0.85;
  const foot = belfry + 0.9;
  const spring = top - 1.5;
  const back = HALF - WALL;
  addFlat(side, [-HALF, -half], [belfry, top], HALF, plaster);
  addFlat(side, [half, HALF], [belfry, top], HALF, plaster);
  addFlat(side, [-half, half], [belfry, foot], HALF, plaster);
  const sill = [
    [-half, foot, HALF],
    [half, foot, HALF],
    [half, foot, back],
    [-half, foot, back],
  ];
  side.sheet('trim', sill, [0, 1, 0], PALE_STONE);
  for (const end of SIDES) {
    const jamb = [
      [end * half, foot, HALF],
      [end * half, spring, HALF],
      [end * half, spring, back],
      [end * half, foot, back],
    ];
    side.sheet('wall', jamb, [-end, 0, 0], sidePlaster);
  }

  for (const [from, to] of arcSteps(ARCH_STEPS)) {
    const start = onCircle(0, spring, half, from);
    const end = onCircle(0, spring, half, to);
    const above = [
      [...end, HALF],
      [...start, HALF],
      [start[0], top, HALF],
      [end[0], top, HALF],
    ];
    side.sheet('wall', above, [0, 0, 1], plaster);
    const under = [
      [...start, HALF],
      [...end, HALF],
      [...end, back],
      [...start, back],
    ];
    side.sheet('wall', under, [-Math.cos(from), -Math.sin(from), 0], sidePlaster);
    const frame = [
      [...start, HALF + 0.06],
      [...end, HALF + 0.06],
      [...onCircle(0, spring, half + 0.2, to), HALF + 0.06],
      [...onCircle(0, spring, half + 0.2, from), HALF + 0.06],
    ];
    side.sheet('trim', frame, [0, 0, 1], PALE_STONE);
  }
}

/**
 * The bell hangs from its beam and swings, see church-bells.js. So it has a mesh of its own, in a
 * group with its middle at the beam.
 */
function addBell(house, along, top) {
  const bronze = made('metal', '#6d5a34');
  const everythingElse = house.skins.trim;
  const skin = new Skin();
  skin.foot = everythingElse.foot;
  skin.top = everythingElse.top;
  house.skins.trim = skin;
  for (let ring = 0; ring + 1 < BELL.length; ring++) {
    for (let i = 0; i < 14; i++) {
      const from = (i / 14) * FULL_TURN;
      const to = ((i + 1) / 14) * FULL_TURN;
      const pointAt = ([radius, up], angle) => [
        along + Math.cos(angle) * radius,
        top - 2.15 + up,
        OUT + Math.sin(angle) * radius,
      ];
      const places = [
        pointAt(BELL[ring], from),
        pointAt(BELL[ring], to),
        pointAt(BELL[ring + 1], to),
        pointAt(BELL[ring + 1], from),
      ];
      house.sheet('trim', places, [Math.cos(from), 0.2, Math.sin(from)], bronze);
    }
  }

  house.skins.trim = everythingElse;
  const { trim } = house.materials;
  const mesh = new T.Mesh(skin.mesh(trim).geometry, trim);
  const [x, y, z] = house.at(along, top - 0.9, OUT);
  mesh.position.set(-x, -y, -z);
  mesh.castShadow = true;
  const bell = new T.Group();
  bell.add(mesh);
  bell.name = 'bell';
  bell.position.set(x, y, z);
  bell.userData.axis = new T.Vector3(house.alongX, 0, house.alongZ);
  house.group.add(bell);
}

export { addChurchTower, fourSides };
