import { BufferAttribute } from 'three';
import { routeLength } from '../course-route-frame.ts';
import { PLAYABLE_COURSE_GRAPH as graph } from './dune-tempest-runtime-adapter.ts';

const PAVEMENT = new Set(['rock-gate-descent','canyon-approach','natural-arch-pass','finish-sprint']);
const runStarts = new Map<string,number>();
let walked=0;
for(const edgeId of graph.groundRoute){
  if(PAVEMENT.has(edgeId))runStarts.set(edgeId,walked);
  walked+=routeLength(graph,edgeId);
}

export const isDuneWeatheredPavement = (edgeId:string) => PAVEMENT.has(edgeId);

/** Reuse the shared road shader's wrap without reseeding a dash between chunks. */
export function dunePavementUV(edgeId:string,start:number,end:number,rows:number) {
  const values=new Float32Array(rows*8);
  const tile=32, offset=runStarts.get(edgeId)??0;
  for(let i=0;i<rows;i++){
    const phase=(offset+start+(end-start)*i/(rows-1))/tile, at=i*8;
    values[at]=0;values[at+1]=phase;
    values[at+2]=0;values[at+3]=phase;
    values[at+4]=1;values[at+5]=phase;
    values[at+6]=1;values[at+7]=phase;
  }
  return new BufferAttribute(values,2);
}
