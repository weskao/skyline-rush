import type { MeshStandardMaterial } from 'three';

const switches = new WeakMap<MeshStandardMaterial,{value:number}>();

/** Paint illuminated insets on the raised curb, using its existing instanced draw. */
export function setCosmicCurbLamps(material: MeshStandardMaterial, enabled: boolean, prime = enabled): void {
  let state=switches.get(material);
  if(!state){
    if(!prime)return;
    state={value:0};
    switches.set(material,state);
    const tone=state, previous=material.onBeforeCompile.bind(material), key=material.customProgramCacheKey();
    material.customProgramCacheKey=()=>key+':cosmic-curb-lamps';
    material.onBeforeCompile=(shader,renderer)=>{
      previous(shader,renderer);
      shader.uniforms.atlasCosmicCurbLamps=tone;
      const fields='varying vec3 vCosmicCurbUnit; varying float vCosmicRaisedFace;';
      shader.vertexShader=shader.vertexShader
        .replace('#include <common>','#include <common>\n'+fields)
        .replace('#include <begin_vertex>',`
          #include <begin_vertex>
          vCosmicCurbUnit = position;
          vCosmicRaisedFace = 0.;
          #ifdef USE_INSTANCING
          vCosmicRaisedFace = abs(normal.x)*smoothstep(.60,.90,length(instanceMatrix[1].xyz));
          #endif
        `);
      shader.fragmentShader=shader.fragmentShader
        .replace('#include <common>','#include <common>\n'+fields+' uniform float atlasCosmicCurbLamps;')
        .replace('#include <color_fragment>',`
          #include <color_fragment>
          float cosmicCurbLamps=0.;
          if (atlasCosmicCurbLamps > .5) {
            vec2 distanceToPanel=abs(vCosmicCurbUnit.yz-vec2(.11,0.));
            vec2 aa=clamp(fwidth(vCosmicCurbUnit.yz),vec2(.005),vec2(.09));
            vec2 rim=1.-smoothstep(vec2(.116,.15),vec2(.125,.16)+aa,distanceToPanel);
            vec2 core=1.-smoothstep(vec2(.078,.125),vec2(.088,.135)+aa,distanceToPanel);
            float cosmicCurbRecess=rim.x*rim.y*vCosmicRaisedFace;
            diffuseColor.rgb *= 1.-.45*cosmicCurbRecess;
            cosmicCurbLamps=core.x*core.y*vCosmicRaisedFace;
          }
        `)
        .replace('#include <emissivemap_fragment>',`
          #include <emissivemap_fragment>
          totalEmissiveRadiance += cosmicCurbLamps*vec3(.17,.063,.29);
        `);
    };
    material.needsUpdate=true;
  }
  state.value=enabled?1:0;
}
