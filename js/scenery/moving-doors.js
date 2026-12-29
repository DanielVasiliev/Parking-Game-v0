// The doors that open when somebody goes in or out. A shop has a glazed leaf on a hinge. A house
// door opens inwards and is a flat piece in the doorway, see doorway-view.js.
//
// The people decide when a door is wanted open, see js/people/doing.js. How it swings is only
// picture: slowly enough that one sees the hand push it, and always open before they are through.

import { clamp, ease } from '../numbers.js';
import { doorwayMaterial, insideDoorway } from './doorway-view.js';

const T = THREE;
const WIDE_OPEN = 1.45; // radians, also in doorway-view.js
const TIME_TO_OPEN = 0.95; // seconds; people need 1.3 from the first push to the threshold
const TIME_TO_SHUT = 0.9;
const HANDLE_HEIGHT = 1.05; // metres above the floor
const HANDLE_TO_EDGE = 0.09;
const SHOP_LEAF = 0.86; // metres wide

const isShopDoor = ({ door, type }) => type === 'shop' || !!door?.isShop;

/** All doors of a town that move. A place is one of js/people/places.js, "wanted" open or not. */
class MovingDoors {
  /** "shopLeaves" are { x, z, hinge, way }, "homes" the house doors somebody may use. */
  constructor(root, shopLeaves, homes) {
    this.root = root;
    this.shopLeaves = shopLeaves;
    this.homes = homes;
    this.sampleView = null; // of a door that is never used, to prepare shaders with
    this.doorways = new Map(); // by where it is, made when a door first opens
    this.swings = new Map(); // by place, how far each door is open that is not shut, 0 to 1
    const house = homes.find((home) => !home.isShop);
    if (house) {
      this.prepareShader(house);
    }
  }

  /** Something never seen, so that the shader is ready before the first door opens. */
  prepareShader(home) {
    const hidden = new T.Mesh(new T.PlaneGeometry(1, 1), doorwayMaterial(home, home.n));
    hidden.visible = false;
    this.root.add(hidden);
    this.sampleView = this.viewInto(hidden);
  }

  update(places, dt) {
    for (const place of places) {
      const swing = this.swings.get(place) || 0;
      if (!swing && !place.wanted) {
        continue;
      }

      const next = clamp(swing + (place.wanted ? dt / TIME_TO_OPEN : -dt / TIME_TO_SHUT), 0, 1);
      if (next) {
        this.swings.set(place, next);
      } else {
        this.swings.delete(place);
      }

      if (isShopDoor(place)) {
        this.turnShopDoor(place, ease(next));
      } else {
        this.showDoorway(place, ease(next));
      }
    }
  }

  /** How far a door is open, from 0 to 1. */
  swingOf(place) {
    return ease(this.swings.get(place) || 0);
  }

  /**
   * Where its handle is in the world, or null for a door that does not move. "side" is 1 for the
   * handle on the street side and -1 for the one inside.
   */
  handleOf(place, side) {
    const { door, floor, n } = place;
    const isShop = isShopDoor(place);
    if (!isShop && !door) {
      return null;
    }

    // from the edge to the hinge, for a shop to the right of who looks at it from the street
    const toHinge = isShop ? [n[1], -n[0]] : door.u;
    const width = isShop ? SHOP_LEAF : door.w;
    const hinge = isShop
      ? [place.x + toHinge[0] * 0.43, place.z + toHinge[1] * 0.43]
      : [door.edge[0] + toHinge[0] * width, door.edge[1] + toHinge[1] * width];
    const turn = WIDE_OPEN * this.swingOf(place);
    const across = (width - HANDLE_TO_EDGE) * Math.cos(turn) + 0.05 * side * Math.sin(turn);
    const inwards = (width - HANDLE_TO_EDGE) * Math.sin(turn) - 0.05 * side * Math.cos(turn);
    const behindWall = isShop ? 0.03 : door.behindWall;
    return [
      hinge[0] - toHinge[0] * across - n[0] * (inwards + behindWall),
      floor + HANDLE_HEIGHT,
      hinge[1] - toHinge[1] * across - n[1] * (inwards + behindWall),
    ];
  }

  turnShopDoor(place, open) {
    place.leaf ??=
      this.shopLeaves.find((leaf) => Math.hypot(leaf.x - place.x, leaf.z - place.z) < 0.6) || null;
    if (place.leaf) {
      place.leaf.hinge.rotation.y = place.leaf.way * WIDE_OPEN * open;
    }
  }

  showDoorway(place, open) {
    const id = place.x + ',' + place.z;
    let doorway = this.doorways.get(id);
    if (!doorway) {
      doorway = this.makeDoorway(place);
      this.doorways.set(id, doorway);
    }

    doorway.visible = open > 0.001;
    doorway.material.userData.u.uOpen.value = open;
  }

  /**
   * For somebody inside a house door: a function that turns their materials into ones that can be
   * seen through the open door. Null if they need none.
   */
  viewThrough(place) {
    const doorway = this.doorways.get(place.x + ',' + place.z);
    if (!doorway?.visible) {
      return null;
    }

    doorway.userData.view ??= this.viewInto(doorway);
    return doorway.userData.view;
  }

  viewInto(doorway) {
    const views = new Map(); // by material
    return (material) => {
      if (!views.has(material)) {
        views.set(material, insideDoorway(material, doorway.material.userData.u));
      }

      return views.get(material);
    };
  }

  makeDoorway({ door, n: [normalX, normalZ] }) {
    const shape = new T.PlaneGeometry(1, 1).translate(0.5, 0.5, 0);
    const doorway = new T.Mesh(shape, doorwayMaterial(door, [normalX, normalZ]));
    doorway.receiveShadow = true;
    doorway.position.copy(doorway.material.userData.u.uEdge.value);
    doorway.rotation.y = Math.atan2(-door.u[1], door.u[0]);
    doorway.scale.set(door.w - 0.03, door.h - 0.06, 1);
    this.root.add(doorway);
    return doorway;
  }

  closeAll() {
    this.swings.clear();
    for (const leaf of this.shopLeaves) {
      leaf.hinge.rotation.y = 0;
    }

    for (const doorway of this.doorways.values()) {
      doorway.visible = false;
    }
  }
}

export { MovingDoors };
