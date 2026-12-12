import {DoubleSide, Mesh, MeshStandardMaterial, PlaneGeometry} from 'three';

export const usesUnifiedCoastalSea=(id:string,quality:string,endless:boolean)=>id==="coastal"&&!endless&&quality!=="low";

/** One rebased body of water, tapered before the camera far plane. */
export function createCoastalTourWater(){
  const material=new MeshStandardMaterial({
    color:'#376d7b',transparent:true,opacity:.75,metalness:.04,roughness:.86,depthWrite:false,side:DoubleSide,
  });
  const edge={value:0};
  material.customProgramCacheKey=()=> 'coastal-tour-water-fade';
  material.onBeforeCompile=shader=>{
    shader.uniforms.coastalWaterEdge=edge;
    shader.vertexShader='varying vec3 coastalWaterWorld;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\ncoastalWaterWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader='varying vec3 coastalWaterWorld; uniform float coastalWaterEdge;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',`#include <color_fragment>
      float farEdge = distance(cameraPosition, coastalWaterWorld);
      diffuseColor.a *= 1.0-coastalWaterEdge*smoothstep(2100.0, 2950.0, farEdge);`);
  };
  const mesh=new Mesh(new PlaneGeometry(4000,4000),material);
  mesh.rotation.x=-Math.PI/2;
  return {mesh,style(low:boolean,endless:boolean){
    material.opacity=low?.7:.85;
    edge.value=Number(usesUnifiedCoastalSea("coastal",low?"low":"high",endless));
    mesh.scale.setScalar(edge.value?2:1);
  }};
}
