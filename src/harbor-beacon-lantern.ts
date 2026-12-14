import type { MeshStandardMaterial } from 'three';

// Glazed lantern room on the existing shaft immediately below its orange roof.
// No new geometry, map, lamp, spotlight or animated beam.
export function applyHarborBeaconLantern(material: MeshStandardMaterial) {
  const strength={value:0};
  material.customProgramCacheKey=()=>'harbor-beacon-lantern-static-1';
  material.onBeforeCompile=shader=>{
    shader.uniforms.atlasHarborLantern=strength;
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>','#include <common>\nvarying vec3 vHarborLanternPosition;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvHarborLanternPosition=position;');
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>','#include <common>\nvarying vec3 vHarborLanternPosition; uniform float atlasHarborLantern;')
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        float harborGlass=0.;
        if (atlasHarborLantern>0.) {
          float y=vHarborLanternPosition.y;
          float room=smoothstep(11.,11.4,y);
          float pane=smoothstep(11.8,12.05,y)*(1.-smoothstep(15.45,15.65,y));
          if (pane>0.) {
            float bearing=atan(vHarborLanternPosition.z,vHarborLanternPosition.x);
            float panel=1.-abs(fract(bearing*1.9098593+.5)*2.-1.);
            float mullion=smoothstep(.11,.25,panel);
            harborGlass=pane*mullion*atlasHarborLantern;
          }
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.11,.061,.035),room*atlasHarborLantern*.84);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.66,.31,.079),harborGlass*.87);
        }`)
      .replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        totalEmissiveRadiance+=vec3(.15,.056,.012)*harborGlass;`);
  };
  return (quality:string)=>{strength.value=quality==='low'?0:quality==='medium'?.72:1;};
}
