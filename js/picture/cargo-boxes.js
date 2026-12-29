// The boxes on the pickup: crates of thin boards with things in them. driving/cargo.js moves them.

import { BED, BOXES, frontAxleOf } from '../driving/cargo.js';
import * as CarModel from './car-model.js';
import * as Surface from './surfaces.js';

const T = THREE;

function crate(k, w, h, l, what, n) {
  const wood = ['#a98a5e', '#97774e', '#b59a6d', '#8d6d47'];
  const tone = (i) => wood[(i * 7 + n * 3) % 4];
  const t = 0.012;
  const rows = h > 0.23 ? 3 : 2;
  const high = h / rows - 0.014;
  k.of('wood');
  let i = 0;
  for (const q of [-1, 1]) {
    for (let j = 0; j < rows; j++) {
      const y = -h / 2 + high / 2 + 0.004 + j * (h / rows);
      k.box(q * (w / 2 - t / 2), y, 0, t, high, l, tone(i++));
      k.box(0, y, q * (l / 2 - t / 2), w - t * 2, high, t, tone(i++));
    }
  }

  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      k.box(x * (w / 2 - t - 0.012), 0, z * (l / 2 - t - 0.012), 0.024, h, 0.024, '#7f623f');
    }
  }

  for (let j = 0; j < 4; j++) {
    k.box(((j - 1.5) * w) / 4.2, -h / 2 + 0.008, 0, w / 4.6, 0.01, l - t * 2, tone(i++));
  }

  if (what === 'plain') {
    for (let j = 0; j < 4; j++) {
      k.box(
        ((j - 1.5) * (w - 0.01)) / 4,
        h / 2 - 0.005,
        0,
        (w - 0.01) / 4 - 0.008,
        0.011,
        l,
        tone(i++),
      );
    }

    return;
  }

  const r = (m) => (((Math.sin(m * 127.1 + n * 31.7) * 43758.5) % 1) + 1) % 1;
  k.of('plain');
  if (what === 'bottles') {
    for (let a = 0; a < 6; a++) {
      for (let b = 0; b < 4; b++) {
        const x = ((a - 2.5) * (w - 0.05)) / 6;
        const z = ((b - 1.5) * (l - 0.05)) / 4;
        const c = ['#2f4a34', '#35523a', '#4a3a22'][(a + b * 2) % 3];
        k.add(
          new T.CylinderGeometry(0.029, 0.029, 0.17, 9),
          c,
          new T.Matrix4().setPosition(x, -h / 2 + 0.1, z),
        )
          .add(
            new T.CylinderGeometry(0.01, 0.026, 0.07, 9),
            c,
            new T.Matrix4().setPosition(x, -h / 2 + 0.218, z),
          )
          .add(
            new T.CylinderGeometry(0.011, 0.011, 0.014, 7),
            '#b9a36a',
            new T.Matrix4().setPosition(x, -h / 2 + 0.258, z),
          );
      }
    }

    return;
  }

  k.box(0, h / 2 - 0.07, 0, w - t * 2, 0.02, l - t * 2, what === 'oranges' ? '#8a4a18' : '#3d5230');
  const s = what === 'oranges' ? 0.036 : 0.055;
  for (let j = 0; j < (what === 'oranges' ? 60 : 26); j++) {
    const x = (r(j) - 0.5) * (w - 0.1);
    const z = (r(j + 99) - 0.5) * (l - 0.1);
    if (what === 'oranges') {
      k.add(
        new T.SphereGeometry(s, 9, 7),
        ['#d8782a', '#e08a34', '#cf6c22'][j % 3],
        new T.Matrix4().setPosition(x, h / 2 - 0.045 + r(j + 7) * 0.028, z),
      );
    } else {
      k.add(
        new T.IcosahedronGeometry(s, 1).scale(1, 0.7, 1),
        ['#6f8f4c', '#5f7a4a', '#8a9a5c'][j % 3],
        new T.Matrix4().makeRotationY(j).setPosition(x, h / 2 - 0.045 + r(j + 7) * 0.02, z),
      );
    }
  }
}

function show(spec) {
  if (spec.look.model !== 'truck') {
    return null;
  }

  const g = new T.Group();
  const frontAxle = frontAxleOf(spec);
  const mat = Surface.shade(
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }),
    'plain',
  );
  const inv = new T.Matrix4();
  const one = new T.Vector3(1, 1, 1);
  const at = new T.Vector3();
  const q = new T.Quaternion();
  const list = BOXES.map(({ x, z, width, height, length, goods }, i) => {
    const k = new CarModel.Parts();
    crate(k, width, height, length, goods, i);
    const mesh = new T.Mesh(k.geo(), mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.position.set(
      x,
      BED.floor + height / 2 + (i === BOXES.length - 1 ? BOXES[3].height : 0),
      frontAxle + z,
    );
    g.add(mesh);
    return mesh;
  });
  return {
    g,
    follow(cargo, truck) {
      if (!cargo) {
        return;
      }

      cargo.boxes.forEach((k, i) => {
        const m = list[i];
        if (k.rigid) {
          const p = k.rigid.translation();
          const r = k.rigid.rotation();
          m.position.set(p.x, p.y, p.z);
          m.quaternion.set(r.x, r.y, r.z, r.w);
        } else if (k.obstacle?.pose) {
          truck.updateMatrixWorld();
          g.updateMatrixWorld();
          inv
            .copy(g.matrixWorld)
            .invert()
            .multiply(
              new T.Matrix4().compose(
                at.set(...k.obstacle.pose.p),
                q.set(...k.obstacle.pose.q),
                one,
              ),
            )
            .decompose(m.position, m.quaternion, m.scale);
        } else {
          m.visible = false;
        }
      });
    },
  };
}

export { show };
