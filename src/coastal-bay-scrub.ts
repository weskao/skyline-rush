import { Color, Float32BufferAttribute, type Mesh } from 'three';
import { trackFrame } from './track-paths.ts';
import { coastalBayPostGeometry } from './coastal-bay-posts.ts';
import { terrainHeight } from './world-tour-terrain-profile.js';

// Clusters are numbered from ORIGIN so the original 7.620 km dune keeps its
// seeds; the bay approach continues 19 clusters earlier with negative numbers.
const ORIGIN=7620, FIRST=ORIGIN-19*43, END=10280, STEP=43;
const mod=(value:number,size:number)=>((value%size)+size)%size;
const COLORS=[0x536346,0x71835d,0x8f9a70,0xa59a6c].map(hex=>new Color(hex));

/** Low, wind-bent marram on the inland dune; deterministic in absolute route metres. */
export function coastalScrubGeometry(from:number,to:number) {
  const points:number[]=[], col:number[]=[], stations:number[]=[];
  const first=Math.ceil((Math.max(from,FIRST)-ORIGIN)/STEP);
  for(let cluster=first;ORIGIN+cluster*STEP<Math.min(END,to);cluster++) {
    if(mod(cluster,8)===5)continue; // keep quiet patches and vary the silhouette along the ridge
    const station=ORIGIN+cluster*STEP;
    stations.push(station);
    const f=trackFrame('coastal',station,true);
    for(let tuft=0;tuft<3;tuft++){
      const seed=mod(cluster*11+tuft*67,1001);
      const lateral=22+mod(cluster*13+tuft*7,19), along=(tuft-1)*1.7;
      const ground=terrainHeight('coastal',station,-1,lateral);
      if(ground===undefined)continue;
      const rise=ground-.31;
      for(let blade=0;blade<7;blade++){
        const heading=blade*Math.PI*2/7+.13*(seed%13), height=.43+.085*((seed+blade*7)%6);
        const u=Math.cos(heading),v=Math.sin(heading);
        const spread=.22+.05*((seed+blade)%4), stem=(blade%2?.8:1.25)*spread;
        const tipX=-lateral+u*spread*2-.43,tipAlong=along+v*spread*2+.23;
        // The bent tip leans into another point on the slope, not the sampled root.
        const tipGround=terrainHeight('coastal',station+tipAlong,-1,-tipX)??ground;
        const corners=[
          [-lateral+u*stem-.18*v,rise,along+v*stem+.18*u],
          [-lateral+u*stem+.18*v,rise,along+v*stem-.18*u],
          [tipX,tipGround+height,tipAlong],
        ];
        for(let i=0;i<3;i++){
          const [x,y,z]=corners[i], {point,right,up,forward}=f;
          points.push(point.x+right[0]*x+up[0]*y+forward[0]*z,
            point.y+right[1]*x+up[1]*y+forward[1]*z,point.z+right[2]*x+up[2]*y+forward[2]*z);
          const tint=COLORS[i===2?1+mod(tuft+blade+cluster,3):0];
          col.push(tint.r,tint.g,tint.b);
        }
      }
    }
  }
  return {points,col,stations};
}

/** Append fixed bases, windable tips and posts without changing the packed terrain layout. */
export function appendCoastalBayGroundDetails(mesh:Mesh,from:number,to:number):void {
  const geometry=mesh.geometry, sites=geometry.getAttribute('coastalPathSite');
  if(!geometry.index||!sites)return;
  const {points,col,stations}=coastalScrubGeometry(from,to);
  const posts=coastalBayPostGeometry(from,to), bladeCount=points.length/3;
  if(!points.length&&!posts.points.length)return;
  points.push(...posts.points);col.push(...posts.col);
  const start=sites.count, added=points.length/3;
  const join=(base:ArrayLike<number>,extra:readonly number[],size:number)=>{
    const values=new Float32Array(base.length+extra.length);
    values.set(base);values.set(extra,base.length);
    return new Float32BufferAttribute(values,size);
  };
  geometry.setAttribute('position',join(geometry.attributes.position.array,points,3));
  geometry.setAttribute('color',join(geometry.attributes.color.array,col,3));
  const coords=new Float32Array((start+added)*2);
  coords.set(sites.array);
  // Positive sites are road stations, zero stays fixed, and -1 marks only a grass tip.
  for(let i=2;i<bladeCount;i+=3)coords[(start+i)*2]=-1;
  geometry.setAttribute('coastalPathSite',new Float32BufferAttribute(coords,2));
  geometry.setIndex([...geometry.index.array,...Array.from({length:bladeCount},(_,i)=>start+i),
    ...posts.faces.map(i=>start+bladeCount+i)]);
  geometry.computeVertexNormals();
  if(stations.length)geometry.userData.coastalScrubStations=stations;
  if(posts.marks.length)geometry.userData.coastalBayPosts=posts.marks.map(({s,start:a,end:b})=>
    ({s,start:start+bladeCount+a,end:start+bladeCount+b}));
}
