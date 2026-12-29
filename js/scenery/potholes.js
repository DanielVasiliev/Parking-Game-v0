// Potholes. The road is cut open (see the ground shader) and a bowl of dirt and gravel lies
// underneath. Rain fills them all; some hold water in any weather, and it freezes in the snow.

import { anyOf } from '../numbers.js';
import { photoMaterial } from '../picture/photo-material.js';
import { textures } from '../picture/photo-textures.js';
import { raggedEdge, shaderValues } from '../picture/shader-values.js';
import { Shapes } from '../picture/shapes.js';
import { withSurface } from '../picture/surfaces.js';
import { waves } from '../town/unevenness.js';
import { Skin } from './skin.js';

const T = THREE;
const SIDES = 36;
const RINGS = [0, 0.35, 0.62, 0.82, 1]; // of the bowl, as parts of its radius
const RING_LIGHT = [1, 0.95, 0.8, 0.5, 0.25];
const POND_RINGS = 4;
const STONES = 16; // the first six lie in the hole, the others around it
const STONE_COLORS = ['#4c4a47', '#5a544b', '#3b3835'];
const MOVE_BEFORE_NEW_CHOICE = 4; // metres

/** Dug-up earth, also for the walls of the trench. */
const earthMaterial = (conditions) =>
  photoMaterial('gravel', 'ground', conditions, {
    options: { color: new T.Color(0.42, 0.37, 0.31), roughness: 1, side: T.DoubleSide },
    relief: 1.6,
  });

class Potholes {
  /** "random" throws the dice for the loose stones. */
  constructor(city, conditions, random) {
    this.city = city;
    this.conditions = conditions;
    this.random = random;
    this.bowl = new Skin();
    this.pond = new Skin();
    this.stones = new Shapes();
    this.chosenAt = null; // where the player was when the nearest holes were last looked up
    this.holes = city.def.holes.map(([x, z, radius, depth, isFull]) => ({
      x,
      z,
      radius,
      depth,
      hasWater: isFull,
    }));
    for (const hole of this.holes) {
      const hasWater = conditions.isWet || hole.hasWater;
      this.addBowl(hole, hasWater);
      if (hasWater) {
        this.addPond(hole);
      }

      this.addStones(hole);
    }
  }

  /** It leans a little with a steep street and never stands above the stones. */
  waterLevel({ depth, x: middleX, z: middleZ }, x, z) {
    const { city, conditions } = this;
    const below = conditions.isWet ? 0.026 : 0.03 + depth * 0.12;
    const level = city.smooth(middleX, middleZ) * 0.25 + city.smooth(x, z) * 0.75 - below;
    return Math.min(level, city.smooth(x, z) - 0.018);
  }

  bowlPoint({ depth, radius, x: middleX, z: middleZ }, part, angle) {
    const reach = radius * 1.3 * raggedEdge(angle, middleX) * part;
    const x = middleX + Math.cos(angle) * reach;
    const z = middleZ + Math.sin(angle) * reach;
    const bumps = 0.8 + 0.4 * waves(x * 9, z * 9);
    return [x, this.city.smooth(x, z) - 0.03 - depth * (1 - part * part) * bumps, z];
  }

  addBowl(hole, hasWater) {
    for (let ring = 0; ring < RINGS.length - 1; ring++) {
      for (let i = 0; i < SIDES; i++) {
        const first = this.bowl.count;
        this.addBowlPoint(hole, hasWater, ring, i);
        this.addBowlPoint(hole, hasWater, ring, i + 1);
        this.addBowlPoint(hole, hasWater, ring + 1, i + 1);
        this.addBowlPoint(hole, hasWater, ring + 1, i);
        this.bowl.addQuadTriangles(first);
      }
    }
  }

  addBowlPoint(hole, hasWater, ring, i) {
    const angle = (i / SIDES) * Math.PI * 2;
    const place = this.bowlPoint(hole, RINGS[ring], angle);
    const [x, y, z] = place;
    const lean = RINGS[ring] * 0.3;
    const length = Math.hypot(1, lean);
    const isUnderWater =
      hasWater && !this.conditions.isWet && y < this.waterLevel(hole, x, z) + 0.012;
    const light = RING_LIGHT[ring] * (isUnderWater ? 0.5 : 1);
    this.bowl.addPoint({
      place,
      normal: [(-Math.cos(angle) * lean) / length, 1 / length, (-Math.sin(angle) * lean) / length],
      color: [light, light, light],
      shade: [light, 0],
      uv: [x / 0.9, z / 0.9],
    });
  }

  addPond(hole) {
    const { isSnowy, isWet } = this.conditions;
    const color = isSnowy ? [0.8, 0.88, 0.92] : isWet ? [0.2, 0.18, 0.15] : [0.34, 0.27, 0.18];
    const first = this.pond.count;
    const perRing = SIDES + 1;
    for (let ring = 0; ring <= POND_RINGS; ring++) {
      for (let i = 0; i <= SIDES; i++) {
        const angle = (i / SIDES) * Math.PI * 2;
        const reach = (ring / POND_RINGS) * hole.radius * 1.35;
        const x = hole.x + Math.cos(angle) * reach;
        const z = hole.z + Math.sin(angle) * reach;
        this.pond.addPoint({
          place: [x, this.waterLevel(hole, x, z), z],
          normal: [0, 1, 0],
          color,
          shade: [1, 0],
          uv: [x, z],
        });
        if (ring && i) {
          const outer = first + ring * perRing + i;
          const inner = outer - perRing;
          this.pond.triangles.push(inner - 1, outer, outer - 1, inner - 1, inner, outer);
        }
      }
    }
  }

  addStones({ depth, radius, x: middleX, z: middleZ }) {
    const { city, conditions, random } = this;
    for (let i = 0; i < STONES; i++) {
      const isInside = i < 6;
      const angle = random() * 6.3;
      const edge = radius * raggedEdge(angle, middleX);
      const reach = edge * (isInside ? 0.3 + random() * 0.5 : 1.08 + random() * random() * 0.8);
      const x = middleX + Math.cos(angle) * reach;
      const z = middleZ + Math.sin(angle) * reach;
      const size = (isInside ? 0.025 : 0.018) + random() * 0.04;
      const y = city.smooth(x, z) + size * 0.2 - (isInside ? 0.03 + depth * 0.7 : 0);
      const color = conditions.isSnowy ? '#b9bcbd' : anyOf(STONE_COLORS, random);
      this.stones.box(x, y, z, size * 1.2, size * 0.8, size, color, random() * 3);
    }
  }

  meshes(earth) {
    const bowl = this.bowl.mesh(earth);
    bowl.castShadow = false;
    const stones = new T.Mesh(
      this.stones.geometry(),
      new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }),
    );
    stones.castShadow = stones.receiveShadow = true;
    return this.pond.triangles.length ? [bowl, this.pondMesh(), stones] : [bowl, stones];
  }

  pondMesh() {
    const water = withSurface(
      new T.MeshStandardMaterial({
        vertexColors: true,
        map: textures.gravel,
        roughness: 0.08,
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
      }),
      'ground',
      { skin: true, floor: true, wet: true, ice: this.conditions.isSnowy, pond: true },
    );
    const pond = this.pond.mesh(water);
    pond.castShadow = false;
    pond.renderOrder = -1;
    shaderValues.uRain.value = this.conditions.isWet ? 1 : 0;
    return pond;
  }

  /** The ground shader cuts six holes at a time: the nearest. */
  cutNearest(x, z) {
    const last = this.chosenAt;
    if (last && Math.hypot(x - last.x, z - last.z) < MOVE_BEFORE_NEW_CHOICE) {
      return;
    }

    this.chosenAt = { x, z };
    const nearest = this.holes
      .map((hole) => ({ hole, distance: Math.hypot(hole.x - x, hole.z - z) }))
      .sort((a, b) => a.distance - b.distance);
    shaderValues.uHoles.value.forEach((value, i) => {
      const hole = nearest[i]?.hole;
      if (hole) {
        const isPuddle = hole.hasWater && !this.conditions.isSnowy;
        value.set(hole.x, hole.z, hole.radius, isPuddle ? 1 : 0);
      } else {
        value.set(0, 0, -1, 0);
      }
    });
  }
}

/** The same for the hole of the road works, which stays open all the time. */
function cutTrench(trench) {
  const { x0, x1, z0, z1 } = trench ?? { x0: 0, z0: 0, x1: -1, z1: -1 };
  shaderValues.uTrench.value.set(x0, z0, x1, z1);
}

export { Potholes, cutTrench, earthMaterial };
