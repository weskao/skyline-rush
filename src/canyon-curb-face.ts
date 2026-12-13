import type { MeshStandardMaterial } from 'three';

/** Three cast sections and inset amber markings on each existing curb strip. */
export function installCanyonCurbFace(material: MeshStandardMaterial): (active: boolean) => void {
  const active={value:0}, prepare=material.onBeforeCompile, key=material.customProgramCacheKey.call(material);
  material.customProgramCacheKey=()=>key+'|canyon-concrete-curb';
  material.onBeforeCompile=function(shader,renderer){
    prepare.call(this,shader,renderer);
    shader.uniforms.atlasCanyonCurbFace=active;
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>','#include <common>\nvarying vec3 vAtlasCanyonCurbPoint;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvAtlasCanyonCurbPoint = position;');
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>','#include <common>\nvarying vec3 vAtlasCanyonCurbPoint; uniform float atlasCanyonCurbFace;')
      .replace('#include <color_fragment>',`#include <color_fragment>
        if(atlasCanyonCurbFace > .5) {
          vec3 p = vAtlasCanyonCurbPoint;
          float concreteCurbAlong = (p.z + .5) * 3.;
          float concreteCurbAA = min(fwidth(concreteCurbAlong),.19);
          float inside = fract(concreteCurbAlong);
          float concreteCurbJoint = 1.-smoothstep(.012,.036+concreteCurbAA,min(inside,1.-inside));
          float concreteCurbAmber = (1.-smoothstep(.045,.093+concreteCurbAA,abs(inside-.19)))
            * smoothstep(.055,.12,p.y) * (1.-smoothstep(.34,.45,p.y))
            * (1.-smoothstep(.07,.19,concreteCurbAA));
          float grit = .5+.5*sin(p.z*223.+p.y*57.)*sin(p.y*89.-p.z*31.);
          vec3 stone = vec3(.274,.256,.228) * (mix(.62,1.09,smoothstep(-.46,.43,p.y)) + .052*grit);
          stone = mix(stone,vec3(.58,.306,.025),concreteCurbAmber*.91);
          diffuseColor.rgb = stone*(1.-.52*concreteCurbJoint);
        }
      `);
  };
  material.needsUpdate=true;
  return on=>{active.value=on?1:0;};
}
