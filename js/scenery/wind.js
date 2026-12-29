// The wind in the leaves. Gusts travel across the town, so a whole crown leans and comes back while
// single leaves tremble.

const wind = { uWind: { value: 1 }, uAir: { value: 0 } }; // how strong, and the time in seconds

// "give" is how far a leaf can move, and its own rhythm.
const BLOW = `
  {
    vec3 at = (modelMatrix * vec4(transformed, 1.)).xyz;
    float far = dot(at.xz, vec2(.8, .6)), t = uAir, own = give.y * 6.283;
    float gust = .45 + .55 * sin(far * .16 - t * .62 + sin(t * .23) * 1.4)
        * sin(far * .05 - t * .31 + 1.);
    gust = max(.12, gust);
    vec2 lean = vec2(.8, .6) * (gust * .055 + sin(far * .7 - t * 1.9) * .02 * gust)
        + vec2(-.6, .8) * sin(far * .5 - t * 1.3) * .014;
    vec3 tremble = vec3(sin(t * 5.1 + own), sin(t * 6.3 + own * 2.), cos(t * 4.6 + own * 3.))
        * .011 * (.35 + gust);
    vec3 go = (vec3(lean.x, -length(lean) * .25, lean.y) + tremble) * give.x * uWind;
    transformed += transpose(mat3(modelMatrix)) * go;
  }
`;

/** Moves whatever has this material. The shape needs the attribute "give". */
function blowInWind(material) {
  const { onBeforeCompile } = material;
  const customProgramCacheKey = material.customProgramCacheKey.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    onBeforeCompile?.call(material, shader, renderer);
    Object.assign(shader.uniforms, wind);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute vec2 give;\nuniform float uWind, uAir;',
      )
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${BLOW}`);
  };

  material.customProgramCacheKey = () => customProgramCacheKey() + 'blown';
  return material;
}

export { blowInWind, wind };
