// What one sees through an open house door. The door itself is painted on the wall behind it, so a
// flat piece in the doorway hides it: its shader works out for every point what is there, the leaf on
// its hinge as far as it has swung, and the dark hall behind. People in that hall are behind the flat
// piece; insideDoorway() gives them a material that shows them all the same.

const T = THREE;

const DOORWAY = `
  uniform vec3 uTint, uIn, uAlong;
  uniform float uOpen, uPlanked;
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
      if (uPlanked > .5) {
        // or upright planks on two crossbars
        float plank = u / .17, gap = abs(fract(plank) - .5) * 2.,
            shade = .78 + .4 * fract(sin(floor(plank) * 91.7) * 43.7),
            bar = step(abs(y - .35), .05) + step(abs(y - 1.5), .05);
        lit = mix(.8, .3, smoothstep(0., .5, uOpen)) * mix(shade, .8, bar)
            * (1. - .5 * smoothstep(.93, 1., gap) * (1. - bar))
            * (.9 + .1 * sin(u * 190. + sin(y * 7.) * 2.));
      }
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
  const { behindWall, edge, h, isPlanked, tint, u, w, y } = door;
  const [normalX, normalZ] = normal;
  const [edgeX, edgeZ] = edge;
  const color = tint ? new T.Color(tint.r, tint.g, tint.b) : new T.Color('#4a3324');
  const uniforms = {
    uTint: { value: color },
    uIn: { value: new T.Vector3(-normalX, 0, -normalZ) },
    uEdge: {
      value: new T.Vector3(edgeX - normalX * behindWall, y, edgeZ - normalZ * behindWall),
    },
    uAlong: { value: new T.Vector3(u[0], 0, u[1]) },
    uOpen: { value: 0 },
    uPlanked: { value: isPlanked ? 1 : 0 },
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

const INSIDE_VALUES = `
  #include <common>
  uniform mat4 projectionMatrix;
  uniform vec3 uEdge, uIn, uAlong;
  uniform float uOpen;
  uniform vec2 uSize;
  varying vec3 vInHall;
`;

// Whatever is behind the doorway is seen if the line of sight goes through the opening and not
// through the leaf. It is moved just in front of the flat piece, what is nearer a little more.
const INSIDE = `
  float inHall = dot(vInHall - uEdge, uIn);
  gl_FragDepth = gl_FragCoord.z;
  if (inHall > 0.) {
    vec3 sight = vInHall - cameraPosition;
    float inwards = dot(sight, uIn);
    if (inwards < .001) discard;
    vec3 entry = vInHall - sight * (inHall / inwards);
    vec2 spot = vec2(dot(entry - uEdge, uAlong), entry.y - uEdge.y);
    if (spot.x < 0. || spot.x > uSize.x || spot.y > uSize.y) discard;
    float turn = uOpen * 1.45, c = cos(turn), s = sin(turn),
        u = (uSize.x - spot.x) / max(.001, c + s * dot(sight, uAlong) / inwards);
    if (u >= 0. && u <= uSize.x && u * s < inHall) discard;
    vec3 shown = entry - normalize(sight) * .004 * (1. - .9 * min(1., inHall / 1.2));
    float ahead = (viewMatrix * vec4(shown, 1.)).z;
    float depth = (projectionMatrix[2][2] * ahead + projectionMatrix[3][2]) / -ahead;
    gl_FragDepth = depth * .5 + .5;
  }
  #include <clipping_planes_fragment>
`;

const DARK_HALL = `
  gl_FragColor.rgb *= 1. - .95 * smoothstep(0., .7, inHall);
  #include <tonemapping_fragment>
`;

/** A material like this one for somebody in the hall. "uniforms" are those of the doorway. */
function insideDoorway(material, uniforms) {
  const result = material.clone();
  result.defines = { ...material.defines };
  result.onBeforeCompile = (shader, renderer) => {
    material.onBeforeCompile(shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vInHall;')
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vInHall = (modelMatrix * vec4(transformed, 1.)).xyz;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', INSIDE_VALUES)
      .replace('#include <clipping_planes_fragment>', INSIDE)
      .replace('#include <tonemapping_fragment>', DARK_HALL);
  };

  result.customProgramCacheKey = () => `${material.customProgramCacheKey()}in a doorway`;
  return result;
}

export { doorwayMaterial, insideDoorway };
