import { BufferAttribute, BufferGeometry } from 'three';
import {
  createTaipeiReturnLandGeometry, TAIPEI_RETURN_FROM, TAIPEI_RETURN_STEP, TAIPEI_RETURN_TO,
} from './taipei-daylight-ground.ts';

type Quay = {geometry: BufferGeometry; ranges: number[]};

/** One resident geometry and index buffer. Low uses the original prefix;
 * detailed return shots use re-indexed ranges without a second draw. */
export function addTaipeiReturnLand(quay:Quay, origin:number, span:number, firstDetailedTile:number) {
  const land=createTaipeiReturnLandGeometry(), geometry=new BufferGeometry();
  const original=quay.geometry;
  const quayVertices=original.attributes.position.count;
  for(const key of ['position','normal','color']){
    const a=original.getAttribute(key).array, b=land.getAttribute(key).array;
    const both=new Float32Array(a.length+b.length);
    both.set(a); both.set(b,a.length);
    geometry.setAttribute(key,new BufferAttribute(both,3));
  }
  const codes=new Float32Array((quayVertices+land.attributes.position.count)*3);
  codes.set(original.attributes.riverCode.array);
  for(let i=quayVertices*3+2;i<codes.length;i+=3)codes[i]=8;
  geometry.setAttribute('riverCode',new BufferAttribute(codes,3));
  const quayIndex=original.index!.array, leftIndex=land.index!.array;
  const indices=Array.from(quayIndex);
  // Early spans are never in a detailed draw window; do not duplicate them.
  const detailedRanges=new Array<number>(firstDetailedTile+1).fill(indices.length);
  const rows=Math.ceil((TAIPEI_RETURN_TO-TAIPEI_RETURN_FROM)/TAIPEI_RETURN_STEP);
  const perRow=leftIndex.length/rows;
  const count=Math.max(quay.ranges.length-1,Math.ceil((TAIPEI_RETURN_TO-origin)/span));
  let row=0;
  for(let tile=firstDetailedTile;tile<count;tile++){
    for(let i=quay.ranges[tile]??0;i<(quay.ranges[tile+1]??0);i++)indices.push(quayIndex[i]!);
    const end=origin+(tile+1)*span;
    for(;row<rows;row++){
      const first=TAIPEI_RETURN_FROM+row*TAIPEI_RETURN_STEP;
      if((first+Math.min(TAIPEI_RETURN_TO,first+TAIPEI_RETURN_STEP))/2>=end)break;
      for(let i=row*perRow;i<(row+1)*perRow;i++)indices.push(leftIndex[i]!+quayVertices);
    }
    detailedRanges.push(indices.length);
  }
  geometry.setIndex(indices);
  land.dispose();
  original.dispose();
  return {geometry,ranges:quay.ranges,detailedRanges};
}
