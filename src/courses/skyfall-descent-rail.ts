import * as THREE from 'three';
import { sampleSkyfallRoad } from './skyfall-archipelago.ts';

const STEP = 10;
const railSpans = {
  approach: [[130,360],[1480,1740]],
  descent: [[950,1370]],
} as const;
const railColor = new THREE.Color(0xb0bec2), lowerColor = new THREE.Color(0x617681);
const edgeColor = new THREE.Color(0x777e7d), markerColor = new THREE.Color(0x83dce9);

/** Separate from the playable road. The slate mounting strip sits under the
 * outside edge and takes the posts without placing anything in the lane. */
export function addSkyfallOuterRail(group: THREE.Group, edgeId: string, start: number, end: number,
  material: THREE.MeshStandardMaterial): void {
  if(edgeId!=='approach'&&edgeId!=='descent')return;
  const span=railSpans[edgeId].find(([a,b])=>a<end&&b>start);
  if(!span)return;
  const [first,last]=span;
  const from=Math.max(start,first),to=Math.min(end,last);
  const frames = new Map<number, ReturnType<typeof sampleSkyfallRoad>>();
  const coordinates: number[] = [], index: number[] = [], colors: number[] = [];
  const stations = [from];
  for (let s = Math.floor(from / STEP) * STEP + STEP; s < to; s += STEP) stations.push(s);
  stations.push(to);

  function point(s: number, x: number, y: number, tint: THREE.Color): void {
    let f = frames.get(s);
    if (!f) { f = sampleSkyfallRoad(edgeId, s); frames.set(s, f); }
    const lateral = f.width * .5 + x;
    coordinates.push(f.point.x + f.right[0] * lateral + f.up[0] * y,
      f.point.y + f.right[1] * lateral + f.up[1] * y,
      f.point.z + f.right[2] * lateral + f.up[2] * y);
    colors.push(tint.r,tint.g,tint.b);
  }

  function longitudinal(rows: readonly number[], left: number, right: number, bottom: number, top: number,
    tint: THREE.Color, caps: readonly [boolean, boolean]): void {
    const first = coordinates.length / 3;
    for (const s of rows) {
      point(s,left,bottom,tint);point(s,right,bottom,tint);point(s,right,top,tint);point(s,left,top,tint);
    }
    for (let i=0;i<rows.length-1;i++) {
      const a=first+i*4,b=a+4;
      for(let side=0;side<4;side++){
        const next=(side+1)%4;
        index.push(a+side,b+side,a+next,b+side,b+next,a+next);
      }
    }
    if(caps[0])index.push(first,first+1,first+2,first,first+2,first+3);
    if(caps[1]){
      const last=first+4*(rows.length-1);
      index.push(last,last+2,last+1,last,last+3,last+2);
    }
  }

  const ends = [from===first,to===last] as const;
  longitudinal(stations, -.034, .86, -.34, -.067, edgeColor, ends);
  longitudinal(stations, .65-.095, .65+.095, .98-.065, .98+.065, railColor, ends);
  longitudinal(stations, .65-.102, .65+.102, .41, .57, lowerColor, ends);
  for(let s=Math.ceil((from-4)/18)*18+4;s<to;s+=18){
    if(s<first+1||s>last-3)continue;
    longitudinal([s-.08,s+.08],.56,.74,-.23,.96,lowerColor,[true,true]);
    const a=s+.8,b=Math.min(s+3.6,to);
    if(b<=a)continue;
    const at=coordinates.length/3;
    point(a,.541,.438,markerColor);point(a,.541,.535,markerColor);
    point(b,.541,.438,markerColor);point(b,.541,.535,markerColor);
    index.push(at,at+1,at+2,at+1,at+3,at+2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(coordinates,3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors,3));
  geometry.setIndex(index);geometry.computeVertexNormals();
  const rail=new THREE.Mesh(geometry,material);
  rail.name=`Skyfall ${edgeId} outer rail`;
  group.add(rail);
}


// Keep the editable descent exporter tied to its own branch of the shared kit.
export function addSkyfallDescentRail(group: THREE.Group, edgeId: string, start: number, end: number,
  material: THREE.MeshStandardMaterial): void {
  if(edgeId==='descent')addSkyfallOuterRail(group,edgeId,start,end,material);
}
