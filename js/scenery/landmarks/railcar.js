// The railcar of the forties at the little station, in brown and cream. What it does is in
// js/traffic/railway.js. It has its own space: x along the platform, y up from the rails, z
// towards the platform.

import { clamp } from '../../numbers.js';
import { sittingPassenger } from '../../people/figure.js';
import { Shapes } from '../../picture/shapes.js';
import { withSurface } from '../../picture/surfaces.js';
import { PLAN, stationFrame } from '../../town/station-plan.js';

const T = THREE;
const BROWN = '#6b4030';
const CREAM = '#c8b489';
const LINE = '#7a2e22';
const ROOF = '#6b6259';
const FRAME = '#4b4238'; // of the windows
const LINING = '#8a6844'; // inside
const DARK_IRON = '#302b26';
const CLEAR = '#ffffff';
const SIDE = 1.46; // half the width
const STRAIGHT = 10.35; // where the rounded ends begin
const HALF = PLAN.halfLength;
// Heights.
const SKIRT = 0.62;
const SILL = 1.98;
const HEAD = 2.8; // of the windows
const WINDOW_TOP = HEAD + 0.08;
const EAVES = 3.02;
const FLOOR = PLAN.carFloor - PLAN.railHeight;
const HALF_DOOR = 0.42;
const PANE = { bottom: 2.07, top: 2.79 }; // of the doors
const DOOR_TRAVEL = 0.86;
const BAY = 1.36; // metres from window to window
const WINDOWS = Array.from({ length: 12 }, (_, i) => [(i - 6) * BAY + 0.13, (i - 5) * BAY - 0.13]);
const FIRST_BENCH = -7.48;
const ROOF_PIECES = 26; // across
const NOSE = [STRAIGHT, 10.8, 11.2, 11.55, 11.85, 12.08, 12.22, HALF];
const VISIBLE_WITHIN = 150; // metres
const SIDES = [-1, 1];
const FACING = [0, 1, 2, 0, 2, 3]; // the corners of two triangles, and the same from behind
const TURNED = [0, 2, 1, 0, 3, 2];
// [bench, who it is, side]
const PASSENGERS = [
  [1, 5, 1],
  [4, 8, 1],
  [6, 3, -1],
  [9, 6, 1],
  [10, 0, -1],
];

// And those who are in both cars at sunrise and sunset.
const COMMUTERS = [
  [0, 7, -1],
  [2, 9, 1],
  [3, 4, -1],
  [5, 2, -1],
  [7, 1, 1],
  [8, 6, -1],
  [11, 3, 1],
];

class Railcar {
  /** "station" is its entry in the town's data. */
  constructor({ city, conditions, isDark }, station) {
    this.station = station;
    this.root = new T.Group();
    this.car = new T.Group();
    const [x, z] = stationFrame(station).at(PLAN.stop, PLAN.track);
    this.root.position.set(x, city.smooth(station.x, station.z) + PLAN.railHeight, z);
    this.root.rotation.y = stationFrame(station).front;
    this.root.add(this.car);
    const materials = makeMaterials(isDark, conditions.isWet);
    this.addBody(materials);
    this.doors = this.addDoors(materials);
    this.addPassengers(PASSENGERS);
  }

  /** At sunrise and sunset there are more people in it, and a second car behind it. */
  lengthen() {
    this.commuters = this.addPassengers(COMMUTERS);
    this.second = this.car.clone();
    this.root.add(this.second);
    // the leaves of the doors are at the same places among the children of both
    this.doors.push(
      ...this.doors.map((door) => ({
        ...door,
        leaf: this.second.children[this.car.children.indexOf(door.leaf)],
      })),
    );
  }

  /** The train is as long as the railway says. */
  setLength(isLong) {
    if (isLong && !this.second) {
      this.lengthen();
    }

    if (this.second) {
      this.second.visible = isLong;
      this.commuters.forEach((figure) => (figure.visible = isLong));
    }
  }

  addBody(materials) {
    const parts = {
      paint: new Shapes().madeOf('metal'),
      grime: new Shapes().madeOf('metal'),
      cabin: new Shapes(),
      glass: new Shapes(),
    };
    for (const side of SIDES) {
      addSide(parts, side);
    }

    addEnds(parts);
    addUnderside(parts.grime);
    addCabin(parts.cabin);
    for (const [name, shapes] of Object.entries(parts)) {
      const mesh = new T.Mesh(shapes.geometry(), materials[name]);
      mesh.castShadow = name !== 'glass';
      mesh.receiveShadow = true;
      this.car.add(mesh);
    }
  }

  /** The doors slide along the inside of the wall: { leaf, along, side }. */
  addDoors(materials) {
    const wood = makeDoorLeaf();
    const pane = new Shapes()
      .box(0, (PANE.bottom + PANE.top) / 2, 0, 0.6, PANE.top - PANE.bottom, 0.008, CLEAR)
      .geometry();
    const doors = [];
    for (const side of SIDES) {
      for (const along of PLAN.doors) {
        const leaf = new T.Group();
        leaf.add(new T.Mesh(wood, materials.paint), new T.Mesh(pane, materials.glass));
        leaf.position.set(along, 0, side * (SIDE - 0.075));
        leaf.rotation.y = side < 0 ? Math.PI : 0;
        this.car.add(leaf);
        doors.push({ leaf, along, side });
      }
    }

    return doors;
  }

  addPassengers(passengers) {
    const figures = [];
    for (const [bench, look, side] of passengers) {
      const figure = sittingPassenger(look);
      if (figure) {
        const looksBack = bench % 2 === 0;
        const along = FIRST_BENCH + bench * BAY + (looksBack ? -0.02 : 0.02);
        figure.position.set(along, FLOOR - 0.02, side * 0.92);
        figure.rotation.y = looksBack ? -Math.PI / 2 : Math.PI / 2;
        this.car.add(figure);
        figures.push(figure);
      }
    }

    return figures;
  }

  /** "railway" says where the train is, "eye" is the place of the camera. */
  update(railway, seconds, eye) {
    if (!railway) {
      return;
    }

    const { car, root, station } = this;
    const distance = Math.hypot(eye.x - station.x, eye.z - station.z);
    const isOutside = railway.cars.some(
      (stop) => Math.abs(railway.offset + stop) < PLAN.end + HALF + 4,
    );
    root.visible = distance < VISIBLE_WITHIN && isOutside;
    if (!root.visible) {
      return;
    }

    railway.clock = (railway.clock || 0) + seconds;
    this.setLength(railway.cars.length > 1);
    [car, this.second].forEach((each, i) => {
      if (each && railway.cars[i] !== undefined) {
        const clock = railway.clock + i * 1.7;
        each.position.x = railway.offset + railway.cars[i] - PLAN.stop;
        each.position.y = Math.sin(clock * 3.1) * 0.004 * Math.min(1, railway.speed);
        each.rotation.x = Math.sin(clock * 2.3) * 0.0035 * Math.min(1, railway.speed / 3);
      }
    });
    for (const { leaf, along, side } of this.doors) {
      const open = side > 0 ? railway.doorsOpen : 0; // only towards the platform
      leaf.position.x = along + open * -Math.sign(along) * DOOR_TRAVEL;
    }
  }
}

/** Paint, grime, cabin and glass; the tram has the same. */
function makeMaterials(isDark, isWet) {
  const paint = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: isWet ? 0.3 : 0.42,
    metalness: 0.08,
    side: T.DoubleSide,
  });
  return {
    paint: withSurface(paint, 'car', { settle: true }),
    grime: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0.1 }),
    cabin: new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.85,
      emissive: '#ffc98a',
      emissiveIntensity: isDark ? 0.16 : 0,
    }),
    glass: new T.MeshStandardMaterial({
      color: isDark ? '#ffdfa8' : '#53605f',
      roughness: 0.06,
      metalness: 0,
      transparent: true,
      opacity: isDark ? 0.3 : 0.42,
      depthWrite: false,
      side: T.DoubleSide,
      emissive: isDark ? '#ffbe6e' : '#000',
      emissiveIntensity: 0.35,
    }),
  };
}

// ---------- the long sides

function addSide(parts, side) {
  const { glass, grime, paint } = parts;
  const z = side * (SIDE - 0.025);
  const addStrip = ([left, right], [bottom, top], color) =>
    paint.box((left + right) / 2, (bottom + top) / 2, z, right - left, top - bottom, 0.05, color);
  // The wall between the openings, which are in order from left to right.
  const addWall = (openings, up, color) => {
    let left = -STRAIGHT;
    for (const [from, to] of openings) {
      addStrip([left, from], up, color);
      left = to;
    }

    addStrip([left, STRAIGHT], up, color);
  };

  const doorways = PLAN.doors.map((along) => [along - HALF_DOOR, along + HALF_DOOR]);
  addWall(doorways, [SKIRT, SILL - 0.16], BROWN);
  addWall(doorways, [SILL - 0.16, SILL - 0.11], LINE);
  addWall(doorways, [SILL - 0.11, SILL], CREAM);
  addStrip([-STRAIGHT, STRAIGHT], [WINDOW_TOP, EAVES], CREAM);
  for (const [i, along] of PLAN.doors.entries()) {
    addStrip(doorways[i], [SKIRT, SKIRT + 0.1], BROWN);
    addStepAndHandles(grime, along, side);
  }

  const openings = [...doorways, ...WINDOWS].sort((a, b) => a[0] - b[0]);
  addWall(openings, [SILL, WINDOW_TOP], CREAM);
  for (const across of WINDOWS) {
    addWindow({ glass, grime }, across, side);
  }
}

function addStepAndHandles(grime, along, side) {
  grime.box(along, 0.5, side * (SIDE - 0.02), 0.7, 0.035, 0.3, '#3a3530');
  for (const x of [-0.33, 0.33]) {
    grime.box(along + x, 0.62, side * (SIDE - 0.02), 0.03, 0.25, 0.03, '#3a3530');
  }

  for (const x of [-HALF_DOOR - 0.07, HALF_DOOR + 0.07]) {
    grime.box(along + x, 1.75, side * (SIDE + 0.05), 0.025, 0.9, 0.025, '#b9a878');
  }
}

function addWindow({ glass, grime }, [left, right], side) {
  const middle = (left + right) / 2;
  const width = right - left;
  const up = (SILL + HEAD) / 2 + 0.04;
  const height = HEAD - SILL + 0.08;
  const z = side * (SIDE - 0.025);
  glass.box(middle, up, side * (SIDE - 0.035), width, height, 0.008, CLEAR);
  for (const along of [left + 0.02, right - 0.02]) {
    grime.box(along, up, z, 0.035, height, 0.06, FRAME);
  }

  for (const bar of [SILL + 0.02, HEAD - 0.2, HEAD + 0.06]) {
    grime.box(middle, bar, z, width, 0.035, 0.06, FRAME);
  }
}

// ---------- the rounded ends and the roof. Rings of points go from the skirt on one side over the
// roof to the skirt on the other. Towards the nose the rings get narrower.

/** One ring, as [height, out]. */
function hullRing() {
  const wall = [
    [SKIRT, 1],
    [SILL - 0.16, 1],
    [SILL, 1],
    [WINDOW_TOP, 0.985],
    [EAVES, 0.965],
  ];
  const roof = [];
  for (let i = 1; i < ROOF_PIECES; i++) {
    const angle = Math.PI * (1 - i / ROOF_PIECES);
    roof.push([EAVES + Math.sin(angle) * 0.5, Math.cos(angle) * SIDE * 0.965]);
  }

  const left = wall.map(([up, part]) => [up, -SIDE * part]);
  const right = wall.map(([up, part]) => [up, SIDE * part]);
  return [...left, ...roof, ...right.reverse()];
}

/** Where a point of the straight body goes in the rounded end. */
function rounded(x, y, z) {
  const part = clamp((Math.abs(x) - STRAIGHT) / (HALF - STRAIGHT), 0, 1);
  const narrow = Math.sqrt(Math.max(0, 1 - part ** 2.6));
  const lean = Math.max(0, y - SILL) * 0.24 * part;
  const flat = 0.35 + 0.65 * Math.sqrt(1 - part * part * 0.9);
  return [
    Math.sign(x) * (Math.abs(x) - lean),
    y > EAVES ? EAVES + (y - EAVES) * flat : y,
    z * (0.52 + 0.48 * narrow),
  ];
}

function addPatch(shapes, corners, order, color) {
  const patch = new T.BufferGeometry();
  const positions = order.flatMap((i) => corners[i]);
  patch.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  patch.computeVertexNormals();
  shapes.add(patch, color);
}

function hullColor(bottom, top) {
  if (top <= SILL - 0.15) {
    return BROWN;
  }

  return bottom >= EAVES - 0.001 ? ROOF : CREAM;
}

function addEnds(parts) {
  const { glass, paint } = parts;
  const ring = hullRing();
  for (const end of SIDES) {
    for (let i = 0; i + 1 < NOSE.length; i++) {
      for (let j = 0; j + 1 < ring.length; j++) {
        const corners = [
          rounded(end * NOSE[i], ...ring[j]),
          rounded(end * NOSE[i], ...ring[j + 1]),
          rounded(end * NOSE[i + 1], ...ring[j + 1]),
          rounded(end * NOSE[i + 1], ...ring[j]),
        ];
        const heights = [ring[j][0], ring[j + 1][0]];
        const middle = (heights[0] + heights[1]) / 2;
        const isWindow = middle > SILL && middle < HEAD && i > 0 && i < 6;
        const color = isWindow ? CLEAR : hullColor(Math.min(...heights), Math.max(...heights));
        addPatch(isWindow ? glass : paint, corners, end > 0 ? FACING : TURNED, color);
      }
    }
  }

  addStraightRoof(paint, ring);
  for (const end of SIDES) {
    addNose(parts, end);
  }
}

/** The roof between the two ends. */
function addStraightRoof(paint, ring) {
  for (let j = 0; j + 1 < ring.length; j++) {
    const [up0, out0] = ring[j];
    const [up1, out1] = ring[j + 1];
    if (Math.max(up0, up1) <= EAVES) {
      continue;
    }

    for (let piece = 0; piece < 6; piece++) {
      const from = -STRAIGHT + (piece * STRAIGHT) / 3;
      const to = from + STRAIGHT / 3;
      const corners = [
        [from, up0, out0],
        [from, up1, out1],
        [to, up1, out1],
        [to, up0, out0],
      ];
      addPatch(paint, corners, FACING, ROOF);
    }
  }
}

/** The flat nose: windscreen, grille, lamps and buffers. */
function addNose({ cabin, glass, grime, paint }, end) {
  const half = 0.52 * SIDE;
  const x = end * (HALF - 0.02);
  const addPane = (shapes, [bottom, top], [left, right], lift, color) => {
    const [below] = rounded(end * HALF, bottom, 0);
    const [above] = rounded(end * HALF, top, 0);
    const corners = [
      [below + end * lift, bottom, left],
      [below + end * lift, bottom, right],
      [above + end * lift, top, right],
      [above + end * lift, top, left],
    ];
    addPatch(shapes, corners, end > 0 ? TURNED : FACING, color);
  };

  const windscreen = [SILL, WINDOW_TOP];
  addPane(paint, [SKIRT, SILL - 0.16], [-half, half], 0, BROWN);
  addPane(paint, [SILL - 0.16, SILL], [-half, half], 0, CREAM);
  addPane(glass, windscreen, [-half + 0.03, -0.03], 0, CLEAR);
  addPane(glass, windscreen, [0.03, half - 0.03], 0, CLEAR);
  for (const z of [-half, 0, half]) {
    addPane(paint, windscreen, [z - 0.035, z + 0.035], 0.004, CREAM);
  }

  addPane(paint, [WINDOW_TOP, EAVES], [-half, half], 0, CREAM);
  addPane(paint, [EAVES, EAVES + 0.2], [-half * 0.97, half * 0.97], 0, ROOF);
  for (let i = 0; i < 9; i++) {
    grime.box(x + end * 0.03, 0.84 + i * 0.095, 0, 0.04, 0.045, 1.02, '#8b8372');
  }

  grime.box(x + end * 0.012, 1.22, 0, 0.03, 0.9, 1.1, '#211d1a');
  const lamp = end > 0 ? '#fff0c8' : '#7a1f18'; // white in front, red at the back
  for (const z of [-0.72, 0.72]) {
    grime.disc(x - end * 0.02, 1.5, z * 0.9, 0.13, 0.12, '#b9b2a0', 'x', 18);
    cabin.disc(x + end * 0.045, 1.5, z * 0.9, 0.1, 0.02, lamp, 'x', 16);
  }

  for (const z of [-0.78, 0.78]) {
    grime.disc(x + end * 0.12, 0.98 - 0.12, z, 0.07, 0.5, '#3a3632', 'x', 10);
    grime.disc(x + end * 0.38, 0.98 - 0.12, z, 0.19, 0.04, '#4a4540', 'x', 18);
  }

  grime.box(x + end * 0.12, 0.72, 0, 0.24, 0.12, 0.14, '#2b2825');
}

// ---------- under the floor, inside, and the doors

/** Frames, wheels and tanks, and the vents on the roof. */
function addUnderside(grime) {
  grime.box(0, 0.92, 0, 19.6, 0.3, 2.2, '#2a2622');
  for (const x of [-7.9, 7.9]) {
    for (const z of [-1.02, 1.02]) {
      grime.box(x, 0.52, z, 3, 0.2, 0.1, DARK_IRON);
      for (const wheel of [-1.15, 1.15]) {
        grime.disc(x + wheel, 0.455, z * 0.77, 0.455, 0.12, '#4a4038', 'z', 24);
        grime.disc(x + wheel, 0.455, z * 0.98, 0.14, 0.16, '#26221e', 'z', 12);
        grime.box(x + wheel, 0.53, z, 0.26, 0.3, 0.16, DARK_IRON);
      }

      for (const spring of [-0.35, 0.35]) {
        grime.disc(x + spring, 0.6, z, 0.08, 0.34, '#3a342d', 'y', 10);
      }
    }

    grime.box(x, 0.6, 0, 0.4, 0.22, 2, DARK_IRON);
  }

  for (const [x, width, z] of [
    [-3.6, 1.8, 0.8],
    [-1.2, 1.4, 0.8],
    [1.4, 2, 0.8],
    [4, 1.5, 0.8],
    [-2.5, 2.2, -0.8],
    [2.6, 2.6, -0.8],
  ]) {
    grime.box(x, 0.62, z, width, 0.42, 0.7, '#38322c');
  }

  for (const x of [-9.4, -4.4, 1.2, 5.6, 9.2]) {
    grime.box(x, 3.55, 0, 0.7, 0.1, 0.5, '#5c544b');
  }
}

/** Floor, ceiling, lining, and benches in facing pairs. */
function addCabin(cabin) {
  cabin.madeOf('wood').box(0, FLOOR - 0.03, 0, 23, 0.06, 2.7, '#5a4632');
  cabin.madeOf().box(0, EAVES + 0.05, 0, 20.6, 0.04, 2.75, '#cfc3a4');
  for (const side of SIDES) {
    const middle = (FLOOR + SILL) / 2;
    cabin.box(0, middle, side * (SIDE - 0.115), 17, SILL - FLOOR, 0.03, LINING);
  }

  for (const side of SIDES) {
    for (const x of [-8.75, 8.75]) {
      cabin.box(x, 2.1, side * 0.92, 0.05, 1.8, 0.85, LINING);
    }
  }

  for (const x of [-11, 11]) {
    cabin.box(x, 1.95, 0, 0.05, 1.5, 1.9, '#3a2d22');
  }

  // No two faces lie in the same place, or they would flicker: the seat ends in front of the back,
  // the headrest stands out all round, and all of it stays clear of the lining.
  cabin.madeOf('cloth');
  for (let bench = 0; bench < 12; bench++) {
    for (const side of SIDES) {
      const x = FIRST_BENCH + bench * BAY;
      const way = bench % 2 ? 1 : -1; // from the seat to its back
      const back = x + way * 0.28;
      const z = side * 0.85;
      cabin.box(x - way * 0.005, FLOOR + 0.4, z, 0.48, 0.12, 0.88, '#6f4a2c');
      cabin.box(back, FLOOR + 0.8, z, 0.08, 0.84, 0.9, '#6f4a2c');
      cabin.box(back, FLOOR + 1.22, z, 0.12, 0.12, 0.94, '#b9a98a');
    }
  }
}

function makeDoorLeaf() {
  const leaf = new Shapes().madeOf('metal');
  // One above the other, so that no two colours share a place and flicker.
  const addStrip = ([bottom, top], [left, right], colour) =>
    leaf.box((left + right) / 2, (bottom + top) / 2, 0, right - left, top - bottom, 0.035, colour);
  const full = [-0.42, 0.42];
  addStrip([0.67, SILL - 0.16], full, BROWN);
  addStrip([SILL - 0.16, SILL - 0.11], full, LINE);
  addStrip([SILL - 0.11, PANE.bottom], full, CREAM);
  addStrip([PANE.bottom, PANE.top], [-0.42, -0.3], CREAM);
  addStrip([PANE.bottom, PANE.top], [0.3, 0.42], CREAM);
  addStrip([PANE.top, 2.89], full, CREAM);
  leaf.box(0.3, 1.7, 0.03, 0.03, 0.16, 0.03, '#b9a878');
  return leaf.geometry();
}

export { Railcar, makeMaterials };
