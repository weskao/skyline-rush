import * as THREE from 'three';
import { trackFrame } from './track-paths.ts';

const FROM=7040, TO=9560, SPAN=24, SHORE_WATER=76.7;
export const TAIPEI_RIVER_NAME='Taipei continuous quay and level river';
export const TAIPEI_RIVER_WATER_Y=-3.25;
const STONE=new THREE.Color('#6d7277'), WALL=new THREE.Color('#777b78'), CAP=new THREE.Color('#92918a');
const WALK=new THREE.Color('#7a827d'), FOOT=new THREE.Color('#4f6060');
const SHALLOW=new THREE.Color('#3c6370'), DEEP=new THREE.Color('#244151');
const BRASS=new THREE.Color('#e3a34e'), CASING=new THREE.Color('#414643');
type Color = THREE.Color;

export function createTaipeiRiverGeometry() {
  const xyz:number[]=[], colors:number[]=[], riverCode:number[]=[], index:number[]=[], ranges=[0];
  type Point = readonly [s:number, offset:number, height:number, color:Color, variant:number, level?:boolean];
  const addVertex = ([s,offset,y,color,kind,level]:Point) => {
    const f=trackFrame('taipei',s,true), at=xyz.length/3;
    xyz.push(f.point.x+f.right[0]*offset,level?y:f.point.y+f.right[1]*offset+y,f.point.z+f.right[2]*offset);
    colors.push(color.r,color.g,color.b);
    riverCode.push(s,offset,kind);
    return at;
  };
  const quad = (a:Point,b:Point,c:Point,d:Point) => {
    const o=addVertex(a), p=addVertex(b), q=addVertex(c), r=addVertex(d);
    index.push(o,p,q,o,q,r);
  };
  for(let from=FROM;from<TO;from+=SPAN){
    const to=Math.min(TO,from+SPAN);
    quad([from,18.64,-.045,WALK,0],[to,18.64,-.045,WALK,0],[to,74.45,-.17,WALK,0],[from,74.45,-.17,WALK,0]);
    // Piers narrow the expansion joint between wall panels but keep the slab continuous.
    const a=from+.24, b=to-.24;
    quad([a,74.43,-.24,FOOT,0],[b,74.43,-.24,FOOT,0],[b,74.67,1.16,WALL,0],[a,74.67,1.16,WALL,0]);
    quad([a,74.67,1.16,CAP,0],[b,74.67,1.16,CAP,0],[b,76.3,1.16,CAP,0],[a,76.3,1.16,CAP,0]);
    quad([a,76.3,1.16,STONE,0],[b,76.3,1.16,STONE,0],[b,76.85,-3.7,FOOT,0],[a,76.85,-3.7,FOOT,0]);
    const joint = from+1.1;
    quad([from,74.39,-.27,FOOT,0],[joint,74.39,-.27,FOOT,0],
      [joint,74.39,1.26,CAP,0],[from,74.39,1.26,CAP,0]);
    const mid=(from+to)/2;
    for(const [w,bottom,top,x,color,kind] of [[1.02,.15,.81,74.475,CASING,0],[.74,.24,.71,74.443,BRASS,-1]] as const){
      quad([mid-w,x,bottom,color,kind],[mid+w,x,bottom,color,kind],
        [mid+w,x,top,color,kind],[mid-w,x,top,color,kind]);
    }

    const far = (s:number) => 114+146*THREE.MathUtils.smoothstep(Math.min(s-FROM,TO-s),0,260);
    for(const [inner,outer,c1,c2] of [[SHORE_WATER,82,SHALLOW,SHALLOW],[82,0,SHALLOW,DEEP]] as const){
      quad([from,inner,TAIPEI_RIVER_WATER_Y,c1,1,true],[to,inner,TAIPEI_RIVER_WATER_Y,c1,1,true],
        [to,outer||far(to),TAIPEI_RIVER_WATER_Y,c2,1,true],[from,outer||far(from),TAIPEI_RIVER_WATER_Y,c2,1,true]);
    }
    ranges.push(index.length);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.setAttribute('riverCode',new THREE.Float32BufferAttribute(riverCode,3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return {geometry,ranges};
}

/** Lazy persistent river; only the indexed distance range and one shader clock change between frames. */
export function createTaipeiRiverbank(parent:THREE.Group,shaderParent:THREE.Group=parent) {
  const clock={value:0}, shimmer={value:1};
  let mesh:THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>|undefined;
  let ranges:number[] = [];
  let material:THREE.MeshStandardMaterial|undefined;
  let warmup:THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>|undefined;
  function makeMaterial() {
    const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.84,metalness:.06,side:THREE.DoubleSide});
    material.customProgramCacheKey=()=> 'taipei-quay-ripple-v1';
    material.onBeforeCompile=shader=>{
      shader.uniforms.taipeiRiverTime=clock;
      shader.uniforms.taipeiRiverShimmer=shimmer;
      shader.vertexShader=shader.vertexShader
        .replace('#include <common>','#include <common>\nattribute vec3 riverCode;\nvarying vec3 taipeiRiverV;')
        .replace('#include <begin_vertex>','#include <begin_vertex>\ntaipeiRiverV = riverCode;');
      shader.fragmentShader=shader.fragmentShader
        .replace('#include <common>','#include <common>\nvarying vec3 taipeiRiverV;\nuniform float taipeiRiverTime;\nuniform float taipeiRiverShimmer;')
        .replace('#include <emissivemap_fragment>', `
          #include <emissivemap_fragment>
          if (taipeiRiverV.z > 0.5) {
            float wave = sin(taipeiRiverV.y * 0.38 + taipeiRiverTime * 0.63
              + sin(taipeiRiverV.x * 0.032 - taipeiRiverTime * 0.21) * 2.1);
            float broken = 0.50 + 0.50 * sin(taipeiRiverV.x * 0.20 + taipeiRiverV.y * 0.14);
            float flash = smoothstep(0.39,0.91,wave) * broken;
            float local = exp(-abs(taipeiRiverV.y-91.0)*0.027);
            totalEmissiveRadiance += vec3(0.12,0.18,0.22)*flash*(0.26+0.74*local)*taipeiRiverShimmer;
            float lantern = 1.0 - smoothstep(0.9,5.4,abs(mod(taipeiRiverV.x - ${FROM.toFixed(1)},${SPAN.toFixed(1)})-${(SPAN/2).toFixed(1)}));
            float shore = exp(-max(0.0,taipeiRiverV.y-${SHORE_WATER.toFixed(1)})*0.075);
            totalEmissiveRadiance += vec3(0.24,0.092,0.025) * lantern * shore * flash * taipeiRiverShimmer;
          } else if (taipeiRiverV.z < -0.5) {
            totalEmissiveRadiance += vec3(0.46,0.21,0.055);
          }
        `);
    };
    return material;
  }
  const clearWarmup=()=>{
    if(!warmup)return;
    warmup.removeFromParent();warmup.geometry.dispose();warmup=undefined;
  };
  function prepare() {
    if(mesh||warmup)return;
    const geometry=new THREE.PlaneGeometry(1,1);
    geometry.deleteAttribute('uv');
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(new Float32Array(12).fill(1),3));
    geometry.setAttribute('riverCode',new THREE.Float32BufferAttribute(new Float32Array(12),3));
    warmup=new THREE.Mesh(geometry,material??=makeMaterial());
    warmup.name='Taipei quay shader warmup';warmup.visible=false;warmup.position.y=-1000;
    shaderParent.add(warmup);
  }
  function make() {
    clearWarmup();
    const {geometry,ranges:bounds}=createTaipeiRiverGeometry();
    ranges=bounds;
    const object=new THREE.Mesh(geometry,material??=makeMaterial());
    object.name=TAIPEI_RIVER_NAME;
    parent.add(object);
    return object;
  }
  return {
    update(track:string,s:number,quality:string,time:number,reducedMotion:boolean,endless:boolean):void {
      const visible=track==='taipei'&&!endless&&s>FROM-1100&&s<TO+560;
      if(!visible){
        if(mesh)mesh.visible=false;
        if(track==='taipei'&&!endless)prepare();else clearWarmup();
        return;
      }
      const active=mesh??=make();
      active.visible=true;
      const low=quality==='low';
      const first=THREE.MathUtils.clamp(Math.floor((s-FROM-(low?320:480))/SPAN),0,ranges.length-1);
      const last=THREE.MathUtils.clamp(Math.ceil((s-FROM+(low?840:1240))/SPAN),first,ranges.length-1);
      const start=ranges[first], count=ranges[last]-start;
      if(active.geometry.drawRange.start!==start||active.geometry.drawRange.count!==count)active.geometry.setDrawRange(start,count);
      clock.value=reducedMotion||low?0:time;
      shimmer.value=low?.42:1;
    },
    dispose():void {
      clearWarmup();
      if(mesh){mesh.removeFromParent();mesh.geometry.dispose();mesh=undefined;}
      material?.dispose();material=undefined;
    },
  };
}
