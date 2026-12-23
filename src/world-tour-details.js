import { taipeiHeritageArcade } from './taipei-heritage-arcade.ts';
import { cosmicOpenCurbRise } from './cosmic-open-curb.ts';
import { setCosmicCurbLamps } from './cosmic-curb-lamps.ts';
import { appendTaipeiGateHatch } from './taipei-gate-hatch.ts';
import { BufferGeometry, Color, Float32BufferAttribute } from 'three';
import { RACE_TRACKS } from './game.js';
import { trackFrame } from './track-paths.ts';
import { COASTAL_SLIPWAY_STATION } from './coastal-slipway.ts';

export function placeWorldTourLaneMarks(mesh, instance, id, character, row, station, origin, rows, step, frame = trackFrame(id, station + 2, true), appendAt = null, middle = null, ends = null) {
  const offsets = character === 'urban' ? [-6, 0, 6]
    : character === 'expressway' ? [-5.4, 0, 5.4]
    : character === 'orbital' ? [-10.6, 0, 10.6] : [-10.5, 0, 10.5];
  const at = appendAt ?? row * offsets.length;
  mesh.count = appendAt === null ? rows * offsets.length : at + offsets.length;
  for (let line = 0; line < offsets.length; line++) {
    const lateral = offsets[line];
    const edge = Math.abs(lateral) > 9;
    const width = edge ? .19 : character === 'orbital' ? .24 : character === 'mountain' ? .16 : .12;
    const length = edge ? step : character === 'orbital' ? 5.6 : character === 'urban' ? 3.8 : 5;
    // An edge line spans its whole row, so it reaches from one row end to the other like the kerb beside it.
    if (edge && middle) instance(mesh, at + line, id, station + step / 2, lateral, .07,
      [width, .035, rowSpan(ends, lateral + Math.sign(lateral) * width / 2, step)], origin, middle);
    else instance(mesh, at + line, id, station + 2, lateral, .07, [width, .035, length], origin, frame);
  }
}

// Straight metres between a row's two end frames, `x` to the side: longer than the row on the outside of a bend.
const rowSpan=(ends,x,step)=>{
  if(!ends)return step;
  const [{point:p,right:r},{point:q,right:t}]=ends;
  return Math.max(step,Math.hypot(q.x-p.x+(t[0]-r[0])*x,q.y-p.y+(t[1]-r[1])*x,q.z-p.z+(t[2]-r[2])*x));
};

export function placeWorldTourRoadEdges(edges,shoulders,instance,id,character,row,station,origin,step,frame,finiteDetails,ends) {
  if(row===0)setCosmicCurbLamps(shoulders.material,id==='cosmic'&&finiteDetails,id==='cosmic');
  const curbRise=id==='cosmic'&&finiteDetails?cosmicOpenCurbRise(station):0;
  const offset=id==='taipei'?15.3:13.5;
  const width=id==='taipei'?6.8:character==='orbital'?2.5:3.2, kerb=character==='mountain'?.25:.16;
  for(const side of [-1,1]){
    const index=row*2+(side===1?1:0);
    if(edges.visible)instance(edges,index,id,station,side*11.8,.24,
      [kerb,.14,rowSpan(ends,side*(11.8+kerb/2),step)],origin,frame);
    instance(shoulders,index,id,station,side*offset,-.22+curbRise/2,
      [width,.42+curbRise,rowSpan(ends,side*(offset+width/2),step)],origin,frame);
  }
}

const TAIPEI_STUD_FROM=96, TAIPEI_STUD_TO=1700, TAIPEI_STUD_STEP=20;
export const TAIPEI_APPROACH_STUD_SLOTS=2*Math.ceil((TAIPEI_STUD_TO-TAIPEI_STUD_FROM)/TAIPEI_STUD_STEP);
const taipeiStudFrames=new Map();

/** Small non-colliding markers inside the original lane-mark instance draw. */
export function appendTaipeiApproachStuds(mesh,instance,id,from,to,origin,quality,endless) {
  if(id!=='taipei'||quality==='low'||endless)return;
  const first=TAIPEI_STUD_FROM+Math.max(0,Math.ceil((from-TAIPEI_STUD_FROM)/TAIPEI_STUD_STEP))*TAIPEI_STUD_STEP;
  const end=Math.min(to,TAIPEI_STUD_TO);
  let index=mesh.count;
  for(let station=first;station<end;station+=TAIPEI_STUD_STEP) {
    let frame=taipeiStudFrames.get(station);
    if(!frame){
      frame=trackFrame(id,station,true);
      taipeiStudFrames.set(station,frame);
    }
    for(const side of [-1,1]) {
      instance(mesh,index++,id,station,side*10.64,.047,[.31,.02,.58],origin,frame);
    }
  }
  mesh.count=index;
}

const cosmicGuideFrames=new Map();
const COSMIC_LAUNCH_DASH=[-132,-108,-84,-60,-36];
const COSMIC_RETURN_DASH=[24,48,72,96,120];
// Details only occur on one track at a time, so reserve the larger of the two sets.
export const WORLD_TOUR_DETAIL_MARK_SLOTS=Math.max(TAIPEI_APPROACH_STUD_SLOTS,
  2*(COSMIC_LAUNCH_DASH.length+COSMIC_RETURN_DASH.length));

/** Ground cues for the actual flight lane. They borrow spare runway-mark
 * slots instead of adding another draw, item, trigger or obstacle. */
export function appendWorldTourDetailMarks(mesh,instance,id,from,to,origin,quality,endless){
  appendTaipeiApproachStuds(mesh,instance,id,from,to,origin,quality,endless);
  appendTaipeiGateHatch(mesh,instance,id,from,to,origin,quality,endless);
  if(id!=='cosmic'||quality==='low'||endless)return;
  const option=RACE_TRACKS.cosmic.sections.find(section=>section.type==='shortcut');
  if(!option||option.x===undefined)return;
  const flightLane=option.x;
  let at=mesh.count;
  const dash=(station,lane,length)=>{
    if(station<from||station>=to)return;
    let frame=cosmicGuideFrames.get(station);
    if(!frame){
      frame=trackFrame(id,station,true);
      cosmicGuideFrames.set(station,frame);
    }
    for(const side of [-1,1])instance(mesh,at++,id,station,lane+side*.58,.062,[.22,.026,length],origin,frame);
  };
  COSMIC_LAUNCH_DASH.forEach((n,i)=>{
    // Ease toward the real off-centre flight lane before the launch gate.
    const t=i/(COSMIC_LAUNCH_DASH.length-1);
    dash(option.from+n,flightLane*(.55+.45*t*t*(3-2*t)),7.5);
  });
  COSMIC_RETURN_DASH.forEach((n,i)=>dash(option.to+n,flightLane*(1-i*.12),5.7));
  mesh.count=at;
}

// Decorative, non-colliding detail sets that sit behind each World Tour street (11C).
// Kept apart from SCENERY_KINDS so sceneryPlan, solid props and saved races never change.
export const DETAIL_KINDS = Object.freeze({
  taipei: ['spectators','billboard','service-van','beacon-mast'],
  tokyo: ['billboard','spectators','service-van','beacon-mast'],
  alpine: ['rail-platform','service-van','spectators'],
  coastal: ['ship','spectators','billboard','sea-spray'],
  cosmic: ['drone','billboard','beacon-mast'],
});
const WATER = new Set(['ship', 'sea-spray']);
const COASTAL_WALL_WAVES = new Map([[39, 118], [54, 138]]);
const hash = (a, b) => {
  const n = Math.sin(a * 91.17 + b * 47.53) * 43758.5453;
  return n - Math.floor(n);
};

// `blocks` (optional) reports a landmark sightline hit; such details move across
// the road or farther out, and drop only when no clear spot exists.
export function detailSetPlan(trackId, chunk, quality = 'high', blocks = null, endless = false, finiteVisual = !endless) {
  const kinds = DETAIL_KINDS[trackId];
  if (!kinds) return [];
  const length = RACE_TRACKS[trackId].length, items = [];
  // High: one per kerb per chunk; Medium: one per chunk; Low: none (decoration only).
  if (quality === 'low' || quality === true) return [];
  const sides = quality === 'high' ? [-1, 1] : [chunk % 4 < 2 ? -1 : 1];
  for (const side of sides) {
    const seed = chunk * 13 + (side === 1 ? 5 : 0);
    const seaward = trackId==='coastal'&&finiteVisual&&side===1;
    // Align the already present high-tier wave with the far end of the ramp.
    const slipwayWash = seaward && chunk===Math.floor(COASTAL_SLIPWAY_STATION/120);
    const distance = slipwayWash?COASTAL_SLIPWAY_STATION:chunk*120+40+hash(seed,3)*40;
    if (!endless && distance > length) continue;
    // Ships and spray stay on the open-water (right) side of the coast road.
    const pool = kinds.filter(kind => !WATER.has(kind) || side === 1);
    // Both ends of the seawall face breakers. Reuse each seaward billboard
    // slot and its existing water-side placement rather than add another effect.
    const wallWave=slipwayWash?112:seaward?COASTAL_WALL_WAVES.get(chunk):undefined;
    const kind = wallWave!==undefined?'sea-spray':pool[Math.floor(hash(seed, trackId.length) * pool.length)];
    // Keep the east gate arch legible on approach without removing other street furniture.
    const taipeiGateFront=trackId==='taipei'&&side===1&&distance>=1950&&distance<2090;
    // Let the orbital stations and seawall infrastructure define their own silhouettes.
    const openDune=trackId==='coastal'&&side<0&&distance>=9000&&distance<9330;
    const clearFrontage=taipeiGateFront||trackId==='cosmic'||openDune||trackId==='coastal'&&distance>=4900&&distance<6450;
    if(finiteVisual&&clearFrontage&&kind==='billboard')continue;
    items.push({ distance, side, kind, size: .9 + hash(seed, 7) * .3,
      offset: wallWave??((kind === 'ship' ? 110 : kind === 'sea-spray' ? 51 : 48) + Math.round(hash(seed, 11) * 14)) });
  }
  if (!blocks) return items;
  return items.map(item => blocks(item) ? [
    ...(WATER.has(item.kind) ? [] : [{ ...item, side: -item.side }]),
    { ...item, offset: item.offset + 60 }, { ...item, offset: item.offset + 120 },
  ].find(c => !blocks(c)) : item).filter(item => item !== undefined);
}

// The original shared colour channel now carries wave phase; aviation beacons still use brightness.
export const BEACON = '#c9533f', SPRAY = '#d9e6e8';
export function skylinePulse(time, out = {}) {
  const t = Number.isFinite(time) ? time : 0;
  out.beacon = ((t % 1.6) + 1.6) % 1.6 < .4 ? 1 : .25;
  out.spray = .2 + .8 * (t / 4.8 - Math.floor(t / 4.8));
  return out;
}

// Three irregular breaker bands in one immutable geometry, with UVs carrying
// an along-shore coordinate and a band index. Cuts comprise 168 triangles total.
let sprayGeometry;
function breakerGeometry() {
  const w=4, l=7, positions=[], uv=[], indices=[];
  for (let layer=0; layer<3; layer++) {
    const start=positions.length/3;
    for (let i=0; i<=w; i++) for (let j=0; j<=l; j++) {
      const u=i/w, v=j/l, breakLine=Math.sin(v*9+layer)*1.15+Math.sin(v*17)*.26;
      const crest=Math.pow(Math.sin(u*Math.PI),2.7)*Math.sin(v*Math.PI)*(.8+u*.28);
      positions.push(6.4-layer*3.5-u*5.5+breakLine, .12+crest*(1.6+layer*.54), (v-.5)*(26-layer*3)+layer*1.15);
      uv.push(u+layer*2,v);
      if(i<w&&j<l) {
        const a=start+i*(l+1)+j, b=a+l+1;
        indices.push(a,b,a+1,a+1,b,b+1);
      }
    }
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}
const sprayRed = new Color(SPRAY).r.toFixed(8);
// Reuse MeshBasicMaterial so fog, tone mapping, depth and the established
// instancing path still apply. Reduced motion sets phase to its wrap point (0).
function coastalSprayMaterial(material) {
  if (material.userData.atlasCoastalSpray) return;
  material.userData.atlasCoastalSpray = true;
  material.customProgramCacheKey = () => 'atlas-coastal-spray-v1';
  const phase = `fract((diffuse.r / ${sprayRed} - .2) * 1.25 + .0001)`;
  material.onBeforeCompile = shader => {
    shader.vertexShader = `uniform vec3 diffuse; varying vec2 vAtlasSpray;
`+shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
        vAtlasSpray = uv;
        float atlasSprayTravel = ${phase} * 6.283185;
        transformed.y *= .72 + .28 * sin(atlasSprayTravel - uv.x * 2.18 + uv.y * 4.2);`);
    shader.fragmentShader = `varying vec2 vAtlasSpray;
`+shader.fragmentShader.replace(
      'vec4 diffuseColor = vec4( diffuse, opacity );',
      `float layer = floor(vAtlasSpray.x * .5);
       vec2 p = vec2(vAtlasSpray.x - layer * 2., vAtlasSpray.y);
       float cycle = ${phase};
       float warp = sin(p.y * 15. + layer * 2.1) * .10;
       float front = fract(p.x - cycle + warp + layer * .26);
       float atlasSprayFoam = 1. - smoothstep(.035, .24, abs(front - .46));
       float breakup = fract(dot(floor(p * vec2(32.,78.)),vec2(.7548777,.5698403)));
       float edge = smoothstep(0.,.18,p.x) * (1.-smoothstep(.75,1.,p.x))
         * smoothstep(0.,.12,p.y) * (1.-smoothstep(.86,1.,p.y));
       if (edge * (atlasSprayFoam * .79 + .11) < breakup * .78) discard;
       vec4 diffuseColor = vec4(mix(vec3(.13,.27,.30),vec3(.81,.89,.88),
         smoothstep(.30,.95,atlasSprayFoam) * (.82 + .18*breakup)),opacity);`);
  };
}

// Models built from the scenery kit's primitives: x across the road, y up, z along it.
// Boxes in three shared kit colours plus two glows (G), so a chunk's parts batch into a handful of draws.
const DARK = '#303a41', CREAM = '#c6c0ad', ACCENT = '#a45d47';
export function detailModels({ B, R, G, vertexMaterial }) {
  return {
    'heritage-arcade':g=>g.add(taipeiHeritageArcade(vertexMaterial())),
    spectators(g){B(g,DARK,0,1,0,6,2,16);B(g,DARK,1.8,2.6,0,3,1.2,16);B(g,DARK,1.5,6.2,0,6.5,.4,17);
      for(const z of [-8,8])R(g,DARK,4.4,3.1,z,.15,6.2);B(g,ACCENT,-1.5,2.5,0,.9,1,15);B(g,CREAM,1.2,3.8,0,.9,1,15);
    },
    billboard(g){for(const z of [-5,5])R(g,DARK,0,6,z,.35,12);
      B(g,DARK,0,13,0,.7,6.4,14.4);B(g,ACCENT,0,13,0,.9,5.4,13.2);B(g,CREAM,0,14.2,-2,.95,1,6);
    },
    'service-van'(g){B(g,CREAM,0,2.4,0,2.6,2.6,5.8);B(g,DARK,0,3.1,2.3,2.4,1.1,.9);
      B(g,ACCENT,0,1.8,0,2.65,.35,5.85);for(const z of [-1.9,1.9])B(g,DARK,0,.7,z,2.9,1.4,1.4);
    },
    'rail-platform'(g){B(g,CREAM,0,.8,0,6,1.6,30);B(g,ACCENT,-2.85,1.65,0,.3,.1,30);
      for(const z of [-12,0,12])R(g,DARK,1.8,3.6,z,.18,4);B(g,DARK,.6,5.7,0,5.2,.35,28);
    },
    ship(g){B(g,DARK,0,1.6,0,9,3.2,34);B(g,CREAM,0,3.4,0,8.6,.5,33);B(g,CREAM,0,5.8,7,6.5,4.4,9);B(g,ACCENT,0,10,6,1.6,3.6,1.6);},
    drone(g){B(g,CREAM,0,14,0,1.8,1,1.8);B(g,DARK,0,14,0,4.4,.25,.35);B(g,DARK,0,14,0,.35,.25,4.4);},
    'beacon-mast'(g){for(const z of [-1.2,1.2])R(g,DARK,0,13,z,.22,26);for(const y of [6,14,22])B(g,DARK,0,y,0,.3,.3,2.6);
      G(g,BEACON,0,26.6,0,1.1,1.1,1.1);G(g,BEACON,0,15,0,.8,.8,.8);
    },
    'sea-spray'(g){
      const mesh=G(g,SPRAY,0,0,0,1,1,1);
      mesh.geometry=sprayGeometry ??= breakerGeometry();
      coastalSprayMaterial(mesh.material);
    },
  };
}
