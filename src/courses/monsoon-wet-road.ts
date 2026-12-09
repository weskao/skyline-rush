import type { MeshStandardMaterial } from 'three';

type Hooks = Pick<MeshStandardMaterial, 'onBeforeCompile' | 'customProgramCacheKey'>;
const originals = new WeakMap<MeshStandardMaterial,Hooks>();

/** Opaque wet surface, with view-dependent rain sheen rather than a road overlay. */
export function setMonsoonRoadFilm(material:MeshStandardMaterial, active:boolean) {
  const before=originals.get(material);
  if(!active){
    if(!before)return;
    material.onBeforeCompile=before.onBeforeCompile;
    material.customProgramCacheKey=before.customProgramCacheKey;
    material.needsUpdate=true;
    originals.delete(material);
    return;
  }
  if(before)return;
  const original={onBeforeCompile:material.onBeforeCompile,customProgramCacheKey:material.customProgramCacheKey};
  originals.set(material,original);
  const key=material.customProgramCacheKey();
  material.customProgramCacheKey=()=>key+'|monsoon-wet-road-v1';
  material.onBeforeCompile=function(shader,renderer){
    original.onBeforeCompile.call(this,shader,renderer);
    shader.vertexShader='varying vec2 vMonsoonRoadUV;\n'+shader.vertexShader
      .replace('#include <uv_vertex>','#include <uv_vertex>\nvMonsoonRoadUV = uv;');
    shader.fragmentShader='varying vec2 vMonsoonRoadUV;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        float monsoonEdge = smoothstep(.12,.50,abs(vMonsoonRoadUV.x-.5));
        float monsoonSpread = .50 + .25 * sin(vMonsoonRoadUV.y*.094 + vMonsoonRoadUV.x*17.)
          + .16 * sin(vMonsoonRoadUV.y*.167 - vMonsoonRoadUV.x*29.);
        float monsoonWetFilm = smoothstep(.26,.76,monsoonSpread+.12*monsoonEdge);
        diffuseColor.rgb *= 1.0 - .24 * monsoonWetFilm;
      `)
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor,.19,monsoonWetFilm*.82);
      `)
      .replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        float monsoonGrazing = 1.0 - clamp(dot(normal, normalize(vViewPosition)),0.0,1.0);
        totalEmissiveRadiance += vec3(.042,.075,.081) * monsoonWetFilm * monsoonGrazing * monsoonGrazing;
      `);
  };
  material.needsUpdate=true;
}
