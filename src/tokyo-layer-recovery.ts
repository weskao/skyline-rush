import { hazardReach, type RaceHazard } from './hazard-race.ts';
import { LAND_HEIGHT, LAND_TIME, CAR_HALF_WIDTH, type TokyoRailResetAnchor, type RoadRecovery } from './road-falls.ts';
import { tokyoRecoveryRoofAt } from './neon-roof.ts';
import { TOKYO_RAIL_LINE, TOKYO_SERVICE_SPEED, TOKYO_TRAIN, TOKYO_TRAIN_HALF,TOKYO_TRAIN_HALF_WIDTH, tokyoRailLateral } from './tokyo-layout.ts';
import type { TokyoRailBridge } from './tokyo-rail-bridge.ts';
import type { TokyoTrainState } from './tokyo-train-motion.ts';

type Block = { from: number; to: number; left: number; right: number; bottom: number; top: number;
  kind?: string; speed?: number; drift?: number; line?: TokyoRailBridge };
type Rig = Parameters<typeof tokyoRecoveryRoofAt>[0];
export type TokyoRecoveryTimetable = {
  trainAt(time:number):TokyoTrainState|null;
  lineAt(bridge:TokyoRailBridge,time:number):number;
};
type OtherCar = { x:number; distance:number; altitude?:number; speed?:number; pace?:number;
  body?:{ halfWidth?:number; front?:number; rear?:number } };
type Race = Rig & { elapsed: number; traffic?:readonly OtherCar[]; rivals?:readonly OtherCar[]; tokyoRecoveryTimetable?: TokyoRecoveryTimetable; props?: readonly Block[];
  hazards?: readonly RaceHazard[]; player: { body?: { halfWidth?: number; front?: number; rear?: number } } };
type Pose = { distance: number; x: number; altitude: number; tokyoShortcut?: string };
const BODY_HEIGHT = 1.8, WHEEL_MARGIN = 1.35, ROAD_EDGE = 10.2;
const RELEASE_BUFFER = .25, SWEEP = LAND_TIME + RELEASE_BUFFER;
const STEPS = 8, STEP = SWEEP / STEPS, PAD = TOKYO_SERVICE_SPEED * STEP;

export function tokyoRailResetAnchor(race: Rig, car: Pose): TokyoRailResetAnchor | undefined {
  if(car.tokyoShortcut)return;
  const roof = tokyoRecoveryRoofAt(race, car.distance, car.x);
  if (!roof) return;
  return { distance:car.distance, x:car.x, upper:car.altitude>=roof.height-.0001 };
}

function movingBlocks(race: Race, min: number, max: number, floor: number, top: number) {
  const clock=race.tokyoRecoveryTimetable, fixed: Block[] = [], crossing: Block[] = [];
  for (const part of race.props ?? []) {
    const crossingRow = clock && part.kind === 'line-train' ? part.line : undefined;
    if (clock && part.kind === 'train' && part.bottom === TOKYO_TRAIN.height) continue;
    if (part.top<=floor || part.bottom>=top) continue;
    if (part.to + Math.abs(part.speed??0)*SWEEP<min || part.from-Math.abs(part.speed??0)*SWEEP>max) continue;
    if (crossingRow) {
      let left=Infinity,right=-Infinity;
      for (let j=0;j<=STEPS;j++) {
        const center=clock!.lineAt(crossingRow,race.elapsed+j*STEP);
        if(!Number.isFinite(center))continue;
        left=Math.min(left,center-crossingRow.half-PAD);
        right=Math.max(right,center+crossingRow.half+PAD);
      }
      left=Math.max(crossingRow.lo,left);right=Math.min(crossingRow.hi,right);
      if(right>left)crossing.push({...part,left,right});
    } else {
      const travel=(part.speed??0)*SWEEP, drift=(part.drift??0)*SWEEP;
      fixed.push({...part,from:part.from+Math.min(0,travel),to:part.to+Math.max(0,travel),
        left:part.left+Math.min(0,drift),right:part.right+Math.max(0,drift)});
    }
  }
  let trainFrom=Infinity,trainTo=-Infinity;
  if(clock && floor<TOKYO_TRAIN.height+3.56 && top>TOKYO_TRAIN.height){
    for(let j=0;j<=STEPS;j++){
      const state=clock.trainAt(race.elapsed+j*STEP);
      if(!state)continue;
      trainFrom=Math.min(trainFrom,Math.min(state.head,state.tail)-PAD);
      trainTo=Math.max(trainTo,Math.max(state.head,state.tail)+PAD);
    }
    trainFrom=Math.max(TOKYO_RAIL_LINE.from,trainFrom);
    trainTo=Math.min(TOKYO_RAIL_LINE.to,trainTo);
  }
  return {fixed,crossing,trainFrom,trainTo};
}

/** Find a covered-transfer seat on the same actual structure. Undefined means wait for the train, not change layers. */
export function chooseTokyoRailSeat(race: Race, recovery: RoadRecovery) {
  const anchor=recovery.seat.tokyoRail!;
  const roof=tokyoRecoveryRoofAt(race,anchor.distance,anchor.x);
  if(!roof)return;
  const altitude=anchor.upper?roof.height:0;
  const lowestUnder=roof.under!==undefined?roof.under+1.2:Math.min(4,roof.height-(roof.band?.depth??1.4));
  const drop=anchor.upper?LAND_HEIGHT:Math.min(LAND_HEIGHT,Math.max(0,lowestUnder-BODY_HEIGHT-.1));
  const {halfWidth=CAR_HALF_WIDTH,front=2.2,rear=2.2}=race.player.body??{};
  const min=(roof.band?.from??roof.from)+WHEEL_MARGIN+.05;
  const last=(roof.band?.to??roof.to)-WHEEL_MARGIN-.05;
  // A sprung car can be at the first edge; use the first wheel-supported seat rather than outside the deck.
  const max=Math.max(min,Math.min(last,anchor.distance));
  const desired=Math.max(min,Math.min(max,recovery.seat.distance));
  const release=Math.max(0,recovery.speed)*RELEASE_BUFFER;
  const bounds=movingBlocks(race,min-rear,last+front+release,altitude,altitude+drop+BODY_HEIGHT);
  const vehicles=[...(race.traffic??[]),...(race.rivals??[])].filter(other=>
    (other.altitude??0)+BODY_HEIGHT>altitude&&(other.altitude??0)<altitude+drop+BODY_HEIGHT);
  const sameDeckAhead=Math.max(max,Math.min(last,max+6));
  const lo=-ROAD_EDGE+halfWidth+.1,hi=ROAD_EDGE-halfWidth-.1;
  const stations=new Set([desired,max,min]);
  for(let delta=2;delta<=max-min+2;delta+=2){
    if(desired-delta>=min)stations.add(desired-delta);
    if(desired+delta<=max)stations.add(desired+delta);
  }
  const overlaps=(p:Block,x:number,from:number,to:number)=>p.to>from&&p.from<to&&p.right>x-halfWidth&&p.left<x+halfWidth;
  // Only use a small forward pocket if no station behind was physically usable. Train/traffic alone
  // calls for waiting rather than repeatedly granting a small advance.
  let rearPocket=false;
  const tries=[...stations];
  for(let d=max+1;d<sameDeckAhead;d+=1)tries.push(d);
  if(sameDeckAhead>max)tries.push(sameDeckAhead);
  for(const distance of tries){
    if(distance>max && rearPocket)break;
    const from=distance-rear-.12,to=distance+front+release+.12;
    const lanes=new Set([Math.max(lo,Math.min(hi,anchor.x)),2.5,0,-2.5,5,-5,7.5,-7.5,lo,hi]);
    if(roof.band){
      const centre=roof.band.centre(distance), inset=roof.band.halfWidth-CAR_HALF_WIDTH-halfWidth-.35;
      for(const x of [centre,centre-inset,centre+inset])lanes.add(Math.max(lo,Math.min(hi,x)));
    }
    for(const x of lanes){
      if(x<lo||x>hi)continue;
      const contactEnds=[distance-WHEEL_MARGIN,distance+WHEEL_MARGIN];
      if(contactEnds.some(s=>tokyoRecoveryRoofAt(race,s,x)!==roof))continue;
      if(anchor.upper&&roof.band&&contactEnds.some(s=>(s<roof.from||s>=roof.to)&&
        Math.abs(x-roof.band!.centre(s))+halfWidth+.1>roof.band!.halfWidth-CAR_HALF_WIDTH))continue;
      if(bounds.fixed.some(p=>!p.speed&&!p.drift&&overlaps(p,x,from,to)))continue;
      if(!anchor.upper&&race.hazards?.some(h=>Math.abs(h.distance-distance)<Math.max(rear,front)+release&&
        hazardReach(h)>0&&Math.abs((h.x??0)-x)<hazardReach(h)+halfWidth))continue;
      if(distance<=max)rearPocket=true;
      if(bounds.fixed.some(p=>(p.speed||p.drift)&&overlaps(p,x,from,to))||
        bounds.crossing.some(p=>overlaps(p,x,from,to)))continue;
      if(vehicles.some(v=>v.distance-(v.body?.rear??2.2)<to&&
        v.distance+(v.body?.front??2.2)+(v.speed??v.pace??0)*SWEEP>from&&
        Math.abs(v.x-x)<(v.body?.halfWidth??CAR_HALF_WIDTH)+halfWidth+.25))continue;
      const entering=Math.max(bounds.trainFrom,from),leaving=Math.min(bounds.trainTo,to);
      if(entering<leaving){
        // The collider uses a rectangle for each HALF car: its whole curved lateral
        // extent counts even when only the last centimetres of that half overlap.
        const a=tokyoRailLateral(entering-TOKYO_TRAIN_HALF),b=tokyoRailLateral(leaving+TOKYO_TRAIN_HALF);
        const inner=tokyoRailLateral(Math.max(TOKYO_RAIL_LINE.from,Math.min(TOKYO_RAIL_LINE.to,(entering+leaving)/2)));
        const left=Math.min(a,b,inner)-TOKYO_TRAIN_HALF_WIDTH;
        const right=Math.max(a,b,inner)+TOKYO_TRAIN_HALF_WIDTH;
        if(x+halfWidth+.1>left&&x-halfWidth-.1<right)continue;
      }
      return {distance,placement:{x,altitude,drop}};
    }
  }
}
