import type { MeshBasicMaterial } from 'three';

/** Keep the original airborne cue transparent. Its silhouette should read
 * as two guide rails around the flight band, not a collidable gold slab. */
export function installCanyonFlightGuide(material:MeshBasicMaterial) {
  const enabled={value:0};
  const previous=material.onBeforeCompile,key=material.customProgramCacheKey();
  material.customProgramCacheKey=()=>key+'|canyon-flight-guide-v1';
  material.onBeforeCompile=function (shader, renderer){
    previous.call(this,shader,renderer);
    shader.uniforms.atlasCanyonFlightGuide=enabled;
    shader.vertexShader='varying vec2 vCanyonGuide;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nvCanyonGuide = position.xz;');
    shader.fragmentShader='varying vec2 vCanyonGuide;\nuniform float atlasCanyonFlightGuide;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',`#include <color_fragment>
      if (atlasCanyonFlightGuide > 0.0) {
        float across = abs(vCanyonGuide.x);
        float aa = clamp(fwidth(vCanyonGuide.x),.002,.021);
        float guideEdge = 1.0-smoothstep(.016,.019+aa,abs(across-.456));
        float guideCenter = 1.0-smoothstep(.007,.011+aa,across);
        float dash = 1.0-smoothstep(.12,.19,abs(vCanyonGuide.y));
        float canyonGuide = mix(.17,1.0,max(guideEdge,.46*guideCenter*dash));
        diffuseColor.a *= canyonGuide;
      }`);
  };
  return (active:boolean)=>{enabled.value=Number(active);};
}
