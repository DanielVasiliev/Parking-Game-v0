// The windows of a car after a crash: first a star, then a web of cracks. The windscreen stays in
// its frame however badly it is cracked; the other windows fall out.

import { crackPicture } from './crack-pictures.js';
import { boxOf, pointsOfEndPanes, shapeOf, takeOut } from './pieces.js';

const T = THREE;
const BROKEN = 3; // the level
const FACES_END = 0.4; // less than this and cracks at the front and back stay within the frame
const FACES_SIDE = 0.6; // of a normal: more than this and it is a side window
const FROM_INSIDE = 0.65; // how strong the cracks are then
const NAMES = ['windscreen', 'rearWindow', 'leftWindows', 'rightWindows'];

const isGlass = ({ isMesh, name }) => isMesh && (name === 'glass' || name === 'window');

class Windows {
  constructor(model) {
    const { body, materials, spec } = model;
    const { rearWindow, windscreen } = spec.look;
    this.body = body;
    this.middle = (windscreen[1] + rearWindow[0]) / 2; // between front and back
    this.levels = Object.fromEntries(NAMES.map((name) => [name, 0]));
    this.cracks = []; // { name, mesh }
    // One material for each level, there from the start: making it in a crash would stop the picture.
    this.materials = [1, 2, 3].map(crackMaterial);
    const empty = new T.PlaneGeometry(0, 0);
    this.materials.forEach((material, i) => {
      materials[`cracks${i + 1}`] = material;
      body.add(new T.Mesh(empty, material));
    });
  }

  /** Shows the levels, see driving/damage.js. Returns the middle of each window that just broke. */
  show(levels, blows) {
    const broken = [];
    for (const name of NAMES) {
      const level = levels[name];
      if (level > this.levels[name]) {
        this.levels[name] = level;
        this.clean(name);
        if (level === BROKEN && name !== 'windscreen') {
          broken.push(...this.breakOut(name));
        } else {
          this.crack(name, level, blows);
        }
      }
    }

    return broken;
  }

  /** From the driver's seat the street has to stay visible. */
  showFromInside(isInside) {
    for (const material of this.materials) {
      material.opacity = isInside ? FROM_INSIDE : 1;
    }
  }

  /** Doors take their glass with them: cracks on that side have to move over. */
  renew(name, blows) {
    if (this.levels[name] && this.levels[name] < BROKEN) {
      this.clean(name);
      this.crack(name, this.levels[name], blows);
    }
  }

  clean(name) {
    this.cracks
      .filter((crack) => crack.name === name)
      .forEach(({ mesh }) => mesh.removeFromParent());
    this.cracks = this.cracks.filter((crack) => crack.name !== name);
  }

  /** All panes of a window as { mesh, triangles }. A pane that is wound down counts too. */
  panesOf(name) {
    const panes = [];
    this.body.traverse((mesh) => {
      if (isGlass(mesh)) {
        const triangles = this.trianglesOf(mesh.geometry, name);
        if (triangles.length) {
          panes.push({ mesh, triangles });
        }
      }
    });
    return panes;
  }

  trianglesOf(glass, name) {
    const { normal, position } = glass.attributes;
    const { array } = glass.index;
    const isInEnd = pointsOfEndPanes(glass);
    const found = [];
    for (let i = 0; i < array.length; i += 3) {
      const side = normal.getX(array[i]) + normal.getX(array[i + 1]) + normal.getX(array[i + 2]);
      const isFront = position.getZ(array[i]) < this.middle;
      const ends = isFront ? 'windscreen' : 'rearWindow';
      const sides = side < 0 ? 'leftWindows' : 'rightWindows';
      if ((!isInEnd[array[i]] && Math.abs(side) / 3 > FACES_SIDE ? sides : ends) === name) {
        found.push(array[i], array[i + 1], array[i + 2]);
      }
    }

    return found;
  }

  crack(name, level, blows) {
    const isSide = name.endsWith('Windows');
    const part = { windscreen: 'front', rearWindow: 'back' }[name] ?? name.replace('Windows', '');
    const place = blows.findLast((blow) => blow.part === part)?.place ?? 0;
    for (const { mesh, triangles } of this.panesOf(name)) {
      const seen = isSide ? triangles : facingEnds(mesh.geometry, triangles);
      const shape = shapeOf(mesh.geometry, seen);
      shape.setAttribute('uv', layPicture(shape, isSide, place, crackPicture(level).width));
      const cracks = new T.Mesh(shape, this.materials[level - 1]);
      cracks.renderOrder = 1; // over the glass
      cracks.name = 'cracks';
      (mesh.name === 'window' ? mesh : mesh.parent).add(cracks);
      this.cracks.push({ name, mesh: cracks });
    }
  }

  breakOut(name) {
    return this.panesOf(name).map(({ mesh, triangles }) => {
      const pane = takeOut(mesh, triangles);
      pane.geometry.setIndex(triangles).computeBoundingBox();
      const { max, min } = boxOf(pane.geometry);
      return { mesh, min, max };
    });
  }
}

/** Without the corners of glass that runs round the pillars. */
function facingEnds(glass, triangles) {
  const { normal } = glass.attributes;
  const isInEnd = pointsOfEndPanes(glass);
  return triangles.filter((_, i) => {
    const first = i - (i % 3);
    const corners = [triangles[first], triangles[first + 1], triangles[first + 2]];
    return corners.every((point) => isInEnd[point] || Math.abs(normal.getX(point)) < FACES_END);
  });
}

function crackMaterial(level) {
  return new T.MeshStandardMaterial({
    map: crackPicture(level).map,
    transparent: true,
    depthWrite: false,
    roughness: 0.4,
    side: T.DoubleSide,
  });
}

/** Where on the picture each point is. The cracks start nearest to the blow. */
function layPicture(shape, isSide, place, width) {
  const { position } = shape.attributes;
  const { max, min } = boxOf(shape);
  const axis = isSide ? 2 : 0;
  const [low, high] = [min.getComponent(axis), max.getComponent(axis)];
  const margin = (high - low) * 0.25;
  const across = Math.min(high - margin, Math.max(low + margin, place));
  const up = min.y + (max.y - min.y) * 0.4;
  const places = new Float32Array(position.count * 2);
  for (let i = 0; i < position.count; i++) {
    places[i * 2] = (position.array[i * 3 + axis] - across) / width + 0.5;
    places[i * 2 + 1] = (position.getY(i) - up) / width + 0.5;
  }

  return new T.Float32BufferAttribute(places, 2);
}

export { Windows };
