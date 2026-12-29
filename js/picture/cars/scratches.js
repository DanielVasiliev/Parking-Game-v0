// Scratched paint: where a car was hit, dark primer and grey steel show in streaks. How worn each
// point of the bodywork is comes from its "wear" (0 to 1), see bending.js.

const VERTEX = `
  #include <common>
  attribute float wear;
  varying float vWear;
`;
const VERTEX_VALUE = `
  #include <project_vertex>
  vWear = wear;
`;
const COLOR = `
  if (vWear > .01 && gl_FrontFacing) {
    vec2 along = vec2((vOwn.z + vOwn.x) * .5, vOwn.y * 7.);
    float streak = texture2D(uNoise, along).r * .5 + texture2D(uNoise, along * 3.1).g * .3
            + texture2D(uNoise, along * vec2(2., 9.)).b * .2,
        flake = texture2D(uNoise, vec2(vOwn.x + vOwn.z, vOwn.y) * 4.3).r,
        worn = vWear * .5 + streak * .6 + flake * .16,
        primer = smoothstep(.72, .75, worn),
        steel = smoothstep(.79, .83, worn);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.36, .32, .26), min(.25, vWear * .3));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.13, .085, .06), primer);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.24, .235, .22), steel);
    roughnessFactor = mix(roughnessFactor, .6, max(primer, vWear * .7));
  }
  #include <lights_physical_fragment>
`;

/** For the paint of a car whose shape has "wear". */
function showScratches(paint) {
  const { customProgramCacheKey, onBeforeCompile } = paint;
  paint.onBeforeCompile = (shader, renderer) => {
    onBeforeCompile(shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', VERTEX)
      .replace('#include <project_vertex>', VERTEX_VALUE);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vWear;')
      .replace('#include <lights_physical_fragment>', COLOR);
  };

  paint.customProgramCacheKey = () => `${customProgramCacheKey.call(paint)}scratched`;
}

export { showScratches };
