// Rain and snow around the camera, and the rings where drops land.

import { canvasTexture, spotTexture } from './drawn-textures.js';

const T = THREE;
const RADIUS = 11; // metres around the camera
const HEIGHT = 12;
const RINGS = 260;

/** The rest of a division, never negative. */
const wrap = (value, size) => ((value % size) + size) % size;

/** From 0 to 1, always the same for the same number. */
const scramble = (number) => {
  const value = Math.sin(number) * 43758.5453;
  return value - Math.floor(value);
};

class FallingWeather {
  /** "kind" is rain or snow. */
  constructor(kind, isDark, random) {
    this.isRain = kind === 'rain';
    this.speed = this.isRain ? 15 : 1.5; // metres per second
    const count = this.isRain ? 2400 : 1700;
    this.pieces = Array.from({ length: count }, () => ({
      x: random() * RADIUS * 2,
      y: random() * HEIGHT,
      z: random() * RADIUS * 2,
      pace: 0.7 + random() * 0.6,
    }));
    this.places = new Float32Array(count * (this.isRain ? 6 : 3));
    this.shape = new T.BufferGeometry();
    this.shape.setAttribute('position', new T.BufferAttribute(this.places, 3));
    this.object = this.isRain
      ? new T.LineSegments(this.shape, rainMaterial(isDark))
      : new T.Points(this.shape, snowMaterial());
    this.object.frustumCulled = false;
  }

  /** What leaves the space around the camera on one side comes in on the other. */
  update(time, camera) {
    const { isRain, pieces, places, speed } = this;
    for (let i = 0; i < pieces.length; i++) {
      const piece = pieces[i];
      const drift = isRain ? 0 : Math.sin(time * 0.9 + i) * 0.4;
      const x = camera.x - RADIUS + wrap(piece.x - camera.x + drift, RADIUS * 2);
      const y = camera.y - 5 + wrap(piece.y - time * speed * piece.pace - camera.y, HEIGHT);
      const z = camera.z - RADIUS + wrap(piece.z - camera.z, RADIUS * 2);
      const first = i * (isRain ? 6 : 3);
      places[first] = x;
      places[first + 1] = y;
      places[first + 2] = z;
      if (isRain) {
        places[first + 3] = x + 0.015;
        places[first + 4] = y + 0.2 + piece.pace * 0.12;
        places[first + 5] = z;
      }
    }

    this.shape.attributes.position.needsUpdate = true;
  }
}

const rainMaterial = (isDark) =>
  new T.LineBasicMaterial({
    color: isDark ? '#8c9ab0' : '#dfe6ea',
    transparent: true,
    opacity: 0.27,
  });

const snowMaterial = () =>
  new T.PointsMaterial({
    color: '#fff',
    map: spotTexture(32, [
      [0, '#ffffffff'],
      [0.45, '#ffffffcc'],
      [1, '#ffffff00'],
    ]),
    size: 0.055,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
  });

/** Each ring lives a quarter of a second, then a drop lands somewhere else. */
class RainRings {
  constructor(city, isDark) {
    this.city = city;
    this.landed = new Array(RINGS); // where each ring is now, { id, x, y, z }
    this.mesh = new T.InstancedMesh(
      new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({
        map: canvasTexture(64, drawRing),
        color: isDark ? '#6f7c90' : '#cfd6d8',
        transparent: true,
        opacity: 0.33,
        depthWrite: false,
      }),
      RINGS,
    );
    this.mesh.frustumCulled = false;
  }

  /** "yaw" is the direction the camera looks in; the rings are in front of it. */
  update(time, camera, yaw) {
    const middleX = camera.x - Math.sin(yaw) * 5;
    const middleZ = camera.z - Math.cos(yaw) * 5;
    const matrix = new T.Matrix4();
    for (let i = 0; i < RINGS; i++) {
      const rounds = time * 3.6 + i * 0.617;
      const age = rounds - Math.floor(rounds); // from 0 to 1
      const id = Math.floor(rounds) * 7.13 + i * 3.7;
      if (this.landed[i]?.id !== id) {
        this.landed[i] = this.newPlace(id, middleX, middleZ);
      }

      const { x, y, z } = this.landed[i];
      const size = 0.015 + age * 0.085 * (age > 0.92 ? 0 : 1);
      matrix.makeScale(size, 1, size).setPosition(x, y, z);
      this.mesh.setMatrixAt(i, matrix);
    }

    this.mesh.instanceMatrix.needsUpdate = true;
  }

  newPlace(id, middleX, middleZ) {
    const x = middleX + (scramble(id) - 0.5) * 13;
    const z = middleZ + (scramble(id + 1.7) - 0.5) * 13;
    const isOnRoof = this.city.inside(x, z);
    return { id, x, z, y: isOnRoof ? -99 : this.city.ground(x, z) + 0.02 };
  }
}

function drawRing(context) {
  context.strokeStyle = '#ffffff';
  context.lineWidth = 4;
  context.beginPath();
  context.arc(32, 32, 25, 0, 7);
  context.stroke();
}

export { FallingWeather, RainRings };
