// The bay the player has to park in: a dashed outline and a faint filling on the ground.

import { slopeNormal } from './paving.js';
import { Skin } from './skin.js';

const T = THREE;
const WHITE = new T.Color('#fff');
const LINE_WIDTH = 0.09;
const LINE_HEIGHT = 0.035; // metres above the ground
const FILLING_HEIGHT = 0.03;

class ParkingBay {
  constructor(root, city) {
    this.root = root;
    this.city = city;
    this.meshes = [];
    this.lineMaterial = new T.MeshBasicMaterial({
      color: '#ffe08a',
      transparent: true,
      side: T.DoubleSide,
    });
    this.fillingMaterial = new T.MeshBasicMaterial({
      color: '#ffd76a',
      transparent: true,
      opacity: 0.15,
      side: T.DoubleSide,
      depthWrite: false,
    });
  }

  /** Drawn anew when the player takes on another job. */
  draw(bay) {
    for (const mesh of this.meshes) {
      this.root.remove(mesh);
      mesh.geometry.dispose();
    }

    this.meshes = [
      this.outline(bay).mesh(this.lineMaterial, false),
      this.filling(bay).mesh(this.fillingMaterial, false),
    ];
    this.root.add(...this.meshes);
  }

  outline(bay) {
    const { length, width } = bay;
    const skin = new Skin();
    for (let forward = -length / 2 + 0.35; forward < length / 2; forward += 0.78) {
      for (const right of [-width / 2, width / 2]) {
        this.addDash(skin, bay, { right, forward, length: 0.5, turn: 0 });
      }
    }

    for (let right = -width / 2 + 0.2; right < width / 2; right += 0.6) {
      for (const forward of [-length / 2, length / 2]) {
        this.addDash(skin, bay, { right, forward, length: 0.4, turn: Math.PI / 2 });
      }
    }

    return skin;
  }

  addDash(skin, bay, { forward, length, right, turn }) {
    const [middleX, middleZ] = placeInBay(bay, right, forward);
    const heading = bay.heading + turn;
    const cos = Math.cos(heading);
    const sin = Math.sin(heading);
    const corners = [
      [-LINE_WIDTH / 2, -length / 2],
      [LINE_WIDTH / 2, -length / 2],
      [LINE_WIDTH / 2, length / 2],
      [-LINE_WIDTH / 2, length / 2],
    ].map(([side, along]) =>
      this.onGround(
        middleX + side * cos + along * sin,
        middleZ + side * sin - along * cos,
        LINE_HEIGHT,
      ),
    );
    skin.quad(...corners, slopeNormal(this.city, middleX, middleZ), WHITE);
  }

  filling(bay) {
    const PIECES = 6;
    const { length, width } = bay;
    const skin = new Skin();
    for (let i = 0; i < PIECES; i++) {
      const corners = [
        [-1, i],
        [1, i],
        [1, i + 1],
        [-1, i + 1],
      ].map(([side, piece]) => {
        const forward = -length / 2 + (length * piece) / PIECES;
        return this.onGround(...placeInBay(bay, (side * width) / 2, forward), FILLING_HEIGHT);
      });
      skin.quad(...corners, [0, 1, 0], WHITE);
    }

    return skin;
  }

  onGround(x, z, height) {
    return [x, this.city.smooth(x, z) + height, z];
  }
}

/** [x, z] of a place to the right of the middle of the bay and in front of it. */
function placeInBay({ heading, x, z }, right, forward) {
  const cos = Math.cos(heading);
  const sin = Math.sin(heading);
  return [x + right * cos + forward * sin, z + right * sin - forward * cos];
}

export { ParkingBay };
