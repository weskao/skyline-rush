import type { CourseRuntime } from './course-race.ts';
import { LAND_HEIGHT, LAND_TIME, RESET_BACKTRACK, type RoadRecovery } from './road-falls.ts';
import { vehicleContactSize } from './vehicle-contact-size.js';

type Peer = { id?:string; speed?:number; pace?:number };
type Solid = { from:number; to:number; left:number; right:number; bottom:number; top:number; speed?:number; drift?:number };
type Host = { course:CourseRuntime; player:object; props?:readonly Solid[]; traffic:readonly Peer[]; rivals:readonly Peer[] };
const RELEASE=.25, HORIZON=LAND_TIME+RELEASE, BODY_HEIGHT=1.8, MARGIN=.2, AXLE_INSET=3;

/** At the covered cut, choose on the captured solid pad, not elsewhere along the flight edge. */
export function chooseCoursePadSeat(race:Host,recovery:RoadRecovery,roadLimit:number){
  const {edgeId,localS,x,from,to,halfWidth,edgeStart,distance,checkpoint}=recovery.seat.coursePad!;
  const body=vehicleContactSize(race,race.player), advance=Math.max(0,recovery.speed)*RELEASE;
  const min=from+Math.max(AXLE_INSET,body.rear+MARGIN);
  const max=to-Math.max(AXLE_INSET,body.front+MARGIN)-advance;
  const width=Math.min(roadLimit,halfWidth)-body.halfWidth-MARGIN;
  if(max<min||width<=0)return;
  // Normally go backwards. A safe wheel inset just after the lip is allowed, but never credits odometer progress.
  const high=Math.max(min,Math.min(max,localS));
  const target=Math.max(min,Math.min(high,localS-RESET_BACKTRACK));
  const lanes=[...new Set([Math.max(-width,Math.min(width,x)),0,-width,width])];
  const stations=[target];
  for(let s=target-2;s>min;s-=2)stations.push(s);
  if(min!==target)stations.push(min);
  for(let s=target+2;s<high;s+=2)stations.push(s);
  if(high!==target&&high!==min)stations.push(high);
  const peers=[...race.rivals,...race.traffic].flatMap(peer=>{
    const car=peer.id?race.course.cars.get(peer.id):undefined;
    if(!car||car.travel.currentEdgeId!==edgeId||car.travel.altitude>=LAND_HEIGHT+BODY_HEIGHT)return [];
    return [{travel:car.travel,body:vehicleContactSize(race,peer),move:(peer.speed??peer.pace??0)*HORIZON}];
  });
  for(const s of stations)for(const lane of lanes){
    const d=Math.min(distance,edgeStart+s);
    const rear=s-body.rear-MARGIN,front=s+body.front+advance+MARGIN;
    if(race.course.spec.hazards.some(h=>h.edgeId===edgeId&&h.localS>=rear&&h.localS<=front&&
      Math.abs(lane-h.lateral)<h.radius+body.halfWidth))continue;
    if(peers.some(p=>p.travel.localS+p.body.front+Math.max(0,p.move)>rear&&
      p.travel.localS-p.body.rear+Math.min(0,p.move)<front&&
      Math.abs(lane-p.travel.lateral)<p.body.halfWidth+body.halfWidth+MARGIN))continue;
    if(race.props?.some(p=>{
      const ds=(p.speed??0)*HORIZON, dx=(p.drift??0)*HORIZON;
      return p.top>0&&p.bottom<LAND_HEIGHT+BODY_HEIGHT&&p.to+Math.max(0,ds)>d-body.rear-MARGIN&&
        p.from+Math.min(0,ds)<d+body.front+advance+MARGIN&&p.right+Math.max(0,dx)>lane-body.halfWidth&&
        p.left+Math.min(0,dx)<lane+body.halfWidth;
    }))continue;
    return {distance:d,course:{edgeId,localS:s,checkpoint},placement:{x:lane,altitude:0,drop:LAND_HEIGHT}};
  }
}
