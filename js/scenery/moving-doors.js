// The doors that open when somebody goes in or out. A shop has a glazed leaf on a hinge. A house
// door opens inwards and is a flat piece in the doorway: its shader works out for every point what
// one would see through it, the leaf on its hinge as far as it has swung, and the dark hall behind.

import { ease } from '../numbers.js';

const T = THREE;
const WIDE_OPEN = 1.45; // radians
const BEHIND_WALL = 0.085; // metres from the front of the wall to the doorway

const DOORWAY = `
  uniform vec3 uTint, uIn, uAlong;
  uniform float uOpen;
  uniform vec2 uSize;
  varying vec3 vAt;
  varying vec2 vLeaf;
  vec3 doorway(out float lit) {
    vec3 ray = vAt - cameraPosition;
    vec2 d = vec2(dot(ray, uAlong), max(.02, dot(ray, uIn)));
    float turn = uOpen * 1.45, c = cos(turn), s = sin(turn),
        u = (uSize.x - vLeaf.x) / max(.001, c + s * d.x / d.y), deep = u * s,
        y = vLeaf.y + ray.y * deep / d.y;
    if (u >= 0. && u <= uSize.x && y > 0. && y < uSize.y) {
      // the leaf, with three sunk panels
      vec2 p = vec2(abs(u / uSize.x - .5) * 2., fract(y / uSize.y * 3.));
      float edge = max(p.x - .68, abs(p.y - .5) * 2. - .78),
          line = smoothstep(-.02, .03, edge) - smoothstep(.05, .1, edge);
      lit = mix(.62, .26, smoothstep(0., .5, uOpen)) * (1. - .45 * line)
          * (.86 + .14 * sin(u * 190. + sin(y * 7.) * 2.) * sin(u * 83.));
      return uTint;
    }
    float floor_ = -vLeaf.y / min(-.001, ray.y) * d.y;
    lit = ray.y < 0. && floor_ < 1.6 ? .16 * (1. - floor_ / 1.6) : .012;
    return vec3(.5, .42, .33);
    // a bit of floor, then darkness
  }
`;

/** "door" says how large it is and where, see js/town/doors.js; "normal" points into the street. */
function doorwayMaterial(door, normal) {
  const { h, tint, u, w } = door;
  const color = tint ? new T.Color(tint.r, tint.g, tint.b) : new T.Color('#4a3324');
  const uniforms = {
    uTint: { value: color },
    uIn: { value: new T.Vector3(-normal[0], 0, -normal[1]) },
    uAlong: { value: new T.Vector3(u[0], 0, u[1]) },
    uOpen: { value: 0 },
    uSize: { value: new T.Vector2(w - 0.03, h - 0.06) },
  };
  const material = new T.MeshStandardMaterial({ roughness: 0.8, side: T.DoubleSide });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `
          #include <common>
          varying vec3 vAt;
          varying vec2 vLeaf;
          uniform vec2 uSize;
        `,
      )
      .replace(
        '#include <begin_vertex>',
        `
          #include <begin_vertex>
          vLeaf = position.xy * uSize;
          vAt = (modelMatrix * vec4(position, 1.)).xyz;
        `,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + DOORWAY)
      .replace(
        '#include <color_fragment>',
        `
          float lit_;
          diffuseColor.rgb = doorway(lit_) * lit_;
        `,
      );
  };

  material.customProgramCacheKey = () => 'doorway';
  material.userData.u = uniforms;
  return material;
}

/** All doors of a town that move. A place ("open" from 0 to 1) is one of js/people/errands.js. */
class MovingDoors {
  /** "shopLeaves" are { x, z, hinge, way }, "homes" the house doors somebody may use. */
  constructor(root, shopLeaves, homes) {
    this.root = root;
    this.shopLeaves = shopLeaves;
    this.homes = homes;
    this.doorways = new Map(); // by place, made when a door first opens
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
  }

  update(places) {
    for (const place of places) {
      if (place.open === undefined) {
        continue;
      }

      if (place.type === 'shop' || place.door?.isShop) {
        this.turnShopDoor(place);
      } else {
        this.showDoorway(place);
      }
    }
  }

  turnShopDoor(place) {
    place.leaf ??=
      this.shopLeaves.find((leaf) => Math.hypot(leaf.x - place.x, leaf.z - place.z) < 0.6) || null;
    if (place.leaf) {
      place.leaf.hinge.rotation.y = place.leaf.way * WIDE_OPEN * place.open;
    }
  }

  showDoorway(place) {
    const id = place.x + ',' + place.z;
    let doorway = this.doorways.get(id);
    if (!doorway) {
      if (!place.open) {
        return;
      }

      doorway = this.makeDoorway(place);
      this.doorways.set(id, doorway);
    }

    doorway.visible = place.open > 0.004;
    doorway.material.userData.u.uOpen.value = ease(place.open);
  }

  makeDoorway({ door, n: [normalX, normalZ] }) {
    const shape = new T.PlaneGeometry(1, 1).translate(0.5, 0.5, 0);
    const doorway = new T.Mesh(shape, doorwayMaterial(door, [normalX, normalZ]));
    doorway.receiveShadow = true;
    doorway.position.set(
      door.mid[0] - normalX * BEHIND_WALL,
      door.y,
      door.mid[1] - normalZ * BEHIND_WALL,
    );
    doorway.rotation.y = Math.atan2(-door.u[1], door.u[0]);
    doorway.scale.set(door.w - 0.03, door.h - 0.06, 1);
    this.root.add(doorway);
    return doorway;
  }

  closeAll() {
    for (const leaf of this.shopLeaves) {
      leaf.hinge.rotation.y = 0;
    }

    for (const doorway of this.doorways.values()) {
      doorway.visible = false;
    }
  }
}

export { MovingDoors };
