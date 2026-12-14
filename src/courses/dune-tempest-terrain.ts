import * as THREE from 'three';
import { routeLength, sampleRoute } from '../course-route-frame.ts';
import { PLAYABLE_COURSE_GRAPH as graph, DUNE_TEMPEST_RUNTIME_METADATA as metadata } from './dune-tempest-runtime-adapter.ts';
import { applyDuneBasinPatina, duneBasinRockLook } from './dune-basin-patina.ts';
import { duneDescentRockLook, duneRockBeddingMask } from './dune-descent-strata.ts';
import { createDuneBasinTalus } from './dune-basin-talus.ts';
import { basinCrownStepEdit, dustFrontCrownEdit } from './dune-dust-front-crown.ts';
import { createDuneTileVisibility } from './dune-tile-visibility.ts';
import { duneCrestBank, duneCrestQuality, duneCrestSpan } from './dune-crest-shale.ts';
import type { VfxQuality } from '../vfx-settings.ts';
import { createDuneTerrainStations } from './dune-terrain-stations.ts';
import {applyDuneWindSand,duneWindSandLook,duneWindSandMask} from './dune-crest-wind-sand.ts';

const TILE = 192, CELL = 8, REACH = 145, VISIBLE_RANGE = 1200;
type RoadSample = { x: number; y: number; z: number; halfWidth: number; floor?: number; leeBank: number; basin: number; descent: number; crest?: readonly [weight:number,rightX:number,rightZ:number]; front?: readonly [weight:number,rightX:number,rightZ:number] };

function terrainSamples(groundStarts: ReadonlyMap<string, number>) {
  const roads = new Map<string, RoadSample[]>();
  const tiles = new Set<string>();
  for (const edge of graph.edges) {
    const length = routeLength(graph, edge.id);
    const flight = metadata.flightShortcuts.find(shortcut => shortcut.edgeId === edge.id);
    const from = graph.nodes.find(node => node.id === edge.from)!;
    const to = graph.nodes.find(node => node.id === edge.to)!;
    const baseY = Math.min(from.at[1], to.at[1]);
    const count = Math.ceil(length / CELL);
    const groundStart = groundStarts.get(edge.id);
    for (let i = 0; i <= count; i++) {
      const s = length * i / count, { point: [x, y, z], right } = sampleRoute(graph, edge.id, s);
      const air = flight && !flight.solidRoadIntervals.some(([from, to]) => s >= from && s <= to);
      const floor = air ? Math.min(baseY - 25 - 42 * Math.sin(Math.PI * s / length) ** 2, y - 40) : undefined;
      const key = `${Math.floor(x / TILE)},${Math.floor(z / TILE)}`;
      const list = roads.get(key) ?? [];
      const metre = groundStart === undefined ? 0 : groundStart + s;
      const leeBank = THREE.MathUtils.smoothstep(metre, 4999, 5200)
        * (1 - THREE.MathUtils.smoothstep(metre, 9660, 9861));
      const basin = THREE.MathUtils.smoothstep(metre, 9861, 10350);
      const descent = THREE.MathUtils.smoothstep(metre, 3186, 3330)
        * (1 - THREE.MathUtils.smoothstep(metre, 4820, 4999));
      const reveal=groundStart===undefined?0:THREE.MathUtils.smoothstep(metre,230,410)
        * (1-THREE.MathUtils.smoothstep(metre,2810,3100));
      const crest=duneCrestSpan(metre);
      list.push({ x, y, z, crest:crest>0?[crest,right[0],right[2]]:undefined, halfWidth: edge.width / 2, floor, leeBank, basin, descent,
        front:reveal>0?[reveal,right[0],right[2]]:undefined });
      roads.set(key, list);
      for (let tx = Math.floor((x - REACH) / TILE); tx <= Math.floor((x + REACH) / TILE); tx++) {
        for (let tz = Math.floor((z - REACH) / TILE); tz <= Math.floor((z + REACH) / TILE); tz++) {
          tiles.add(`${tx},${tz}`);
        }
      }
    }
  }
  return { roads, tiles };
}

type TerrainProfile = { mesa: number; sandstone: number; front: number; drift: number; slip: number; crust: number; outcrop: number; crest: number; windSand: number };

/** The terminal edge stops but the rendered road continues on its tangent.
 * Keep the same sand tiles while clearing the runway and its shoulder of
 * terrain that would put a post-finish camera below the sand surface. */
function duneFinishClearance(frame: ReturnType<typeof sampleRoute>) {
  const {point,forward,right,width}=frame;
  const projection=forward[0]**2+forward[2]**2 || 1;
  return (x:number,z:number,height:number):number=>{
    const dx=x-point[0], dz=z-point[2];
    const along=(dx*forward[0]+dz*forward[2])/projection;
    if(along<=0||along>420)return height;
    const lateral=Math.abs(dx*right[0]+dz*right[2]);
    const line=width*.5;
    const ease=(1-THREE.MathUtils.smoothstep(lateral,line+19,line+49))*THREE.MathUtils.smoothstep(along,0,8);
    if(ease<=0)return height;
    const deck=point[1]+forward[1]*along;
    return THREE.MathUtils.lerp(height,Math.min(height,deck-.71),ease);
  };
}

function duneHeight(x: number, z: number, samples: readonly RoadSample[], profile: TerrainProfile): number {
  let edge = Infinity, ceiling = Infinity, roadY = 8;
  let chasmDistance = Infinity, chasmFloor = 8, leeBank = 0, basin = 0, descent = 0, front = 0, crest = 0;
  let nearest: RoadSample | undefined;
  for (const point of samples) {
    const distance = Math.hypot(x - point.x, z - point.z);
    if (point.floor !== undefined) {
      if (distance < chasmDistance) {
        chasmDistance = distance;
        chasmFloor = point.floor;
      }
      continue;
    }
    const outside = distance - point.halfWidth;
    if (point.leeBank > 0 && outside < 145) {
      leeBank = Math.max(leeBank, point.leeBank * (1 - THREE.MathUtils.smoothstep(outside, 106, 145)));
    }
    if (point.basin > 0 && outside < 145) {
      basin = Math.max(basin, point.basin * (1 - THREE.MathUtils.smoothstep(outside, 126, 145)));
    }
    if (point.descent > 0 && outside < 142) {
      descent = Math.max(descent, point.descent * (1 - THREE.MathUtils.smoothstep(outside, 118, 142)));
    }
    if(point.crest&&outside>19&&outside<128){
      const [weight,rx,rz]=point.crest;
      const across=(x-point.x)*rx+(z-point.z)*rz;
      crest=Math.max(crest,duneCrestBank(weight,outside,across));
    }
    if (point.front && outside < 145 && outside > 18) {
      const across=(x-point.x)*point.front[1]+(z-point.z)*point.front[2];
      if(across < -26)front=Math.max(front,point.front[0]
        * THREE.MathUtils.smoothstep(-across,26,64)*(1-THREE.MathUtils.smoothstep(outside,120,145)));
    }
    if (outside < edge) {
      edge = outside;
      roadY = point.y;
      nearest = point;
    }
    // Cover the 6 m shoulder, the grid diagonal and the gap between sampled frames.
    if (outside < 24) ceiling = Math.min(ceiling, point.y - .65);
  }
  const wave = Math.sin(x * .037) * Math.cos(z * .025) + .6 * Math.sin((x + z) * .023);
  const bank = Math.min(1, Math.max(0, (edge - 24) / 55));
  // Fade changes in nearest-road elevation out before the tile's neighbourhood ends.
  const sand = THREE.MathUtils.lerp(roadY, 8, THREE.MathUtils.smoothstep(edge, 100, 145))
    - .65 + bank * (8 + 4 * wave);
  const cut = THREE.MathUtils.smoothstep(edge, 24, 54) * (1 - THREE.MathUtils.smoothstep(chasmDistance, 22, 120));
  // Broad windward accumulation and a shorter slip face. The crossing family runs
  // obliquely behind it without modifying the shoulder or the open flight gap.
  const drift = leeBank * THREE.MathUtils.smoothstep(edge, 34, 76);
  const ridge = drift > 0 ? drift * leeRelief(x, z, profile) : 0;
  profile.crest=crest*THREE.MathUtils.smoothstep(edge,19,33)*THREE.MathUtils.smoothstep(chasmDistance,36,63);
  // A distant bend must not paint the wrong side of a nearer parallel road.
  profile.windSand=0;
  if(nearest?.crest&&edge<127&&chasmDistance>46){
    const [weight,rx,rz]=nearest.crest;
    const across=(x-nearest.x)*rx+(z-nearest.z)*rz;
    profile.windSand=duneWindSandMask(weight,edge,across)*THREE.MathUtils.smoothstep(chasmDistance,46,77);
  }
  profile.drift = drift * (1 - cut);
  // Leeward country has separated broad shelves rather than another row of
  // triangular sand waves. Fade to the original sand both near tyres and
  // beyond the existing terrain window, including neighbouring race lines.
  const mesa = basin > 0 ? basin * basinRelief(x,z,edge) : 0;
  profile.mesa = mesa * (1 - cut);
  // The basin's thin iron-rich gravel sits outside the drivable shoulder;
  // this pigment never contributes to the height returned below.
  profile.crust = basin * THREE.MathUtils.smoothstep(edge,13,21)
    * (1-THREE.MathUtils.smoothstep(edge,38,48)) * (1-cut);

  const outcropBand = basin * THREE.MathUtils.smoothstep(edge,25,33)
    * (1-THREE.MathUtils.smoothstep(edge,43,52));
  // Small fractured shelves rise behind the natural gravel shoulder. The
  // same absolute field drives every chunk edge and leaves all route cuts open.
  const outcrop = outcropBand > 0 ? outcropBand*basinOutcropRelief(x,z) : 0;
  profile.outcrop = outcrop*(1-cut);

  // Gravel at the toe grades into fractured sandstone shelves. Keeping all
  // added height behind the existing shoulder also protects nearby race lines.
  const verge = descent * THREE.MathUtils.smoothstep(edge, 31, 52);
  let shelf = 0;
  profile.sandstone = 0;
  if (verge > 0) {
    const breakline = Math.sin((x+.54*z)*.027) + .52*Math.sin((x-.93*z)*.041);
    const step = THREE.MathUtils.smoothstep(breakline,-.34,.55);
    const face = THREE.MathUtils.smoothstep(edge,54,83);
    shelf = verge*(4+face*(6+38*step-duneWindFlutes(x,z,.30+.70*step)));
    profile.sandstone = verge*(.24+face*(.40+.36*step))*(1-cut);
  }
  // Wind opens gaps through a high left shelf while the opposite side stays open.
  // Use one world function for both sides of every streaming tile join.
  const shield = front * THREE.MathUtils.smoothstep(edge,34,62);
  let cliff=0;
  profile.front=0;
  if(shield>0){
    const escarpment=Math.sin((x+.55*z)*.024)+.58*Math.cos((z-.37*x)*.028)+.22*Math.sin((x-z)*.084);
    const plinth=THREE.MathUtils.smoothstep(escarpment,-.58,-.08);
    const upper=THREE.MathUtils.smoothstep(escarpment,-.11,.46);
    cliff=shield*(3+12*plinth+37*upper-duneWindFlutes(x,z,upper));
    profile.front=shield*(.18+.27*plinth+.55*upper)*(1-cut);
  }
  return Math.min(ceiling, THREE.MathUtils.lerp(sand + ridge + mesa + shelf + cliff + outcrop, chasmFloor, cut));
}
function basinRelief(x: number,z: number,outside: number) {
  const shelf = THREE.MathUtils.smoothstep(outside,47,82) * (1 - THREE.MathUtils.smoothstep(outside,119,145));
  if(shelf<=0)return 0;
  const outline = Math.sin((x+.63*z)*.016) + .62*Math.cos((x-.79*z)*.013);
  const cap = THREE.MathUtils.smoothstep(outline,-.29,.24);
  const ledge = THREE.MathUtils.smoothstep(outline,-.78,-.22);
  return shelf * (6*ledge + 36*cap);
}

/** Ablation cuts the exposed red stone instead of adding a new overlay. */
export function duneWindFlutes(x:number,z:number,face:number) {
  if(face<=0)return 0;
  // Long diagonal grooves with a broken crosswind seam; absolute world
  // coordinates keep the same phase at all four sides of a streaming tile.
  const drift=.52*Math.sin((x-z)*.031)+.34*Math.cos((z+x*.49)*.053);
  const channel=Math.cos(x*.106+z*.077+drift);
  const worn=THREE.MathUtils.smoothstep(channel,.60,.98);
  const exposed=.61+.39*Math.sin(x*.038-z*.026)**2;
  return 3.8*face*worn*exposed;
}

function basinRockTone(y: number,x: number,z: number,mesa:number) {
  const cover = THREE.MathUtils.smoothstep(mesa,4,29);
  const phase = y*.126 + x*.00021 + z*.00024;
  const seam = 1 - THREE.MathUtils.smoothstep(Math.abs(phase-Math.round(phase)),.035,.19);
  return [1 - cover*(.44-.16*seam), 1 - cover*(.58-.30*seam), 1 + cover*(.04+.63*seam)];
}

function basinOutcropRelief(x:number,z:number){
  const seam=Math.sin(x*.128+z*.071)+.54*Math.cos(x*.068-z*.152)+.26*Math.sin((x+z)*.093);
  const foot=THREE.MathUtils.smoothstep(seam,.28,.77);
  const cap=THREE.MathUtils.smoothstep(seam,.72,1.01);
  return 1.4*foot+3.1*cap;
}

function basinOutcropTone(height:number,x:number,z:number){
  const cover=THREE.MathUtils.smoothstep(height,.16,4.2);
  const seam=.5+.5*Math.cos(x*.091-z*.045);
  return [1-cover*(.32+.08*seam),1-cover*(.46+.08*seam),1-cover*(.61+.08*seam)];
}

function basinCrustTone(x:number,z:number,verge:number){
  const layers=Math.sin((x+.64*z)*.076)+.57*Math.cos((x*.69-z)*.11);
  const silt=1-.38*THREE.MathUtils.smoothstep(layers,-.4,.63);
  const flecks=.84+.16*Math.sin(x*.16+z*.10)*Math.cos(x*.09-z*.20);
  const crust=verge*silt*flecks;
  return [1-.14*crust,1-.34*crust,1-.56*crust];
}

function cutSandstoneTone(y:number,x:number,z:number,cover:number) {
  const phase = y*.18 + x*.0041 - z*.0025;
  const layer = .5+.5*Math.sin(phase*2.2);
  const gravel = .5+.5*Math.sin(x*.329+z*.23)*Math.cos(x*.301-z*.27);
  const shade=duneWindFlutes(x,z,cover)/3.8;
  return [1-cover*(.12+.15*layer)-.095*shade,1-cover*(.42+.19*layer)-.08*shade,1-cover*(.36+.32*gravel)-.04*shade];
}

function dustFrontTone(y:number,x:number,z:number,cover:number) {
  const layer = .5+.5*Math.sin(y*.32+x*.0065-z*.0028);
  const silt = .5+.5*Math.sin(x*.32+z*.17)*Math.cos(z*.22-x*.19);
  return [1-cover*(.17+.14*layer), 1-cover*(.43+.28*layer), 1-cover*(.37+.34*layer-.12*silt)];
}

function leeRelief(x: number, z: number, profile: TerrainProfile): number {
  const slip = (phase: number) => {
    const sweep = phase - Math.floor(phase);
    return sweep < .72 ? THREE.MathUtils.smoothstep(sweep, 0, .72)
      : 1 - THREE.MathUtils.smoothstep(sweep, .72, 1);
  };
  const east = x + 1130, north = z + 3600;
  const bowed = east + 13 * Math.sin(north * .013);
  const phase = (bowed + north * .34) / 112 + .72;
  const sweep = phase - Math.floor(phase);
  // The pale crest catches windblown sand; the short slip face exposes darker
  // rust-colored sand. Reuse the elevation phase so the color follows the dune.
  profile.slip = THREE.MathUtils.smoothstep(sweep, .70, .79)
    * (1 - THREE.MathUtils.smoothstep(sweep, .88, 1))
    - .43 * THREE.MathUtils.smoothstep(sweep, .40, .61)
    * (1 - THREE.MathUtils.smoothstep(sweep, .66, .75));
  return 16 * slip(phase) + 5 * slip((east - north * .61) / 84 + .38);
}

function leeSandTone(shade: number) {
  return [1 - .30 * shade, 1 - .39 * shade, 1 - .48 * shade];
}

/** One world-space sand surface. Route-relative strips overlap on the inside of the hairpins. */
export function createDuneTerrain() {
  const {groundStarts,stationAt}=createDuneTerrainStations(graph);
  const { roads, tiles } = terrainSamples(groundStarts);
  const last=graph.groundRoute.at(-1)!;
  const clearRunout=duneFinishClearance(sampleRoute(graph,last,routeLength(graph,last)));
  const group = new THREE.Group();
  group.name = 'Dune terrain';
  const material = new THREE.MeshStandardMaterial({ color: 0xd99445, roughness: 1, vertexColors: true });
  const basinRock={value:0}, crestLook={value:0}, descentLook={value:0}, windSandLook={value:0};
  applyDuneBasinPatina(material,basinRock,crestLook,descentLook);
  applyDuneWindSand(material,windSandLook);
  const segments = TILE / CELL;
  // Every tile deforms the same lattice. Share static indices/UVs for this
  // terrain's lifetime; positions/normals remain specific to each tile.
  const grid = new THREE.PlaneGeometry(TILE, TILE, segments, segments).rotateX(-Math.PI / 2);
  const gridIndex = grid.index!;
  const gridPosition = grid.attributes.position;
  const gridUV = grid.attributes.uv;
  // Both rock and sand use the same GPU material. Untinted tiles all share
  // one white palette buffer rather than allocating a duplicate per tile.
  const untinted = new THREE.Float32BufferAttribute(new Float32Array((segments+1)**2*3).fill(1),3);
  const unmasked=new THREE.Uint8BufferAttribute(new Uint8Array((segments+1)**2),1,true);
  const profile: TerrainProfile = { crest: 0, windSand: 0, mesa: 0, sandstone: 0, front: 0, drift: 0, slip: 0, crust: 0, outcrop: 0 };
  const crownEdits:((rich:boolean)=>void)[]=[];
  let richCrown=false, basinCrownActive=false;
  let basinCrown:((rich:boolean)=>void)|undefined;
  for (const key of tiles) {
    const [tx, tz] = key.split(',').map(Number);
    const nearby: RoadSample[] = [];
    // The bank, road clearance and canyon blend all have bounded influence (< TILE).
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      nearby.push(...(roads.get(`${tx + dx},${tz + dz}`) ?? []));
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setIndex(gridIndex);
    geometry.setAttribute('position', gridPosition.clone());
    geometry.setAttribute('uv', gridUV);
    const x = (tx + .5) * TILE, z = (tz + .5) * TILE;
    const position = geometry.getAttribute('position');
    let crestMask: Uint8Array | undefined, descentMask: Uint8Array | undefined, windSandMask: Uint8Array | undefined;
    let colors: Float32Array | undefined, dustFrontCut=false, basinOutcrop=false, descentScour=false;
    for (let i = 0; i < position.count; i++) {
      const tx=x+position.getX(i), tz=z+position.getZ(i);
      const y=duneHeight(tx,tz,nearby,profile);
      position.setY(i,clearRunout(tx,tz,y));
      const strength=Math.round(profile.crest*255);
      if(strength>0)(crestMask??=new Uint8Array(position.count))[i]=strength;
      const sandWeight=Math.round(profile.windSand*255);
      if(sandWeight>0)(windSandMask??=new Uint8Array(position.count))[i]=sandWeight;
      if (profile.front>.01)dustFrontCut=true;
      if (profile.outcrop>.15)basinOutcrop=true;
      if (profile.sandstone>.16)descentScour=true;
      const strata=duneRockBeddingMask(profile.sandstone,profile.front,tx,y,tz);
      if(strata>0)(descentMask??=new Uint8Array(position.count))[i]=strata;
      if (profile.mesa>4 || profile.sandstone>.01 || profile.front>.01 || profile.drift>0 || profile.crust>.01 || profile.outcrop>.15) {
        colors ??= new Float32Array(position.count * 3).fill(1);
        colors.set(profile.mesa>4 ? basinRockTone(y,tx,tz,profile.mesa)
          : profile.sandstone>.01 ? cutSandstoneTone(y,tx,tz,profile.sandstone)
            : profile.front>.01 ? dustFrontTone(y,tx,tz,profile.front)
              : profile.outcrop>.15 ? basinOutcropTone(profile.outcrop,tx,tz)
                : profile.crust>.01 ? basinCrustTone(tx,tz,profile.crust)
                  : leeSandTone(profile.drift * profile.slip),i*3);
      }
    }
    geometry.setAttribute('color',colors ? new THREE.BufferAttribute(colors,3) : untinted);
    geometry.setAttribute('duneCrestShale',crestMask?new THREE.Uint8BufferAttribute(crestMask,1,true):unmasked);
    geometry.setAttribute('duneDescentStrata',descentMask?new THREE.Uint8BufferAttribute(descentMask,1,true):unmasked);
    geometry.setAttribute('duneCrestWindSand',windSandMask?new THREE.Uint8BufferAttribute(windSandMask,1,true):unmasked);
    geometry.computeVertexNormals();
    const crown=dustFrontCut&&z===-288&&(x===96||x===288)?dustFrontCrownEdit(geometry,x,z):undefined;
    if(crown)crownEdits.push(crown);
    if(x===288&&z===-5856)basinCrown=basinCrownStepEdit(geometry,x,z);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = 'Dune sand terrain';
    if(dustFrontCut)mesh.userData.dustFrontCut=true;
    if(basinOutcrop)mesh.userData.basinOutcrop=true;
    if(descentScour)mesh.userData.descentScour=true;
    mesh.position.set(x, 0, z);
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  const meshes = group.children.slice() as THREE.Mesh[];
  const updateVisibility=createDuneTileVisibility(meshes,TILE,VISIBLE_RANGE);
  let talus:ReturnType<typeof createDuneBasinTalus>|undefined;
  // Barycentric height of the exact indexed terrain grid, not a smooth proxy.
  const heightAt = (x:number,z:number) => {
    const gx=Math.floor(x/TILE),gz=Math.floor(z/TILE);
    const tile=meshes.find(m=>m.position.x===(gx+.5)*TILE&&m.position.z===(gz+.5)*TILE);
    if(!tile)return undefined;
    const u=(x-gx*TILE)/CELL,v=(z-gz*TILE)/CELL;
    const ix=Math.min(segments-1,Math.floor(u)),iz=Math.min(segments-1,Math.floor(v));
    const a=iz*(segments+1)+ix,b=a+segments+1,p=tile.geometry.getAttribute('position');
    const fx=u-ix,fz=v-iz, y0=p.getY(a),y1=p.getY(a+1),y2=p.getY(b),y3=p.getY(b+1);
    return fx+fz<=1 ? y0+fx*(y1-y0)+fz*(y2-y0)
      : y3+(1-fx)*(y2-y3)+(1-fz)*(y1-y3);
  };
  // Share terrain's sampled road grid rather than rebuilding route frames as
  // players enter the basin. Keep a margin for the gap between grid samples.
  const talusClearance=(x:number,z:number,radius:number)=>{
    const gx=Math.floor(x/TILE),gz=Math.floor(z/TILE);
    for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){
      const samples=roads.get(`${gx+dx},${gz+dz}`);
      if(samples?.some(p=>(x-p.x)**2+(z-p.z)**2<(p.halfWidth+11.9+radius)**2))return false;
    }
    return true;
  };
  return {
    group,
    update(x: number, z: number, quality: VfxQuality = 'low', frame?: Pick<ReturnType<typeof sampleRoute>, 'edgeId' | 'localS'>) {
      const station=stationAt(frame);
      const rich=quality==='high'||quality==='medium';
      if(rich!==richCrown){for(const edit of crownEdits)edit(rich);richCrown=rich;}
      const finiteBasin=rich&&Number.isFinite(station);
      if(finiteBasin!==basinCrownActive){basinCrown?.(finiteBasin);basinCrownActive=finiteBasin;}
      basinRock.value = duneBasinRockLook(station, quality);
      crestLook.value = duneCrestQuality(quality);
      windSandLook.value = duneWindSandLook(station,quality);
      const showTalus=quality!=='low'&&station>=9820&&station<13550;
      if(showTalus&&!talus)talus=createDuneBasinTalus(group,heightAt,talusClearance);
      if(talus)talus.mesh.visible=showTalus;
      descentLook.value = duneDescentRockLook(station,quality);
      // Exp2 fog already covers this distance. Limit software rasterization and GPU draw calls.
      updateVisibility(x,z);
    },
    dispose() {
      talus?.dispose();
      // No tile disposes its geometry individually while these attributes are live.
      meshes.forEach(mesh => mesh.geometry.dispose());
      material.dispose();
      group.removeFromParent();
      group.clear();
    },
  };
}
