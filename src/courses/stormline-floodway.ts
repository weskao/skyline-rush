import * as THREE from 'three';
import { STORMLINE_MEGACITY } from './stormline-megacity.ts';
import { sampleStormlineRoad, stormlineRoadLength } from './stormline-course-graph.ts';

const EDGE='flood-street';
const PROFILE=[
  [0,.08,0x4a5669],[.26,1.14,0xa78d5d],[1.34,1.04,0x52606d],
  [2.25,-.17,0x366176],[29,-.17,0x1b4056],[37,2.92,0x4a6178],
  [40,4.27,0x738593],[44,4.19,0x526b7d],[48,.04,0x364758],
] as const;
const WATER_STRIP=3;

export function createStormlineFloodway() {
  const width=STORMLINE_MEGACITY.edges.find(e=>e.id===EDGE)!.width;
  const length=stormlineRoadLength(EDGE), rows=Math.ceil(length/11);
  const nearest=Math.max(17,width/2+3.4);
  const xyz:number[]=[],rgb:number[]=[],flow:number[]=[],indices:number[]=[];
  const tint=new THREE.Color();
  for(let section=0;section<PROFILE.length-1;section++){
    const first=xyz.length/3, pair=PROFILE.slice(section,section+2);
    for(let row=0;row<=rows;row++){
      const s=row*length/rows,{point,right}=sampleStormlineRoad(EDGE,s);
      // Narrow the terminal returns without letting the channel rise or
      // drift towards the drivable surface.
      const ease=.26+.74*THREE.MathUtils.smoothstep(Math.min(s,length-s),0,65);
      for(const [i,[span,height,color]] of pair.entries()){
        const side=nearest+span*ease;
        const y=section===WATER_STRIP?-.17:height<0?height:height*(.55+.45*ease);
        xyz.push(point[0]-right[0]*side,y,point[2]-right[2]*side);
        tint.setHex(section===WATER_STRIP?(i===0?0x365568:0x234356):color)
          .multiplyScalar(section===1&&row%4===0?1.12:(row%7===0?.78:1));
        rgb.push(tint.r,tint.g,tint.b);
        flow.push(section===WATER_STRIP?1:0,s,i);
      }
      if(row){
        const i=first+2*(row-1);
        indices.push(i,i+2,i+1,i+1,i+2,i+3);
      }
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
  geometry.setAttribute('stormlineFloodFlow',new THREE.Float32BufferAttribute(flow,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  const material=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.83,metalness:.12});
  const clock={value:0}, motion={value:1};
  material.customProgramCacheKey=()=> 'stormline-floodway-v1';
  material.onBeforeCompile=shader=>{
    shader.uniforms.atlasFloodClock=clock;shader.uniforms.atlasFloodMotion=motion;
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>','#include <common>\nattribute vec3 stormlineFloodFlow; varying vec3 vStormlineFloodFlow;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvStormlineFloodFlow=stormlineFloodFlow;');
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>','#include <common>\nvarying vec3 vStormlineFloodFlow; uniform float atlasFloodClock,atlasFloodMotion;')
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        if (vStormlineFloodFlow.x>.5 && atlasFloodMotion>0.) {
          vec2 stream=vStormlineFloodFlow.yz;
          float crest=sin(stream.x*.46-atlasFloodClock*2.2+sin(stream.y*18.+stream.x*.11));
          float chop=sin(stream.x*1.3+stream.y*11.+atlasFloodClock*1.13);
          float foam=smoothstep(.81,.99,.78*crest+.22*chop);
          diffuseColor.rgb+=vec3(.13,.21,.25)*foam*atlasFloodMotion;
        }
      `);
  };
  const mesh=new THREE.Mesh(geometry,material);
  mesh.name='Stormline floodway · banks and water';
  mesh.visible=false;
  return {mesh,length,update(offset:number,time:number,reduced:boolean,quality:'low'|'medium'|'high'){
    mesh.visible=offset>-490&&offset<length+350;
    if(!mesh.visible)return;
    clock.value=reduced||!Number.isFinite(time)?0:time;
    motion.value=quality==='low'?0:quality==='medium'?.6:1;
  },dispose(){mesh.removeFromParent();geometry.dispose();material.dispose();}};
}
