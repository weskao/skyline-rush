import * as THREE from 'three';
import { trackFrame } from './track-paths.ts';
import { TAIPEI_RETURN_FROM, TAIPEI_RETURN_TO } from './taipei-daylight-ground.ts';
import { addTaipeiReturnLand } from './taipei-quay-index.ts';

const FROM=7040, CORE_END=9560, RUNOUT_END=10220, SPAN=24, SHORE_WATER=76.7;
const HIGH_RANGE_BACK=480, RETURN_FRONT_PAD=40;
export const TAIPEI_RIVER_NAME='Taipei continuous quay and level river';
export const TAIPEI_RIVER_WATER_Y=-3.25;
export const isTaipeiRiverInRange = (distance:number) => distance>FROM-1100 && distance<RUNOUT_END+560;
const STONE=new THREE.Color('#6d7277'), WALL=new THREE.Color('#777b78'), CAP=new THREE.Color('#92918a');
const WALK=new THREE.Color('#7a827d'), FOOT=new THREE.Color('#4f6060');
const SHALLOW=new THREE.Color('#3c6370'), DEEP=new THREE.Color('#244151');
const BRASS=new THREE.Color('#e3a34e'), CASING=new THREE.Color('#414643');
const ROAD_FOOT=new THREE.Color('#53575d'), ROAD_PIERS=new THREE.Color('#77736b');
const ROAD_CAP=new THREE.Color('#968c7d'), ROAD_STONE=new THREE.Color('#696761');
// Guaranteed pedestrian openings through existing stops and shopfronts.
const ROAD_FRONTAGE_GAPS=new Set([8948,9308,9380,9500,9524]);
const ROAD_LAMP_BOUNCE_FROM=9160, ROAD_LAMP_BOUNCE_TO=9380;
const FAR_FOOT=new THREE.Color('#34474c'), FAR_CAP=new THREE.Color('#657271');
const FAR_FRONT=new THREE.Color('#414954'), FAR_SIDE=new THREE.Color('#343e4b'), FAR_ROOF=new THREE.Color('#58616a');
const TOWER_JADE=new THREE.Color('#3b666f'), TOWER_BANDS=new THREE.Color('#759298');
const TOWER_SPUR=new THREE.Color('#b19162');
type Color = THREE.Color;

export function createTaipeiRiverGeometry() {
  const xyz:number[]=[], colors:number[]=[], riverCode:number[]=[], index:number[]=[], ranges=[0];
  const frames=new Map<number,ReturnType<typeof trackFrame>>();
  type Point = readonly [s:number, offset:number, height:number, color:Color, variant:number, level?:boolean];
  const addVertex = ([s,offset,y,color,kind,level]:Point) => {
    let f=frames.get(s);
    if(!f){f=trackFrame('taipei',s,true);frames.set(s,f);}
    const at=xyz.length/3;
    xyz.push(f.point.x+f.right[0]*offset,level?y:f.point.y+f.right[1]*offset+y,f.point.z+f.right[2]*offset);
    colors.push(color.r,color.g,color.b);
    riverCode.push(s,offset,kind);
    return at;
  };
  const quad = (a:Point,b:Point,c:Point,d:Point) => {
    const o=addVertex(a), p=addVertex(b), q=addVertex(c), r=addVertex(d);
    index.push(o,p,q,o,q,r);
  };
  const far = (s:number) => 114+146*THREE.MathUtils.smoothstep(Math.min(s-FROM,CORE_END-s),0,260);
  const remote = (s:number,extra:number,y:number,tint:Color,variant:number):Point =>
    [s,far(s)+extra,y,tint,variant,true];
  // Extend only the existing water and outer promenade through the authored
  // braking runout. Near kerbs and the finish gantry keep their old space.
  for(let from=FROM;from<RUNOUT_END;from+=SPAN){
    const to=Math.min(RUNOUT_END,from+SPAN);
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

    for(const [inner,outer,c1,c2] of [[SHORE_WATER,82,SHALLOW,SHALLOW],[82,0,SHALLOW,DEEP]] as const){
      quad([from,inner,TAIPEI_RIVER_WATER_Y,c1,1,true],[to,inner,TAIPEI_RIVER_WATER_Y,c1,1,true],
        [to,outer||far(to),TAIPEI_RIVER_WATER_Y,c2,1,true],[from,outer||far(from),TAIPEI_RIVER_WATER_Y,c2,1,true]);
    }
    // Tie the far wall to the exact outer water edge; it is part of this
    // indexed range, not a transparent skyline billboard or another mesh.
    quad(remote(from,0,TAIPEI_RIVER_WATER_Y,FAR_FOOT,2),remote(to,0,TAIPEI_RIVER_WATER_Y,FAR_FOOT,2),
      remote(to,4,1.15,FAR_CAP,2),remote(from,4,1.15,FAR_CAP,2));
    quad(remote(from,4,1.15,FAR_CAP,2),remote(to,4,1.15,FAR_CAP,2),
      remote(to,43,1.15,FAR_FOOT,2),remote(from,43,1.15,FAR_FOOT,2));
    const cell=Math.round((from-FROM)/SPAN);
    // Jersey-low, lights inset toward the road, well behind the curb. The
    // deeper promenade and water edge are unchanged. Leave periodic foot gaps.
    if(from>=7330&&from<CORE_END)for(let panel=0;panel<2;panel++){
      const start=from+panel*12, p=start+.23;
      if(ROAD_FRONTAGE_GAPS.has(start))continue;
      const access=cell%7===6&&panel===1;
      const q=Math.min(to,start+12)-.23-(access?6.2:0);
      if(q-p<4)continue;
      const mid=(p+q)*.5, kind=5, roadFace=xyz.length/3;
      quad([p,12.84,-.10,ROAD_FOOT,kind],[q,12.84,-.10,ROAD_FOOT,kind],
        [q,12.84,.82,ROAD_STONE,kind],[p,12.84,.82,ROAD_STONE,kind]);
      // Only the existing face around each real inset lens uses lamp-local coordinates.
      if(mid>=ROAD_LAMP_BOUNCE_FROM&&mid<ROAD_LAMP_BOUNCE_TO)for(let i=0;i<4;i++){
        const at=(roadFace+i)*3;
        riverCode[at]=riverCode[at]!-mid;
        riverCode[at+1]=i<2?-.10:.82;
        riverCode[at+2]=5.25;
      }
      quad([p,12.84,.82,ROAD_PIERS,kind],[q,12.84,.82,ROAD_PIERS,kind],
        [q,12.99,1.03,ROAD_CAP,kind],[p,12.99,1.03,ROAD_CAP,kind]);
      quad([p,12.99,1.03,ROAD_CAP,kind],[q,12.99,1.03,ROAD_CAP,kind],
        [q,13.76,1.03,ROAD_CAP,kind],[p,13.76,1.03,ROAD_CAP,kind]);
      quad([p,13.76,1.03,ROAD_STONE,kind],[q,13.76,1.03,ROAD_STONE,kind],
        [q,13.76,-.09,ROAD_FOOT,kind],[p,13.76,-.09,ROAD_FOOT,kind]);
      for(const end of [p,q])
        quad([end,12.84,-.10,ROAD_PIERS,kind],[end,12.84,.82,ROAD_PIERS,kind],
          [end,13.76,1.03,ROAD_PIERS,kind],[end,13.76,-.09,ROAD_FOOT,kind]);
      for(const [x,w,lo,hi,c,k] of [[12.824,.49,.29,.69,CASING,kind],
        [12.813,.35,.36,.60,BRASS,-2]] as const)
        quad([mid-w,x,lo,c,k],[mid+w,x,lo,c,k],[mid+w,x,hi,c,k],[mid-w,x,hi,c,k]);
    }
    if(cell===74){
      // The reference's distant stepped landmark; this is scenery, not a
      // measured replica. Place it across the river inside the skyline draw.
      const axis=from+12, center=130;
      type Ring=readonly [y:number,halfWidth:number,halfDepth:number];
      const corners=(r:Ring,c:Color,kind:number)=>{
        const [height,w,d]=r, y=1.1+(height-1.1)*1.45;
        return [
          remote(axis-w,center-d,y,c,kind),remote(axis+w,center-d,y,c,kind),
          remote(axis+w,center+d,y,c,kind),remote(axis-w,center+d,y,c,kind),
        ] as const;
      };
      const tier=(base:Ring,top:Ring,color:Color,kind:number,roof=false)=>{
        const a=corners(base,color,kind),b=corners(top,color,kind);
        for(let i=0;i<4;i++){
          const j=(i+1)%4;
          quad(a[i]!,a[j]!,b[j]!,b[i]!);
        }
        if(roof)quad(...b);
      };
      quad(remote(from,42,1.15,FAR_FOOT,2),remote(to,42,1.15,FAR_FOOT,2),
        remote(to,146,1.15,FAR_FOOT,2),remote(from,146,1.15,FAR_FOOT,2));
      tier([1.1,10.65,14],[13,9.55,12],FAR_SIDE,7,true);
      tier([13,8.45,10.8],[20,8.1,10.4],TOWER_JADE,6);
      for(let i=0;i<8;i++){
        const y=20+i*13.5, w=7.6-i*.42, d=w*1.21;
        tier([y,w*.81,d*.81],[y+11.7,w,d],TOWER_JADE,6);
        tier([y+11.7,w+.34,d+.45],[y+13.1,w+.17,d+.24],TOWER_BANDS,7,true);
      }
      tier([127.5,3.1,3.85],[137.9,2.45,3.15],TOWER_BANDS,7,true);
      tier([137.9,1.5,1.7],[143,1.25,1.35],TOWER_SPUR,7,true);
      tier([143,.41,.48],[153,.07,.07],TOWER_SPUR,7,true);
    }else if((cell%5===1||cell%5===2)&&from>FROM+270&&to<CORE_END-270) {
      const scale=Math.sin(cell*1.92)*.5+.5;
      const begin=from+1+(cell%4),end=begin+14+scale*5;
      const height=8+scale*scale*44;
      const front=20+(cell%6)*1.55, back=front+10+scale*4;
      quad(remote(begin,front,1.1,FAR_FRONT,3),remote(end,front,1.1,FAR_FRONT,3),
        remote(end,front,height,FAR_SIDE,3),remote(begin,front,height,FAR_SIDE,3));
      quad(remote(begin,front,height,FAR_ROOF,4),remote(end,front,height,FAR_ROOF,4),
        remote(end,back,height,FAR_ROOF,4),remote(begin,back,height,FAR_ROOF,4));
      for(const s of [begin,end]){
        quad(remote(s,front,1.1,FAR_SIDE,3),remote(s,back,1.1,FAR_SIDE,3),
          remote(s,back,height,FAR_SIDE,3),remote(s,front,height,FAR_SIDE,3));
      }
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

export function createTaipeiQuayWithReturnLand(){
  const first=Math.max(0,Math.floor((TAIPEI_RETURN_FROM-RETURN_FRONT_PAD-FROM-HIGH_RANGE_BACK)/SPAN));
  return addTaipeiReturnLand(createTaipeiRiverGeometry(),FROM,SPAN,first);
}

/** Lazy persistent river; only the indexed distance range and one shader clock change between frames. */
export function createTaipeiRiverbank(parent:THREE.Group,shaderParent:THREE.Group=parent) {
  const clock={value:0}, shimmer={value:1};
  let mesh:THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>|undefined;
  let material:THREE.MeshStandardMaterial|undefined;
  let ranges:number[] = [], detailedRanges:number[] = [];
  let warmup:THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>|undefined;
  let rackOwnsSample=false;
  function makeMaterial() {
    const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.84,metalness:.06,side:THREE.DoubleSide});
    material.customProgramCacheKey=()=> 'taipei-quay-ripple-v6';
    material.onBeforeCompile=shader=>{
      shader.uniforms.taipeiRiverTime=clock;
      shader.uniforms.taipeiRiverShimmer=shimmer;
      shader.vertexShader=shader.vertexShader
        .replace('#include <common>','#include <common>\nattribute vec3 riverCode;\nvarying vec3 taipeiRiverV;\nvarying float taipeiShoreHeight;')
        .replace('#include <begin_vertex>','#include <begin_vertex>\ntaipeiRiverV = riverCode; taipeiShoreHeight = position.y;');
      shader.fragmentShader=shader.fragmentShader
        .replace('#include <common>','#include <common>\nvarying vec3 taipeiRiverV;\nvarying float taipeiShoreHeight;\nuniform float taipeiRiverTime;\nuniform float taipeiRiverShimmer;')
        .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nif(taipeiRiverV.z>7.5)roughnessFactor=.95;')
        .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nif(taipeiRiverV.z>7.5)metalnessFactor=0.;')
        .replace('#include <emissivemap_fragment>', `
          #include <emissivemap_fragment>
          if (taipeiRiverV.z > 0.5 && taipeiRiverV.z < 1.5) {
            float wave = sin(taipeiRiverV.y * 0.38 + taipeiRiverTime * 0.63
              + sin(taipeiRiverV.x * 0.032 - taipeiRiverTime * 0.21) * 2.1);
            float broken = 0.50 + 0.50 * sin(taipeiRiverV.x * 0.20 + taipeiRiverV.y * 0.14);
            float flash = smoothstep(0.39,0.91,wave) * broken;
            float local = exp(-abs(taipeiRiverV.y-91.0)*0.027);
            totalEmissiveRadiance += vec3(0.12,0.18,0.22)*flash*(0.26+0.74*local)*taipeiRiverShimmer;
            float lantern = 1.0 - smoothstep(0.9,5.4,abs(mod(taipeiRiverV.x - ${FROM.toFixed(1)},${SPAN.toFixed(1)})-${(SPAN/2).toFixed(1)}));
            float shore = exp(-max(0.0,taipeiRiverV.y-${SHORE_WATER.toFixed(1)})*0.075);
            totalEmissiveRadiance += vec3(0.24,0.092,0.025) * lantern * shore * flash * taipeiRiverShimmer;
          } else if ((taipeiRiverV.z > 2.5 && taipeiRiverV.z < 3.5) ||
            (taipeiRiverV.z > 5.5 && taipeiRiverV.z < 6.5)) {
            vec2 bays = vec2(taipeiRiverV.x * .32 + taipeiRiverV.y * .23, taipeiShoreHeight * .29);
            vec2 cells = floor(bays);
            vec2 widthAA = clamp(fwidth(bays), vec2(.015), vec2(.35));
            vec2 windows = 1. - smoothstep(vec2(.18,.15),vec2(.18,.15)+widthAA,abs(fract(bays)-.5));
            float occupants = step(.63,fract(sin(dot(cells,vec2(18.7,91.3)))*839.17));
            float readable = 1. - smoothstep(.20,.35,max(widthAA.x,widthAA.y));
            totalEmissiveRadiance += vec3(.31,.22,.125) * windows.x * windows.y * occupants * readable;
          } else if (taipeiRiverV.z > 5.20 && taipeiRiverV.z < 5.30 && taipeiRiverShimmer > .9) {
            // The existing detail tier gates this static wash, independently of the water clock.
            float along = 1.0 - smoothstep(.27, 1.48, abs(taipeiRiverV.x));
            float upright = 1.0 - smoothstep(.06, .33, abs(taipeiRiverV.y - .47));
            totalEmissiveRadiance += vec3(.125,.047,.010) * along * upright;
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
    if(mesh||warmup||rackOwnsSample)return;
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
    const {geometry,ranges:bounds,detailedRanges:detailed}=createTaipeiQuayWithReturnLand();
    ranges=bounds;detailedRanges=detailed;
    const object=new THREE.Mesh(geometry,material??=makeMaterial());
    object.name=TAIPEI_RIVER_NAME;
    parent.add(object);
    return object;
  }
  function dispose():void {
    clearWarmup();
    if(mesh){mesh.visible=false;mesh.removeFromParent();mesh.geometry.dispose();mesh=undefined;}
    material?.dispose();material=undefined;
    ranges=[];detailedRanges=[];
  }
  return {
    // The actual river buffers stay lazy. One triangle with the same attributes
    // and exact material gives Taipei's hidden shader rack the real variant.
    shaderSample():THREE.Mesh {
      rackOwnsSample=true;clearWarmup();
      const geometry=new THREE.BufferGeometry();
      geometry.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,1,0,0,0,1,0],3));
      geometry.setAttribute('color',new THREE.Float32BufferAttribute([1,1,1,1,1,1,1,1,1],3));
      geometry.setAttribute('riverCode',new THREE.Float32BufferAttribute([0,0,1,0,0,1,0,0,1],3));
      geometry.computeVertexNormals();
      const sample=new THREE.Mesh(geometry,material??=makeMaterial());
      sample.name='Taipei river shader sample';
      sample.userData.ownGeometry=true;
      return sample;
    },
    update(track:string,s:number,quality:string,time:number,reducedMotion:boolean,endless:boolean):void {
      if(track!=='taipei'||endless){dispose();return;}
      if(!isTaipeiRiverInRange(s)){
        if(mesh)mesh.visible=false;
        prepare();
        return;
      }
      const active=mesh??=make();
      active.visible=true;
      const low=quality==='low';
      const bounds=!low&&s>TAIPEI_RETURN_FROM-RETURN_FRONT_PAD&&s<TAIPEI_RETURN_TO+120?detailedRanges:ranges;
      const first=THREE.MathUtils.clamp(Math.floor((s-FROM-(low?320:HIGH_RANGE_BACK))/SPAN),0,bounds.length-1);
      const last=THREE.MathUtils.clamp(Math.ceil((s-FROM+(low?840:1240))/SPAN),first,bounds.length-1);
      const start=bounds[first], count=bounds[last]-start;
      if(active.geometry.drawRange.start!==start||active.geometry.drawRange.count!==count)active.geometry.setDrawRange(start,count);
      clock.value=reducedMotion||low?0:time;
      shimmer.value=low?.42:1;
    },
    dispose,
  };
}
