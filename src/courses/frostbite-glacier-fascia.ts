import type { MeshStandardMaterial } from 'three';

/** Keep the snowy top and replace the broad white side with weathered blue ice. */
export function addFrostbiteGlacierFascia(material:MeshStandardMaterial,enabled:{value:number}):void{
  material.customProgramCacheKey=()=> 'frostbite-glacier-fascia';
  material.onBeforeCompile=shader=>{
    shader.uniforms.atlasGlacierFasciaEnabled=enabled;
    const varyings='varying vec3 atlasGlacierFasciaPoint; varying float atlasGlacierFasciaFace;\n';
    shader.vertexShader=varyings+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      vec4 fasciaPosition=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        fasciaPosition=instanceMatrix*fasciaPosition;
      #endif
      atlasGlacierFasciaPoint=fasciaPosition.xyz;
      atlasGlacierFasciaFace=1.-abs(normal.y);`);
    shader.fragmentShader=varyings+'uniform float atlasGlacierFasciaEnabled;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',`#include <color_fragment>
      if(atlasGlacierFasciaEnabled>.5){
        vec3 surface=atlasGlacierFasciaPoint;
        float metres=dot(surface.xz,vec2(.65,.76));
        float jointPhase=metres/18.0+.12*sin(surface.y*.19);
        float footprint=fwidth(jointPhase);
        float joint=(1.-smoothstep(.016,.026+footprint,abs(fract(jointPhase)-.5)))
          *(1.-smoothstep(.13,.47,footprint));
        float blueLayer=.49+.31*sin(surface.y*2.4+metres*.04)+.20*sin(metres*.42+surface.y*.7);
        vec3 ice=mix(vec3(.19,.30,.41),vec3(.40,.61,.73),blueLayer);
        ice*=1.-joint*.32;
        diffuseColor.rgb=mix(diffuseColor.rgb,ice,.77*atlasGlacierFasciaFace);
      }`);
  };
}
