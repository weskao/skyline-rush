import {DoubleSide, Mesh, MeshStandardMaterial, PlaneGeometry, Vector2, Vector4} from 'three';
import {trackFrame} from './track-paths.ts';

export const usesUnifiedCoastalSea=(id:string,quality:string,endless:boolean)=>id==="coastal"&&!endless&&quality!=="low";

/** One rebased body of water, tapered before the camera far plane. */
export function createCoastalTourWater(){
  const material=new MeshStandardMaterial({
    color:'#376d7b',transparent:true,opacity:.75,metalness:.04,roughness:.86,depthWrite:false,side:DoubleSide,
    forceSinglePass:true, // The flat transparent sheet presents one face per pixel.
  });
  const edge={value:0}, swellOrigin={value:new Vector2()}, swellTime={value:0};
  const slipwayFrame={value:new Vector4(0,0,0,0)};
  let slipwayPrimed=false;
  material.customProgramCacheKey=()=> 'coastal-tour-water-fade-swell-v6';
  material.onBeforeCompile=shader=>{
    shader.uniforms.coastalWaterEdge=edge;
    shader.uniforms.coastalSwellOrigin=swellOrigin;
    shader.uniforms.coastalSwellTime=swellTime;
    shader.uniforms.coastalSlipwayFrame=slipwayFrame;
    shader.vertexShader='varying vec3 coastalWaterWorld;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\ncoastalWaterWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader='varying vec3 coastalWaterWorld; uniform float coastalWaterEdge; uniform vec2 coastalSwellOrigin; uniform float coastalSwellTime; uniform vec4 coastalSlipwayFrame;\n'+shader.fragmentShader.replace(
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
        // Broad oblique wind patches interrupt equally bright ribbon crests.
        // Their slower drift and lower amplitude leave the swell direction legible.
        float swellPacket=sin(dot(seaPoint,vec2(-.025,.020))-coastalSwellTime*.11
          +.9*sin(dot(seaPoint,vec2(.013,.041))))*.5+.5;
        float swellSecondary=dot(seaPoint,vec2(-.29,.18))-coastalSwellTime*.93+.46*wave;
        float secondary=(1.-smoothstep(.23,.94,fwidth(swellSecondary)))*sin(swellSecondary);
        float packet=.17+.83*smoothstep(.23,.84,swellPacket);
        float crest=smoothstep(.47,.998,wave)*clarity*packet;
        diffuseColor.rgb *= 1.+(.064*wave*packet+.024*secondary)*clarity;
        diffuseColor.rgb += crest * vec3(.044,.075,.078);
        // Outside 1200 m no contributing water point can reach the camera:
        // the patch ends <455 m from the toe and its detail fades by 720 m.
        // This branch is uniform across the draw, preserving screen derivatives.
        vec2 slipCamera=cameraPosition.xz+coastalSwellOrigin-coastalSlipwayFrame.xy;
        if(dot(slipCamera,slipCamera)<1440000.) {
          vec2 slipDelta=seaPoint-coastalSlipwayFrame.xy;
          vec2 slipRight=coastalSlipwayFrame.zw;
          float slipAcross=dot(slipDelta,slipRight);
          float slipAlong=dot(slipDelta,vec2(slipRight.y,-slipRight.x));
          float slipwayWash=smoothstep(104.,125.,slipAcross)*(1.-smoothstep(256.,293.,slipAcross))
            *smoothstep(-18.,2.,slipAlong)*(1.-smoothstep(276.,348.,slipAlong));
          // Phase advances toward the toe, not out toward the open ocean.
          float slipPhase=.18*slipAcross+.038*slipAlong+sin(.05*slipAlong+.17*coastalSwellTime)*.64
            +.52*coastalSwellTime;
          float slipCrest=smoothstep(.62,.985,sin(slipPhase));
          float broken=.20+.80*smoothstep(.14,.79,.5+.5*sin(.085*slipAlong+.046*slipAcross));
          float availability=(1.-smoothstep(.28,1.30,fwidth(slipPhase)))*(1.-smoothstep(390.,720.,farEdge));
          diffuseColor.rgb+=slipwayWash*slipCrest*broken*availability*vec3(.16,.21,.22);
        }
      }`);
  };
  const mesh=new Mesh(new PlaneGeometry(4000,4000),material);
  mesh.rotation.x=-Math.PI/2;
  return {mesh,style(low:boolean,endless:boolean){
    material.opacity=low?.7:.85;
    edge.value=Number(usesUnifiedCoastalSea("coastal",low?"low":"high",endless));
    if(edge.value&&!slipwayPrimed){
      const {point,right}=trackFrame("coastal",6330,true);
      slipwayFrame.value.set(point.x,point.z,right[0],right[2]);
      slipwayPrimed=true;
    }
    mesh.scale.setScalar(edge.value?2:1);
  },animate(x:number,z:number,time:number,reducedMotion:boolean){
    swellOrigin.value.set(x,z);
    swellTime.value=edge.value&&!reducedMotion&&Number.isFinite(time)?time:0;
  }};
}
