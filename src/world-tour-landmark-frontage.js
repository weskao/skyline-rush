import { useTaipeiHeritageArcades } from './taipei-heritage-arcade.ts';
import { useTaipeiMarketApproach, useTaipeiTempleLowFrontages } from './taipei-market-stall.ts';
import { useTaipeiStreetTrees } from './taipei-street-trees.ts';
import { Box3 } from 'three';
import { trackFrame, trackPoint } from './track-paths.ts';
import { createSceneryKit, clearOfRoad, isSolidProp, propParts, sceneryPlan, tokyoPropsApart } from './world-tour-scenery.js';
import { RACE_TRACKS } from './race-tracks.ts';
import { solidParts } from './world-tour-solid-parts.js';
import { CAR_HEIGHT, TUNNEL_CEILING } from './game.js';
import { WORLD_THEMES } from './world-tour-themes.js';

// An authored plaza keeps the approach sightline to a hero landmark open: a
// roadside item drops out only if, seen from some road point of the approach,
// it sits nearer than the landmark and inside its angular width (ground plane).
// Everything else on both kerbs stays, so the street does not go empty.
export function blocksLandmark(id,l,item,endlessActive=false){
  if(!l.plaza||item.distance<l.at-l.plaza||item.distance>l.at+60)return false;
  // Taipei's porch keeps other human-scale market foreground intact.
  if(l.shelterOnly&&(item.kind!=='bus-stop'||isSolidProp(item)))return false;
  const at=(s,lateral)=>{const f=trackFrame(id,s,endlessActive);return [f.point.x+f.right[0]*lateral,f.point.z+f.right[2]*lateral];};
  const [lx,lz]=at(l.at,l.side*(l.offset||80)),[ix,iz]=at(item.distance,item.side*item.offset);
  const radius=(l.radius||30)*(l.scale||1);
  for(let s=l.at-l.plaza;s<item.distance;s+=30){
    const p=trackPoint(id,s,endlessActive),ax=lx-p.x,az=lz-p.z,bx=ix-p.x,bz=iz-p.z;
    const toLandmark=Math.hypot(ax,az),toItem=Math.hypot(bx,bz);
    if(toItem>=toLandmark)continue;
    const angle=Math.abs(Math.atan2(ax*bz-az*bx,ax*bx+az*bz));
    if(angle<Math.atan(radius/toLandmark)+Math.atan(14/toItem))return true;
  }
  return false;
}

// Keep a Taipei shelter alongside a sidewalk, and test actual world bounds:
// the generic metre thresholds can miss the ends of an angled shop frontage.
export function relocateTaipeiShelter(item, placed, blocks) {
  const kit=createSceneryKit();
  try {
    const worldBox=i=>new Box3().setFromObject(kit.place(kit.build('taipei',i.kind,i.size),
      'taipei',i.distance,i.side*i.offset));
    const neighbors=placed.filter(p=>Math.abs(p.distance-item.distance)<65).map(worldBox);
    for (const side of [item.side,-item.side]) for(const delta of [0,-6,6,-12,12,-18,18]){
      const candidate={...item,side,distance:item.distance+delta};
      if(blocks(candidate)||isSolidProp(candidate))continue;
      const bounds=worldBox(candidate);
      if(!neighbors.some(box=>box.intersectsBox(bounds)))return candidate;
    }
    return item;
  } finally { kit.dispose(); }
}

// Props that would block a landmark move instead of vanishing, so the approach
// keeps its original density: one plot farther out, the other kerb, or further
// out still. Only a prop with no clear slot stays put, shrunk to street scale.
// shortcut: clear slots are checked against unblocked neighbours and this
// chunk's moved props, not props moved in adjacent chunks.
// Only full-size shelters interrupt these Taipei approaches; the surrounding
// stalls and street furniture belong in the foreground.
const taipeiShelterFrontage=WORLD_THEMES.taipei.landmarks.filter(l=>l.shelterOnly);
export function planLandmarkFrontage(id,chunk,low,endless,blocks,blockedLandmark){
  const items=sceneryPlan(id,chunk,low,endless);
  if(!items.some(blocks))return items;
  const placed=[chunk-1,chunk,chunk+1].flatMap(c=>sceneryPlan(id,c,low,endless)).filter(i=>!blocks(i));
  const clear=c=>!blocks(c)&&placed.every(p=>(p.side!==c.side||Math.abs(p.distance-c.distance)>=9||
    Math.abs(p.offset-c.offset)>=14)&&(id!=='tokyo'||tokyoPropsApart(p,c)));
  return items.map(item=>{
    if(!blocks(item))return item;
    if(id==='taipei'&&taipeiShelterFrontage.some(l=>blockedLandmark(id,l,item))){
      const moved=relocateTaipeiShelter(item,placed,blocks);
      if(moved!==item){placed.push(moved);return moved;}
      // If that sidewalk has no room, keep the generic frontage fallback.
    }
    const across={...item,side:-item.side},out=o=>({...item,offset:item.offset+o});
    const moved=[out(24),across,out(40),{...across,distance:item.distance+13},out(60)].map(clearOfRoad).find(clear);
    if(moved)placed.push(moved);
    return moved||{...item,size:item.size*.45};
  });
}

/** Keep the exposed cliff, seawall and dunes clear of mismatched roadside props. */
export function useCoastalVerge(plan,solid){
  const verge=[];
  for(const item of plan){
    const inland=item.side===-1, inlandPier=inland&&item.kind==='pier';
    // Retain the offshore marker, but clear the four oversized near floats from the lighthouse sightline.
    const lighthouse=!inland&&item.kind==='buoy'&&item.offset<=30&&item.distance>=1420&&item.distance<1730;
    const headland=inlandPier&&item.distance>=2900&&item.distance<4700;
    const seawall=inland&&(inlandPier||item.kind==='buoy')&&item.distance>=4700&&item.distance<6650;
    const bay=(inlandPier||item.kind==='palm')&&item.distance>=6650&&item.distance<10520;
    // These inland decorative walls are on top of the sheltered dunes, not at the water.
    const duneWalls=inland&&item.kind==='sea-wall'&&(
      (item.slot===2&&item.offset===42&&item.distance>=8958.4&&item.distance<8958.5)
      || (item.slot===3&&item.offset===47&&item.distance>=8984&&item.distance<8984.1)
      || (item.slot===3&&item.offset===38&&item.distance>=9214.19&&item.distance<9214.20));
    // Only the inland blind-wall hut occludes the dune on the final approach.
    const finishDuneHut=inland&&item.kind==='beach-hut'&&item.slot===2&&item.offset===42
      &&item.distance>=9907.7&&item.distance<9907.8;
    // Keep the dune sightline beyond the finish clear of generic inland walls and huts.
    const afterFinish=inland&&(item.kind==='sea-wall'||item.kind==='beach-hut')&&item.distance>=10020&&item.distance<10120;
    // The exposed seawall crest is rocky terrain, not a beach-hut frontage.
    const slipwayHut=inland&&item.kind==='beach-hut'&&item.slot===0&&item.offset===41
      &&item.distance>=6381.4&&item.distance<6381.6;
    // These specific generic markers were placed on the high banks, not in the bay.
    const maroonedBuoy=item.kind==='buoy'&&(
      (!inland&&item.slot===3&&item.offset===24&&item.distance>=8978.6&&item.distance<8978.7)
      || (inland&&((item.slot===2&&item.offset===28&&item.distance>=9191.5&&item.distance<9191.6)
        || (item.slot===0&&item.offset===21&&item.distance>=9262.01&&item.distance<9262.02)
        || (item.slot===2&&item.offset===22&&item.distance>=9312.18&&item.distance<9312.19)
        || (item.slot===3&&item.offset===23&&item.distance>=9339.48&&item.distance<9339.49))));
    if((lighthouse||headland||seawall||bay||afterFinish||slipwayHut||maroonedBuoy||duneWalls||finishDuneHut)&&!solid(item))continue;
    // A seaward pier still belongs on the water; inland platforms use the same slot for low scrub.
    const onCape=inlandPier&&item.distance>=1165&&item.distance<1460;
    const onDune=inland&&item.kind==='beach-hut'&&item.distance>=8980&&item.distance<9180;
    // The first inland dune silhouette is scrub, not a tall generic hut.
    const earlyDuneHut=inland&&item.kind==='beach-hut'&&item.slot===3&&item.offset===32
      &&item.distance>=7178&&item.distance<7178.1;
    const rooted=(onCape||onDune||earlyDuneHut)&&!solid(item);
    verge.push(rooted?{...item,kind:'coastal-scrub'}:item);
  }
  return verge;
}

// The sunken road's stone walls stand 13.8 to 16.2 m out in whole 24 m pieces (world-tour-tunnels.js).
const TAIPEI_WALLS=RACE_TRACKS.taipei.sections.filter(s=>s.type==='tunnel'||s.type==='boost-tunnel')
  .map(s=>({...s,exit:s.to,to:s.from+24*Math.ceil((s.to-s.from-12)/24)}));
const cutTaipeiWall=({kind,side,offset,size,distance})=>TAIPEI_WALLS.find(({from,to})=>distance>from-20&&distance<to+20&&
  propParts(kind).some(b=>offset+Math.min(side*b.min.x,side*b.max.x)*size<16.2&&
    distance-b.max.z*size<to&&distance-b.min.z*size>from));

/** Under a tunnel's flight ceiling a car's 1.8 m contact box stays below this crown, so no player can meet it (20 m: one step). */
export function sealedInTaipeiWall(id,item){
  const wall=id==='taipei'&&cutTaipeiWall(item);
  return !!wall&&wall.type==='tunnel'&&solidParts(id,item).every(p=>p.bottom>=(wall.ceiling??TUNNEL_CEILING)-CAR_HEIGHT+1.8&&
    p.from>wall.from+20&&p.to<wall.exit-20);
}

export function useTaipeiFrontages(plan,solid,fullDetail){
  // A street tree or shelter behind the wall is hidden by it; one that reaches the stone grew through it.
  // One a car can still hit stays drawn where it is solid: no invisible walls.
  const trimmed=useTaipeiTempleLowFrontages(plan,solid)
    .filter(item=>solid(item)?!sealedInTaipeiWall('taipei',item):!cutTaipeiWall(item));
  if(!fullDetail)return trimmed;
  return useTaipeiStreetTrees(useTaipeiHeritageArcades(useTaipeiMarketApproach(trimmed,solid),solid),solid,cutTaipeiWall);
}
