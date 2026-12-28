// Draws the people of traffic.js, and the bicycles, scooters and cars they ride. Eight detailed
// figures made by tools/people.mjs, each with a near and a far version. doll.js says where every
// limb is.
(function () {
  'use strict';
  const T = THREE;
  const Parts = CarModel.Parts;
  const M = (x, y, z, rx = 0, ry = 0, rz = 0) =>
    new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz)).setPosition(x, y, z);
  // The figure and the dye on its clothes for each "look" in city.js. Sizes are in traffic.js.
  const LOOKS = [
    [0],
    [1],
    [2],
    [3],
    [4],
    [5],
    [6],
    [1, '#c9d2b4'],
    [7],
    [4, '#7d9cb0'],
    [5, '#566a94', 'officer'],
  ]; // the last one is in uniform
  let kit = null;

  async function load() {
    try {
      const get = async (f) => {
        const r = await fetch(fresh(f));
        if (!r.ok) {
          throw new Error(f + ' ' + r.status);
        }

        return r;
      };

      const [bin, img] = await Promise.all([
        CarModel.packed('people'),
        get('textures/people.webp')
          .then((r) => r.blob())
          .then((b) =>
            createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }),
          ),
      ]);
      const n = new DataView(bin).getUint32(0, true);
      const head = JSON.parse(new TextDecoder().decode(new Uint8Array(bin, 4, n)));
      const o = 4 + n;
      const map = new T.Texture(img);
      map.flipY = false;
      map.colorSpace = T.SRGBColorSpace;
      map.anisotropy = 4;
      map.needsUpdate = true;
      const geo = (L) => {
        const g = new T.BufferGeometry();
        const v = L.vertices;
        g.setAttribute(
          'position',
          new T.BufferAttribute(
            Float32Array.from(new Int16Array(bin, o + L.p, v * 3), (x) => x / 12000),
            3,
          ),
        );
        g.setAttribute(
          'normal',
          new T.InterleavedBufferAttribute(
            new T.InterleavedBuffer(new Int8Array(bin, o + L.n, v * 4), 4),
            3,
            0,
            true,
          ),
        );
        g.setAttribute('uv', new T.BufferAttribute(new Uint16Array(bin, o + L.u, v * 2), 2, true));
        g.setAttribute('skinIndex', new T.BufferAttribute(new Uint8Array(bin, o + L.b, v * 4), 4));
        g.setAttribute(
          'skinWeight',
          new T.BufferAttribute(new Uint8Array(bin, o + L.w, v * 4), 4, true),
        );
        g.setIndex(new T.BufferAttribute(new Uint16Array(bin, o + L.i, L.indices), 1));
        g.userData.cloth = new Uint8Array(bin, o + L.k, v);
        return g;
      };

      const people = head.people.map((p) => ({ joints: p.joints, geos: p.levels.map(geo) }));
      const looks = LOOKS.map(([k, dye, duty]) => {
        const c = new T.Color(dye || '#ffffff');
        const geos = people[k].geos.map((g) => {
          const q = new T.BufferGeometry();
          for (const a in g.attributes) {
            q.setAttribute(a, g.attributes[a]);
          }

          q.setIndex(g.index);
          const n = g.userData.cloth.length;
          const col = new Uint8Array(n * 4).fill(255);
          const P = g.attributes.position;
          const N = g.attributes.normal;
          g.userData.cloth.forEach((on, i) => {
            const y = P.getY(i);
            const z = P.getZ(i);
            const dark =
              (0.74 + 0.26 * Math.min(1, Math.max(0, N.getY(i) + 0.85))) *
              (y > 1.36 && y < 1.5 && z < 0.02 && !on ? 0.72 : 1) *
              (Math.abs(P.getX(i)) > 0.13 && y > 0.85 && y < 1.32 ? 0.9 : 1);
            const k = on
              ? [c.r, c.g, c.b]
              : duty && y < 0.92 && y > 0.6 && Math.abs(P.getX(i)) > 0.13
                ? [1.6, 1.75, 1.9]
                : [0.86, 0.71, 0.6];
            col.set(
              k.map((v) => v * dark * 255),
              i * 4,
            );
          }); // skin a little warmer, and shade under chins, arms and hems
          q.setAttribute(
            'color',
            new T.InterleavedBufferAttribute(new T.InterleavedBuffer(col, 4), 3, 0, true),
          );
          return q;
        });
        return { joints: people[k].joints, geos };
      });
      kit = { map, looks, sex: head.people.map((p) => p.sex) };
    } catch (e) {
      console.warn('People missing:', e);
    }
  }

  let fabric = null;
  const cloth = () =>
    (fabric ??= Surface.shade(
      new T.MeshStandardMaterial({
        map: kit.map,
        vertexColors: true,
        roughness: 0.82,
        alphaTest: 0.45,
        side: T.DoubleSide,
      }),
      'car',
    ));
  // A figure frozen in one pose, as an ordinary shape without bones: shopkeepers.
  const frozen = {};

  function seated(look, level, pose) {
    if (!kit) {
      return null;
    }

    const key = [look, level, ...pose.root].join();
    if (frozen[key]) {
      return frozen[key];
    }

    const { joints, geos } = kit.looks[look % LOOKS.length];
    const from = geos[level];
    const P = Doll.places(pose.root, pose.Q, 1, joints);
    const g = new T.BufferGeometry();
    const a = from.attributes;
    const n = a.position.count;
    const pos = new Float32Array(n * 3);
    const nor = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 4; k++) {
        const w = a.skinWeight.getComponent(i, k);
        if (!w) {
          continue;
        }

        const b = a.skinIndex.getComponent(i, k);
        const j = joints[b];
        const p = Doll.turn(pose.Q[b], [
          a.position.getX(i) - j[0],
          a.position.getY(i) - j[1],
          a.position.getZ(i) - j[2],
        ]);
        const q = Doll.turn(pose.Q[b], [a.normal.getX(i), a.normal.getY(i), a.normal.getZ(i)]);
        for (let c = 0; c < 3; c++) {
          pos[i * 3 + c] += (p[c] + P[b][c]) * w;
          nor[i * 3 + c] += q[c] * w;
        }
      }
    }

    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.BufferAttribute(nor, 3));
    g.setAttribute('uv', a.uv);
    g.setAttribute('color', a.color);
    g.setIndex(from.index);
    return (frozen[key] = g);
  }

  // Whoever is at the wheel. Hands hold the rim and take a new grip on long turns; the player's
  // right one goes to the gear stick for each gear. Back and head follow jolt.js. Everything is in
  // the car's space: "place" has the seat, "stick" is the gear stick with its knob on top.
  function driver(look, place, stick, level = 0) {
    if (!kit) {
      return null;
    }

    const { joints: own, geos } = kit.looks[look % LOOKS.length];
    const cut = stick && wrists(geos[level]);
    const joints = cut ? [...own, ...cut.at] : own;
    const g = new T.Group();
    const bones = joints.map(() => {
      const b = new T.Bone();
      b.matrixAutoUpdate = false;
      g.add(b);
      return b;
    });
    const body = new T.SkinnedMesh(cut ? cut.geo : geos[level], cloth());
    const talk = cut
      ? [-1, 1].map((side) => {
          const h = Hands.make(side, cut.skin);
          g.add(h.g);
          return h;
        })
      : null;
    let out = 0;
    body.userData.shared = true;
    body.boundingSphere = new T.Sphere(
      new T.Vector3(-place.x, place.seat + 0.4, place.hip - 0.2),
      1.1,
    );
    body.castShadow = true;
    body.bind(
      new T.Skeleton(
        bones,
        joints.map((j) => M(-j[0], -j[1], -j[2])),
      ),
      new T.Matrix4(),
    );
    g.add(body);
    const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
    const base = Doll.driving(
      [-place.x, place.seat + 0.07, place.hip],
      [place.y, place.wheel],
      place.upright,
    );
    const RIM = 0.19;
    const HOLD = 1.1;
    const DEG = Math.PI / 180;
    const ease = (t) => {
      t = Math.min(1, Math.max(0, t));
      return t * t * (3 - 2 * t);
    };

    const hands = [-1, 1].map((side) => ({ side, off: 0, t: 1, from: 0, to: 0 }));
    const at = { gear: 'N', from: [0, 0], to: [0, 0], t: 9 };
    const GATE = { R: [0.16, -0.2], N: [0, 0] };
    let was = null;
    let was0 = true;
    let quiet = 0;
    let gaze = 0;
    let u = V();
    let f = V();
    let m = new T.Matrix4();
    let q = new T.Quaternion();
    let swing = 0;
    const grip = (h, lift) => {
      if (place.bars) {
        const [w, up, out] = place.bars;
        const c = Math.cos(swing);
        const n = Math.sin(swing);
        const x = h.side * w;
        const X = x * c - out * n;
        const Z = out * c + x * n;
        const y = up + 0.028;
        const l = place.lean;
        return V(
          -place.x + X,
          place.y + y * Math.cos(l) - Z * Math.sin(l),
          place.wheel + y * Math.sin(l) + Z * Math.cos(l) + 0.02,
        );
      }

      const a = h.side * HOLD + h.off;
      const r = RIM + 0.048 + lift * 0.02;
      const y = Math.cos(a) * r;
      const z = 0.012 + lift * 0.06;
      return V(
        -place.x + Math.sin(a) * r,
        place.y + y * Math.cos(0.45) + z * Math.sin(0.45),
        place.wheel - y * Math.sin(0.45) + z * Math.cos(0.45),
      );
    };

    // Shoulder, elbow and hand: the elbow hangs down and a little out.
    function arm(P, b, hand, side, lie, say) {
      const S = V(...P[b]);
      const l = Math.hypot(...joints[b + 2].map((x, i) => x - joints[b][i]));
      const n = l * 1.4;
      const d = hand.clone().sub(S);
      const D = Math.min(d.length(), l + n - 0.004);
      d.normalize();
      const c = (l * l + D * D - n * n) / (2 * l * D);
      const high = l * Math.sqrt(Math.max(0, 1 - c * c));
      const out = V();
      const E = V();
      for (let q = 0.45; q > -2.5; q -= 0.05) {
        out.set(side * q, -1, 0.15);
        out.addScaledVector(d, -out.dot(d)).normalize();
        E.copy(S)
          .addScaledVector(d, l * c)
          .addScaledVector(out, high);
        if ((E.x + place.x) * side < 0.2) {
          break;
        }
      } // tucked in when the door is close

      u.copy(E).sub(S).normalize();
      f.copy(S).addScaledVector(d, D).sub(E).normalize();
      if (lie?.w > 0.001) {
        // the elbow on the window sill, the hand where the rim is just as far away as it reaches
        const [sx, sy] = place.sill;
        const X = -sx - S.x;
        const Y = sy - S.y;
        const flat = Math.min(1, (l - 0.02) / Math.hypot(X, Y));
        const e = V(
          X * flat,
          Y * flat,
          -Math.sqrt(Math.max(0.0004, l * l - (X * X + Y * Y) * flat * flat)),
        );
        const at = e.clone().add(S);
        let best = 9;
        let to = null;
        for (let a = -1.9; a < 0.3; a += 0.1) {
          const p = grip({ side: -1, off: a + HOLD }, 0);
          const miss = Math.abs(p.distanceTo(at) - n) + Math.abs(a + 0.9) * 0.02;
          if (miss < best) {
            best = miss;
            to = p;
          }
        }

        u.lerp(e.normalize(), lie.w).normalize();
        f.lerp(to.sub(at).normalize(), lie.w).normalize();
      }

      if (say?.w > 0.001) {
        u.lerp(say.u.clone().sub(S).normalize(), say.w).normalize();
        f.lerp(say.f, say.w).normalize();
      }

      E.copy(S).addScaledVector(u, l);
      const x = V().crossVectors(u, f).normalize();
      for (const [k, dir, from] of [
        [b, u, S],
        [b + 2, f, E],
      ]) {
        const y = dir.clone().negate();
        m.makeBasis(x, y, V().crossVectors(x, y));
        bones[k].matrix.copy(m).setPosition(from);
      }

      if (talk) {
        const h = talk[side < 0 ? 0 : 1];
        const k = b + 10;
        const on = say?.w > 0.45;
        bones[k].matrix
          .copy(bones[b + 2].matrix)
          .multiply(M(...joints[k].map((v, i) => v - joints[b + 2][i])));
        h.g.visible = on;
        if (on) {
          h.set(
            say.kind,
            V().setFromMatrixPosition(bones[k].matrix).addScaledVector(f, 0.012),
            say.h,
            say.palm,
          );
          bones[k].matrix.scale(V(1e-3, 1e-3, 1e-3));
        }
      }
    }

    // An arm that talks: where the elbow goes, how the forearm swings, where fingers and palm
    // point. Out of the window on the left, or in front of the windscreen on the right.
    function speech(mood, side, inside) {
      const purse = mood.kind === 'purse';
      const far = side < 0;
      const o = far ? -1 : 1;
      const e = far
        ? V(-place.sill[0] - 0.06, place.sill[1] + 0.06, place.wheel + 0.2)
        : V(-place.x + (inside ? 0.235 : 0.34), place.sill[1] - 0.1, place.wheel + 0.15);
      if (!purse) {
        // the open hand, palm up, chops down hard, stops dead with a small bounce and is lifted
        // again
        const c = (mood.beat * 1.9 + 0.25) % 1;
        const down =
          c < 0.5
            ? 1 - ease(c / 0.5)
            : c < 0.62
              ? ((c - 0.5) / 0.12) ** 2
              : 1 - 0.13 * Math.sin(((c - 0.62) / 0.38) * Math.PI) * (1 - (c - 0.62) / 0.38);
        const up = (far ? 1.2 : 1.14) - down * (far ? 1.25 : 0.52);
        const flat = Math.cos(up);
        const rise = Math.sin(up);
        const out = far ? -0.5 : inside ? -0.6 : -0.1;
        const l = Math.hypot(out, 0.85);
        const aim = (k, h) =>
          V((out / l) * Math.cos(k), Math.sin(k), (-0.85 / l) * Math.cos(k) + h);
        return {
          w: mood.w,
          kind: mood.kind,
          u: e.add(V(0, 0.05 * (1 - down), 0)),
          f: aim(up, 0).normalize(),
          h: aim(up - 0.12 + 0.3 * (1 - down), 0).normalize(),
          palm: V((-out / l) * rise, Math.max(0.05, flat), (0.85 / l) * rise),
        };
      }

      const s = Math.sin(mood.beat * 2 * Math.PI * 2.3) * (mood.beat % 1.25 < 0.95 ? 1 : 0.2);
      const lean = 0.42 + s * 0.2;
      const fore = far
        ? V(-0.48, 1, -lean * 1.1).normalize()
        : V(inside ? -0.66 : -0.12, 0.5 + s * 0.05, -0.42 - lean * 0.3).normalize();
      return {
        w: mood.w,
        kind: mood.kind,
        u: e,
        f: fore,
        h: V(far ? -0.15 : -0.1, 1, 0.1 - s * 0.28).normalize(),
        palm: V(-o * 0.45, 0.1, 1),
      };
    }

    const rest = Doll.places(base.root, base.Q, 1, joints)[2];
    const nod = V();
    const quat = (x, y, z) => Doll.about(x, y, z);

    function update(dt, wheel, gear, steer, inside, jolt, mood) {
      const turned = was === null || place.bars ? 0 : wheel - was;
      was = wheel;
      swing = steer * (place.lock || 0.56);
      if (stick && !place.bars && gear !== at.gear) {
        at.gear = gear;
        at.from = [stick.rotation.z, stick.rotation.x];
        at.to = GATE[gear] || [gear < 2 ? -0.12 : 0.1, gear % 2 ? 0.2 : -0.2];
        if (at.to !== GATE.N) {
          at.to = [-at.to[0], at.to[1]];
        }

        at.t = 0;
      }

      at.t += dt;
      const go = ease(at.t / 0.17);
      const move = ease((at.t - 0.17) / 0.26);
      const back = ease((at.t - 0.45) / 0.22);
      const away = stick ? go * (1 - back) : 0;
      if (stick) {
        stick.rotation.z = at.from[0] + (at.to[0] - at.from[0]) * move;
        stick.rotation.x = at.from[1] + (at.to[1] - at.from[1]) * move;
      }

      for (const h of hands) {
        const other = hands[h.side < 0 ? 1 : 0];
        const free = h.side > 0 && at.t < 0.5;
        if (h.t < 1) {
          h.t = Math.min(1, h.t + dt / 0.24);
          h.off = h.from + (h.to - h.from) * ease(h.t);
        } else if (free) {
          if (at.t > 0.2) {
            h.off = 0;
          }
        } else {
          h.off += turned;
          const far = Math.abs(h.off) > 55 * DEG;
          const idle = Math.abs(turned) < 0.002 && Math.abs(h.off) > 14 * DEG;
          if ((far || idle) && other.t >= 1 && !(other.side > 0 && at.t < 0.7)) {
            h.from = h.off;
            h.to = far ? -Math.sign(h.off) * 30 * DEG : 0;
            h.t = 0;
          }

          h.off = Math.max(-2, Math.min(2, h.off));
        }
      }

      const calm =
        mood?.dry &&
        !place.bars &&
        gear !== 'R' &&
        Math.abs(hands[0].off) < 0.3 &&
        hands[0].t >= 1 &&
        Math.abs(steer) < 0.22;
      quiet = calm ? quiet + dt : 0;
      out += ((calm && (quiet > 0.6 || was0) ? 1 : 0) - out) * Math.min(1, dt * (calm ? 3.5 : 9));
      was0 = false; // small corrections with the elbow out, real turns with both hands
      gaze +=
        ((mood?.w > 0.3 ? mood.gaze : gear === 'R' ? -0.9 : -steer * 0.55) - gaze) *
        Math.min(1, dt * (mood?.w > 0.3 ? 8 : 5));
      const Q = base.Q.slice();
      const turnHead = [0, Math.sin(gaze / 2), 0, Math.cos(gaze / 2)];
      Q[2] = turnHead;
      let hip = base.root;
      if (out > 0.001) {
        Q[1] = Doll.mul(quat(0, 0, 0.1 * out), Q[1]);
      }

      if (jolt) {
        const a = jolt.ahead.x;
        const s = jolt.side.x;
        hip = [hip[0], hip[1], hip[2] - jolt.slide.x];
        Q[0] = Doll.mul(quat(-a * 0.3, 0, -s * 0.3), Q[0]);
        Q[1] = Doll.mul(quat(-a, -s * 0.25, -s), Q[1]);
        Q[2] = Doll.mul(
          quat(-a * 0.55 - jolt.nod.x, -jolt.look.x, -s * 0.35 - jolt.tilt.x),
          turnHead,
        );
      }

      const P = Doll.places(hip, Q, 1, joints);
      nod.set(P[2][0] - rest[0], P[2][1] - rest[1], P[2][2] - rest[2]);
      Q.forEach((_, i) =>
        bones[i].matrix.makeRotationFromQuaternion(q.set(...Q[i])).setPosition(...P[i]),
      );
      if (inside) {
        bones[2].matrix.makeScale(1e-4, 1e-4, 1e-4).setPosition(...P[2]);
      }

      let knob = null;
      if (stick) {
        stick.updateMatrix();
        knob = V(0, 0.3, 0)
          .applyMatrix4(stick.matrix)
          .add(V(0.01, 0.035, 0.045));
      }

      for (const h of hands) {
        const hand = grip(h, h.t < 1 ? Math.sin(h.t * Math.PI) : 0);
        if (h.side > 0 && away > 0) {
          hand.lerp(knob, away);
          hand.y += Math.sin(Math.min(1, away) * Math.PI) * 0.04;
        }

        if (h.side > 0 && mood?.horn > 0.001) {
          hand.lerp(V(-place.x + 0.03, place.y - 0.02, place.wheel + 0.085), mood.horn);
        }

        const speaks = mood?.w > 0.001 && h.side < 0 === !inside;
        arm(
          P,
          h.side < 0 ? 3 : 4,
          hand,
          h.side,
          h.side < 0 ? { w: out } : null,
          speaks ? speech(mood, h.side, inside) : null,
        );
      }
    }

    return { g, nod, update };
  }

  // The same skin with the hands on bones of their own, so that another hand can take their place.
  // Also where the wrists are and the colour of the skin.
  const cuffs = new Map();

  function wrists(geo) {
    if (cuffs.has(geo)) {
      return cuffs.get(geo);
    }

    const A = geo.attributes;
    const n = A.position.count;
    const bone = new Uint8Array(A.skinIndex.array);
    const g = new T.BufferGeometry();
    const at = [
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ];
    const uv = [0, 0, 0];
    for (let i = 0; i < n; i++) {
      let b = 0;
      let w = 0;
      for (let k = 0; k < 4; k++) {
        if (A.skinWeight.getComponent(i, k) > w) {
          w = A.skinWeight.getComponent(i, k);
          b = A.skinIndex.getComponent(i, k);
        }
      }

      const y = A.position.getY(i);
      if ((b !== 5 && b !== 6) || y > 0.9) {
        continue;
      }

      if (y > 0.87) {
        const q = at[b - 5];
        q[0] += A.position.getX(i);
        q[1] += y;
        q[2] += A.position.getZ(i);
        q[3]++;
      } else {
        uv[0] += A.uv.getX(i);
        uv[1] += A.uv.getY(i);
        uv[2]++;
      }

      for (let k = 0; k < 4; k++) {
        if (bone[i * 4 + k] === b) {
          bone[i * 4 + k] = b + 8;
        }
      }
    }

    for (const a in A) {
      g.setAttribute(a, A[a]);
    }

    g.setAttribute('skinIndex', new T.BufferAttribute(bone, 4));
    g.setIndex(geo.index);
    const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const img = kit.map.image;
    c.canvas.width = c.canvas.height = 1;
    c.drawImage(
      img,
      (uv[0] / uv[2]) * img.width - 6,
      (uv[1] / uv[2]) * img.height - 6,
      12,
      12,
      0,
      0,
      1,
      1,
    );
    const [r, v, b] = c.getImageData(0, 0, 1, 1).data;
    const skin = new T.Color().setRGB(r / 255, v / 255, b / 255, T.SRGBColorSpace);
    skin.r *= 0.86 * 0.95;
    skin.g *= 0.71 * 0.95;
    skin.b *= 0.6 * 0.95;
    const out = { geo: g, at: at.map((q) => [q[0] / q[3], q[1] / q[3], q[2] / q[3]]), skin };
    cuffs.set(geo, out);
    return out;
  }

  class Figure {
    constructor(root, look, mat) {
      const { joints, geos } = kit.looks[look % LOOKS.length];
      this.joints = joints;
      this.bones = joints.map(() => new T.Bone());
      this.root = root;
      for (const b of this.bones) {
        b.matrixAutoUpdate = false;
        root.add(b);
      }

      const rig = (this.rig = new T.Skeleton(
        this.bones,
        joints.map((j) => M(-j[0], -j[1], -j[2])),
      ));
      this.levels = geos.map((g) => {
        const m = new T.SkinnedMesh(g, mat);
        m.userData.shared = true;
        m.bind(rig, new T.Matrix4());
        m.castShadow = true;
        m.boundingSphere = new T.Sphere(new T.Vector3(), 1.5);
        m.visible = false;
        root.add(m);
        return m;
      });
      const u = Surface.under(0.95, 0.8, 0.03, 0.42);
      this.under = new T.Mesh(u.geo, u.mat);
      root.add(this.under);
      this.soles = Surface.touches(
        [
          [0, 0, 0, 0.19, 0.36],
          [0, 0, 0, 0.19, 0.36],
        ],
        0.85,
      );
      this.soles.frustumCulled = false;
      root.add(this.soles);
    }

    // What someone carries or wears on top, tied to one limb.
    hold(name, make, limb) {
      const had = (this.kit ??= {});
      if (!had[name]) {
        had[name] = make();
        had[name].castShadow = true;
        this.bones[limb].add(had[name]);
      }

      had[name].visible = true;
      this.used.add(name);
    }

    hide() {
      for (const m of this.levels) {
        m.visible = false;
      }

      for (const n in this.kit) {
        this.kit[n].visible = false;
      }

      this.under.visible = this.soles.visible = false;
    }

    show(pose, far, ground, X) {
      // the limbs of this figure, at the angles of the pose
      const P = Doll.places(pose.root, pose.Q, 1, this.joints);
      const drop = (this.drop = ground === null ? 0 : lift(P, pose.Q, this.joints, ground));
      this.pose = pose;
      this.bones.forEach((b, i) => {
        const q = pose.Q[i];
        b.matrix
          .makeRotationFromQuaternion(X.q.set(q[0], q[1], q[2], q[3]))
          .setPosition(P[i][0], P[i][1] + drop, P[i][2]);
      });
      this.at = P;
      this.levels.forEach((m, i) => {
        m.visible = i === far;
        m.boundingSphere.center.set(...pose.root);
      });
    }
  }

  // A figure's legs differ a little from the model person's in doll.js: put the lower sole on the
  // ground.
  function lift(P, Q, J, ground) {
    let y = -1e9;
    for (const f of [11, 12]) {
      for (const z of [0.06, -0.14]) {
        const d = Doll.turn(Q[f], [0, -J[f][1], z]);
        y = Math.max(y, ground(P[f][0] + d[0], P[f][2] + d[2]) - P[f][1] - d[1]);
      }
    }

    return y;
  }

  // ---------- things in their hands and on their heads, in the space of the limb: the forearm
  // hangs down along -y, the hand is at -.29
  const HAND = -0.3;
  const goods = {
    bag(k) {
      k.of('cloth');
      k.add(
        new T.CylinderGeometry(0.115, 0.135, 0.25, 12, 1).scale(1.15, 1, 0.62),
        '#a8895c',
        M(0, HAND - 0.31, 0),
      );
      for (let i = 0; i < 5; i++) {
        k.add(
          new T.IcosahedronGeometry(0.045, 1),
          ['#c8732c', '#7f9a4a', '#b5483a'][i % 3],
          M((i - 2) * 0.045, HAND - 0.17 + (i % 2) * 0.012, ((i % 3) - 1) * 0.03),
        );
      }

      k.of();
      k.add(
        new T.TorusGeometry(0.075, 0.006, 5, 14, Math.PI).rotateY(0.1),
        '#7a5c38',
        M(0, HAND - 0.19, 0.03),
      ).add(new T.TorusGeometry(0.075, 0.006, 5, 14, Math.PI), '#7a5c38', M(0, HAND - 0.19, -0.03));
    },
    box(k) {
      k.box(0, HAND - 0.21, 0, 0.12, 0.13, 0.31, '#d5c6a2')
        .box(0, HAND - 0.135, 0, 0.125, 0.035, 0.315, '#c6b48c')
        .box(0, HAND - 0.2, 0, 0.008, 0.165, 0.322, '#a3492f')
        .box(0, HAND - 0.06, 0, 0.004, 0.12, 0.004, '#a3492f');
    },
    suitcase(k) {
      k.of('cloth')
        .box(0, HAND - 0.27, 0, 0.15, 0.36, 0.52, '#7a5236')
        .box(0, HAND - 0.27, 0, 0.156, 0.03, 0.526, '#5a3a26')
        .of('metal');
      for (const z of [-0.13, 0.13]) {
        k.box(0, HAND - 0.27, z, 0.158, 0.366, 0.028, '#4a3222');
      }

      k.add(
        new T.TorusGeometry(0.055, 0.009, 5, 12, Math.PI).rotateY(Math.PI / 2),
        '#4a3222',
        M(0, HAND - 0.09, 0),
      ).of();
    },
    bread(k) {
      for (const [x, a] of [
        [-0.03, -0.1],
        [0.03, 0.06],
      ]) {
        const g = new T.CapsuleGeometry(0.034, 0.4, 4, 9).rotateX(Math.PI / 2);
        k.add(g, '#b9803f', M(x, HAND + 0.03, -0.14));
        k.box(x, HAND + 0.03, 0.02, 0.1, 0.085, 0.2, '#e4d9bd', a);
      }
    },
    flowers(k) {
      k.add(
        new T.ConeGeometry(0.095, 0.3, 12, 1, true).rotateX(Math.PI / 2),
        '#e6dcc4',
        M(0, HAND + 0.02, -0.08),
      );
      const C = ['#c9474f', '#e2b83f', '#e9e0d2', '#d8808c'];
      for (let i = 0; i < 15; i++) {
        const a = i * 2.4;
        const r = Math.sqrt(i / 15) * 0.1;
        k.add(
          new T.IcosahedronGeometry(0.027, 0),
          i % 4 === 3 ? '#5f7d45' : C[(i % 3) + (i % 7 === 0 ? 1 : 0)],
          M(Math.cos(a) * r, HAND + 0.02 + Math.sin(a) * r, -0.25 - (1 - r * 8) * 0.03),
        );
      }
    },
    // a pad of tickets in one hand, a pen in the other
    pad(k) {
      k.box(0, HAND - 0.03, -0.045, 0.095, 0.15, 0.012, '#e8e0cc')
        .box(0, HAND + 0.045, -0.045, 0.1, 0.02, 0.02, '#3a2c22')
        .box(0, HAND - 0.03, -0.037, 0.1, 0.155, 0.006, '#5a3a28');
    },
    pen(k) {
      k.add(
        new T.CylinderGeometry(0.005, 0.005, 0.13, 6).rotateX(0.9),
        '#1d1b1a',
        M(0, HAND - 0.05, -0.03),
      );
    },
    helmet(k) {
      k.of('plain');
      const lathe = (p) =>
        new T.LatheGeometry(
          p.map(([r, y]) => new T.Vector2(r, y)),
          28,
        );
      k.add(
        lathe(
          [
            [0.152, 0.0],
            [0.15, -0.012],
            [0.118, 0.014],
            [0.116, 0.05],
            [0.108, 0.09],
            [0.085, 0.125],
            [0.05, 0.145],
            [0.018, 0.152],
            [0.018, 0.165],
            [0, 0.167],
          ].map(([r, y]) => [r, y]),
        ).scale(0.93, 0.95, 1.1),
        '#e9e6dc',
        M(0, 0.178, -0.018, 0.07),
      );
      k.add(
        new T.CylinderGeometry(0.1185, 0.1195, 0.02, 28, 1, true).scale(0.93, 1, 1.1),
        '#2b3550',
        M(0, 0.206, -0.018, 0.07),
      );
      k.add(
        new T.CylinderGeometry(0.016, 0.016, 0.006, 10).rotateX(Math.PI / 2),
        '#c9a24a',
        M(0, 0.245, -0.142),
      );
      k.of();
    },
    hawk(k) {
      k.box(0, HAND - 0.075, -0.07, 0.3, 0.012, 0.3, '#8f7a58')
        .disc(0, HAND - 0.03, -0.07, 0.016, 0.1, '#6e5638', 'y', 8)
        .add(
          new T.SphereGeometry(0.09, 8, 5).scale(1.2, 0.5, 1),
          '#cfc5ae',
          M(0.01, HAND - 0.095, -0.07),
        );
    },
    trowel(k) {
      k.box(0, HAND - 0.02, -0.115, 0.1, 0.24, 0.008, '#85847d').disc(
        0,
        HAND - 0.02,
        -0.075,
        0.014,
        0.12,
        '#6e5638',
        'y',
        8,
      );
    },
    paper(k) {
      const g = new T.CylinderGeometry(0.001, 0.115, 0.11, 4, 1)
        .rotateY(Math.PI / 4)
        .scale(0.98, 1.1, 1.32);
      k.add(g, '#d9d2bf', M(0, 0.272, -0.012));
      k.box(0, 0.212, -0.012, 0.172, 0.045, 0.235, '#cdc6b3');
    }, // a mason's hat, folded from yesterday's news
  };

  // A slim glass, held at the stem: the origin is where the fingers are.
  function flute() {
    const line = (p) =>
      new T.LatheGeometry(
        p.map(([r, y]) => new T.Vector2(r, y)),
        18,
      );
    const g = new T.Group();
    const G = (shapes.flute ??= {
      glass: line([
        [0.029, -0.058],
        [0.028, -0.055],
        [0.004, -0.05],
        [0.0035, 0.005],
        [0.013, 0.02],
        [0.023, 0.055],
        [0.025, 0.085],
        [0.0225, 0.125],
      ]),
      wine: line([
        [0, 0.012],
        [0.011, 0.02],
        [0.0215, 0.055],
        [0.0232, 0.084],
        [0.0225, 0.094],
        [0, 0.094],
      ]),
      a: new T.MeshStandardMaterial({
        color: '#e9f0ea',
        transparent: true,
        opacity: 0.34,
        roughness: 0.05,
        metalness: 0.1,
        envMapIntensity: 1.8,
        side: T.DoubleSide,
        depthWrite: false,
      }),
      b: new T.MeshStandardMaterial({
        color: '#e6c56a',
        emissive: '#8a6a1c',
        emissiveIntensity: 0.35,
        roughness: 0.15,
      }),
    });
    for (const [geo, m] of [
      [G.wine, G.b],
      [G.glass, G.a],
    ]) {
      const x = new T.Mesh(geo, m);
      x.userData.shared = true;
      g.add(x);
    }

    return g;
  }

  const LIMB_OF = { pad: 5, hawk: 5, helmet: 2, paper: 2 };
  const shapes = {};

  function shovel() {
    const k = new Parts();
    k.of('wood')
      .add(new T.CylinderGeometry(0.015, 0.017, 1.12, 8), '#9a7547', M(0, -0.56, 0))
      .add(
        new T.CylinderGeometry(0.014, 0.014, 0.13, 8).rotateZ(Math.PI / 2),
        '#9a7547',
        M(0, 0, 0),
      )
      .of('metal');
    const b = new T.CylinderGeometry(0.12, 0.1, 0.3, 9, 1, true, -0.95, 1.9);
    const P = b.attributes.position;
    for (let i = 0; i < P.count; i++) {
      if (P.getY(i) < 0) {
        P.setY(i, P.getY(i) - 0.06 * Math.cos(P.getX(i) * 14));
      }
    }

    b.computeVertexNormals();
    k.add(b, '#6f6c66', M(0, -1.24, -0.1))
      .add(
        (() => {
          const q = b.clone();
          const n = q.attributes.normal;
          q.setIndex([...q.index.array].reverse());
          for (let i = 0; i < n.array.length; i++) {
            n.array[i] *= -1;
          }

          return q;
        })(),
        '#57544f',
      )
      .of();
    return k;
  }

  // ---------- things carried at a rally. A pole has its origin where the right hand is and points
  // along y.
  function board(text) {
    // a piece of cardboard, painted by hand with a wide brush
    const c = document.createElement('canvas');
    c.width = 384;
    c.height = 256;
    const g = c.getContext('2d');
    const n = [...text].reduce((a, l) => (a * 31 + l.charCodeAt(0)) % 9973, 7);
    const r = (i) => {
      const q = Math.sin(n + i * 12.99) * 43758.5;
      return q - Math.floor(q);
    };

    const rows = text.split('\n');
    const red = n % 2;
    g.fillStyle = ['#e2d8bf', '#d9ceb2', '#e6dfcb'][n % 3];
    g.fillRect(0, 0, 384, 256);
    for (let i = 0; i < 26; i++) {
      g.fillStyle = `rgba(110,85,50,${0.03 + r(i) * 0.05})`;
      g.fillRect(r(i + 40) * 384, r(i + 80) * 256, 20 + r(i + 9) * 120, 2 + r(i + 3) * 26);
    }

    const big = Math.min(rows.length > 1 ? 100 : 140, ...rows.map((w) => 560 / w.length));
    g.font = `800 ${big}px "Arial Narrow", Arial, "Liberation Sans", sans-serif`;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    rows.forEach((w, j) => {
      const wide = [...w].map((l) => g.measureText(l).width + 3);
      const sum = wide.reduce((a, b) => a + b, 0);
      const k = Math.min(1.12, 340 / sum);
      let x = 192 - (sum * k) / 2;
      [...w].forEach((l, i) => {
        g.save();
        g.translate(
          x + (wide[i] * k) / 2,
          128 + (j - (rows.length - 1) / 2) * big * 1.02 + (r(i * 3 + j) - 0.5) * 9,
        );
        g.rotate((r(i * 5 + j + 1) - 0.5) * 0.1);
        g.scale(k, 1);
        g.fillStyle = red ? '#96221b' : '#26211c';
        g.fillText(l, -wide[i] / 2, 0);
        g.restore();
        x += wide[i] * k;
      });
    });
    return paint(c);
  }

  const paint = (c) => {
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 8;
    return new T.MeshStandardMaterial({ map, roughness: 0.92, side: T.DoubleSide });
  };

  const pole = (l, r = 0.014) => {
    const k = new Parts();
    k.of('wood').add(new T.CylinderGeometry(r, r * 1.15, l, 8), '#8d6c45', M(0, l / 2 - 0.24, 0));
    return k;
  };

  function placard(text, mat) {
    const g = new T.Group();
    const k = pole(1.75);
    k.of('wood')
      .box(0, 1.555, 0.013, 0.78, 0.03, 0.01, '#7a5c3a')
      .box(0, 1.065, 0.013, 0.78, 0.03, 0.01, '#7a5c3a')
      .of('paper')
      .box(0, 1.31, 0.025, 0.818, 0.548, 0.011, '#cbbd9c')
      .of();
    const stick = new T.Mesh(k.geo(), mat);
    const ink = board(text);
    ink.side = T.FrontSide;
    stick.castShadow = true;
    g.add(stick);
    for (const [z, a] of [
      [0.031, 0],
      [0.019, Math.PI],
    ]) {
      const m = new T.Mesh(new T.PlaneGeometry(0.82, 0.55), ink);
      m.position.set(0, 1.31, z);
      m.rotation.y = a;
      m.castShadow = a === 0;
      g.add(m);
    }

    return g;
  }

  // Cloth that is worked out anew in every frame it is seen: "spot(u, v)" gives the place of each
  // point.
  function sail(nx, ny, m) {
    const g = new T.PlaneGeometry(1, 1, nx, ny);
    const mesh = new T.Mesh(g, m);
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    mesh.userData.fit = (spot) => {
      const P = g.attributes.position;
      const U = g.attributes.uv;
      for (let i = 0; i < P.count; i++) {
        P.setXYZ(i, ...spot(U.getX(i), U.getY(i)));
      }

      P.needsUpdate = true;
      g.computeVertexNormals();
    };

    return mesh;
  }

  function megaphone() {
    const k = new Parts();
    k.of('metal')
      .add(
        new T.CylinderGeometry(0.018, 0.085, 0.32, 18, 1, true)
          .translate(0, -0.16, 0)
          .rotateX(Math.PI),
        '#8f8a7c',
        M(0, -0.06, 0),
      )
      .add(new T.TorusGeometry(0.085, 0.005, 6, 22).rotateX(Math.PI / 2), '#6f6a5e', M(0, 0.26, 0))
      .add(new T.CylinderGeometry(0.026, 0.018, 0.03, 14, 1, true), '#6f6a5e', M(0, -0.07, 0))
      .of();
    return k;
  }

  function streamer(text) {
    const c = document.createElement('canvas');
    c.width = 1536;
    c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#9b2a22';
    g.fillRect(0, 0, 1536, 256);
    for (let i = 0; i < 40; i++) {
      g.fillStyle = `rgba(${i % 2 ? '40,8,6' : '230,120,90'},.045)`;
      g.fillRect((i * 397) % 1536, 0, 14 + ((i * 53) % 70), 256);
    }

    g.font = '800 138px "Arial Narrow", Arial, "Liberation Sans", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#eadfc4';
    g.save();
    g.translate(768, 136);
    g.scale(Math.min(1, 1420 / g.measureText(text).width), 1);
    g.fillText(text, 0, 0);
    g.restore();
    return paint(c);
  }

  const wheelRing = (k, z, r) => {
    k.add(new T.TorusGeometry(r, 0.016, 5, 20).rotateY(Math.PI / 2), '#1c1b1b', M(0, r, z));
    k.add(new T.TorusGeometry(r * 0.93, 0.006, 4, 18).rotateY(Math.PI / 2), '#c9ccd0', M(0, r, z));
    for (let i = 0; i < 4; i++) {
      k.add(
        new T.BoxGeometry(0.004, r * 1.86, 0.006).rotateX((i * Math.PI) / 4),
        '#b9bcc0',
        M(0, r, z),
      );
    }
  };

  const bar = (k, y0, z0, y1, z1, c, x = 0) => {
    const l = Math.hypot(y1 - y0, z1 - z0);
    k.add(
      new T.BoxGeometry(0.028, l, 0.028).rotateX(Math.atan2(z1 - z0, y1 - y0)),
      c,
      M(x, (y0 + y1) / 2, (z0 + z1) / 2),
    );
  };

  function bike(paint) {
    const k = new Parts();
    wheelRing(k, -0.52, 0.33);
    wheelRing(k, 0.52, 0.33);
    bar(k, 0.33, 0.52, 0.82, 0.18, paint);
    bar(k, 0.3, 0.06, 0.82, 0.18, paint);
    bar(k, 0.3, 0.06, 0.85, -0.36, paint);
    bar(k, 0.8, 0.16, 0.84, -0.36, paint);
    bar(k, 0.33, 0.52, 0.3, 0.06, paint);
    bar(k, 0.33, -0.52, 0.98, -0.36, paint);
    k.box(0, 0.87, 0.2, 0.13, 0.05, 0.24, '#3a2a20').box(
      0,
      1,
      -0.36,
      0.52,
      0.025,
      0.025,
      '#c9ccd0',
    );
    return k;
  }

  function view(traffic, city, dark) {
    const root = new T.Group();
    const mat = Surface.shade(
      new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }),
      'plain',
    );
    const X = { q: new T.Quaternion() };
    const figures = new Map();
    const ground = (x, z) => city.ground(x, z);
    const street = ground;
    const figure = (p) => {
      if (!kit) {
        return null;
      }

      if (!figures.has(p)) {
        figures.set(p, new Figure(root, p.look, cloth()));
      }

      return figures.get(p);
    };

    const enamel = Surface.shade(
      new T.MeshStandardMaterial({
        vertexColors: true,
        roughness: Surface.gloss(0.34, 0.12),
        metalness: 0.13,
        envMapIntensity: Surface.gloss(1, 1.5),
      }),
      'car',
      { settle: true },
    );
    enamel.userData.shiny = true;
    const riders = traffic.riders.map((a, i) => {
      if (a.spec) {
        const m = CarModel.mover(a.spec, a.paint, dark, a.driver);
        root.add(m.g);
        return { a, m };
      }

      const g = new T.Group();
      const k = a.type === 'bike' ? bike(a.paint) : new Parts();
      if (a.type === 'scooter') {
        World.scooter(k, a, 1);
      }

      const body = new T.Mesh(k.geo(), a.type === 'scooter' ? enamel : mat);
      body.castShadow = true;
      g.add(body);
      root.add(g);
      g.add(
        Surface.touches(
          [
            [0, 0.015, -0.55, 0.17, 0.5],
            [0, 0.015, 0.55, 0.17, 0.5],
            [0, 0.012, 0, 0.6, 1.9],
          ],
          0.6,
        ),
      );
      return { a, g };
    });
    let hidden;
    const thing = (name) => () =>
      new T.Mesh(
        (shapes[name] ??= (() => {
          const k = new Parts();
          goods[name](k);
          return k.geo();
        })()),
        mat,
      );
    const spades = new Map();
    const glasses = new Map();
    const U = new T.Vector3();
    const D = new T.Vector3();

    // Everything they have on them right now.
    function belongings(p, f, d) {
      f.used = new Set();
      const near = d < 32;
      const give = (n) =>
        f.hold(
          n,
          () => {
            const m = thing(n)();
            m.userData.shared = true;
            return m;
          },
          LIMB_OF[n] || 6,
        );
      if (p.officer) {
        give('helmet');
      }

      if (p.act === 'dig' || p.act === 'lean') {
        if (p.act === 'dig') {
          give('paper');
        }
      }

      if (p.act === 'trowel') {
        give('paper');
        if (near) {
          give('hawk');
          give('trowel');
        }
      }

      if (near && p.bag && !p.doll) {
        give(p.bag);
      }

      if (near && p.officer && !p.doll && (p.act === 'write' || p.act === 'place')) {
        give('pad');
        if (p.act === 'write') {
          give('pen');
        }
      }

      for (const n in f.kit) {
        if (!f.used.has(n)) {
          f.kit[n].visible = false;
        }
      }

      if (p.act !== 'dig' && p.act !== 'lean') {
        return;
      }

      let s = spades.get(p);
      if (!s) {
        s = new T.Mesh((shapes.shovel ??= shovel().geo()), mat);
        s.userData.shared = s.castShadow = true;
        root.add(s);
        spades.set(p, s);
      }

      if (p.doll) {
        return;
      }

      const hand = (b) => {
        const v = Doll.turn(f.pose.Q[b], [0, HAND, -0.02]);
        return [f.at[b][0] + v[0], f.at[b][1] + v[1] + f.drop, f.at[b][2] + v[2]];
      };

      const R = hand(6);
      // the shaft runs through both hands; or it stands on its blade and they rest on it
      const L = hand(5);
      if (p.act === 'dig') {
        D.set(R[0] - L[0], R[1] - L[1], R[2] - L[2]).normalize();
        s.position.set(...R);
        s.quaternion.setFromUnitVectors(U.set(0, 1, 0), D);
        s.rotateY(-p.face);
      } else {
        const x = (R[0] + L[0]) / 2;
        const z = (R[2] + L[2]) / 2;
        s.position.set(x, ground(x, z) + 1.36, z);
        s.rotation.set(0, -p.face + 2.8, 0);
      }
    }

    // The Prosecco glass stays upright whatever the arm does, until it tips at the lips.
    function drink(p, f, d) {
      let g = glasses.get(p);
      const on = p.party && !p.doll && d < 40;
      if (g) {
        g.visible = !!on;
      }

      if (!on) {
        return;
      }

      if (!g) {
        g = flute();
        root.add(g);
        glasses.set(p, g);
      }

      const v = Doll.turn(f.pose.Q[6], [0, HAND - 0.01, -0.035]);
      const a = f.at[6];
      const s = Math.sin(p.face);
      const c = Math.cos(p.face);
      g.position.set(a[0] + v[0], a[1] + v[1] + f.drop, a[2] + v[2]);
      D.set(c, 0, s);
      g.quaternion.setFromAxisAngle(D, f.pose.tip || 0);
    }

    // What the people at a rally hold. If one falls, it goes down with them and comes up again when
    // they do.
    const carried = new Map();
    const W = 3.5;
    const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
    const Bx = new T.Vector3();
    const By = new T.Vector3();
    const Bz = new T.Vector3();
    const Mx = new T.Matrix4();
    const Ql = new T.Quaternion();
    let span = null;
    let gone = 0;

    function uphold(p, f, pose, dt, seen) {
      let q = carried.get(p);
      if (!q) {
        const kind = p.holds.kind;
        const g =
          kind === 'sign'
            ? placard(p.holds.text, mat)
            : new T.Mesh(
                (kind === 'horn' ? megaphone() : pole(kind === 'flag' ? 2.55 : 1.62, 0.016)).geo(),
                kind === 'horn' ? both : mat,
              );
        g.castShadow = true;
        q = { g, kind, down: 0 };
        root.add(g);
        if (kind === 'flag') {
          q.cloth = sail(14, 8, red);
          root.add(q.cloth);
        }

        carried.set(p, q);
      }

      if (pose.prop) {
        q.held = {
          p: [pose.prop.p[0], pose.prop.p[1] + (f.drop || 0), pose.prop.p[2]],
          d: pose.prop.d,
          face: p.face,
        };
        q.off = null;
      }

      q.g.visible = seen && !!q.held;
      if (q.cloth) {
        q.cloth.visible = q.g.visible;
      }

      if (!q.held) {
        return;
      }

      q.down = Math.min(1, Math.max(0, q.down + (p.doll ? dt / 0.6 : -dt / 0.7)));
      const fall = p.doll ? q.down * q.down : q.down * q.down * (3 - 2 * q.down);
      const s = Math.sin(q.held.face);
      const c = Math.cos(q.held.face);
      let at = q.held.p;
      let d = q.held.d;
      let front = [s, 0, -c];
      if (q.down > 0) {
        const flat = [c * 0.92 + s * 0.2, 0.03, s * 0.92 - c * 0.2];
        const x = p.x + s * 0.35 - c * 0.3;
        const z = p.z - c * 0.35 - s * 0.3;
        q.low = [x, ground(x, z) + 0.05, z];
        at = mix(at, q.low, fall);
        d = mix(d, flat, fall);
        front = mix(front, [0, 1, 0], fall);
      }

      By.set(...d).normalize();
      Bz.set(...front);
      Bx.crossVectors(By, Bz).normalize();
      Bz.crossVectors(Bx, By);
      q.g.position.set(...at);
      q.g.quaternion.setFromRotationMatrix(Mx.makeBasis(Bx, By, Bz));
      q.at = at;
      q.d = [By.x, By.y, By.z];
      if (q.cloth?.visible) {
        const t = gone;
        const H = 0.78;
        const L = 1.12;
        const top = 2.24;
        const blow = 0.75 + 0.25 * Math.sin(t * 0.7 + p.x);
        const lie = fall;
        q.cloth.userData.fit((u, v) => {
          const h = top - H * (1 - v);
          const k = u * u;
          const wave =
            (Math.sin(u * 6.5 - t * 5.2 + v * 1.3) * 0.075 + Math.sin(u * 11 - t * 7.4) * 0.025) *
            u *
            (1 - lie * 0.8);
          const out = L * u * (1 - 0.16 * u * (1.4 - blow));
          const x = at[0] + q.d[0] * h + out * 0.94 + wave * 0.3;
          const z = at[2] + q.d[2] * h + out * 0.3 + wave;
          const y = at[1] + q.d[1] * h - k * (0.42 - 0.2 * blow) * (1 - lie) - u * 0.04;
          return [x, lie ? Math.max(y, ground(x, z) + 0.03 + Math.abs(wave)) : y, z];
        });
      }
    }

    // The banner hangs between its two poles, wherever they are.
    function stretch(list) {
      const [a, b] = [0, 1]
        .map((i) => list.find((p) => p.holds.kind === 'banner' && p.holds.side === i))
        .map((p) => carried.get(p));
      if (!a?.at || !b?.at) {
        if (span) {
          span.visible = false;
        }

        return;
      }

      if (!span) {
        span = sail(
          36,
          6,
          streamer(list.find((p) => p.holds.text && p.holds.kind === 'banner').holds.text),
        );
        root.add(span);
      }

      span.visible = a.g.visible || b.g.visible;
      if (!span.visible) {
        return;
      }

      const on = (q, h) => q.at.map((v, i) => v + q.d[i] * h);
      const lo = 0.7;
      const hi = 1.33;
      const A = [on(a, lo), on(a, hi)];
      const B = [on(b, lo), on(b, hi)];
      for (const j of [0, 1]) {
        const l = Math.hypot(...B[j].map((v, i) => v - A[j][i]));
        if (l > W) {
          B[j] = mix(A[j], B[j], W / l);
        }
      } // torn off one pole

      const l = Math.hypot(...B[1].map((v, i) => v - A[1][i]));
      const slack = Math.sqrt(Math.max(0, W * W - l * l)) * 0.3;
      const n = [-(B[1][2] - A[1][2]) / (l || 1), 0, (B[1][0] - A[1][0]) / (l || 1)];
      const t = gone;
      span.userData.fit((u, v) => {
        const e = mix(mix(A[0], B[0], u), mix(A[1], B[1], u), v);
        const belly = Math.sin(u * Math.PI);
        const w =
          belly *
          (0.05 * Math.sin(t * 1.7 + u * 5) +
            0.03 * Math.sin(t * 3.1 + u * 11 + v * 2) +
            0.05 * Math.sin(t * 0.6));
        const x = e[0] + n[0] * w;
        const z = e[2] + n[2] * w;
        return [
          x,
          Math.max(
            ground(x, z) + 0.03,
            e[1] - belly * slack - 0.02 * Math.sin(u * 25) * (1 - v) * belly,
          ),
          z,
        ];
      });
    }

    const red = new T.MeshStandardMaterial({
      color: '#9c1f1a',
      roughness: 0.85,
      side: T.DoubleSide,
    });
    const both = Surface.shade(
      new T.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.45,
        metalness: 0.5,
        side: T.DoubleSide,
      }),
      'plain',
    );

    function draw(p, pose, eye, seated) {
      const f = figure(p);
      if (!f) {
        return;
      }

      if (p.away) {
        f.hide();
        return;
      }

      const ground = p.floor != null ? () => p.floor : street;
      const [x, , z] = pose.root;
      const d = Math.hypot(x - eye.x, z - eye.z);
      if (hidden(x, z)) {
        f.hide();
        return;
      }

      f.show(
        pose,
        d > 13 ? 1 : 0,
        seated || p.doll || (p.state === 'jump' && p.jump < (p.leap || 0.42)) ? null : ground,
        X,
      );
      belongings(p, f, d);
      if (p.toast) {
        drink(p, f, d);
      }

      f.under.visible = f.soles.visible = !seated;
      if (!seated) {
        const A = f.soles.geometry.attributes.position;
        const c = Math.cos(p.face || 0);
        const s = Math.sin(p.face || 0);
        [11, 12].forEach((b, i) => {
          const F = f.at[b];
          const X = F[0] + s * 0.07;
          const Z = F[2] - c * 0.07;
          const y = ground(X, Z);
          const up = Math.max(0, F[1] - y - 0.1);
          const k = up > 0.16 ? 0 : 1 - up * 4;
          [
            [-1, -1],
            [1, -1],
            [1, 1],
            [-1, 1],
          ].forEach(([u, v], q) =>
            A.setXYZ(
              i * 4 + q,
              X + (u * 0.095 * c - v * 0.18 * s) * k,
              y + 0.014,
              Z + (u * 0.095 * s + v * 0.18 * c) * k,
            ),
          );
        });
        A.needsUpdate = true;
      }

      f.under.position.set(x, ground(x, z), z);
      f.under.rotation.y = -(p.face || 0);
    }

    function update(dt, eye, sees = () => true) {
      hidden = (x, z) => Math.hypot(x - eye.x, z - eye.z) > 75 || !sees(x, z);
      gone += dt;
      for (const p of traffic.people) {
        const pose = p.doll ? p.doll.pose : Doll.standing(p, city);
        draw(
          p,
          pose,
          eye,
          (p.pose === 'sit' && (p.state === 'stay' || p.sit > 0.4)) || p.mount > 0.5,
        );
        if (p.holds) {
          const f = figures.get(p);
          if (f) {
            uphold(p, f, pose, dt, !hidden(p.x, p.z));
          }
        }
      }

      if (traffic.rally) {
        stretch(traffic.rally.list);
      }

      for (const r of riders) {
        const o = r.a.o;
        if (r.m) {
          r.m.g.visible = sees(o.x, o.z);
          r.m.update(
            city,
            o,
            r.a.turn,
            dt,
            r.m.g.visible && Math.hypot(o.x - eye.x, o.z - eye.z) < 34,
            r.a.steer,
          );
          r.m.signal(
            dt,
            r.a.gone || r.a.wait || !r.m.g.visible ? 0 : Signals.due(r.a.line, r.a.s, o.hz),
          );
          continue;
        }

        r.g.visible = sees(o.x, o.z);
        if (r.a.gone && o.gone) {
          // the machine falls over
          if (o.pose) {
            r.g.position.set(...o.pose.p);
            r.g.quaternion.set(...o.pose.q);
          }

          continue;
        }

        const s = Math.sin(o.a) * 0.5;
        const c = Math.cos(o.a) * 0.5;
        const y0 = city.ground(o.x - s, o.z + c);
        const y1 = city.ground(o.x + s, o.z - c);
        r.g.position.set(o.x, (y0 + y1) / 2, o.z);
        r.g.rotation.set(Math.atan2(y1 - y0, 1), -o.a, 0, 'YXZ');
        if (!r.a.off) {
          draw(r.a.who, Doll.riding(r.a, city), eye, true);
        }
      }
    }

    return {
      root,
      update,
      dispose() {
        root.traverse((o) => {
          if (!o.userData.shared) {
            o.geometry?.dispose();
          }
        });
        for (const f of figures.values()) {
          f.rig.dispose();
        }

        mat.dispose();
      },
    };
  }

  // Somebody who sits on a bench in a train for good: facing -z, feet on the floor at 0.
  function sat(look) {
    const geo = seated(
      look,
      1,
      Doll.standing(
        {
          x: 0,
          z: 0,
          face: 0,
          state: 'stay',
          pose: 'sit',
          look,
          phase: look,
          clock: look,
          pace: 0,
          jump: 0,
        },
        { ground: () => 0, smooth: () => 0, base: () => 0 },
      ),
    );
    if (!geo) {
      return null;
    }

    const m = new T.Mesh(geo, cloth());
    m.userData.shared = 'geometry';
    return m;
  }

  window.Crowd = {
    women: () =>
      kit ? LOOKS.flatMap(([k, , duty], i) => (kit.sex[k] === 'female' && !duty ? [i] : [])) : [],
    figure: (root, look) => new Figure(root, look, cloth()),
    sat,
    sex: (look) => kit?.sex[LOOKS[look % LOOKS.length][0]] || 'm',
    view,
    load,
    seated,
    driver,
    cloth,
  };
})();
