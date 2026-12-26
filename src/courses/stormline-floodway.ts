import * as THREE from 'three';
import { STORMLINE_MEGACITY } from './stormline-megacity.ts';
import { sampleStormlineRoad, stormlineRoadLength } from './stormline-course-graph.ts';
import { appendStormlineRetainingRibs } from './stormline-flood-retaining-ribs.ts';
import { appendStormlineFloodOutlet } from './stormline-flood-outlet.ts';

const EDGE='flood-street';
const PROFILE=[
  [0,.08,0x4a5669],[.26,1.14,0xa78d5d],[1.34,1.04,0x52606d],
  [2.25,-.17,0x366176],[29,-.17,0x1b4056],[37,2.92,0x4a6178],
  [40,4.27,0x738593],[44,4.19,0x526b7d],[48,.04,0x364758],
] as const;
const WATER_STRIP=3, CONCRETE_SLOPE=4;
export const stormlineFloodFarBank=(roadWidth:number)=>Math.max(17,roadWidth/2+3.4)+PROFILE.at(-1)![0];

export function createStormlineFloodway() {
  const width=STORMLINE_MEGACITY.edges.find(e=>e.id===EDGE)!.width;
  const length=stormlineRoadLength(EDGE), rows=Math.ceil(length/11);
  // The street turns off s-boulevard: its first row of bank would stand in that street's left lane.
  const start=length/rows;
  const nearest=Math.max(17,width/2+3.4);
  const xyz:number[]=[],rgb:number[]=[],flow:number[]=[],indices:number[]=[];
  const tint=new THREE.Color();
  for(let section=0;section<PROFILE.length-1;section++){
    const first=xyz.length/3, pair=PROFILE.slice(section,section+2);
    for(let row=1;row<=rows;row++){
      const s=row*start,{point,right}=sampleStormlineRoad(EDGE,s);
      // Narrow the terminal returns without letting the channel rise or
      // drift towards the drivable surface.
      const ease=.26+.74*THREE.MathUtils.smoothstep(Math.min(s-start,length-s),0,65);
      for(const [i,[span,height,color]] of pair.entries()){
        const side=nearest+span*ease;
        const y=section===WATER_STRIP?-.17:height<0?height:height*(.55+.45*ease);
        xyz.push(point[0]-right[0]*side,y,point[2]-right[2]*side);
        tint.setHex(section===WATER_STRIP?(i===0?0x365568:0x234356):color)
          .multiplyScalar(section===1&&row%4===0?1.12:(row%7===0?.78:1));
        rgb.push(tint.r,tint.g,tint.b);
        flow.push(section===WATER_STRIP?1:section===CONCRETE_SLOPE?-1:0,s,i);
      }
      if(row>1){
        const i=first+2*(row-2);
        indices.push(i,i+2,i+1,i+1,i+2,i+3);
      }
    }
  }
  const mouths: { from:number;to:number;depth:number }[]=[];
  let upstreamRear:{offset:number;stock:Float32Array;recessed:Float32Array}|undefined;
  for(const s of [start,length]){
    const {point,right}=sampleStormlineRoad(EDGE,s);
    const adjacent=sampleStormlineRoad(EDGE,s===start?s+1:length-1).point;
    const x=point[0]-adjacent[0],z=point[2]-adjacent[2],norm=Math.hypot(x,z);
    const left=nearest+2.25*.26, end=nearest+29*.26, throatDepth=1.9;
    const output=(lateral:number,y:number,depth:number,color:number,water=0)=>{
      const i=xyz.length/3;
      xyz.push(point[0]-right[0]*lateral+x/norm*depth,y,point[2]-right[2]*lateral+z/norm*depth);
      tint.setHex(color);rgb.push(tint.r,tint.g,tint.b);
      flow.push(water,s,Math.max(0,Math.min(1,(lateral-left)/(end-left))));
      return i;
    };
    const wet=xyz.length/3;
    for(const depth of [0,throatDepth])for(const lateral of [left,end])output(lateral,-.17,depth,0x234356,1);
    indices.push(wet,wet+2,wet+1,wet+1,wet+2,wet+3);
    const from=xyz.length/3;
    const block=(a:number,b:number,lo:number,hi:number,depth:number,color:number)=>{
      const i=xyz.length/3;
      for(const d of [0,depth])for(const h of [lo,hi])for(const l of [a,b])output(l,h,d,color);
      for(const [a,b,c,d] of [[0,1,2,3],[4,6,5,7],[0,4,1,5],[2,3,6,7],[0,2,4,6],[1,5,3,7]])
        indices.push(i+a,i+b,i+c,i+b,i+d,i+c);
    };
    // An actual open culvert: two jambs and a lintel in front of a dark rear
    // wall. The moving water continues into the recessed mouth, not a flat cap.
    block(left-.39,left+.06,-.18,2.54,throatDepth,0x526273);
    block(end-.06,end+.51,-.18,2.54,throatDepth,0x526273);
    block(left-.39,end+.51,2.07,2.83,throatDepth,0x657688);
    const back=xyz.length/3;
    for(const h of [-.18,2.07])for(const l of [left,end])output(l,h,throatDepth,0x172e45);
    indices.push(back,back+2,back+1,back+1,back+2,back+3);
    mouths.push({from,to:xyz.length/3,depth:throatDepth});
    if(s===start){
      const offset=back*3, stock=new Float32Array(xyz.slice(offset)),recessed=stock.slice();
      // The approach is outside the flood street. Move only its rear quad
      // inward, behind the existing jambs, lintel and wet throat.
      for(let i=0;i<recessed.length;i+=3){
        recessed[i]-=x/norm*throatDepth;recessed[i+2]-=z/norm*throatDepth;
      }
      upstreamRear={offset,stock,recessed};
    }
  }
  const plainBankCount=indices.length;
  // Cast-iron catch basins follow the dry coping's crossfall and share its draw.
  const catchBasins: { s:number;from:number;to:number }[]=[];
  const grateQuad=(s:number,a:number,b:number,left:number,right:number,lift:number,color:number)=>{
    const first=xyz.length/3;
    tint.setHex(color);
    for(const at of [s+a,s+b]){
      const {point,right:lane}=sampleStormlineRoad(EDGE,at);
      for(const lateral of [left,right]){
        const crossfall=1.14-(lateral-.26)*(.1/1.08);
        xyz.push(point[0]-lane[0]*(nearest+lateral),crossfall+lift,point[2]-lane[2]*(nearest+lateral));
        rgb.push(tint.r,tint.g,tint.b);
        flow.push(0,at,0);
      }
    }
    indices.push(first,first+2,first+1,first+1,first+2,first+3);
  };
  for(let s=87;s<length-78;s+=131){
    const from=xyz.length/3;
    grateQuad(s,-.69,.69,.40,1.03,.015,0x202832);
    for(let bar=0;bar<6;bar++){
      const at=-.57+bar*.213;
      grateQuad(s,at,at+.068,.43,1,.044,bar%2?0x58616a:0x657078);
    }
    catchBasins.push({s,from,to:xyz.length/3});
  }
  const retainingRibs=appendStormlineRetainingRibs(nearest,length,xyz,rgb,flow,indices);
  const rightBank=appendStormlineFloodOutlet(nearest,length,width,xyz,rgb,flow,indices);
  const fullBankCount=indices.length;
  const geometry=new THREE.BufferGeometry();
  const position=new THREE.Float32BufferAttribute(xyz,3);
  geometry.setAttribute('position',position);
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
  geometry.setAttribute('stormlineFloodFlow',new THREE.Float32BufferAttribute(flow,3));
  // First strip is the existing dry face nearest the road. Leave all flow/UV data
  // intact for the editable Blender archive; one normalized byte per vertex is enough.
  const coping = new Uint8Array(xyz.length/3).fill(255,0,2*rows);
  geometry.setAttribute('stormlineFloodNearCoping',new THREE.Uint8BufferAttribute(coping,1,true));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.userData.floodMouths=mouths;
  geometry.userData.catchBasins=catchBasins;
  geometry.userData.retainingRibs=retainingRibs;
  geometry.userData.rightBank=rightBank;

  const material=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.83,metalness:.12});
  const clock={value:0}, motion={value:1};
  material.customProgramCacheKey=()=> 'stormline-floodway-v5';
  material.onBeforeCompile=shader=>{
    shader.uniforms.atlasFloodClock=clock;shader.uniforms.atlasFloodMotion=motion;
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>','#include <common>\nattribute vec3 stormlineFloodFlow; varying vec3 vStormlineFloodFlow; attribute float stormlineFloodNearCoping; varying float vStormlineFloodNearCoping;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvStormlineFloodFlow=stormlineFloodFlow; vStormlineFloodNearCoping=stormlineFloodNearCoping;');
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>','#include <common>\nvarying vec3 vStormlineFloodFlow; varying float vStormlineFloodNearCoping; uniform float atlasFloodClock,atlasFloodMotion;')
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        float stormlineCopingMarker = 0.;
        if (atlasFloodMotion > .5 && vStormlineFloodNearCoping > .5) {
          vec2 bank = vStormlineFloodFlow.yz;
          float alongFootprint = fwidth(bank.x);
          float alongAA = clamp(alongFootprint,.01,.58);
          float verticalAA = clamp(fwidth(bank.y),.01,.14);
          float along = abs(mod(bank.x + 6.5,13.)-6.5);
          float height = abs(bank.y-.53);
          float visible = 1.-smoothstep(.72,1.75,alongFootprint);
          float stormlineCopingInset = (1.-smoothstep(.91,.97+alongAA,along))
            *(1.-smoothstep(.20,.23+verticalAA,height)) * visible;
          stormlineCopingMarker = (1.-smoothstep(.59,.66+alongAA,along))
            *(1.-smoothstep(.105,.13+verticalAA,height)) * visible;
          diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.037,.039,.036),stormlineCopingInset*.92);
          diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.53,.25,.049),stormlineCopingMarker*.93);
        }
        if (vStormlineFloodFlow.x>.5 && atlasFloodMotion>0.) {
          vec2 stream=vStormlineFloodFlow.yz;
          float along=stream.x-atlasFloodClock*4.2;
          float widthMetres=stream.y*27.;
          float swell=sin(along*.41+sin(widthMetres*.58-along*.091)*1.14);
          float ripple=sin(along*1.03+widthMetres*.73+sin(along*.23-widthMetres*.89)*.82);
          float eddy=sin(widthMetres*1.27-along*.49+1.4*sin(along*.17+widthMetres*.38));
          float footprint=fwidth(stream.x);
          float antiAlias=1.-smoothstep(1.15,4.5,footprint);
          float deposited=smoothstep(.28,.86,.55*swell+.32*ripple+.23*eddy+1.15*footprint*.03);
          float wall=1.-smoothstep(.045,.175,min(stream.y,1.-stream.y));
          float nearWallFoam=wall*smoothstep(.03,.92,.57*swell+.43*eddy);
          // The water moves along the canal, so bands are longer longitudinally
          // than across its width. Keep broken foam distinct from diffuse glints.
          float floodStrand=widthMetres*.62+.84*sin(along*.24+widthMetres*.36)
            +.23*sin(along*.61-widthMetres*.86);
          float floodCrossFootprint=fwidth(floodStrand);
          float strandCentre=abs(fract(floodStrand+.5)-.5);
          float breakUp=smoothstep(.04,.81,.65*sin(along*.37+floor(floodStrand+.5)*4.39+widthMetres*.38)
            +.35*sin(along*.81+widthMetres*1.17));
          float stormlineFoamRibbons=(1.-smoothstep(.057,.222+min(floodCrossFootprint,.085),strandCentre))
            *(1.-smoothstep(.23,.60,floodCrossFootprint))*breakUp;
          float foam=clamp(deposited*.34+nearWallFoam*.32,0.,1.);
          diffuseColor.rgb*=1.+.15*ripple*atlasFloodMotion*antiAlias;
          diffuseColor.rgb+=vec3(.26,.34,.38)*foam*atlasFloodMotion*antiAlias;
          diffuseColor.rgb+=vec3(.29,.38,.44)*stormlineFoamRibbons*atlasFloodMotion*antiAlias;
        } else if (vStormlineFloodFlow.x < -.5 && atlasFloodMotion>0.) {
          vec2 slope=vStormlineFloodFlow.yz;
          float seamUV=slope.x/8.6+slope.y*.12;
          float toJoint=abs(fract(seamUV+.5)-.5);
          float edgeAA=clamp(fwidth(seamUV),.002,.05);
          float stormlineConcreteJoint=1.-smoothstep(.009,.009+edgeAA,toJoint);
          float tide=1.-smoothstep(.05,.60,slope.y);
          float stain=.50+.31*sin(slope.x*.23)+.19*sin(slope.x*.97+slope.y*2.);
          float wetTrough=tide*(.21+.24*stain);
          diffuseColor.rgb*=1.+atlasFloodMotion*(.19*(1.-tide)-.57*stormlineConcreteJoint-wetTrough);
        }
      `)
      .replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(.67,.32,.057)*stormlineCopingMarker;
      `);
  };
  const mesh=new THREE.Mesh(geometry,material);
  mesh.name='Stormline floodway · banks and water';
  mesh.visible=false;
  let detailedMouth=false;
  return {mesh,length,update(offset:number,time:number,reduced:boolean,quality:'low'|'medium'|'high'){
    mesh.visible=offset>-490&&offset<length+350;
    if(!mesh.visible)return;
    const drawCount=quality==='low'?plainBankCount:fullBankCount;
    if(geometry.drawRange.count!==drawCount)geometry.setDrawRange(0,drawCount);
    if(upstreamRear&&detailedMouth!==(quality!=='low')){
      detailedMouth=quality!=='low';
      const {offset,stock,recessed}=upstreamRear;
      position.array.set(detailedMouth?recessed:stock,offset);
      position.addUpdateRange(offset,stock.length);
      position.needsUpdate=true;
    }
    clock.value=reduced||!Number.isFinite(time)?0:time;
    motion.value=quality==='low'?0:quality==='medium'?.6:1;
  },dispose(){mesh.removeFromParent();geometry.dispose();material.dispose();}};
}
