// The town map behind the map button: a folded paper sheet drawn from the town's own data, with the
// car as a triangle that points where it is heading. North is up.

import { clamp } from '../numbers.js';
import * as Plan from '../town/street-plan.js';
import { PITCH, placeOnGround } from '../town/training-ground.js';
import { TRAM, placeAlong } from '../town/tram-line.js';

const INK = '#4a3b2c';
const ROAD = '#e9dcbc';
const PAPER = '#efe4ca';
const HOUSE = '#cf9f6e';
const HOUSE_EDGE = '#8d6440';
const LANDMARK = '#b06a40';
const TRAINING_EARTH = '#c9ab7c';
const CHALK = 'rgba(255,250,236,.85)';
const LEAF_EDGE = '#5c6b3e';
const ROUTE = '#a8402f';
const ROUTE_EDGE = '#fff6df';
const CAR = '#2f5f8a';
const RIVAL = '#5a5148';
const TRAM_GREEN = '#4f7a4a';
const AWNINGS = ['#5d7a52', '#a8503c', '#b98a4e', '#5f7480'];

// The part of the town on the sheet, in metres.
const WEST = -72;
const EAST = 414;
const NORTH = 0;
const SOUTH = 332;
const WIDTH = EAST - WEST;
const HEIGHT = SOUTH - NORTH;
const MARGIN = 12; // how far the sheet can be dragged past its edge
const SHEET_SCALE = 5; // pixels per metre on the sheet
const CLOSEST = 9; // the same on the screen, zoomed in

// What is written on the map: the name, how deep the building is drawn, and how far back from its
// front the name stands.
const LANDMARKS = {
  church: { name: 'Chiesa', depth: 24, nameBack: 12 },
  bank: { name: 'Banco', depth: 14, nameBack: 7 },
  office: { name: 'Finanza', depth: 14, nameBack: 7 },
  theatre: { name: 'Teatro', depth: 14, nameBack: 7 },
  station: { name: 'Stazione', nameBack: -4 }, // has no outline of its own
  convent: { name: 'Convento', depth: 14, nameBack: 7 },
  mostra: { name: 'Fontana', depth: 4, nameBack: -9 },
  police: { name: 'Polizia', depth: 10, nameBack: 5 },
  fire: { name: 'Pompieri', depth: 10, nameBack: 5 },
  clinic: { name: 'Ambulatorio', depth: 10, nameBack: 5 },
  school: { name: 'Scuola', depth: 9, nameBack: 4.5 },
  middleSchool: { name: 'Scuola media', depth: 10, nameBack: 5 },
  nursery: { name: 'Asilo nido', depth: 10, nameBack: 5 },
  kindergarten: { name: 'Scuola materna', depth: 10, nameBack: 5 },
};

function trace(context, points, isClosed) {
  context.beginPath();
  points.forEach(([x, z], i) => (i ? context.lineTo(x, z) : context.moveTo(x, z)));
  if (isClosed) {
    context.closePath();
  }
}

// ---------- the sheet, drawn once
/** An empty canvas on which one unit is a metre. */
function makeSheet() {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  canvas.width = WIDTH * SHEET_SCALE;
  canvas.height = HEIGHT * SHEET_SCALE;
  context.setTransform(SHEET_SCALE, 0, 0, SHEET_SCALE, -WEST * SHEET_SCALE, -NORTH * SHEET_SCALE);
  context.lineJoin = 'round';
  return { canvas, context };
}

function drawLine(context, points, width, color) {
  trace(context, points);
  context.lineCap = 'butt';
  context.lineWidth = width;
  context.strokeStyle = color;
  context.stroke();
}

function drawArea(context, points, color, edge) {
  trace(context, points, true);
  context.fillStyle = color;
  context.fill();
  if (edge) {
    context.lineWidth = 0.5;
    context.strokeStyle = edge;
    context.stroke();
  }
}

function drawDisc(context, { x, z }, radius, color, edge) {
  context.beginPath();
  context.arc(x, z, radius, 0, 2 * Math.PI);
  context.fillStyle = color;
  context.fill();
  context.lineWidth = 0.4;
  context.strokeStyle = edge;
  context.stroke();
}

function drawBox(context, { x, z, heading = 0, width, length }, color, edge) {
  context.save();
  context.translate(x, z);
  context.rotate(heading);
  context.fillStyle = color;
  context.fillRect(-width / 2, -length / 2, width, length);
  if (edge) {
    context.lineWidth = 0.35;
    context.strokeStyle = edge;
    context.strokeRect(-width / 2, -length / 2, width, length);
  }

  context.restore();
}

/** Streets, houses, sidewalks, stairs, trees and stalls. */
function drawTown(town, sidewalks) {
  const { canvas, context } = makeSheet();
  drawGround(context, town.surfaces, sidewalks);
  drawHouses(context, town);
  town.stairs.forEach((stairs) => drawStairs(context, stairs));
  const sights = [...town.landmarks, ...town.publicBuildings];
  sights.forEach((sight) => drawLandmark(context, sight));
  drawGasStation(context, town.gasStation);
  drawTramTrack(context, town.tramLine);
  drawTramTrack(context, town.tramLoop);
  drawTramTrack(context, town.tramLink);
  drawTrainingGround(context, town.trainingGround);
  for (const arch of town.arches) {
    drawLine(context, [arch.a, arch.b], arch.deep, 'rgba(141,100,64,.55)');
  }

  town.props.forEach((prop) => drawProp(context, prop));
  cutOut(context, town);
  return canvas;
}

function drawGround(context, surfaces, sidewalks) {
  context.fillStyle = ROAD;
  context.fillRect(WEST, NORTH, WIDTH, HEIGHT);
  for (const surface of surfaces) {
    if (surface.path) {
      drawLine(context, surface.path, surface.wide, '#c9bfa8');
    } else if (!surface.r && surface.type === 'gravel') {
      const { x0, z0, x1, z1 } = surface;
      context.fillStyle = '#d3c094';
      context.fillRect(x0, z0, x1 - x0, z1 - z0);
    }
  }

  for (const { wall, kerb } of sidewalks) {
    drawArea(context, [...wall, ...kerb.slice().reverse()], '#f6eed9');
  }
}

function drawHouses(context, { blocks, landmarks }) {
  // One building nobody asks about gets a plain wall.
  const quiet = landmarks.find((landmark) => landmark.kind === 'palazzo');
  const isOutsideQuiet = ([pointX, pointZ]) => {
    const x = pointX - quiet.x;
    const z = pointZ - quiet.z;
    const [frontX, frontZ] = quiet.n;
    return (
      Math.abs(x * frontZ - z * frontX) > quiet.w / 2 + 0.3 ||
      Math.abs(x * frontX + z * frontZ) > quiet.step - 0.2
    );
  };

  for (const block of blocks) {
    drawArea(context, quiet ? block.filter(isOutsideQuiet) : block, HOUSE, HOUSE_EDGE);
  }

  // Where the houses around the town were cut in two.
  drawBox(context, { x: 150, z: 18.8, width: 1.4, length: 15.4 }, HOUSE);
  drawBox(context, { x: 150, z: 306, width: 1.4, length: 13 }, HOUSE);
}

function drawStairs(context, { a: [fromX, fromZ], b: [toX, toZ], wide }) {
  const length = Math.hypot(toX - fromX, toZ - fromZ);
  const dirX = (toX - fromX) / length;
  const dirZ = (toZ - fromZ) / length;
  const half = wide / 2;
  for (let along = 3; along < length - 3; along += 1.7) {
    const x = fromX + dirX * along;
    const z = fromZ + dirZ * along;
    const step = [
      [x + dirZ * half, z - dirX * half],
      [x - dirZ * half, z + dirX * half],
    ];
    drawLine(context, step, 0.5, '#a08a68');
  }
}

function drawLandmark(context, { kind, x, z, w: width, n: [frontX, frontZ] }) {
  const depth = LANDMARKS[kind]?.depth;
  if (depth) {
    const box = {
      x: x - (frontX * depth) / 2,
      z: z - (frontZ * depth) / 2,
      heading: Math.atan2(frontX, -frontZ),
      width,
      length: depth,
    };
    drawBox(context, box, LANDMARK, INK);
  }
}

/** Drawn as on a printed map: one dark line with ties across it, and a dot at the stop. */
function drawTramTrack(context, { signs, track }) {
  const metres = Array.from({ length: Math.ceil(track.len) }, (_, s) => track.at(s));
  drawLine(context, [...metres, track.at(track.len)], 0.7, INK);
  for (let s = 0; s < track.len; s += 3) {
    drawLine(context, [placeAlong(track, s, -1.3), placeAlong(track, s, 1.3)], 0.6, INK);
  }

  for (const { place } of signs) {
    const [x, z] = place;
    drawDisc(context, { x, z }, 1.3, ROUTE_EDGE, INK);
  }
}

/** The kiosk and the pumps. */
function drawGasStation(context, { solids: [kiosk, pumps] }) {
  for (const { x, z, hx, hz, a } of [kiosk, pumps]) {
    drawBox(context, { x, z, heading: a, width: hx * 2, length: hz * 2 }, LANDMARK, INK);
  }
}

/** The earth inside the fence, and the lines of the pitch. */
function drawTrainingGround(context, { area }) {
  const { far, left, near, right } = PITCH;
  const middle = (left + right) / 2;
  drawArea(context, area, TRAINING_EARTH);
  const lines = [
    [
      [left, near],
      [right, near],
      [right, far],
      [left, far],
      [left, near],
    ],
    [
      [middle, near],
      [middle, far],
    ],
  ];
  for (const line of lines) {
    drawLine(context, line.map(placeOnGround), 0.4, CHALK);
  }
}

function drawProp(context, prop) {
  switch (prop.type) {
    case 'tree':
      drawDisc(context, prop, 1.7, '#7f8f58', LEAF_EDGE);
      break;
    case 'bed':
      drawDisc(context, prop, 1.9, '#8c9b62', LEAF_EDGE);
      break;
    case 'fountain':
      drawDisc(context, prop, 1.5, '#8fb1bd', INK);
      break;
    case 'stall': {
      const { x, z, heading, cloth } = prop;
      const color = AWNINGS[cloth] || AWNINGS[2];
      drawBox(context, { x, z, heading, width: 2.6, length: 1.7 }, color, INK);
      break;
    }
  }
}

/** Only the houses along the streets are on the map; behind them is bare paper. */
function cutOut(context, { stairs }) {
  const { canvas: mask, context: pen } = makeSheet();
  pen.strokeStyle = '#000';
  pen.fillStyle = '#000';
  pen.lineCap = 'round';
  const streets = Object.entries(Plan.path).map(([name, path]) =>
    Plan.ways[name].out ? path.slice(0, 7) : path,
  );
  for (const way of [...streets, Plan.yard, ...stairs.map(({ a, b }) => [a, b])]) {
    trace(pen, way);
    pen.lineWidth = 34;
    pen.stroke();
  }

  for (const square of [...Object.values(Plan.squares), Plan.stationPlot]) {
    trace(pen, square, true);
    pen.lineWidth = 30;
    pen.stroke();
    pen.fill();
  }

  context.globalCompositeOperation = 'destination-in';
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.drawImage(mask, 0, 0);
}

// ---------- the map on the screen
/** Fills the parent of "canvas". It can be dragged and zoomed. */
class TownMap {
  constructor(canvas) {
    this.canvas = canvas;
    this.context = canvas.getContext('2d');
    this.fingers = new Map(); // where each finger on the map is, by its id
    this.listen();
  }

  listen() {
    const { canvas, fingers } = this;
    const placeOf = (event) => {
      const { left, top } = canvas.getBoundingClientRect();
      return [event.clientX - left, event.clientY - top];
    };

    canvas.addEventListener('pointerdown', (event) => {
      canvas.setPointerCapture?.(event.pointerId);
      fingers.set(event.pointerId, placeOf(event));
    });
    canvas.addEventListener('pointermove', (event) => {
      if (fingers.has(event.pointerId)) {
        this.moveFinger(event.pointerId, placeOf(event));
      }
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      canvas.addEventListener(type, (event) => fingers.delete(event.pointerId));
    }

    canvas.addEventListener(
      'wheel',
      (event) => {
        event.preventDefault();
        this.zoom(Math.exp(-clamp(event.deltaY, -200, 200) * 0.0016), ...placeOf(event));
        this.draw();
      },
      { passive: false },
    );
  }

  /** One finger drags the map; two also zoom it, around the middle between them. */
  moveFinger(id, now) {
    const before = this.fingers.get(id);
    const other = [...this.fingers].find(([otherId]) => otherId !== id)?.[1];
    if (other) {
      const distanceTo = (place) => Math.hypot(place[0] - other[0], place[1] - other[1]);
      this.zoom(
        distanceTo(now) / Math.max(20, distanceTo(before)),
        (now[0] + other[0]) / 2,
        (now[1] + other[1]) / 2,
      );
    }

    const share = other ? 2 : 1;
    this.x -= (now[0] - before[0]) / this.scale / share;
    this.z -= (now[1] - before[1]) / this.scale / share;
    this.fingers.set(id, now);
    this.draw();
  }

  /** Whatever is at screenX, screenY stays there. */
  zoom(factor, screenX, screenY) {
    const scale = clamp(this.scale * factor, this.smallestScale, CLOSEST);
    const right = screenX - this.width / 2;
    const down = screenY - this.height / 2;
    this.x += right / this.scale - right / scale;
    this.z += down / this.scale - down / scale;
    this.scale = scale;
  }

  fitToParent() {
    const { width, height } = this.canvas.getBoundingClientRect();
    this.width = width;
    this.height = height;
    this.pixelRatio = Math.min(3, devicePixelRatio || 1);
    this.canvas.width = Math.round(width * this.pixelRatio);
    this.canvas.height = Math.round(height * this.pixelRatio);
    this.smallestScale = Math.min(width / WIDTH, height / HEIGHT);
  }

  /** Opens the map around the car. "rival" is the other one in an online match. */
  show({ city, scenario, car, traffic, rival }) {
    if (this.town !== city.def) {
      this.town = city.def;
      this.sheet = drawTown(city.def, city.walks);
    }

    this.scenario = scenario;
    this.car = car;
    this.rival = rival?.car;
    this.trams = [traffic.tram, traffic.loopTram].filter(Boolean);
    this.fitToParent();
    this.fingers.clear();
    this.scale = clamp(Math.max(this.width, this.height) / 210, this.smallestScale, 5);
    [this.x, , this.z] = car.position; // the middle of the screen
    this.draw();
  }

  /** Keeps the sheet in view; one that is smaller than the screen stays in the middle. */
  keepInView() {
    const keep = (value, start, end, half) =>
      start + half > end - half ? (start + end) / 2 : clamp(value, start + half, end - half);
    const { width, height, scale } = this;
    this.x = keep(this.x, WEST - MARGIN, EAST + MARGIN, width / 2 / scale);
    this.z = keep(this.z, NORTH - MARGIN, SOUTH + MARGIN, height / 2 / scale);
  }

  toScreen(x, z) {
    return [
      (x - this.x) * this.scale + this.width / 2,
      (z - this.z) * this.scale + this.height / 2,
    ];
  }

  draw() {
    const { context, height, pixelRatio, scale, width } = this;
    this.keepInView();
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    context.fillStyle = PAPER;
    context.fillRect(0, 0, width, height);
    context.imageSmoothingQuality = 'high';
    context.drawImage(this.sheet, ...this.toScreen(WEST, NORTH), WIDTH * scale, HEIGHT * scale);
    this.drawRoute();
    this.drawBay();
    this.trams.forEach((tram) => this.drawTram(tram));
    this.drawNames();
    if (this.rival) {
      this.drawCar(this.rival, RIVAL);
    }

    this.drawCar(this.car, CAR);
  }

  drawRoute() {
    const { context } = this;
    const route = this.scenario.path.map(([x, z]) => this.toScreen(x, z));
    context.lineJoin = 'round';
    context.lineCap = 'round';
    for (const [width, color] of [
      [6.5, ROUTE_EDGE],
      [3.2, ROUTE],
    ]) {
      trace(context, route);
      context.lineWidth = width;
      context.strokeStyle = color;
      context.stroke();
    }
  }

  drawBay() {
    const { context, scale } = this;
    const { bay } = this.scenario;
    const width = Math.max(9, bay.width * scale);
    const length = Math.max(16, bay.length * scale);
    context.save();
    context.translate(...this.toScreen(bay.x, bay.z));
    context.rotate(bay.heading);
    context.fillStyle = ROUTE_EDGE;
    context.fillRect(-width / 2, -length / 2, width, length);
    context.setLineDash([4, 3]);
    context.lineWidth = 2;
    context.strokeStyle = ROUTE;
    context.strokeRect(-width / 2, -length / 2, width, length);
    context.restore();
  }

  /** Where it is right now. Once it has left town it is off the map. */
  drawTram(tram) {
    const { context, scale } = this;
    if (!tram.isInTown) {
      return;
    }

    const { x, z, heading } = tram.pose;
    const width = Math.max(5, TRAM.halfWidth * 2 * scale);
    const length = Math.max(16, TRAM.halfLength * 2 * scale);
    context.save();
    context.translate(...this.toScreen(x, z));
    context.rotate(heading);
    context.fillStyle = TRAM_GREEN;
    context.fillRect(-width / 2, -length / 2, width, length);
    context.lineWidth = 1.5;
    context.strokeStyle = ROUTE_EDGE;
    context.strokeRect(-width / 2, -length / 2, width, length);
    context.restore();
  }

  drawNames() {
    const { context, scale } = this;
    const size = clamp(scale * 4, 11, 17);
    const write = (name, x, z) => {
      context.font = `italic 600 ${size}px Georgia, "Noto Serif", serif`;
      context.lineWidth = 4;
      context.strokeStyle = `${PAPER}e0`;
      context.strokeText(name, ...this.toScreen(x, z));
      context.fillStyle = INK;
      context.fillText(name, ...this.toScreen(x, z));
    };

    context.textAlign = 'center';
    context.textBaseline = 'middle';
    for (const { kind, x, z, n } of [...this.town.landmarks, ...this.town.publicBuildings]) {
      const isCrowded = kind === 'office' && scale <= 2.6;
      if (LANDMARKS[kind] && !isCrowded) {
        const { name, nameBack } = LANDMARKS[kind];
        write(name, x - n[0] * nameBack, z - n[1] * nameBack);
      }
    }

    const market = Plan.squares.mercato;
    const middleX = market.reduce((sum, [x]) => sum + x, 0) / market.length;
    write('Mercato', middleX, 206);
    const { gasStation, trainingGround, tramLine } = this.town;
    write('Benzina', gasStation.x, gasStation.z + 9);
    write('Campo', ...trainingGround.middle);
    write('Tram', tramLine.stop[0], tramLine.stop[1] - 12);
  }

  drawCar(car, color) {
    const { context } = this;
    context.save();
    context.translate(...this.toScreen(car.position[0], car.position[2]));
    context.beginPath();
    context.arc(0, 0, 19, 0, 2 * Math.PI);
    context.fillStyle = `${color}33`;
    context.fill();
    context.rotate(car.heading);
    const arrow = [
      [0, -14],
      [9.5, 11],
      [0, 6],
      [-9.5, 11],
    ];
    trace(context, arrow, true);
    context.lineWidth = 4;
    context.strokeStyle = '#fffaf0';
    context.stroke();
    context.fillStyle = color;
    context.fill();
    context.restore();
  }
}

export { TownMap };
