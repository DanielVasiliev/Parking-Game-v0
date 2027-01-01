// The room behind a shop window: walls, a tiled floor and a lamp. Its light is worked out once per
// corner and stored in the colors, so that the rooms cost nothing to light.

import { clamp, dice } from '../../numbers.js';
import { textures } from '../../picture/photo-textures.js';
import { DETAIL } from '../../picture/shader-code.js';
import { Shapes, placeAt } from '../../picture/shapes.js';
import * as barberRooms from './rooms-of-barbers.js';
import * as coffeeRooms from './rooms-of-coffee.js';
import * as eatingRooms from './rooms-to-eat-in.js';
import * as meatRooms from './rooms-of-meat.js';
import * as garageRooms from './rooms-for-cars.js';
import * as wineRooms from './rooms-of-wine.js';
import * as craftRooms from './rooms-of-crafts.js';
import * as hardwareRooms from './rooms-of-hardware.js';
import * as counterRooms from './rooms-with-counters.js';
import * as workshopRooms from './rooms-of-workshops.js';
import * as foodRooms from './rooms-with-food.js';
import * as goodsRooms from './rooms-with-goods.js';
import { BACK_WALL, ROOM_HEIGHT } from './shop-fittings.js';
import { SHOPS } from './shop-kinds.js';

const T = THREE;
const DEPTH = -BACK_WALL;
const FURNISH = {
  ...barberRooms,
  ...coffeeRooms,
  ...counterRooms,
  ...craftRooms,
  ...eatingRooms,
  ...foodRooms,
  ...garageRooms,
  ...wineRooms,
  ...goodsRooms,
  ...hardwareRooms,
  ...meatRooms,
  ...workshopRooms,
}; // one function for each kind of shop
const LAMP = { x: 0, y: ROOM_HEIGHT - 0.6, z: -1.25 };
const BULB = 0.13; // metres around the lamp that shine by themselves
const FLOOR_ROWS = 6;
const AFTER_HOURS = 0.05; // of the light by day

function addWallsAndFloor(shapes, width, { floor, walls }) {
  const middle = BACK_WALL / 2;
  const back = new T.PlaneGeometry(width, ROOM_HEIGHT, 8, 5);
  const side = () => new T.PlaneGeometry(DEPTH, ROOM_HEIGHT, 5, 5);
  const ceiling = new T.PlaneGeometry(width, DEPTH, 8, 5);
  const half = ROOM_HEIGHT / 2;
  shapes
    .madeOf('stone')
    .add(back, walls, placeAt(0, half, BACK_WALL))
    .add(side(), walls, placeAt(-width / 2, half, middle, 0, Math.PI / 2))
    .add(side(), walls, placeAt(width / 2, half, middle, 0, -Math.PI / 2))
    .add(ceiling, '#d8cdb2', placeAt(0, ROOM_HEIGHT, middle, Math.PI / 2));
  const columns = Math.round(width / 0.45);
  for (let i = 0; i < columns; i++) {
    for (let j = 0; j < FLOOR_ROWS; j++) {
      const tile = new T.PlaneGeometry(width / columns, DEPTH / FLOOR_ROWS, 1, 1);
      const color = new T.Color(floor).multiplyScalar((i + j) % 2 ? 1.12 : 0.82);
      const x = -width / 2 + (width * (i + 0.5)) / columns;
      const z = (BACK_WALL * (j + 0.5)) / FLOOR_ROWS;
      shapes.add(tile, color, placeAt(x, 0.004, z, -Math.PI / 2));
    }
  }

  shapes.madeOf();
}

/** Hanging from the ceiling. */
function addLamp(shapes) {
  const shade = new T.ConeGeometry(0.19, 0.15, 14, 1, true);
  shapes
    .box(0, ROOM_HEIGHT - 0.28, LAMP.z, 0.012, 0.56, 0.012, '#2f2a26')
    .add(shade, '#e9dfc4', placeAt(0, ROOM_HEIGHT - 0.56, LAMP.z))
    .ball(0, ROOM_HEIGHT - 0.62, LAMP.z, 0.06, '#fff6d8');
}

/**
 * Multiplies the colors by the light of the lamp and, by day, what comes in from the street. When the
 * shop "isShut" the lamp is out, and only a little light from the street reaches what is near it.
 */
function lightRoom(shape, width, isDark, isShut) {
  const { color, normal, position } = shape.attributes;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const toLamp = [LAMP.x - x, LAMP.y - y, LAMP.z - z];
    const distance = Math.hypot(...toLamp) || 1;
    const towardsLamp =
      (toLamp[0] * normal.getX(i) + toLamp[1] * normal.getY(i) + toLamp[2] * normal.getZ(i)) /
      distance;
    if (isShut) {
      const shade = AFTER_HOURS * clamp(1 + z / 2.2, 0.15, 1);
      color.setXYZ(i, color.getX(i) * shade, color.getY(i) * shade, color.getZ(i) * shade * 1.5);
      continue;
    }

    const isBulb = distance < BULB;
    const fromLamp =
      (0.95 * Math.max(0, towardsLamp * 0.85 + 0.15)) / (1 + 0.16 * distance * distance);
    const fromStreet = 0.22 * Math.max(0, normal.getZ(i)) * Math.max(0, 1 + z / 2.2);
    const light = isBulb ? 2 : 0.3 + fromLamp + fromStreet + 0.08 * normal.getY(i);
    const corner = Math.min(1, 0.55 + (width / 2 - Math.abs(x)) * 0.9); // dark in the corners
    const foot = Math.min(1, 0.6 + y * 0.8); // and near the floor
    const depth = isDark ? 1 : clamp(0.78 + z * 0.2, 0.3, Infinity);
    const shade = (isBulb ? 1 : corner * foot) * depth;
    color.setXYZ(
      i,
      color.getX(i) * light * shade,
      color.getY(i) * light * shade,
      color.getZ(i) * light * shade,
    );
  }

  return shape;
}

const finished = new Map(); // rooms that were built already, by day or by night
let wasDark = null;
const OWN_DICE = 1960;

/**
 * Like makeRoom, but shops of the same kind and width share a room: building one takes time and
 * memory, and two of a kind are never close together.
 */
function sharedRoom(kind, width, conditions) {
  const { isDark, isShut } = conditions;
  if (isDark !== wasDark) {
    finished.clear();
    wasDark = isDark;
  }

  const id = [kind, width, isShut].join();
  const room = finished.get(id) ?? makeRoom(kind, width, conditions, dice(OWN_DICE));
  if (!room.plants) {
    finished.set(id, room); // plants are a mesh that can only stand in one place
  }

  return room;
}

/** Gives { shape, plants }: a room with all that is in it. "random" throws the dice for it. */
function makeRoom(kind, width, { isDark, isShut }, random) {
  const shapes = new Shapes();
  addWallsAndFloor(shapes, width, SHOPS[kind]);
  addLamp(shapes);
  const plants = FURNISH[kind](shapes, width, random)?.mesh();
  return { shape: lightRoom(shapes.geometry(), width, isDark, isShut), plants };
}

/** Wood grain and stone on what stands in the rooms, although they are lit in advance. */
function roomMaterial(isDark) {
  const material = new T.MeshBasicMaterial({
    vertexColors: true,
    color: new T.Color(isDark ? '#ffe2b0' : '#c4b8a2').multiplyScalar(isDark ? 1.15 : 0.95),
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uDetailA = { value: textures.detailA };
    shader.uniforms.uDetailB = { value: textures.detailB };
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `
          #include <common>
          attribute float stuff;
          varying vec3 vOwn, vOwnFacing;
          varying float vStuff;
          varying vec2 vSheet;
        `,
      )
      .replace(
        '#include <project_vertex>',
        `
          #include <project_vertex>
          vOwn = position;
          vOwnFacing = normal;
          vStuff = stuff;
          vSheet = vec2(0.);
        `,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>' + DETAIL)
      .replace(
        '#include <color_fragment>',
        '#include <color_fragment>\ndiffuseColor.rgb *= mix(1., detailOf(detailAt())*2., vStuff > .5 ? .75 : 0.);',
      );
  };

  material.customProgramCacheKey = () => 'room';
  return material;
}

export { makeRoom, roomMaterial, sharedRoom };
