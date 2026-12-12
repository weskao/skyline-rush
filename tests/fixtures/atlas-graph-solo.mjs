import { routeLength } from '../../src/course-route-frame.ts';
import { chooseBranchByLateral } from '../../src/course-race.ts';

/** Drive graph routes using only normal throttle, brake, steering and FLY inputs. */
export function createAtlasGraphPilot(spec,route='flight'){
  const {graph,noRoad}=spec;
  const lengths=new Map(graph.edges.map(edge=>[edge.id,routeLength(graph,edge.id)]));
  const forks=new Map(), expected=route==='road'?[]:Object.keys(noRoad);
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
      const spans=route==='road'?[]:noRoad[id]??[];
      const fly=spans.some(([start,end])=>s>=start-75&&s<end+8)&&car.altitude+car.verticalSpeed*.3<3.7;
      const inGap=spans.some(([start,end])=>s>=start&&s<=end);
      const nearGap=spans.some(([start,end])=>s>=start-85&&s<=end+105);
      // Account for the nose's lateral momentum and brake after automatic boosts.
      const cruiseSpeed=50;
      const predictedX=car.x+(car.heading??0)*car.speed*.65;
      const steer=Math.max(-1,Math.min(1,((target-predictedX)*.22-car.steering*.08)/.7));
      return {input:{throttle:car.speed<cruiseSpeed,brake:car.speed>cruiseSpeed+2,steer,fly},inGap,nearGap};
    },
  };
}
