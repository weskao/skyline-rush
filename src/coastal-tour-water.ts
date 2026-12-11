import {DoubleSide, Mesh, MeshStandardMaterial, PlaneGeometry, Vector2} from 'three';

export const usesUnifiedCoastalSea=(id:string,quality:string,endless:boolean)=>id==="coastal"&&!endless&&quality!=="low";

/** One rebased body of water, tapered before the camera far plane. */
export function createCoastalTourWater(){
  const material=new MeshStandardMaterial({
    color:'#376d7b',transparent:true,opacity:.75,metalness:.04,roughness:.86,depthWrite:false,side:DoubleSide,
  });
  const edge={value:0}, swellOrigin={value:new Vector2()}, swellTime={value:0};
  material.customProgramCacheKey=()=> 'coastal-tour-water-fade-swell-v2';
  material.onBeforeCompile=shader=>{
    shader.uniforms.coastalWaterEdge=edge;
    shader.uniforms.coastalSwellOrigin=swellOrigin;
    shader.uniforms.coastalSwellTime=swellTime;
    shader.vertexShader='varying vec3 coastalWaterWorld;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\ncoastalWaterWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader='varying vec3 coastalWaterWorld; uniform float coastalWaterEdge; uniform vec2 coastalSwellOrigin; uniform float coastalSwellTime;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',`#include <color_fragment>
      float farEdge = distance(cameraPosition, coastalWaterWorld);
      diffuseColor.a *= 1.0-coastalWaterEdge*smoothstep(2100.0, 2950.0, farEdge);
      if (coastalWaterEdge > .5) {
        // The renderer rebases every frame. Reconstruct the fixed world point
        // so a car moving along the coast doesn't drag the waves with it.
        vec2 seaPoint=coastalWaterWorld.xz + coastalSwellOrigin;
        // Bend a continuous crest instead of summing two waves into a grid of dots.
        float crossPhase=dot(seaPoint,vec2(-.029,.035))-coastalSwellTime*.21;
        float coastalCrestPhase=dot(seaPoint,vec2(.102,.153))-coastalSwellTime*.68+.68*sin(crossPhase);
        float wave=sin(coastalCrestPhase);
        float clarity=(1.-smoothstep(.18,.85,fwidth(coastalCrestPhase)))
          *(1.-smoothstep(420.,1160.,farEdge));
        float crest=smoothstep(.46,.99,wave)*clarity;
        diffuseColor.rgb *= 1.+.10*wave*clarity;
        diffuseColor.rgb += crest * vec3(.046,.079,.080);
      }`);
  };
  const mesh=new Mesh(new PlaneGeometry(4000,4000),material);
  mesh.rotation.x=-Math.PI/2;
  return {mesh,style(low:boolean,endless:boolean){
    material.opacity=low?.7:.85;
    edge.value=Number(usesUnifiedCoastalSea("coastal",low?"low":"high",endless));
    mesh.scale.setScalar(edge.value?2:1);
  },animate(x:number,z:number,time:number,reducedMotion:boolean){
    swellOrigin.value.set(x,z);
    swellTime.value=edge.value&&!reducedMotion&&Number.isFinite(time)?time:0;
  }};
}
