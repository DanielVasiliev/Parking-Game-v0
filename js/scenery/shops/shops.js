// Small shops behind glass: the front with its painted sign, and a lit room with the goods or
// tables of that trade. Everything is built in the shop's own space: x along the front, y up, z out
// to the street, 0 at the wall and the floor.

import { dice } from '../../numbers.js';
import { frozenShape } from '../../people/figure.js';
import { peopleMaterial } from '../../people/looks.js';
import { standing } from '../../people/standing.js';
import { shaderValues } from '../../picture/shader-values.js';
import { Shapes, placeAt } from '../../picture/shapes.js';
import { withSurface } from '../../picture/surfaces.js';
import { BOARD_HEIGHT, addFront, doorShape, doorStart } from './shop-front.js';
import { SHOPS } from './shop-kinds.js';
import { makeRoom, roomMaterial } from './shop-room.js';
import { SIGN_SHAPE, signPicture, signRow } from './shop-signs.js';

const T = THREE;

/** Shops next to each other, which share the meshes of their fronts, signs and windows. */
class ShopRow {
  constructor(isDark) {
    this.isDark = isDark;
    this.root = new T.Group();
    this.doors = []; // { x, z, hinge, way } for moving-doors.js
    this.fronts = new Shapes();
    this.windows = [];
    this.signs = { positions: [], uvs: [] };
    this.roomMaterial = roomMaterial(isDark);
    this.frontMaterial = withSurface(
      new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.72 }),
      'plain',
      { snow: shaderValues.uSnowy.value > 0 },
    );
    this.glass = withSurface(
      new T.MeshStandardMaterial({
        color: '#33403d',
        roughness: 0.05,
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
      }),
      'glass',
    );
  }

  /** "shop" is { kind, w, p: [x, floor, z], n: [x, z] }: "w" is its width, "n" points out. */
  add({ kind, n, p, w: width }) {
    const toTown = new T.Matrix4()
      .makeBasis(
        new T.Vector3(n[1], 0, -n[0]),
        new T.Vector3(0, 1, 0),
        new T.Vector3(n[0], 0, n[1]),
      )
      .setPosition(...p);
    const random = dice(Math.round(Math.abs(p[0] * 31 + p[2] * 17)) + 3);
    const { plants, shape } = makeRoom(kind, width, this.isDark, random);
    if (plants) {
      plants.castShadow = false;
      this.addAt(toTown, plants);
    }

    this.addAt(toTown, new T.Mesh(shape, this.roomMaterial));
    const front = new Shapes();
    addFront(front, width, kind);
    this.fronts.join(front.geometry().applyMatrix4(toTown));
    if (!SHOPS[kind].isOpen) {
      this.addWindow(width, toTown);
      this.addDoor(kind, width, toTown);
    }

    this.addSign(kind, width, toTown);
    this.addKeeper(kind, width, toTown);
  }

  addAt(toTown, mesh) {
    mesh.applyMatrix4(toTown);
    this.root.add(mesh);
  }

  addWindow(width, toTown) {
    const door = doorStart(width);
    const glass = new T.PlaneGeometry(door + width / 2 - 0.1, 1.86);
    const place = placeAt((door - width / 2) / 2, 1.42, 0.01);
    this.windows.push(glass.applyMatrix4(toTown.clone().multiply(place)));
  }

  addDoor(kind, width, toTown) {
    const leaf = new T.Mesh(doorShape(kind), this.frontMaterial);
    const pane = new T.PlaneGeometry(0.72, 1.8).translate(-0.43, 1.36, 0);
    const glass = new T.Mesh(pane, this.glass);
    leaf.castShadow = leaf.receiveShadow = true;
    glass.renderOrder = 1;
    const hinge = new T.Group().add(leaf, glass);
    const post = new T.Group().add(hinge);
    post.matrixAutoUpdate = false;
    post.matrix.copy(toTown).multiply(placeAt(width / 2 - 0.14, 0, -0.03));
    this.root.add(post);
    const { x, z } = new T.Vector3(width / 2 - 0.57, 0, 0).applyMatrix4(toTown);
    this.doors.push({ x, z, hinge, way: -1 });
  }

  addSign(kind, width, toTown) {
    const signWidth = Math.min(width - 0.3, 3.7);
    const [low, high] = signRow(kind);
    const corners = [
      { x: -1, y: -1, uv: [0, low] },
      { x: 1, y: -1, uv: [1, low] },
      { x: 1, y: 1, uv: [1, high] },
      { x: -1, y: 1, uv: [0, high] },
    ];
    for (const i of [0, 1, 2, 0, 2, 3]) {
      const { uv, x, y } = corners[i];
      const place = new T.Vector3(
        (x * signWidth) / 2,
        BOARD_HEIGHT + (y * signWidth * SIGN_SHAPE) / 2,
        0.106,
      );
      this.signs.positions.push(...place.applyMatrix4(toTown).toArray());
      this.signs.uvs.push(...uv);
    }
  }

  /** Somebody who serves, and does not move. */
  addKeeper(kind, width, toTown) {
    const { keeper, keeperAt } = SHOPS[kind];
    const x = width * keeperAt[0];
    const person = {
      x,
      z: keeperAt[1],
      face: Math.PI - 0.35,
      state: 'stay',
      phase: x,
      clock: 1,
    };
    const shape = frozenShape(keeper, 1, standing(person, { ground: () => 0 }));
    if (shape) {
      this.keeperMaterial ??= litPeopleMaterial(this.isDark);
      const mesh = new T.Mesh(shape, this.keeperMaterial);
      mesh.userData.shared = 'geometry';
      this.addAt(toTown, mesh);
    }
  }

  /** Adds what the shops share. */
  finish() {
    const fronts = new T.Mesh(this.fronts.geometry(), this.frontMaterial);
    fronts.castShadow = fronts.receiveShadow = true;
    this.root.add(fronts, this.signMesh(), this.windowMesh());
  }

  signMesh() {
    const map = signPicture();
    const shape = new T.BufferGeometry();
    shape.setAttribute('position', new T.Float32BufferAttribute(this.signs.positions, 3));
    shape.setAttribute('uv', new T.Float32BufferAttribute(this.signs.uvs, 2));
    shape.computeVertexNormals();
    const mesh = new T.Mesh(
      shape,
      new T.MeshStandardMaterial({
        map,
        roughness: 0.75,
        emissive: '#fff',
        emissiveMap: map,
        emissiveIntensity: this.isDark ? 0.16 : 0,
      }),
    );
    mesh.receiveShadow = true;
    mesh.userData.shared = 'map';
    return mesh;
  }

  windowMesh() {
    const positions = [];
    const normals = [];
    for (const pane of this.windows) {
      const { normal, position } = pane.toNonIndexed().attributes;
      positions.push(...position.array);
      normals.push(...normal.array);
    }

    const shape = new T.BufferGeometry();
    shape.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    shape.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
    const mesh = new T.Mesh(shape, this.glass);
    mesh.renderOrder = 1;
    return mesh;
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

/** Gives { root, doors } for shops next to each other. */
function makeShops(shops, isDark) {
  const row = new ShopRow(isDark);
  for (const shop of shops) {
    row.add(shop);
  }

  row.finish();
  return row;
}

export { makeShops };
