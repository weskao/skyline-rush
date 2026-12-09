import { routeLength } from '../../src/course-route-frame.ts';
import { chooseBranchByLateral } from '../../src/course-race.ts';

/** Drive graph flights using only throttle, steering and the normal FLY input. */
export function createAtlasGraphPilot(spec){
  const {graph,noRoad}=spec;
  const lengths=new Map(graph.edges.map(edge=>[edge.id,routeLength(graph,edge.id)]));
  const forks=new Map(), expected=Object.keys(noRoad);
  for(const id of expected){
    const outgoing=graph.edges.find(edge=>edge.id===id);
    const incoming=graph.edges.find(edge=>edge.to===outgoing?.from && graph.groundRoute.includes(edge.id));
    const side=incoming&&[-5,5].find(x=>chooseBranchByLateral(graph,incoming.id,x,2.5)===id);
    if(!side)throw Error('No tested steering side for '+id);
    forks.set(incoming.id,side);
  }
  return {
    expected,
    step(travel,car){
      const {currentEdgeId:id,localS:s}=travel;
      const target=lengths.get(id)-s<150?forks.get(id)??0:0;
      const spans=noRoad[id]??[];
      const fly=spans.some(([start,end])=>s>=start-75&&s<end+8)&&car.altitude+car.verticalSpeed*.3<3.7;
      const inGap=spans.some(([start,end])=>s>=start&&s<=end);
      const nearGap=spans.some(([start,end])=>s>=start-85&&s<=end+105);
      return {input:{throttle:true,steer:Math.max(-.7,Math.min(.7,(target-car.x)*.22-car.steering*.08)),fly},inGap,nearGap};
    },
  };
}
