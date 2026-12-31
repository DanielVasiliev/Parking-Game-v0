// The things that stand about in the street and can be knocked over ("props" in js/town/town.js):
// scooters, pots, tables, market stalls, what belongs to the road works. js/driving/crash.js moves
// them; here they are drawn, with their dents.

import { dice } from '../numbers.js';
import { gloss } from '../picture/gloss.js';
import { Shapes } from '../picture/shapes.js';
import { withSurface } from '../picture/surfaces.js';
import { dent } from './dents.js';
import { fountain } from './fountain-stone.js';
import { fountainWater } from './fountain-water.js';
import { GroundShadows } from './ground-shadows.js';
import * as marketThings from './market-things.js';
import { Leaves } from './plants.js';
import * as roadWorkThings from './road-work-things.js';
import { SpiltGoods } from './spilt-goods.js';
import * as streetFurniture from './street-furniture.js';
import { bed, skipFormerThrows, tree } from './trees/street-trees.js';

const T = THREE;
// Each builds one kind of thing: (shapes, { prop, leaves, random, townDice, conditions, isEmpty }).
const BUILDERS = {
  ...streetFurniture,
  bed,
  tree,
  ...marketThings,
  ...roadWorkThings,
  fountain,
};

/** The shiny paint of scooters. */
function enamelMaterial() {
  const enamel = withSurface(
    new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: gloss(0.34, 0.12),
      metalness: 0.13,
      envMapIntensity: gloss(1, 1.5),
    }),
    'car',
    { settle: true },
  );
  enamel.userData.shiny = true;
  return enamel;
}

class StreetThings {
  /**
   * "conditions" are { isDark, isSnowy, isWet }. "townDice" are those of the whole town, "random"
   * are for these things alone.
   */
  constructor(root, city, { conditions, material, random, townDice }) {
    this.root = root;
    this.city = city;
    this.conditions = conditions;
    this.material = material;
    this.random = random;
    this.townDice = townDice;
    this.enamel = enamelMaterial();
    this.things = [];
    this.treeCount = 0;
    this.movements = []; // functions of the time, for what moves by itself
  }

  static canMake({ type }) {
    return type in BUILDERS;
  }

  makeShape(prop, isEmpty) {
    if (prop.type === 'tree' || prop.type === 'bed') {
      return this.makeTree(prop);
    }

    const { conditions, random, townDice } = this;
    const shapes = new Shapes();
    const leaves = new Leaves(townDice, conditions.isSnowy);
    BUILDERS[prop.type](shapes, { conditions, isEmpty, leaves, prop, random, townDice });
    return { shape: shapes.geometry(), leaves };
  }

  /** Each has dice of its own, made from its place. */
  makeTree(prop) {
    skipFormerThrows(this.townDice, this.treeCount++);
    const random = dice(Math.round(prop.x * 31 + prop.z * 17));
    const shapes = new Shapes();
    const leaves = new Leaves(random, this.conditions.isSnowy);
    BUILDERS[prop.type](shapes, { leaves, prop, random });
    return { shape: shapes.geometry(), leaves };
  }

  add(prop) {
    const { city, conditions } = this;
    const { leaves, shape } = this.makeShape(prop, false);
    const mesh = new T.Mesh(shape, prop.type === 'scooter' ? this.enamel : this.material);
    const green = leaves.mesh();
    if (green) {
      mesh.add(green);
    }

    if (prop.lamp) {
      mesh.add(roadWorkThings.warningLamp(conditions.isDark));
    }

    if (prop.type === 'fountain') {
      const water = fountainWater(conditions.isSnowy, conditions.isDark);
      mesh.add(water.group);
      this.movements.push(water.update);
    } else if (prop.type === 'bicycle') {
      shape.rotateZ(0.11); // it leans against something
    }

    mesh.position.set(prop.x, city.ground(prop.x, prop.z), prop.z);
    mesh.rotation.y = -(prop.heading || 0);
    mesh.castShadow = mesh.receiveShadow = true;
    this.root.add(mesh);
    this.things.push({
      prop,
      mesh,
      obstacle: this.obstacleOf(prop),
      position: mesh.position.clone(), // where it belongs
      rotation: mesh.quaternion.clone(),
      wholeShape: null, // kept while a bent or empty one is shown
      dentCount: 0,
      isEmpty: false,
    });
  }

  obstacleOf(prop) {
    return this.city.obstacles.find((obstacle) => obstacle.prop === prop);
  }

  addShadows() {
    this.shadows = new GroundShadows(
      this.city,
      this.things.map(({ prop }) => prop),
    );
    this.root.add(this.shadows.mesh);
  }

  /** Room for what falls off the stalls. */
  addSpiltGoods() {
    const { conditions, material, random, root } = this;
    this.spiltGoods = new SpiltGoods(root, material, random, conditions.isSnowy);
  }

  update() {
    if (this.city.loose) {
      this.spiltGoods.update(this.city.loose.pieces);
    }

    for (const thing of this.things) {
      if (thing.obstacle?.pose) {
        this.follow(thing);
      }
    }
  }

  /** Shows a thing that has been hit where it is now. */
  follow(thing) {
    const { mesh, obstacle, prop } = thing;
    if (obstacle.spilt && !thing.isEmpty) {
      this.showEmpty(thing);
    }

    const dentCount = obstacle.dents?.length ?? 0;
    if (dentCount > thing.dentCount) {
      this.keepWholeShape(thing);
      dent(mesh, obstacle.dents.slice(thing.dentCount));
      thing.dentCount = dentCount;
    }

    this.shadows.hide(prop);
    mesh.position.set(...obstacle.pose.p);
    mesh.quaternion.set(...obstacle.pose.q);
  }

  keepWholeShape(thing) {
    if (!thing.wholeShape) {
      thing.wholeShape = thing.mesh.geometry;
      thing.mesh.geometry = thing.wholeShape.clone();
    }
  }

  /** A stall or crate that lost what was in it is made anew, without it. */
  showEmpty(thing) {
    const { shape } = this.makeShape(thing.prop, true);
    this.keepWholeShape(thing);
    thing.mesh.geometry.dispose();
    thing.mesh.geometry = shape;
    for (const part of thing.mesh.children) {
      part.visible = false;
    }

    thing.isEmpty = true;
  }

  /** For another run in the same town: all stands in its place again. */
  restore(city) {
    this.city = city;
    for (const thing of this.things) {
      const { mesh, wholeShape } = thing;
      thing.obstacle = this.obstacleOf(thing.prop);
      if (wholeShape) {
        mesh.geometry.dispose();
        mesh.geometry = wholeShape;
        thing.wholeShape = null;
        for (const part of mesh.children) {
          part.visible = true;
        }
      }

      thing.isEmpty = false;
      thing.dentCount = 0;
      mesh.position.copy(thing.position);
      mesh.quaternion.copy(thing.rotation);
      this.shadows.show(thing.prop);
    }

    this.spiltGoods.clear();
  }
}

export { StreetThings };
