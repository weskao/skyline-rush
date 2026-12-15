import type { TrackSection } from './game-types.ts';
import { vehicleContactSize } from './vehicle-contact-size.js';
import { hazardReach, type RaceHazard } from './hazard-race.ts';
import { DECK_DEPTH, LAND_HEIGHT, LAND_TIME, SHORTCUT_HALF_WIDTH, SHORTCUT_TOLERANCE,
  CAR_HALF_WIDTH, SPAN_LANDING, type DeckResetAnchor, type RoadRecovery } from './road-falls.ts';

type Body = { front?: number; rear?: number; halfWidth?: number };
type Actor = { distance: number; x: number; altitude?: number; speed?: number; pace?: number; body?: Body; span?: boolean };
type Prop = { from: number; to: number; left: number; right: number; bottom: number; top: number;
  speed?: number; drift?: number };
type Design = { sections: readonly TrackSection[] };
type Race = Design & { props?: readonly Prop[]; hazards?: readonly RaceHazard[]; traffic: readonly Actor[];
  rivals?: readonly Actor[]; player: Actor };
const WHEEL_MARGIN = 1.4, BODY_HEIGHT = 1.8, CLEARANCE = .1, RELEASE = .25, HORIZON = LAND_TIME + RELEASE;

export function deckLayerResetAnchor(race: Design, car: Actor): DeckResetAnchor | undefined {
  for (const section of race.sections) {
    if ((!section.deck&&!section.span) || car.distance<section.from || car.distance>=section.to) continue;
    const center=section.x??0, height=(section.altitude??0)-SHORTCUT_TOLERANCE;
    if(section.span){
      // A span only supports the car at rest in its existing landing ramp. Before it, the corridor is flight.
      const from=Math.max(section.from,section.to-SPAN_LANDING);
      if(car.span&&height>0&&car.altitude===height&&car.distance>=from&&Math.abs(car.x-center)<SHORTCUT_HALF_WIDTH)
        return {distance:car.distance,x:car.x,from,to:section.to,center,height,upper:true,span:true};
      continue;
    }
    if (height<=0 || Math.abs(car.x-center)>=SHORTCUT_HALF_WIDTH+CAR_HALF_WIDTH) continue;
    const y=car.altitude??0;
    const upper=y===height;
    // No arbitrary landing surface for a free-flight car high above this corridor.
    if(!upper && y!==0)continue;
    return {distance:car.distance,x:car.x,from:section.from,to:section.to,center,height,upper};
  }
}

export function chooseDeckLayerSeat(race: Race, recovery: RoadRecovery) {
  const deck=recovery.seat.deckLayer!;
  const altitude=deck.upper?deck.height:0;
  const drop=deck.upper ? LAND_HEIGHT : Math.max(0,Math.min(LAND_HEIGHT,(deck.underside??deck.height-DECK_DEPTH)-BODY_HEIGHT-CLEARANCE));
  const {front=2.2,rear=2.2,halfWidth=CAR_HALF_WIDTH}=race.player.body??{};
  const min=deck.from+WHEEL_MARGIN,last=deck.to-WHEEL_MARGIN;
  if(last<min)return;
  const end=Math.max(min,Math.min(last,deck.distance)), target=Math.max(min,Math.min(end,recovery.seat.distance));
  const lateral=(deck.halfWidth??SHORTCUT_HALF_WIDTH)-halfWidth-CLEARANCE;
  if(lateral<=0)return;
  const lanes=new Set([deck.center+Math.max(-lateral,Math.min(lateral,deck.x-deck.center)),
    deck.center,deck.center+lateral,deck.center-lateral]);
  const stations=new Set([target,end,min]);
  for(let delta=2;delta<=end-min+2;delta+=2){
    if(target-delta>=min)stations.add(target-delta);
    if(target+delta<=end)stations.add(target+delta);
  }
  // Prepare a bounded contact window once; only the covered reset ever does this work.
  const pace=Math.max(0,recovery.speed), roof=altitude+drop+BODY_HEIGHT, advance=pace*RELEASE;
  const max=Math.min(last,end+6), poses=[...stations];
  for(let d=end+1;d<max;d++)poses.push(d);
  if(max>end)poses.push(max);
  const blockers=(race.props??[]).filter(p=>p.top>altitude&&p.bottom<roof&&
    p.to+Math.abs(p.speed??0)*HORIZON>=min-rear&&p.from-Math.abs(p.speed??0)*HORIZON<=max+front+advance);
  const peer=vehicleContactSize(race,race.player);
  const vehicles=[...race.traffic,...(race.rivals??[])].filter(a=>
    (a.altitude??0)+BODY_HEIGHT>altitude&&(a.altitude??0)<roof).map(a=>({
      actor:a,body:vehicleContactSize(race,a),travel:(a.speed??a.pace??0)*HORIZON,
    }));
  let backPocket=false;
  for(const distance of poses){
    if(distance>end&&backPocket)break;
    const from=distance-rear-CLEARANCE,to=distance+front+advance+CLEARANCE;
    for(const x of lanes){
      if(blockers.some(p=>!p.speed&&!p.drift&&p.to>from&&p.from<to&&p.right>x-halfWidth&&p.left<x+halfWidth))continue;
      if(!deck.upper&&race.hazards?.some(h=>h.distance>=from&&h.distance<=to&&hazardReach(h)>0&&
        Math.abs(x-(h.x??0))<hazardReach(h)+halfWidth))continue;
      if(distance<=end)backPocket=true;
      if(blockers.some(p=>{
        const travel=(p.speed??0)*HORIZON, drift=(p.drift??0)*HORIZON;
        return p.to+Math.max(0,travel)>from&&p.from+Math.min(0,travel)<to&&
          p.right+Math.max(0,drift)>x-halfWidth&&p.left+Math.min(0,drift)<x+halfWidth;
      }))continue;
      if(vehicles.some(({actor:a,body,travel})=>
        a.distance-body.rear+Math.min(0,travel)<distance+peer.front+advance+CLEARANCE&&
        a.distance+body.front+Math.max(0,travel)>distance-peer.rear-CLEARANCE&&
        Math.abs(a.x-x)<body.halfWidth+peer.halfWidth+CLEARANCE))continue;
      return {distance,placement:{x,altitude,drop}};
    }
  }
}
