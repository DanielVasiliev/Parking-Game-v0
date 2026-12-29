// Broken glass: splinters that fall from a car, scatter on the street and stay there.

const T = THREE;
const MOST = 220;
const FALL = 9.8;
const material = new T.MeshStandardMaterial({
  roughness: 0.12,
  metalness: 0.2,
  envMapIntensity: 1.6,
  side: T.DoubleSide,
});

const around = () => Math.random() - 0.5;

class Shards {
  constructor() {
    const splinter = new T.CircleGeometry(1, 3);
    this.mesh = new T.InstancedMesh(splinter, material, MOST);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.setColorAt(0, new T.Color());
    this.falling = [];
    this.next = 0; // the oldest go when there are too many
    this.helper = new T.Object3D();
  }

  /**
   * "places" gives a random point of the pane that broke, in the street. "velocity" is that of the
   * car, "ground" says how high the street is at x, z.
   */
  scatter(count, { color, ground, place, velocity }) {
    const tone = new T.Color(color);
    for (let i = 0; i < count; i++) {
      const number = this.next % MOST;
      this.next++;
      this.falling = this.falling.filter((shard) => shard.number !== number);
      this.falling.push({
        number,
        ground,
        position: place(),
        velocity: new T.Vector3(
          velocity[0] * 0.6 + around() * 2.2,
          Math.random() * 1.2,
          velocity[2] * 0.6 + around() * 2.2,
        ),
        turn: [Math.random() * 6, Math.random() * 6, Math.random() * 6],
        size: 0.01 + Math.random() ** 2 * 0.032,
      });
      this.mesh.setColorAt(number, tone.clone().multiplyScalar(0.7 + Math.random() * 0.5));
    }

    this.mesh.count = Math.min(MOST, this.next);
    this.mesh.instanceColor.needsUpdate = true;
  }

  update(dt) {
    if (!this.falling.length) {
      return;
    }

    this.falling = this.falling.filter((shard) => !this.fall(shard, dt));
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  /** Returns whether it has come to rest. */
  fall({ ground, number, position, size, turn, velocity }, dt) {
    velocity.y -= FALL * dt;
    position.addScaledVector(velocity, dt);
    const floor = ground(position.x, position.z) + 0.012;
    const isDown = position.y <= floor;
    if (isDown) {
      position.y = floor;
    }

    const { helper } = this;
    helper.position.copy(position);
    helper.rotation.set(isDown ? -Math.PI / 2 + around() * 0.3 : turn[0], turn[1], turn[2]);
    helper.scale.setScalar(size);
    helper.updateMatrix();
    this.mesh.setMatrixAt(number, helper.matrix);
    turn[0] += dt * 9;
    return isDown;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.dispose();
  }
}

export { Shards };
