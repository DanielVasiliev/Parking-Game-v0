// A mail van in the traffic, see js/traffic/mail-van.js: a TrafficCar with lettering, number plates
// of its own and a sliding door, and its driver is only in it while they are not out with the mail.

import { ease } from '../../numbers.js';
import { withSurface } from '../surfaces.js';
import { DOOR_OUT, DOOR_TRAVEL, LETTERS, mailVanParts, onSide, shellOf } from './mail-van-parts.js';
import { platesMesh } from './number-plates.js';
import { standOnWheels, wheelPlace } from './on-four-wheels.js';
import { TrafficCar } from './traffic-car.js';

const T = THREE;
const OPENS = 1.6; // how much of its way the door goes in a second
const OUT_FIRST = 0.2; // the part of its way in which it comes out of the side
const SPRINGS = 14; // how fast a wheel goes up a kerb: higher is faster
const INK = '#e6dcc0';
const PICTURE = [1024, 290];
const PLATES = [
  { y: 0.49, width: 0.32, height: 0.1, lean: 0, lines: 1, facing: 1 },
  { y: 0.5, width: 0.27, height: 0.07, lean: 0, lines: 1, facing: -1 },
];
let letters = null; // { shape, material }

function drawLetters() {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = PICTURE;
  const context = canvas.getContext('2d');
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillStyle = INK;
  const font = '"Gill Sans", "Trebuchet MS", "Liberation Sans", Arial, sans-serif';
  context.font = `700 170px ${font}`;
  context.fillText('POSTE', 512, 96, 640);
  context.font = `700 78px ${font}`;
  context.fillText('E TELECOMUNICAZIONI', 512, 238, 980);
  // small flakes of the paint are gone
  context.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 420; i++) {
    context.globalAlpha = 0.2 + ((i * 37) % 50) / 100;
    context.fillRect((i * 379) % 1024, (i * i * 13 + i * 71) % 290, 1 + (i % 5), 1 + (i % 2));
  }

  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

/** The words on both sides, a hair above the bodywork. */
function lettersFor(spec) {
  if (!letters) {
    const shell = shellOf(spec);
    const positions = [];
    const { from, to } = LETTERS;
    for (const side of [-1, 1]) {
      const place = onSide(shell, side);
      const [left, right] = side < 0 ? [from[0], to[0]] : [to[0], from[0]];
      const corners = [
        [left, from[1]],
        [right, from[1]],
        [right, to[1]],
        [left, to[1]],
      ].map(([z, up]) => {
        const [x, y, along] = place(z, up);
        return [x + side * 0.004, y, along];
      });
      positions.push(...[0, 1, 2, 0, 2, 3].flatMap((i) => corners[i]));
    }

    const uvs = [0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1];
    const shape = new T.BufferGeometry();
    shape.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    shape.setAttribute('uv', new T.Float32BufferAttribute([...uvs, ...uvs], 2));
    shape.computeVertexNormals();
    const look = { map: drawLetters(), transparent: true, depthWrite: false, roughness: 0.5 };
    const material = withSurface(
      new T.MeshStandardMaterial({ ...look, polygonOffset: true, polygonOffsetFactor: -2 }),
      'car',
    );
    letters = { shape, material };
  }

  return letters;
}

class MailVan extends TrafficCar {
  constructor(rider, isDark) {
    super(rider.spec, rider.paint, isDark, rider.driver, mailVanParts);
    const { parts } = this.kit;
    const { material, shape } = lettersFor(rider.spec);
    this.rider = rider;
    this.addShared(shape, material).receiveShadow = true;
    const plates = PLATES.map((plate) => ({
      ...plate,
      z: plate.facing > 0 ? parts.end - 0.03 : parts.start + 0.026,
    }));
    this.add(platesMesh(plates, 0, 9 + rider.driver * 3));
    this.raised = {}; // by wheel: how far it is above the street, on a sidewalk
    this.opened = 0; // 0 to 1
    this.door = new T.Group();
    this.group.add(this.door);
    for (const [name, look] of [
      ['door', this.paint],
      ['doorTrim', this.kit.materials.trim],
    ]) {
      const mesh = this.addShared(parts[name], look);
      mesh.castShadow = name === 'door';
      mesh.receiveShadow = true;
      this.door.add(mesh);
    }
  }

  update(city, obstacle, rolled, dt, isNear, steer) {
    this.dt = dt;
    super.update(city, obstacle, rolled, dt, isNear, steer);
    const { postman } = this.rider;
    if (this.driver.group) {
      this.driver.group.visible = postman.state === 'ride';
    }

    this.moveDoor(dt);
  }

  /** At a stop two of its wheels stand on the sidewalk, where the street is narrow. */
  place(city, obstacle) {
    if (obstacle.pose) {
      super.place(city, obstacle);
      return;
    }

    const { track, wheelbase } = this.spec;
    const [across, along] = [track / 2, wheelbase / 2];
    const share = this.dt ? 1 - Math.exp(-this.dt * SPRINGS) : 1;
    const heightAt = (right, ahead) => {
      const [x, z] = wheelPlace(obstacle, right * across, ahead * along);
      const street = city.smooth(x, z);
      const wheel = `${right},${ahead}`;
      const above = city.ground(x, z) - street;
      const last = this.raised[wheel] ?? above;
      this.raised[wheel] = last + (above - last) * share;
      return street + this.raised[wheel];
    };

    const { climb, height, lean } = standOnWheels(heightAt, across, along);
    this.group.position.set(obstacle.x, height, obstacle.z);
    this.group.rotation.set(climb, -obstacle.a, lean, 'YXZ');
  }

  /** Open from just before the postman gets out until they are in again. */
  moveDoor(dt) {
    const { parked, postman, ready, restsFor } = this.rider;
    const isOpen = parked && !ready && (restsFor < 0.6 || postman.state !== 'ride');
    this.opened = isOpen
      ? Math.min(1, this.opened + dt * OPENS)
      : Math.max(0, this.opened - dt * OPENS);
    const out = ease(Math.min(1, this.opened / OUT_FIRST));
    const back = ease(Math.max(0, (this.opened - OUT_FIRST) / (1 - OUT_FIRST)));
    this.door.position.set(out * DOOR_OUT, 0, back * DOOR_TRAVEL);
  }
}

export { MailVan };
