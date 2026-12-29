// A soft line on the road from the car to the parking spot. Which way it takes is in guide.js.

const SPACING = 0.4; // metres between two points of the line
const HALF_WIDTH = 0.2;
const ABOVE_ROAD = 0.035;
const STOPS_BEFORE_BAY = 2.6;

/** Along "path", a line of [x, z]; "distances" are the metres driven at each of its corners. */
function make(city, path, distances, tint = '#ffe3a0') {
  const fullLength = distances.at(-1);
  const end = fullLength - STOPS_BEFORE_BAY;

  let lastCorner = 1;
  const pointAt = (distance) => {
    // the corners are asked for one after the other, so begin where the last answer was
    let i = lastCorner;
    while (i > 1 && distances[i - 1] >= distance) {
      i--;
    }

    while (i < path.length - 1 && distances[i] < distance) {
      i++;
    }

    lastCorner = i;

    const [x, z] = path[i - 1];
    const part = (distance - distances[i - 1]) / (distances[i] - distances[i - 1]);
    return [x + (path[i][0] - x) * part, z + (path[i][1] - z) * part];
  };

  /** The average of seven points around it, which rounds the corners. */
  const softPointAt = (distance) => {
    let x = 0;
    let z = 0;
    for (let i = -3; i <= 3; i++) {
      const point = pointAt(Math.min(fullLength, Math.max(0, distance + i * 0.5)));
      x += point[0] / 7;
      z += point[1] / 7;
    }

    return [x, z];
  };

  const geometry = makeRibbon(city, softPointAt, end);
  const material = makeMaterial(end, tint);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  const { uniforms } = material;
  return {
    mesh,
    isGone: () => uniforms.show.value <= 0.01,
    /** "distance" is how far along the way the car is, "place" where it is. */
    update(dt, distance, place, brightness) {
      const [x, z] = softPointAt(distance);
      const { car, shift, show, time } = uniforms;
      car.value = distance;
      shift.value.set(place[0] - x, 0, place[2] - z).clampLength(0, 2.2);
      time.value += dt;
      show.value += (brightness - show.value) * Math.min(1, dt * 3);
      mesh.visible = !this.isGone();
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}

/** A strip three points wide along the way: left edge, middle, right edge. */
function makeRibbon(city, pointAt, end) {
  const positions = [];
  const distances = [];
  const sides = [];
  const index = [];
  const rows = Math.ceil(end / SPACING);
  for (let row = 0; row <= rows; row++) {
    const distance = (row / rows) * end;
    const [x, z] = pointAt(distance);
    const [beforeX, beforeZ] = pointAt(distance - 0.4);
    const [afterX, afterZ] = pointAt(distance + 0.4);
    const length = Math.hypot(afterX - beforeX, afterZ - beforeZ) || 1;
    const right = [-(afterZ - beforeZ) / length, (afterX - beforeX) / length];
    for (const side of [-1, 0, 1]) {
      const pointX = x + right[0] * side * HALF_WIDTH;
      const pointZ = z + right[1] * side * HALF_WIDTH;
      positions.push(pointX, city.smooth(pointX, pointZ) + ABOVE_ROAD, pointZ);
      distances.push(distance);
      sides.push(side);
    }

    if (row) {
      for (const half of [0, 1]) {
        const i = row * 3 + half;
        index.push(i - 3, i - 2, i, i - 2, i + 1, i);
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('at', new THREE.Float32BufferAttribute(distances, 1));
  geometry.setAttribute('side', new THREE.Float32BufferAttribute(sides, 1));
  geometry.setIndex(index);
  return geometry;
}

/**
 * Near the car the line bends over to wherever the car is, so it always starts at the bonnet. It
 * fades out in the distance, and light flows along it.
 */
function makeMaterial(end, tint) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      car: { value: 0 },
      time: { value: 0 },
      show: { value: 0 },
      end: { value: end },
      shift: { value: new THREE.Vector3() },
      tint: { value: new THREE.Color(tint) },
    },
    vertexShader: `
      attribute float at, side;
      uniform float car, end;
      uniform vec3 shift;
      varying float vStrength, vSide, vAt;
      void main() {
        float ahead = at - car;
        vSide = side;
        vAt = at;
        vStrength = smoothstep(1.6, 4., ahead) * (1. - .6 * smoothstep(15., 60., ahead))
            * (1. - smoothstep(55., 75., ahead));
        vec3 place = position + shift * (1. - smoothstep(0., 9., ahead));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(place, 1.);
      }
    `,
    fragmentShader: `
      uniform vec3 tint;
      uniform float show, time;
      varying float vStrength, vSide, vAt;
      void main() {
        float edge = 1. - smoothstep(.5, 1., abs(vSide));
        float flow = .82 + .18 * sin(vAt * 1.1 - time * 3.);
        gl_FragColor = vec4(tint, vStrength * edge * flow * show);
      #include <colorspace_fragment>
      }
    `,
  });
}

export { make };
