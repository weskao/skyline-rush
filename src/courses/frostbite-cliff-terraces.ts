import { BufferGeometry, Color, Float32BufferAttribute } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { routeLength, sampleRoute } from '../course-route-frame.ts';
import { FROSTBITE_CANYON_GRAPH as graph } from './frostbite-canyon.ts';
import { FROSTBITE_ID, FROSTBITE_TRACK, frostbiteFrame } from './frostbite-race.ts';
import { trackRunoutFrame } from '../track-paths.ts';

const END=FROSTBITE_TRACK.length;
const SITES=[
  [4390,-1,0],[5350,1,0],[5925,-1,0],[6990,1,0],[7660,-1,0],[8900,1,0],[9630,-1,0],
  // The basin reference keeps exposed glacier on the inside and opens the
  // outside bank towards the finish. These ridges use the same tile batch.
  [12965,-1,8],[13345,-1,9],[13690,-1,8],[END+165,-1,9],
  // Forward chase view from 5.371 km: leave the opposite vista open.
  [5520,-1,6],
  // Low outer glacial shelves stay below the lookout skyline before the aerial deck.
  [6110,1,-1],
  // Glacial hairpin reference: ledges carry on between the anchored hairpins, so a chase view never opens on bare snow.
  [4650,1,3],[4900,-1,2],[7230,1,2],[7430,-1,4],[7790,1,1],[7960,1,3],[8240,-1,5],[8480,1,2],[8680,-1,1],[9130,1,4],[9420,-1,3],[9470,1,2],[9790,1,2],
] as const;
const ICE=['#68aeca','#74b6d4','#4f93af','#86c2d5','#2b6690'].map(c=>new Color(c));
const SNOW=new Color('#e4f4fb');
type Ground=(x:number,z:number,fallback:number)=>number;
type Bucket={position:number[];colors:number[];faces:number[]};

/** Fractured ice ledges at the foot of the real terrain wall. Tiles use the terrain's opaque draw. */
export function buildFrostbiteCliffTerraces(tile:number,ground:Ground):Map<string,BufferGeometry>{
  const routes=graph.edges.flatMap(edge=>{
    const length=routeLength(graph,edge.id),count=Math.ceil(length/15);
    return Array.from({length:count+1},(_,i)=>sampleRoute(graph,edge.id,length*i/count).point);
  });
  const tail=Array.from({length:31},(_,i)=>{
    const {point}=trackRunoutFrame(FROSTBITE_ID,END+i*15);
    return [point.x,point.y,point.z];
  });
  const pieces=new Map<string,Bucket>(),paint=new Color();
  SITES.forEach(([station,side,crestRise],site)=>{
    for(let i=0;i<5;i++){
      const s=station+(i-2)*21;
      const {point,right,forward}=s<=END ? frostbiteFrame(s) : trackRunoutFrame(FROSTBITE_ID,s);
      const off=side*(57+i%3*4), x=point.x+right[0]*off,z=point.z+right[2]*off;
      const width=5.9+((i+site)%4)*.9,length=10.7+(i%3)*1.1;
      const nearDrive = ([px,,pz]:readonly number[])=>(px-x)**2+(pz-z)**2<(27+length*1.5)**2;
      if(routes.some(nearDrive) || s>END && tail.some(nearDrive))continue;
      const base=ground(x,z,point.y),height=7.4+(site*7+i*3)%7*1.05+crestRise;
      const key=Math.floor(x/tile)+','+Math.floor(z/tile);
      const bucket=pieces.get(key)??{position:[],colors:[],faces:[]};
      pieces.set(key,bucket);
      const first=bucket.position.length/3;
      // The two middle rift-exit crests leave a blank slot in the chase view.
      // Extend only their facing tips, preserving a natural fissure and the
      // existing opposite flanks, major peaks and terrain draw.
      const neighbor=station===6990&&(i===2||i===3)?(i===2?3:2):undefined;
      let joinX=0,joinZ=0;
      if(neighbor!==undefined){
        const f=frostbiteFrame(station+(neighbor-2)*21),k=side*(57+neighbor%3*4);
        const dx=f.point.x+f.right[0]*k-x,dz=f.point.z+f.right[2]*k-z,d=Math.hypot(dx,dz);
        joinX=dx/d;joinZ=dz/d;
      }
      for(const [row,[scale,level]] of [[1,0],[.86,.38],[.72,1]].entries()){
        for(let k=0;k<5;k++){
          const a=(k+(site%3)*.103+row*.05)*Math.PI*2/5;
          const widthAt=Math.cos(a)*width*scale+row*side*1.18;
          // Ice caps reach along the slope nearly as far as the buried foot.
          const alongAt=Math.sin(a)*length*(row===2?.96:scale)+row*.43;
          let px=x+right[0]*widthAt+forward[0]*alongAt,pz=z+right[2]*widthAt+forward[2]*alongAt;
          if(neighbor!==undefined){
            const t=Math.max(0,Math.min(1,((px-x)*joinX+(pz-z)*joinZ)/9));
            const advance=3.4*t*t*(3-2*t);
            px+=joinX*advance;pz+=joinZ*advance;
          }
          const bed=ground(px,pz,base),y= row===0 ? bed-1.75 : Math.max(bed+.32,base+level*height)+Math.sin(k*1.17+i)*.65;
          bucket.position.push(px,y,pz);
          paint.copy(ICE[(site+k)%ICE.length]!).lerp(SNOW,row===2?.77:row===1?.07:.22);
          paint.toArray(bucket.colors,bucket.colors.length);
        }
      }
      for(let ring=0;ring<2;ring++)for(let k=0;k<5;k++){
        const a=first+ring*5+k,b=first+ring*5+(k+1)%5;
        bucket.faces.push(a,b,b+5,a,b+5,a+5);
      }
      for(let k=1;k<4;k++)bucket.faces.push(first+10,first+10+k,first+11+k);
    }
  });
  return new Map([...pieces].map(([key,{position,colors,faces}])=>{
    const g=new BufferGeometry();
    g.setAttribute('position',new Float32BufferAttribute(position,3));
    g.setAttribute('color',new Float32BufferAttribute(colors,3));
    // The negative V channel is reserved for cliffs. Bury the foot, mark
    // exposed ice, then taper the mask to zero on the shared snow-cap ring.
    const mask=new Float32Array(position.length/3*2);
    for(let i=0;i<position.length/3;i++){
      const ring=Math.floor((i%15)/5);
      mask[i*2+1]=ring===0?-.16:ring===1?-1:0;
    }
    g.setAttribute('uv',new Float32BufferAttribute(mask,2));
    g.setIndex(faces);g.computeVertexNormals();
    return [key,g];
  }));
}

export function bakeFrostbiteCliffTerraces(terrain:BufferGeometry,terrace:BufferGeometry):BufferGeometry{
  const merged=mergeGeometries([terrain,terrace])!;
  merged.userData={...terrain.userData,cliffTerraceStart:terrain.getAttribute('position').count};
  terrain.dispose();terrace.dispose();
  return merged;
}
