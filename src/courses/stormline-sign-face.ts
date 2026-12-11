import { MeshStandardMaterial } from 'three';

/** Retain the existing fixture and pulse; light only the markings, not the steel panel. */
export function createStormlineSignMaterial(enabled:{value:number}){
  const mat=new MeshStandardMaterial({color:0x201339,emissive:0xb65def,emissiveIntensity:.72,metalness:.22});
  mat.customProgramCacheKey=()=> 'stormline-sign-panel';
  mat.onBeforeCompile=shader=>{
    shader.uniforms.atlasStormSignDetail=enabled;
    const varyings='varying vec2 atlasStormSignUV; varying float atlasStormSignFace;\n';
    shader.vertexShader=varyings+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\natlasStormSignUV = uv; atlasStormSignFace = abs(normal.z);');
    shader.fragmentShader=varyings+`uniform float atlasStormSignDetail;
    float atlasSignRect(vec2 p,vec2 centre,vec2 halfSize,vec2 softness){
      vec2 d=abs(p-centre);
      vec2 bands=1.0-smoothstep(halfSize,halfSize+softness,d);
      return bands.x*bands.y;
    }\n`+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    float signActive=step(.5,atlasStormSignDetail);
    vec2 signSoftness=clamp(fwidth(atlasStormSignUV),vec2(.003),vec2(.075));
    float signPanel=atlasSignRect(atlasStormSignUV,vec2(.5),vec2(.443,.391),signSoftness)*atlasStormSignFace;
    if(atlasStormSignDetail > .5)diffuseColor.rgb=mix(vec3(.16,.20,.22),vec3(.022,.043,.056),signPanel);`)
    .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
    if(signActive>.5){
      float cyan=atlasSignRect(atlasStormSignUV,vec2(.5,.65),vec2(.29,.027),signSoftness)
        +atlasSignRect(atlasStormSignUV,vec2(.44,.48),vec2(.22,.019),signSoftness);
      float amber=atlasSignRect(atlasStormSignUV,vec2(.78,.27),vec2(.063,.021),signSoftness);
      totalEmissiveRadiance = signPanel*(vec3(.04,.38,.52)*cyan+vec3(.9,.39,.055)*amber)
        * (length(emissive) / .72);
    }`);
  };
  return mat;
}
