// Shows the people who work in the shops. Near by they move; further away, where nobody could tell,
// a stiff copy stands in for them that costs next to nothing.

import { Figure, frozenShape } from '../../people/figure.js';
import { peopleMaterial } from '../../people/looks.js';
import { ShopDay } from './shop-day.js';
import { shopTool } from './shop-tools.js';

const T = THREE;
const MOVES_WITHIN = 30; // metres from the camera
const CLOSE_UP = 11; // the detailed figures
const FAR_LEVEL = 1;

/**
 * Somebody who works in a shop: "look" is one of LOOKS in js/people/looks.js and "tasks" are those
 * of shop-work.js. A customer has a "day" instead, see shop-customers.js. "toTown" moves from the shop's own space to the town.
 */
class ShopWorker {
  constructor({ look, tasks, day = new ShopDay(tasks) }, toTown, { material, toolMaterial }) {
    this.look = look;
    this.day = day;
    this.material = material;
    this.toolMaterial = toolMaterial;
    this.time = 0; // seconds since somebody came near
    this.figure = null;
    this.root = new T.Group();
    this.root.applyMatrix4(toTown);
    this.root.updateMatrixWorld();
    const shape = frozenShape(this.look, FAR_LEVEL, this.day.pose(0));
    this.stiff = new T.Mesh(shape, material);
    this.stiff.userData.shared = 'geometry';
    this.living = new T.Group();
    this.root.add(this.stiff);
  }

  /** Call this once before the shaders are made, so that nothing stutters at the first shop. */
  prepare() {
    this.makeFigure();
    this.root.add(this.living);
    this.figure.hide();
  }

  makeFigure() {
    this.figure = new Figure(this.living, this.look, { isIndoors: true });
    this.figure.seeThrough(() => this.material);
  }

  update(dt, eye) {
    if (!this.root.visible) {
      return; // behind houses
    }

    const { x, z } = this.root.position;
    const distance = Math.hypot(x - eye.x, z - eye.z);
    if (distance > MOVES_WITHIN) {
      this.rest();
      return;
    }

    if (!this.figure) {
      this.makeFigure();
    }

    if (this.stiff.visible) {
      this.stiff.visible = false;
      this.root.add(this.living);
    }

    this.time += dt;
    const { holds } = this.day.at(this.time);
    this.figure.show(this.day.pose(this.time), distance > CLOSE_UP ? FAR_LEVEL : 0);
    this.figure.carry(holds.map((name) => shopTool(name, this.toolMaterial)));
  }

  rest() {
    if (!this.stiff.visible) {
      this.stiff.visible = true;
      this.root.remove(this.living);
      this.time = 0;
    }
  }

  dispose() {
    this.figure?.dispose();
  }
}

/** Like that of the people in the street, but they are lit by the lamp of the shop. */
function litPeopleMaterial(isDark) {
  const base = peopleMaterial();
  const material = base.clone();
  material.onBeforeCompile = base.onBeforeCompile;
  material.customProgramCacheKey = base.customProgramCacheKey;
  material.defines = { ...base.defines };
  material.emissive = new T.Color(isDark ? '#ffdca8' : '#cbbca0');
  material.emissiveMap = material.map;
  material.emissiveIntensity = isDark ? 0.62 : 0.3;
  return material;
}

export { ShopWorker, litPeopleMaterial };
