// Many small round things in the air, such as drops or smoke, drawn in one go. Each frame the
// owner sets them one by one and says how many there are.

const T = THREE;

class Particles {
  /**
   * "most" is how many there can be. "fragmentShader" draws one of them; it gets the uniform
   * "tint", and vLook with the two numbers "opacity" and "extra" from set(). "sizes" limits how
   * many pixels one is wide.
   */
  constructor({ fragmentShader, most, sizes: [least, largest], tint }) {
    this.positions = new T.BufferAttribute(new Float32Array(most * 3), 3);
    this.looks = new T.BufferAttribute(new Float32Array(most * 3), 3); // size, opacity, extra
    this.positions.setUsage(T.DynamicDrawUsage);
    this.looks.setUsage(T.DynamicDrawUsage);
    this.shape = new T.BufferGeometry();
    this.shape.setAttribute('position', this.positions);
    this.shape.setAttribute('look', this.looks);
    this.material = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { tint: { value: tint }, tall: { value: 1 } },
      vertexShader: `
        attribute vec3 look;
        varying vec2 vLook;
        uniform float tall;
        void main() {
          vec4 p = modelViewMatrix * vec4(position, 1.);
          vLook = look.yz;
          gl_Position = projectionMatrix * p;
          float size = look.x * tall * projectionMatrix[1][1] / max(.2, -p.z);
          gl_PointSize = min(max(${least.toFixed(1)}, size), ${largest.toFixed(1)});
        }
      `,
      fragmentShader,
    });
    this.points = new T.Points(this.shape, this.material);
    this.points.frustumCulled = false;
    this.pixels = new T.Vector2();
  }

  /** The size is in metres. */
  set(i, { x, y, z }, size, opacity, extra) {
    this.positions.setXYZ(i, x, y, z);
    this.looks.setXYZ(i, size, opacity, extra);
  }

  show(count, renderer) {
    this.material.uniforms.tall.value = renderer.getDrawingBufferSize(this.pixels).y / 2;
    this.shape.setDrawRange(0, count);
    this.positions.needsUpdate = this.looks.needsUpdate = true;
  }

  dispose() {
    this.shape.dispose();
    this.material.dispose();
  }
}

export { Particles };
