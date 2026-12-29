// Sparks from metal on stone: short glowing streaks that fly back from under a car and go out.

const T = THREE;
const MOST = 60;
const EACH_SECOND = 9; // for every metre per second
const FALL = 9.8;
const material = new T.MeshBasicMaterial({
  color: '#ff8c2e',
  blending: T.AdditiveBlending,
  transparent: true,
  depthWrite: false,
  toneMapped: false,
});
const FORWARD = new T.Vector3(0, 0, 1);

const around = () => Math.random() - 0.5;

class Sparks {
  constructor() {
    this.mesh = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), material, MOST);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.list = [];
    this.due = 0;
    this.helper = new T.Object3D();
  }

  /** "velocity" is that of the car: sparks leave with a part of it. */
  fly(dt, place, [x, , z]) {
    const speed = Math.hypot(x, z);
    // They come in bursts, where a stone sticks out.
    this.due += dt * speed * EACH_SECOND * (Math.random() < 0.35 ? 2.4 : 0.25);
    for (; this.due > 1; this.due--) {
      if (this.list.length < MOST) {
        const share = 0.25 + Math.random() * 0.5;
        this.list.push({
          position: place.clone(),
          velocity: new T.Vector3(
            x * share + around() * 1.6,
            0.4 + Math.random() * 1.5,
            z * share + around() * 1.6,
          ),
          left: 0.12 + Math.random() * 0.3,
        });
      }
    }
  }

  update(dt) {
    this.list = this.list.filter((spark) => (spark.left -= dt) > 0);
    this.mesh.count = this.list.length;
    if (!this.list.length) {
      return;
    }

    const { helper } = this;
    this.list.forEach(({ left, position, velocity }, i) => {
      velocity.y -= FALL * dt;
      position.addScaledVector(velocity, dt);
      const speed = velocity.length();
      const thick = 0.004 * Math.min(1, left * 8 + 0.2);
      helper.position.copy(position);
      helper.quaternion.setFromUnitVectors(FORWARD, velocity.clone().divideScalar(speed || 1));
      helper.scale.set(thick, thick, 0.015 + speed * 0.012);
      helper.updateMatrix();
      this.mesh.setMatrixAt(i, helper.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.dispose();
  }
}

export { Sparks };
