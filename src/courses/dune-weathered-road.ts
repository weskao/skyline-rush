import { BufferAttribute, MathUtils } from 'three';
import { routeLength } from '../course-route-frame.ts';
import { PLAYABLE_COURSE_GRAPH as graph } from './dune-tempest-runtime-adapter.ts';

const runStarts = new Map<string,number>();
let walked=0;
for(const edgeId of graph.groundRoute){
  runStarts.set(edgeId,walked);
  walked+=routeLength(graph,edgeId);
}

export const isDuneWeatheredPavement = (edgeId:string) => runStarts.has(edgeId);

const roadWidth = (edgeId?:string) => graph.edges.find(edge=>edge.id===edgeId)?.width ?? 0;
/** Extra drawn half-width where a narrow stretch meets a wider one, 5 m of taper per metre. Drawing only: driving keeps edge.width. */
export function dunePavementFlare(edgeId:string,station:number) {
  const at=graph.groundRoute.indexOf(edgeId);
  const ease=(neighbour:string|undefined,distance:number)=>{
    const extra=Math.max(0,(roadWidth(neighbour)-roadWidth(edgeId))/2);
    return extra && extra*(1-MathUtils.smoothstep(distance,0,extra*5));
  };
  return at<0 ? 0 : Math.max(ease(graph.groundRoute[at-1],station),
    ease(graph.groundRoute[at+1],routeLength(graph,edgeId)-station));
}

/** Reuse the shared road shader's wrap without reseeding a dash between chunks. */
export function dunePavementUV(edgeId:string,start:number,end:number,rows:number) {
  const values=new Float32Array(rows*8);
  const tile=32, offset=runStarts.get(edgeId)??0;
  for(let i=0;i<rows;i++){
    const station=start+(end-start)*i/(rows-1), phase=(offset+station)/tile, at=i*8;
    // Past 0..1 on a taper: the lines keep their distance from the centre and the extra asphalt lies outside them.
    const outside=dunePavementFlare(edgeId,station)/roadWidth(edgeId);
    values[at]=-outside;values[at+1]=phase;
    values[at+2]=-outside;values[at+3]=phase;
    values[at+4]=1+outside;values[at+5]=phase;
    values[at+6]=1+outside;values[at+7]=phase;
  }
  return new BufferAttribute(values,2);
}
