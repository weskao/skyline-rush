import { extendGridStrip, GRID_APPROACH_METRES } from './grid-road-approach.ts';
import { appendWindwardCoastalParapet } from './coastal-windward-parapet.ts';
import { warmCoastalRetainingFace } from './coastal-retaining-look.ts';
import { packTourTerrainBanks } from './tour-terrain-bank-pack.ts';
import { buildPooledCoastalSeaWall } from './coastal-seawall.ts';
import { prepareCoastalTerrainBank, stylePackedCoastalTerrain } from './coastal-cliff-relief.ts';
import { atlasCorridor, boulevardPalm, boulevardTree } from './world-tour-boulevard.js';
import { isTaipeiMarketSlot, taipeiMarketStall } from './taipei-market-stall.ts';
import { buildTaipeiBusShelter, createTaipeiStaticPropKit } from './taipei-traffic-light.ts';
import { buildTaipeiScooter } from './taipei-scooter.ts';
import { createWorldTourPropMaterials } from './world-tour-prop-materials.js';
import * as THREE from 'three';
import { RACE_TRACKS, ROAD_LIMIT } from './game.js';
import { settleTokyoProps } from './tokyo-settle-props.js';
import { trackFrame } from './track-paths.ts';
import { detailModels } from './world-tour-details.js';
import { terrainHeight } from './world-tour-terrain-profile.js';
import { setAlpineSlopeMask, styleAlpineGraniteBatch } from './alpine-granite-relief.ts';
import { styleAlpineTerrain } from './alpine-granite-terrain.ts';
import { fitCoastalFoundations } from './coastal-foundations.ts';
import { COASTAL_OUTER_BANK, anchorCoastalWaterDetail } from './coastal-waterline.ts';
import { alpineHutRoof } from './alpine-hut-roof.ts';
import { buildAlpinePine } from './alpine-pine.ts';
import { buildAlpineRockCut } from './alpine-rock-cut.ts';
import { ALPINE_SIGNAL_BASE, ALPINE_SIGNAL_MAST, alpineChuteScenery, alpineRackScenery, fitAlpineHillside } from './alpine-hillside-structures.ts';
import { createCosmicDockingRail } from './cosmic-docking-rail.ts';
import { styleCosmicHabitat } from './cosmic-habitat-material.ts';
import { styleCosmicSolar } from './cosmic-solar-material.ts';
export { terrainHeight, TERRAIN_VISTAS, ROAD_CHARACTER } from './world-tour-terrain-profile.js';
import { isTokyoLandmarkDistrict, isTokyoStationDistrict } from './tokyo-layout.ts';
import { createTokyoStreets } from './tokyo-streets.ts';
import { coastalVergeProps } from './coastal-verge-props.js';
export { DETAIL_KINDS, detailSetPlan } from './world-tour-details.js';
export { blocksTokyoBranch, tokyoPropsApart, tokyoPropSlabs, tokyoRunOnShifts, tokyoSpanSlabs } from './tokyo-prop-slabs.js';
// Absolute distance anchors: reusing a chunk never restarts an animation or
// causes the same roadside block to jump back to the camera.
export const SCENERY_CHUNK_METRES = 120;
const RANDOM_SCENERY_KINDS = Object.freeze({
  taipei: ['arcade','shop','scooter','traffic-light','banyan','bus-stop'],
  tokyo: ['night-shop','vending','rail-viaduct','tokyo-lamp','sign-stack','train'],
  alpine: ['pine','rock-cut','rail-track','signal','maintenance-hut','stone-wall'],
  coastal: ['palm','beach-hut','sea-wall','pier','dune-grass','buoy'],
  cosmic: ['satellite','asteroid','habitat','antenna','debris','solar-panel'],
});
export const SCENERY_KINDS = Object.freeze({ ...RANDOM_SCENERY_KINDS, taipei: [...RANDOM_SCENERY_KINDS.taipei,'boulevard-palm','market-stall','heritage-arcade'] });
const hash = (a, b = 0, c = 0) => {
  let n = (Math.imul(a + 1, 73856093) ^ Math.imul(b + 11, 19349663) ^ Math.imul(c + 7, 83492791)) >>> 0;
  n = Math.imul(n ^ (n >>> 16), 2246822507) >>> 0;
  return ((n ^ (n >>> 13)) >>> 0) / 4294967296;
};
export function sceneryPlan(trackId, chunk, low = false, endless = false) {
  const items = rawSceneryPlan(trackId, chunk, low, endless);
  return trackId === 'tokyo' ? settleTokyoProps(items, chunk, endless, rawSceneryPlan, isSolidProp) : items;
}
function rawSceneryPlan(trackId, chunk, low, endless) {
  if (!SCENERY_KINDS[trackId]) throw Error('Unknown World Tour scenery: ' + trackId);
  const kinds = RANDOM_SCENERY_KINDS[trackId], length = RACE_TRACKS[trackId].length;
  const [from,to,kerb,species] = atlasCorridor(trackId);
  const items = [];
  for (const side of [-1, 1]) for (let i = 0; i < (low ? 2 : 4); i++) {
    const seed = chunk * 17 + i + (side === 1 ? 6 : 0);
    const distance = chunk * SCENERY_CHUNK_METRES + 13 + i * 27 + hash(seed, 14) * 13;
    if (distance < 0 || (!endless && distance > length)) continue;
    const type = kinds[Math.floor(hash(seed, trackId.length) * kinds.length)];
    // Keep human-scale furniture behind the sidewalks; larger facades sit farther away.
    const furniture=new Set(['scooter','traffic-light','bus-stop','banyan',
      'vending','tokyo-lamp','sign-stack','signal','dune-grass','buoy']);
    const compact = furniture.has(type);
    const offsetBase=trackId==='taipei'||trackId==='tokyo'
      ?(compact?16:24)
      :trackId==='alpine'?(compact?17:28)
      :trackId==='coastal'?(compact?20:32):34;
    const offsetSpan=trackId==='cosmic'?43:compact?9:16;
    const landmarkTrain = trackId === 'tokyo' && type === 'train' && isTokyoLandmarkDistrict(distance);
    const stationSetback = trackId === 'tokyo' && isTokyoStationDistrict(distance) &&
      ['rail-viaduct', 'sign-stack', 'vending'].includes(type) ? 20 : 0;
    const clearance = landmarkTrain ? 17 : inTokyoTunnel(trackId, type, distance) ? TOKYO_TUNNEL_SHELL : ROAD_CLEARANCE;
    const original = clearOfRoad({ distance, side, kind:type, slot:i,
      offset:offsetBase + Math.round(hash(seed,91)*offsetSpan) + stationSetback,
      size: .82 + hash(seed,44)*.46 }, clearance);
    const snowbreak = trackId==='alpine' && alpineChuteScenery(original,chunk,SCENERY_CHUNK_METRES,isSolidProp);
    if(snowbreak){items.push(clearOfRoad(snowbreak,PROP_REACH+1));continue;}
    const palm = boulevardTree(original,trackId,chunk,isSolidProp), market = isTaipeiMarketSlot(trackId,original,isSolidProp);
    if(palm||market){items.push(clearOfRoad(palm??{...original,kind:'market-stall'},PROP_REACH+2));continue;}
    const blend = Math.min(1, (distance - from) / 90, (to - distance) / 90);
    const refined = side === kerb && i < 2 && hash(seed,62) < blend && !isSolidProp(original);
    const kind = refined ? species[Math.floor(hash(seed,74)*species.length)] : type;
    const rackProp = trackId==='alpine' && alpineRackScenery(original,kind,isSolidProp);
    if(rackProp){items.push(clearOfRoad(rackProp,PROP_REACH+1));continue;}
    // Replace alternate docking solar stations with recessed utility ports.
    // Keep the same cheap static box/material batches and leave the other side open.
    if(trackId==='cosmic' && refined && kind==='solar-panel' && i===0 && chunk%2===1){
      items.push(clearOfRoad({...original,kind:'service-socket',offset:32},PROP_REACH+1));
      continue;
    }
    items.push(refined ? clearOfRoad({...original,kind,offset:kind==='sea-wall'?17.5:original.offset}, PROP_REACH+1) : original);
  }
  return items;
}
// Part boxes of each prop model at size 1, measured once from the real geometry
// (static models, so the cache never goes stale). They drive road clearance and collision.
const partCache = new Map();
let measureKit = null;
export function propParts(kind) {
  if (!partCache.has(kind)) {
    measureKit ??= createSceneryKit();
    const group = measureKit.build('', kind, 1);
    group.updateMatrixWorld(true);
    partCache.set(kind, group.children.map(mesh => new THREE.Box3().setFromObject(mesh)));
  }
  return partCache.get(kind);
}
// A prop part within this lateral reach of the centre line is solid in the race.
export const PROP_REACH = ROAD_LIMIT + .85;
export const isSolidProp = item => propParts(item.kind).some(b =>
  item.side * item.offset + b.max.x * item.size > -PROP_REACH && item.side * item.offset + b.min.x * item.size < PROP_REACH);
// Tokyo's plain tunnel wall stands 14.8 m out and is 1.8 m thick (world-tour-tunnels.js). A rail line there came out of
// the wall (owner, 2026-12-09), so it stands behind the wall's outer face instead (tunnel-interior.md).
export const TOKYO_TUNNEL_SHELL = 15.7;
/** Whether a Tokyo road distance lies in a tunnel bore, plain or Hyperdrive (the same wall shell), portals included. */
export const inTokyoBore = distance => RACE_TRACKS.tokyo.sections.some(s =>
  (s.type === 'tunnel' || s.type === 'boost-tunnel') && distance > s.from - 8 && distance < s.to + 8);
const inTokyoTunnel = (trackId, kind, distance) => trackId === 'tokyo' && (kind === 'train' || kind === 'rail-viaduct') && inTokyoBore(distance);
// Wide props (a 38 m Tokyo train) may reach into the road as obstacles, but never
// nearer the centre line than this, so at least two lanes always stay open.
export const ROAD_CLEARANCE = 4.5;
export function clearOfRoad(item, clearance=ROAD_CLEARANCE) {
  const parts = propParts(item.kind);
  const reach = item.side === 1 ? -Math.min(...parts.map(b => b.min.x)) : Math.max(...parts.map(b => b.max.x));
  return { ...item, offset: Math.max(item.offset, clearance + reach * item.size) };
}
const GEO = {
  box:new THREE.BoxGeometry(1,1,1),
  rod:new THREE.CylinderGeometry(1,1,1,8),
  rock:new THREE.IcosahedronGeometry(1,1),
  alpineRock:new THREE.IcosahedronGeometry(1),
  orb:new THREE.SphereGeometry(1,10,8), alpineOrb:new THREE.SphereGeometry(1,10,4), // same poles/equator
  roof:new THREE.ConeGeometry(1,1,5),
  alpineGable:alpineHutRoof,
  torus:new THREE.TorusGeometry(1,.13,5,24),
};
export function createSceneryKit() {
  const {materials,material,coastalBreeze,dispose}=createWorldTourPropMaterials();
  const tempMatrix = new THREE.Matrix4();
  const add=(g,geo,color,x,y,z,w,h,d,glow=false)=>{
    const mesh=new THREE.Mesh(GEO[geo],material(color,glow));
    mesh.position.set(x,y,z);mesh.scale.set(w,h,d);g.add(mesh);return mesh;
  };
  const B=(g,c,x,y,z,w,h,d)=>add(g,'box',c,x,y,z,w,h,d);
  /** @type {THREE.Group | undefined} */
  let coastalSeaWall;
  const R=(g,c,x,y,z,r,h)=>add(g,'rod',c,x,y,z,r,h,r);
  const S=(g,c,x,y,z,r,geo='orb')=>add(g,geo,c,x,y,z,r,r,r);
  const P=(g,c,x,y,z,r,h)=>add(g,'roof',c,x,y,z,r,h,r);
  const STONE='#66695f', CREAM='#c6c0ad', DARK='#303a41', WOOD='#806a52', LIGHT='#b8b0a1';
  const roof=(g,c,w,h,z=0)=>{B(g,c,0,h,z,w,1.6,w*.56);P(g,c,0,h+2,z,w*.58,4);};
  const foliage=(g,x=0,z=0,r=4)=>{
    R(g,'#635944',x,3,z,.62,6);
    for(const a of [-1,0,1])S(g,a? '#507055':'#416650',x+a*r*.52,7+(a%2)*1.2,z,r*.77);
  };
  const lamp=(g,night=false)=>{
    R(g,'#434c4f',0,6,0,.36,12);B(g,'#5a6365',1.2,12,0,2.4,.35,.35);
    B(g,night?'#a9a39a':'#d9cfb2',2.5,11.7,0,2,.25,1.05);
    B(g,'#4e5554',0,.45,0,1.1,.9,1.2);
  };
  const wheels=(g,z)=>{for(const x of [-1.1,1.1]){S(g,'#20282e',x,1,z,.75);S(g,'#a8a9a5',x,1,z,.31);}};
  const props={
    ...detailModels({B,R,G:(g,c,x,y,z,w,h,d)=>add(g,'box',c,x,y,z,w,h,d,true),vertexMaterial:()=>material('#fff',false,true)}),
    arcade(g){ // Taiwanese arcade façade with roofline, recessed arcade, shop awnings and signs
      B(g,'#b69c80',0,13,3,17,26,13);B(g,'#8c675e',0,25.8,3,19,2,15);
      for(const x of [-6,0,6]){
        B(g,'#efe4cd',x,5,11.2,1.4,10,1.2);B(g,'#354845',x,5,11.7,3.6,8,.4);
        B(g,'#c1ab8b',x,15,10.1,4,1,.5);
        for(const y of [16,21])B(g,'#557477',x,y,9.9,3,2.3,.4);
      }
      B(g,'#a45d47',0,10.5,12.5,16,1.3,4);B(g,'#d7c3a0',0,11.1,15,12,.4,1);
      B(g,'#586b59',9,9,12,1.1,5,3);
    },
    shop(g){B(g,'#b2a090',0,11,2,15,22,12);B(g,'#6d625c',0,1,9,15,2,3);
      for(let y=7;y<=19;y+=6)for(let x=-4;x<=4;x+=4)B(g,'#6d8c91',x,y,8.2,2.6,3,.28);
      B(g,'#ad6d50',0,5,9.2,12,1.1,3);B(g,'#d0be93',0,24,2,17,2,14);
      B(g,'#6e967c',8,9,10,1.3,6,4);
    },
    scooter(g,grounded=false){if(grounded){buildTaipeiScooter(g,B,R);return;}wheels(g,0);B(g,'#647f87',0,1.9,-.3,3.3,1.5,1.6);
      B(g,'#9c4d43',.55,3.1,0,1.3,1.8,1.4);B(g,'#242e32',-1.1,3.4,0,1.9,.7,1.4);
      B(g,'#dbccad',1.4,4.4,0,.85,.35,2.5);
    },
    'traffic-light'(g){lamp(g);B(g,'#2c3130',2.6,11,0,1.3,3.2,1);
      for(const [i,c] of ['#a64f49','#8a7c44','#4f8b65'].entries())S(g,c,2.6,12.1-i*1.05,.6,.34);
    },
    banyan(g){foliage(g,0,0,4);foliage(g,2,1,3.5);},
    'bus-stop'(g,civic=false){ buildTaipeiBusShelter(g,B,R,civic); },
    'night-shop'(g){B(g,'#38405d',0,16,1,16,32,16);
      for(let y=5;y<=28;y+=6)for(let x=-5;x<=5;x+=5)B(g,'#687a86',x,y,9.3,3.4,2.6,.35);
      B(g,'#445d77',0,3.3,10.1,11,5,.5);
      for(const side of [-1,1]){
        B(g,'#445d77',side*8.05,3.3,1,.16,4.6,12);
        B(g,'#a36988',side*8.16,6.8,1,.55,.55,13);
      }
      B(g,'#a36988',0,6.8,10.8,14,.65,2);
      B(g,'#6a7a9b',8.1,16,11,1,12,1);
    },
    vending(g){B(g,'#e2e0d3',0,1,0,1.3,2,.85);B(g,'#a45f59',0,1.83,.43,1.32,.22,.09);
      for(let y=0;y<3;y++)for(let x=-1;x<=1;x++)B(g,'#7d9aa0',x*.3,.86+y*.23,.44,.19,.18,.05);
      B(g,'#363f46',.45,.92,.45,.12,.35,.08);
      B(g,'#363f46',-.09,.35,.44,.72,.15,.06);
    },
    'rail-viaduct'(g){for(const x of [-9,0,9])R(g,'#747a81',x,8,0,.9,16);
      B(g,'#626c78',0,16,0,26,2,7);B(g,'#c7b7ad',0,20,0,24,5,4);
      for(let x=-9;x<=9;x+=3)B(g,'#657e90',x,21,2.15,2,2,.2);
    },
    'tokyo-lamp'(g){lamp(g,true);B(g,'#8e7880',0,7.8,1,1.1,2,.3);},
    'sign-stack'(g){R(g,'#525a69',0,10,0,.6,20);
      for(const [i,c] of ['#63749d','#a16a92','#6f9593'].entries()){
        B(g,c,(i%2?2:-2),16-i*5,0,8,3,1);
        for(let j=0;j<3;j++)B(g,'#c1b9a8',-3.5+j*2+(i%2?2:-2),16-i*5,.6,1.2,.35,.2);
      }
    },
    train(g){B(g,'#b2bcc1',0,6,0,38,12,7);B(g,'#737f94',0,10,3.65,37,2,.4);
      for(let x=-15;x<=15;x+=6)B(g,'#465977',x,7,3.7,4,3,.2);
      B(g,'#af6154',0,2,3.6,38,.7,.3);
    },
    pine:buildAlpinePine(R,P),
    'rock-cut':buildAlpineRockCut(add,S,B),
    'rail-track'(g){for(const x of [-3,3])B(g,'#767a76',x,.6,0,.28,.3,38);
      for(let z=-16;z<=16;z+=4)B(g,'#62574b',0,.3,z,8,.5,1.5);
      R(g,'#666967',-7,3,-11,.4,6);S(g,'#b5a17e',-7,6,-11,.8,'alpineOrb');
    },
    signal(g){R(g,'#4d5150',0,5,0,.45,10).name=ALPINE_SIGNAL_MAST;B(g,'#393f3c',0,10,0,2,4,1.5);
      S(g,'#ad554b',0,10.9,1,.6,'alpineOrb');S(g,'#6e996d',0,9,1,.6,'alpineOrb');
      B(g,'#85857b',0,.6,0,2.2,1.2,2).name=ALPINE_SIGNAL_BASE;
    },
    'maintenance-hut'(g,pierFooting=false){B(g,'#8b8374',0,4,0,13,8,10);
      if(pierFooting){
        B(g,'#4f605a',0,9,0,15,1.6,8.4);
        add(g,'alpineGable','#4f605a',0,9.8,0,15.7,3.2,12.3).name='Alpine maintenance gable';
      }else roof(g,'#4f605a',15,9);
      const slate='#515955';
      B(g,slate,0,3,5.3,3.4,5,.5);B(g,'#7a8c83',-3.8,5,5.3,2,2,.5);
      R(g,'#7e7869',7,5,0,.35,10);
      if(pierFooting)for(const x of [-4.65,4.65])for(const z of [-3.45,3.45]){
        B(g,slate,x,-.35,z,3.25,.7,2.8).name='Alpine hillside pier';
      }
    },
    snowbreak(g){
      const timber='#62574b';
      for(const z of [-8,0,8]){
        B(g,timber,0,.95,z,.23,4.5,.27);
        const brace=B(g,timber,.18,.65,z,.18,2.9,.22);
        brace.rotation.z=-.63;
      }
      for(let y=.72;y<3;y+=.47)B(g,timber,0,y,0,.17,.23,16.5);
    },
    'stone-wall'(g){B(g,'#6e746e',0,5,0,18,10,4);for(let y=1;y<=9;y+=2)for(let x=-7;x<=7;x+=4)
      B(g,'#969b8e',x+(y%3),y,2.2,3.4,.28,.3);
    },
    'boulevard-palm':g=>g.add(boulevardPalm(material('#ffffff',false,true))), 'market-stall':g=>g.add(taipeiMarketStall(material('#fff4e8',false,true))),
    palm(g){R(g,'#81705a',0,6,0,.7,12);for(let i=0;i<5;i++){
      const angle=i*2*Math.PI/5;
      const leaf= B(g,'#507b63',Math.cos(angle)*3,12,Math.sin(angle)*3,7,.35,1.9);
      leaf.rotation.y=-angle;
    }},
    'beach-hut'(g){B(g,'#ac9471',0,4,0,14,8,13);B(g,'#c8b49a',0,9,0,17,1.3,15);
      for(const x of [-4,4])B(g,'#5e827e',x,4,7,3.5,4,.25);
      for(let i=-2;i<=2;i++)B(g,i%2?'#a15f55':'#ead5ac',i*3,8.5,8.5,3,.4,4);
    },
    'sea-wall'(g){
      if(!coastalSeaWall){coastalSeaWall=new THREE.Group();buildPooledCoastalSeaWall(coastalSeaWall,B);}
      for(const part of coastalSeaWall.children)g.add(part.clone());
    },
    ...coastalVergeProps(B,R,S,()=>material('#fff',false,true)),
    satellite(g){B(g,'#7a849f',0,5,0,5,6,5);for(const x of [-9,9]){
      B(g,'#45577e',x,5,0,10,.35,6);
      for(const z of [-1.4,1.4])B(g,'#7088a3',x,5.22,z,9,.15,.25);
    }R(g,'#858c9b',0,11,0,.25,7);S(g,'#acb7c9',0,15,0,1.3);
    },
    asteroid(g){for(const [x,y,z,r] of [[0,4,0,5],[-5,3,-2,2.5],[3.3,6,4,2.1]]){
      const m=add(g,'rock','#555a72',x,y,z,r,r*.9,r*1.2);
      m.rotation.set(.2,.5,.1);
    }},
    habitat(g){B(g,'#475575',0,9,0,23,18,16);B(g,'#7786a1',0,19,0,24,2,17);
      for(let i=-8;i<=8;i+=4)B(g,'#7d9db1',i,10,8.2,2.8,6,.28);
      R(g,'#65799a',-8,24,0,.6,10);S(g,'#9296b6',-8,30,0,2);
    },
    antenna(g){R(g,'#74849f',0,9,0,.6,18);
      for(let y=5;y<18;y+=4){B(g,'#64708c',0,y,0,8,.35,.3);B(g,'#64708c',0,y,0,.3,.35,8);}
      S(g,'#8288a1',0,20,0,1.4);
    },
    debris(g){for(let i=0;i<4;i++){const m=B(g,'#565f7c',i*4-6,3+i*1.4,(i%2)*5,4+i%3,1.2,5);
      m.rotation.z=i*.2;}S(g,'#8993b3',0,8,0,2);
    },
    'service-socket'(g){
      const alloy='#50668a', contacts='#99a7b4';
      B(g,alloy,2.4,3.8,0,3.2,7.6,11);
      for(const z of [-4.8,4.8])B(g,alloy,-.35,3.8,z,6,7.6,1.55);
      for(const y of [.43,7.13])B(g,alloy,-.35,y,0,6,.86,8.15);
      for(const z of [-2.4,0,2.4])B(g,contacts,.58,4.15,z,.43,.38,1.35);
    },
    'solar-panel'(g){R(g,'#64728a',0,6,0,.4,12);
      for(const x of [-6,6])B(g,'#50668a',x,12,0,11,.5,8);
      B(g,'#99a7b4',0,10,0,4,4,4);
    },
  };
  const basis=new THREE.Matrix4(),right=new THREE.Vector3(),up=new THREE.Vector3(),forward=new THREE.Vector3();
  function place(group, trackId, distance, lateral, rise = 0, finiteDetails = true) {
    const f=trackFrame(trackId,distance,true),p=f.point;
    if(finiteDetails&&trackId==='coastal'&&anchorCoastalWaterDetail(group,p,f.right,lateral))return group;
    right.fromArray(f.right);up.fromArray(f.up);forward.fromArray(f.forward).negate();
    basis.makeBasis(right,up,forward);
    group.position.set(p.x+f.right[0]*lateral+f.up[0]*rise,
      p.y+f.right[1]*lateral+f.up[1]*rise,
      p.z+f.right[2]*lateral+f.up[2]*rise);
    group.quaternion.setFromRotationMatrix(basis);
    // The heritage model faces +X. East and west frontages both face the road.
    if(trackId==='taipei'&&group.name==='heritage-arcade'&&lateral>0)group.rotateY(Math.PI);
    // Market reference 04 keeps the upper shop windows facing the street. Turn only these
    // two known deep plots; the shared shop projects 12 m forward in its native frame.
    const streetFace=Math.round(distance);
    if(finiteDetails&&trackId==='taipei'&&group.userData.authoredMarketShop&&lateral<0&&
      (streetFace===5594||streetFace===6073)&&-lateral-12*group.scale.x>=18.66)group.rotateY(Math.PI/2);
    if(trackId==='alpine')fitAlpineHillside(group,distance,lateral,rise,finiteDetails);
    else if(trackId==='coastal')fitCoastalFoundations(group,distance,lateral,rise);
    return group;
  }
  const taipeiProps=createTaipeiStaticPropKit(()=>material('#ffffff',false,true));
  function build(trackId,kind,size=1,detailedStaticProp=false) {
    const g=new THREE.Group();g.name=kind;
    if(!props[kind])throw Error('Unknown scenery asset: '+kind);
    if(detailedStaticProp&&trackId==='taipei'&&kind==='shop')g.userData.authoredMarketShop=true;
    if(!(trackId==='taipei'&&detailedStaticProp&&taipeiProps.append(g,kind,props[kind])))
      props[kind](g,trackId==='alpine'&&detailedStaticProp,size);
    if(trackId==='cosmic'&&detailedStaticProp){
      if(kind==='habitat')styleCosmicHabitat(g,materials);
      else if(kind==='solar-panel')styleCosmicSolar(g,materials);
    }
    g.scale.setScalar(size);
    return g;
  }
  // Absolute distance noise keeps sculpted terrain continuous across chunks.
  /** @param {import('./tokyo-streets.ts').TokyoStreetQuality | null} [streets] */
  function terrain(trackId,chunk,low=false,endless=false,streets=null,packed=false,finiteDetails=!endless,level='high',openingApron=false){
    if(trackId==='cosmic')return createCosmicDockingRail(chunk*SCENERY_CHUNK_METRES,
      endless?(chunk+1)*SCENERY_CHUNK_METRES:Math.min((chunk+1)*SCENERY_CHUNK_METRES,RACE_TRACKS.cosmic.length),low,material('#fafbff'),finiteDetails);
    if(!['alpine','coastal','tokyo'].includes(trackId))return null;
    const length=RACE_TRACKS[trackId].length, root=new THREE.Group();
    root.name='terrain:'+trackId+':'+chunk;
    const strips=low?6:10,rings=4;
    const start=chunk*SCENERY_CHUNK_METRES;
    const end=endless?start+SCENERY_CHUNK_METRES:Math.min(start+SCENERY_CHUNK_METRES,length);
    if(start>=end)return root;
    if(trackId==='tokyo'&&streets)return createTokyoStreets(start,end,streets,openingApron&&start===0);
    // Both banks use the same centreline frames; each includes its point.
    const rows=Array.from({length:strips+1},(_,j)=>trackFrame(trackId,start+(end-start)*j/strips,true));
    for(const side of [-1,1]){
      const vertices=[],index=[];
      for(let j=0;j<=strips;j++){
        const distance=start+(end-start)*j/strips;
        const frame=rows[j],p=frame.point;
        // Use terrainHeight for props and ground; never derive them independently.
        for(let i=0;i<rings;i++){
          const lateral=trackId==='alpine'?[16,23,39,72][i]:trackId==='tokyo'?[15,26,55,123][i]:[15,25,48,COASTAL_OUTER_BANK][i];
          const altitude=terrainHeight(trackId,distance,side,lateral,low&&finiteDetails)-(trackId==='tokyo'?.12:0);
          vertices.push(
            p.x+frame.right[0]*lateral*side+frame.up[0]*altitude,
            p.y+frame.right[1]*lateral*side+frame.up[1]*altitude,
            p.z+frame.right[2]*lateral*side+frame.up[2]*altitude,
          );
          if(i<rings-1&&j<strips){
            const n=j*rings+i;
            index.push(n,n+1,n+rings,n+1,n+rings+1,n+rings);
          }
        }
      }
      const geometry=new THREE.BufferGeometry();
      geometry.userData.baseTerrainVertices=vertices.length/3;
      if(trackId==='alpine')geometry.setAttribute('color',styleAlpineTerrain(vertices,index,start,end,side,low,finiteDetails,level==='medium'));
      if(trackId==='coastal')geometry.setAttribute('color',prepareCoastalTerrainBank(vertices,index,start,end,side,strips+1,packed&&!low&&finiteDetails));
      geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
      geometry.setIndex(index);
      geometry.computeVertexNormals();
      if(trackId==='alpine'&&packed&&!low&&finiteDetails)setAlpineSlopeMask(geometry);
      if(openingApron&&start===0)extendGridStrip(geometry,rings,trackId==='tokyo'?12:18,
        GRID_APPROACH_METRES,rows[0].forward);
      const surface=new THREE.Mesh(geometry,material(trackId==='tokyo' ? '#242c3e' : trackId==='alpine'
        ? (side===1?'#4c5b50':'#5c685c')
        : (side===1?'#72818a':'#82937e')));
      surface.name=trackId+' sculpted '+(side===1?'right':'left')+' terrain';
      Object.assign(surface.material,{side:THREE.DoubleSide,vertexColors:trackId==='alpine'||trackId==='coastal'});
      surface.userData.ownGeometry=true;
      root.add(surface);
    }
    const terrain=packed&&trackId!=='tokyo'?packTourTerrainBanks(root,()=>material('#ffffff',false,true,true)):root;
    if(packed&&trackId==='alpine'&&!low&&finiteDetails)return styleAlpineGraniteBatch(terrain,materials);
    if(packed&&trackId==='coastal'&&!low){
      stylePackedCoastalTerrain(terrain,materials,start,end,strips+1,finiteDetails,coastalBreeze);
      if(finiteDetails)appendWindwardCoastalParapet(terrain,start,end);
    }
    return terrain;
  }
  return { build,place,terrain,material,coastalBreeze,
    warmCoastalRetaining:earth=>warmCoastalRetainingFace(earth,material('#ffffff',false,true,true),materials),dispose(){taipeiProps.dispose();dispose();} };
}
