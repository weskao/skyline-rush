import { Vector4, type MeshStandardMaterial, type PointLight } from 'three';

const LIGHT_DECLARATIONS = '#include <lights_pars_begin>';
const DIRECT_LIGHT = '#include <lights_fragment_begin>';
const OPENING_DECLARATIONS = `${LIGHT_DECLARATIONS}
uniform vec4 openingTokyoRoadPosition[2];
uniform vec4 openingTokyoRoadColor[2];`;
const OPENING_DIRECT_LIGHT = `${DIRECT_LIGHT}
for (int i = 0; i < 2; ++i) {
  vec3 toLamp = (viewMatrix * vec4(openingTokyoRoadPosition[i].xyz, 1.0)).xyz - geometryPosition;
  float distanceToLamp = length(toLamp);
  directLight.direction = normalize(toLamp);
  directLight.color = openingTokyoRoadColor[i].rgb * getDistanceAttenuation(
    distanceToLamp, openingTokyoRoadPosition[i].w, openingTokyoRoadColor[i].w);
  directLight.visible = directLight.color != vec3(0.0);
  RE_Direct(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
}`;

// The opening's lamps make wet asphalt glint. Evaluating the same non-shadowed lights only on
// the road keeps the first Tokyo frame from building new point-light variants for every car and prop.
export function createOpeningTokyoRoadLights(lights: readonly PointLight[]) {
  type Road = MeshStandardMaterial;
  type Compile = Road['onBeforeCompile'];
  const position = { value: [new Vector4(), new Vector4()] };
  const color = { value: [new Vector4(), new Vector4()] };
  let bound: { road: Road; original: Compile; compile: Compile; key: Road['customProgramCacheKey']; boundKey: Road['customProgramCacheKey'] } | undefined;
  let muted = false;

  function releaseRoad() {
    if (!bound) return;
    const { road, original, compile, key, boundKey } = bound;
    // A different atlas owner may already have replaced the road hook.
    if (road.onBeforeCompile === compile) road.onBeforeCompile = original;
    if (road.customProgramCacheKey === boundKey) road.customProgramCacheKey = key;
    road.needsUpdate = true;
    bound = undefined;
  }

  function clear() {
    releaseRoad();
    if (muted) for (const light of lights) light.visible = true;
    muted = false;
  }

  return {
    // Call after normal street lighting has placed and enabled the two lamp objects for this frame.
    apply(road: Road | null) {
      if (!road || lights.length !== 2 || lights.some(lamp => !lamp.visible || lamp.castShadow)) {
        releaseRoad();
        // The ordinary lighting controller has already set visibility for this frame.
        muted = false;
        return false;
      }
      if (bound?.road !== road || bound.compile !== road.onBeforeCompile) {
        releaseRoad();
        const original = road.onBeforeCompile, key = road.customProgramCacheKey;
        const program = key.call(road);
        const boundKey = () => `${program}/opening-tokyo-road-v1`;
        const compile: Compile = function(this: Road, shader, renderer) {
          original.call(this, shader, renderer);
          if (!shader.fragmentShader.includes(LIGHT_DECLARATIONS) || !shader.fragmentShader.includes(DIRECT_LIGHT))
            throw new Error('Tokyo opening road: Three.js lighting chunks moved');
          shader.uniforms.openingTokyoRoadPosition = position;
          shader.uniforms.openingTokyoRoadColor = color;
          shader.fragmentShader = shader.fragmentShader.replace(LIGHT_DECLARATIONS, OPENING_DECLARATIONS)
            .replace(DIRECT_LIGHT, OPENING_DIRECT_LIGHT);
        };
        bound = { road, original, compile, key, boundKey };
        road.customProgramCacheKey = boundKey;
        road.onBeforeCompile = compile;
        road.needsUpdate = true;
      }
      lights.forEach((lamp, i) => {
        position.value[i]!.set(lamp.position.x, lamp.position.y, lamp.position.z, lamp.distance);
        color.value[i]!.set(lamp.color.r * lamp.intensity, lamp.color.g * lamp.intensity,
          lamp.color.b * lamp.intensity, lamp.decay);
        lamp.visible = false;
      });
      muted = true;
      return true;
    },
    clear,
  };
}
