import type { MeshBasicMaterial } from 'three';

/** Break up the existing transparent sheets. Their silhouette and maximum
 * opacity stay unchanged, and no particles cross the road or need CPU poses. */
export function animateFrostbiteMist(material: MeshBasicMaterial) {
  // Each sheet is one plane, so it cannot overlap its own back face. Keep
  // independent transparent sorting while handing both sides to one draw.
  material.forceSinglePass = true;
  const phase = {value:0}, flow = {value:0};
  material.customProgramCacheKey = () => 'frostbite-chasm-vapour-v1';
  material.onBeforeCompile = shader => {
    shader.uniforms.atlasFrostMistTime=phase;
    shader.uniforms.atlasFrostMistFlow=flow;
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>','#include <common>\nvarying vec2 vFrostMistUv;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvFrostMistUv = uv;');
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>','#include <common>\nvarying vec2 vFrostMistUv; uniform float atlasFrostMistTime, atlasFrostMistFlow;')
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        if (atlasFrostMistFlow > .5) {
          vec2 p=vFrostMistUv;
          float t=atlasFrostMistTime;
          float wind=sin(p.x*13. + p.y*5. - .54*t + .8*sin(p.y*11. + .18*t));
          float billows=cos(p.x*5. - p.y*14. - .32*t);
          float atlasFrostVapour=smoothstep(-.74,.75,.66*wind+.34*billows);
          diffuseColor.a *= .58 + .42*atlasFrostVapour;
        }
      `);
  };
  return (time:number, enabled:boolean):void=>{
    flow.value=enabled?1:0;
    phase.value=enabled && Number.isFinite(time)?Math.floor(Math.max(time,0)*30)/30:0;
  };
}
