import { fitCoastalWindwardFlakes } from './coastal-windward-flakes.ts';
import { createTaipeiMarketRearFrontage } from './taipei-market-stall.ts';
import { appendCoastalScrubToBank } from './coastal-verge-props.js';
import { useEndlessOpeningScenery } from './endless-opening.ts';
import { makeWorldTourHero, placeWorldTourLandmarks, syncWorldTourHeroLook } from './world-tour-landmark-placement.js';
import { filterTourDetailPlan, useAuthoredStaticProp } from './world-tour-detail-plan.js';
import { createTaipeiSidewalkTile } from './taipei-sidewalk-tile.ts'; import { createTaipeiRaceRoadside } from './taipei-race-roadside.ts'; import { createTaipeiMarketGlaze } from './taipei-market-glaze.ts';
import * as THREE from 'three';
import { RACE_TRACKS } from './game.js';
import { trackPoint, trackFrame } from './track-paths.ts';
import { createCoastalTourWater } from './coastal-tour-water.ts';
export { usesUnifiedCoastalSea } from './coastal-tour-water.ts';
import { COASTAL_SEA_LEVEL } from './coastal-waterline.ts';
import { ROAD_UV_METRES, roadRibbon } from './geometry.ts';
import { createTokyoScenery } from './tokyo-scenery.ts';
import { createTokyoShortcutRoad } from './tokyo-shortcut-road.ts';
import { isTokyoLandmarkDistrict } from './tokyo-layout.ts'; import { tokyoSolids } from './tokyo-rail-bridge.ts';
import { createTokyoCrosswalk, createTokyoPavingTile } from './tokyo-street.ts';
import { createTokyoLanePaint } from './tokyo-lane-paint.ts';
import { appendWorldTourDetailMarks, placeWorldTourLaneMarks, placeWorldTourRoadEdges, WORLD_TOUR_DETAIL_MARK_SLOTS } from './world-tour-details.js'; import { setAtlasRoadSurface } from './track-atlas-surface.ts';
import { updateWorldTourHeroVisibility } from './world-tour-landmarks.js';
import { createSceneryKit, sceneryPlan, SCENERY_KINDS, SCENERY_CHUNK_METRES, ROAD_CHARACTER, terrainHeight, blocksTokyoBranch, clearOfRoad, DETAIL_KINDS, detailSetPlan, tokyoPropsApart } from './world-tour-scenery.js';
import { solidParts } from './world-tour-solid-parts.js';
import { createTunnelKit } from './world-tour-tunnels.js'; import { createWorldTourMotion } from './world-tour-motion.js';
import { batchStaticChunk, poolStaticChunks, releaseStaticPool, taipeiOpeningPoolBucket, releaseStaticChunk as releaseChunk } from './world-tour-batching.ts';
import { buildShaderRack } from './world-tour-shader-rack.ts'; import { tokyoRoadDecalMesh } from './tokyo-road-decals.ts';
import { createTokyoRoadMarkingMaterial, tokyoRoadMarkingMesh } from './tokyo-road-markings.ts';
import { createEndlessObstacleWindow } from './endless-world-tour-window.js'; import { skipHiddenMatrixWork } from './scene-matrix-culling.ts';
import { WORLD_THEMES } from './world-tour-themes.js'; import { tokyoDetailBlocker, tokyoKitBlocks } from './tokyo-clearance.ts'; import { tokyoStreamedProp } from './tokyo-rail-line.js';
import { blocksLandmark as blocksFrontage, relocateTaipeiShelter } from './world-tour-landmark-frontage.js';
export { WORLD_THEMES };
const ROWS=138, STEP=12, HALF=12;
const cube=new THREE.BoxGeometry(1,1,1);
const cone=new THREE.ConeGeometry(1,1,7);
const rock=new THREE.IcosahedronGeometry(1,0);
const vec=v=>new THREE.Vector3(...v);
const UNIT_Y=new THREE.Vector3(0,1,0),ZER0=new THREE.Vector3();
function seeded(i){const n=Math.sin(i*127.1+78.233)*43758.5453;return n-Math.floor(n);}
let endlessActive=false;
const clamped=(id,s)=>Math.max(0,endlessActive?s:Math.min(RACE_TRACKS[id].length,s));
const drawnFrame=(id,s)=>trackFrame(id,Math.max(0,s),true); // drawing only: road runs on past the finish (rules/road-runout.md)
export const blocksLandmark=(id,l,item)=>blocksFrontage(id,l,item,endlessActive);
// Props that would block a landmark move instead of vanishing, so the approach
// keeps its original density: one plot farther out, the other kerb, or further
// out still. Only a prop with no clear slot stays put, shrunk to street scale.
// shortcut: clear slots are checked against unblocked neighbours and this
// chunk's moved props, not props moved in adjacent chunks.
const landmarkBlocker=id=>item=>WORLD_THEMES[id].landmarks.some(l=>blocksLandmark(id,l,item));
// Only full-size shelters interrupt these Taipei approaches; the surrounding
// stalls and street furniture belong in the foreground.
const taipeiShelterFrontage=WORLD_THEMES.taipei.landmarks.filter(l=>l.shelterOnly);
export function landmarkSafePlan(id,chunk,low=false,endless=false){
  const blocks=landmarkBlocker(id);
  const items=sceneryPlan(id,chunk,low,endless);
  if(!items.some(blocks))return items;
  const placed=[chunk-1,chunk,chunk+1].flatMap(c=>sceneryPlan(id,c,low,endless)).filter(i=>!blocks(i));
  const clear=c=>!blocks(c)&&placed.every(p=>(p.side!==c.side||Math.abs(p.distance-c.distance)>=9||
    Math.abs(p.offset-c.offset)>=14)&&(id!=='tokyo'||tokyoPropsApart(p,c)));
  return items.map(item=>{
    if(!blocks(item))return item;
    if(id==='taipei'&&taipeiShelterFrontage.some(l=>blocksLandmark(id,l,item))){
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

export function detailPlan(id,chunk,quality=false,endless=false,finiteVisual=!endless){
  return filterTourDetailPlan(id,landmarkSafePlan(id,chunk,false,endless),quality,finiteVisual,solidParts);
}
// Every solid part on a World Tour road, sorted by distance; static per track, so cached for good.
const obstacleCache=new Map();
export function roadObstacles(id){
  if(!WORLD_THEMES[id])return [];
  if(!obstacleCache.has(id)){
    const parts=[];
    for(let c=0;c*SCENERY_CHUNK_METRES<=RACE_TRACKS[id].length;c++)
      for(const item of landmarkSafePlan(id,c))parts.push(...solidParts(id,item));
    obstacleCache.set(id,(id==='tokyo'?tokyoSolids(parts):parts).sort((a,b)=>a.from-b.from)); // Tokyo: + the trains on its decks
  }
  return obstacleCache.get(id);
}

export const endlessRoadObstacles=createEndlessObstacleWindow(WORLD_THEMES,landmarkSafePlan,solidParts,SCENERY_CHUNK_METRES);
export function createWorldTourScene(scene,vehicles){
  const group=new THREE.Group();group.name='World Tour authored scenery';group.visible=false;scene.add(skipHiddenMatrixWork(group));
  const roadEnvironment = scene.environment;
  const geometry=roadRibbon(ROWS);
  const [positions,normals,indices]=[geometry.attributes.position.array,geometry.attributes.normal.array,geometry.index.array];
  const roadMat=new THREE.MeshStandardMaterial({color:'#253446',metalness:.035,roughness:.93,side:THREE.DoubleSide}), marketGlaze=createTaipeiMarketGlaze(roadMat);
  const road=new THREE.Mesh(geometry,roadMat);road.frustumCulled=false;group.add(road);
  const glowMat=new THREE.MeshBasicMaterial({color:'#899a9d',toneMapped:true});
  const architectureMat=new THREE.MeshStandardMaterial({color:'#546582',roughness:.65,metalness:.25});
  const windowMat=new THREE.MeshBasicMaterial({color:'#b4dff9'});
  const terrainMat=new THREE.MeshStandardMaterial({color:'#4b6f77',roughness:.98,flatShading:true});
  const stripeMat=new THREE.MeshBasicMaterial({color:'#d2cbb6',toneMapped:true});stripeMat.userData.noWetReflection=true;
  const shoulderMat=new THREE.MeshStandardMaterial({color:'#727c79',roughness:.97,metalness:0});
  const roadEdges=new THREE.InstancedMesh(cube,glowMat,ROWS*2);
  let pavingTile=null, taipeiPavingTile=null;
  const shoulders=new THREE.InstancedMesh(cube,shoulderMat,ROWS*2);
  shoulders.name='World Tour sidewalk';
  const laneMarks=new THREE.InstancedMesh(cube,stripeMat,ROWS*3+WORLD_TOUR_DETAIL_MARK_SLOTS);
  const skyline=new THREE.InstancedMesh(cube,architectureMat,94);
  const windows=new THREE.InstancedMesh(cube,windowMat,94*3);
  const terrain=new THREE.InstancedMesh(cone,terrainMat,92);
  const asteroids=new THREE.InstancedMesh(rock,terrainMat,92);
  for(const mesh of [roadEdges,shoulders,laneMarks,skyline,windows,terrain,asteroids]){
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);mesh.frustumCulled=false;group.add(mesh);
  }
  const {mesh:water,style:styleWater,animate:animateWater}=createCoastalTourWater();
  group.add(water);
  const starPos=new Float32Array(1200*3);
  for(let i=0;i<1200;i++){
    starPos[i*3]=((seeded(i*31)-.5)*3000);
    starPos[i*3+1]=seeded(i*97)*1250-80;
    starPos[i*3+2]=-seeded(i*53)*2900;
  }
  const starGeo=new THREE.BufferGeometry();
  starGeo.setAttribute('position',new THREE.BufferAttribute(starPos,3));
  const stars=new THREE.Points(starGeo,new THREE.PointsMaterial({color:'#cbb5ff',size:2.2,sizeAttenuation:true,transparent:true,opacity:.9}));
  stars.frustumCulled=false;group.add(stars);

  const heroGroup=new THREE.Group();group.add(heroGroup);
  const sceneryLayer=new THREE.Group();sceneryLayer.name='Distance-anchored continuous scenery';group.add(sceneryLayer);const taipeiRiverbank=createTaipeiRaceRoadside(sceneryLayer,group);
  let tokyo = null, branchRoad = null, marks = null, paintAtlas = null;
  function detachTokyo() {
    tokyo?.detach();
    tokyo?.root.removeFromParent();
    tokyo = null;
  }
  const kit=createSceneryKit(),tunnelKit=createTunnelKit(kit),chunks=new Map(),motion=createWorldTourMotion(kit,group,sceneryLayer,vehicles);
  const marketRearFrontage=createTaipeiMarketRearFrontage();
  let sceneryTrack=null,sceneryDetail=null,sceneryAuthored=false,rack=null,pooled=null,detailBlocks=null; // detailBlocks: one per chunk set, it keeps the neighbourhood plans
  function clearChunks(){releaseStaticPool(pooled);pooled=detailBlocks=null;for(const node of chunks.values())releaseChunk(node);chunks.clear();}
  function streamScenery(id,distance,quality,sections,authoredOpening){
    let changed=false;
    const level=quality==='low'?'low':quality==='medium'?'medium':'high';
    const centerChunk=Math.floor(Math.max(0,distance)/SCENERY_CHUNK_METRES);
    if(sceneryTrack!==id||sceneryDetail!==level||sceneryAuthored!==authoredOpening){
      clearChunks();sceneryTrack=id;sceneryDetail=level;sceneryAuthored=authoredOpening;
    }
    const [behind,ahead]=level==='high'?[3,10]:level==='medium'?[2,9]:[2,7];
    const start=Math.max(0,centerChunk-behind);
    const end=centerChunk+ahead;
    for(const [index,node] of chunks){
      if(index<start||index>end){releaseChunk(node);chunks.delete(index);changed=true;}
    }
    for(let index=start;index<=end;index++){
      if(chunks.has(index))continue;
      changed=true;
      const chunk=new THREE.Group();chunk.name='world-tour-'+id+'-chunk-'+index;chunk.userData.chunkIndex=index;
      const authoredTerrain = !endlessActive || useEndlessOpeningScenery(authoredOpening,index*SCENERY_CHUNK_METRES);
      const rooted=[];
      for(const item of [...detailPlan(id,index,level,true,authoredTerrain),...detailSetPlan(id,index,level,detailBlocks??=id==='tokyo'?tokyoDetailBlocker(landmarkBlocker(id)):landmarkBlocker(id),true,authoredTerrain)]){
        const solid = id === 'tokyo' && solidParts(id, item).length > 0;
        if (tokyo?.active && !solid && (['train', 'rail-viaduct', 'night-shop', 'sign-stack'].includes(item.kind) || tokyoKitBlocks(item, level === 'high'))) continue;
        if (id === 'tokyo' && authoredTerrain && !solid && blocksTokyoBranch(item)) continue;
        const prop = useAuthoredStaticProp(id,item,level,authoredTerrain,solidParts)
          ? kit.build(id,item.kind,item.size,true)
          : tokyoStreamedProp(kit, tokyo?.active ? tokyo : undefined, id, item, level, authoredTerrain);
        kit.place(prop,id,item.distance,item.side*item.offset,
          terrainHeight(id,item.distance,item.side,item.offset,level==='low'&&authoredTerrain),authoredTerrain);
        if(id==='taipei'&&level!=='low'&&authoredTerrain)marketRearFrontage.apply(prop,id,level,true,item);
        if(id==='coastal')fitCoastalWindwardFlakes(prop,id,item,level,authoredTerrain,terrainHeight);
        if(item.kind==='coastal-scrub')rooted.push(prop);else chunk.add(prop);
      }
      const earth=kit.terrain(id,index,level==='low',true,tokyo?.active ? (level==='medium'?'medium':'high')+(tokyo.roadsideKitted&&authoredTerrain?'-kit':'') : null,true,authoredTerrain,level);
      if(earth){if(rooted.length)appendCoastalScrubToBank(earth,rooted);chunk.add(earth);}
      const from = index * SCENERY_CHUNK_METRES, to = from + SCENERY_CHUNK_METRES;
      const flat = marks && tokyo?.active && level !== 'low' && tokyoRoadDecalMesh(marks, from, to);
      const paint = id === 'tokyo' && authoredTerrain && paintAtlas && tokyoRoadMarkingMesh(paintAtlas, from, to, !!tokyo?.active);
      if (flat) chunk.add(flat);
      if (paint) chunk.add(paint);
      chunk.add(tunnelKit.buildChunk(id,index,sections,!!tokyo?.active,level==='low',authoredTerrain));
      // One-time static batching keeps every model/material, greatly reducing
      // draw calls while the level streams through the camera.
      const stats=batchStaticChunk(chunk,3,id==='taipei'?60:Infinity);
      chunk.userData.batchStats=stats;
      sceneryLayer.add(chunk);chunks.set(index,chunk);
    }
    if(changed)pooled=poolStaticChunks(sceneryLayer,chunks.values(),pooled,
      id==='taipei'&&level==='high'&&!endlessActive ? taipeiOpeningPoolBucket : 2,
      id==='taipei' ? 60 : Infinity,id==='taipei'||(id==='alpine'&&level!=='low'&&!endlessActive));
  }
  const boostGroup=new THREE.Group();boostGroup.name='Playable speed tunnel';group.add(boostGroup);
  const portalGeo=new THREE.TorusGeometry(13,0.36,8,48);
  const portalMat=new THREE.MeshBasicMaterial({color:'#7296a1',toneMapped:true});
  const portalSecondary=new THREE.MeshBasicMaterial({color:'#b1a080',toneMapped:true});
  const glassMat=new THREE.MeshStandardMaterial({color:'#2dddf3',emissive:'#0c5b77',
    metalness:.08,roughness:.7,transparent:true,opacity:.1,depthWrite:false,side:THREE.DoubleSide});
  const sideGlass=new THREE.InstancedMesh(cube,glassMat,32);
  const ceilingGlass=new THREE.InstancedMesh(cube,glassMat,16);
  sideGlass.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  ceilingGlass.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  for(const panel of [sideGlass,ceilingGlass]){panel.frustumCulled=false;boostGroup.add(panel);}
  const portals=Array.from({length:16},(_,i)=>{
    const root=new THREE.Group();root.name='Energy hoop '+i;
    const halo=new THREE.Mesh(portalGeo,i%3===0?portalSecondary:portalMat);
    halo.position.y=3.2;root.add(halo);
    const crown=new THREE.Mesh(cube,i%3===0?portalSecondary:portalMat);
    crown.position.set(0,17.25,0);crown.scale.set(10,.28,.36);root.add(crown);
    boostGroup.add(root);return root;
  });
  const arrowGroup=new THREE.Group();group.add(arrowGroup);
  const boostArrows=Array.from({length:18},()=>{
    const root=new THREE.Group();
    for(const side of [-1,1]){
      const slash=new THREE.Mesh(cube,portalMat);
      slash.position.set(side*2.6,.055,0);
      slash.scale.set(.35,.065,5.6);
      slash.rotation.y=side*.62;root.add(slash);
    }
    arrowGroup.add(root);return root;
  });
  const crosswalk=createTokyoCrosswalk(cube,stripeMat), tokyoPaint=createTokyoLanePaint(geometry,ROWS,STEP);
  group.add(crosswalk,tokyoPaint.mesh);

  const dummy=new THREE.Object3D(),basis=new THREE.Matrix4(),world=new THREE.Vector3();
  let active=null, heroMaterials=[],cachedOrigin=null,cachedQuality=null,homeId=null,homeOrigin=null,homePoint=null,cachedTunnel=null,cachedCosmicPreview=false;
  // One home sample per rebuild origin; callers pass the frame they already hold (its point is the centreline at s).
  const local=(id,s,x=0,y=0,origin=0,f=trackFrame(id,clamped(id,s),endlessActive),c=f.point)=>{
    if(homeId!==id||homeOrigin!==origin){homeId=id;homeOrigin=origin;homePoint=trackPoint(id,clamped(id,origin),endlessActive);}
    return [c.x-homePoint.x+f.right[0]*x+f.up[0]*y,c.y-homePoint.y+f.right[1]*x+f.up[1]*y,c.z-homePoint.z+f.right[2]*x+f.up[2]*y];
  };
  const pose=(target,id,s,x,y,origin,f=trackFrame(id,clamped(id,s),endlessActive))=>{
    basis.makeBasis(vec(f.right),vec(f.up),vec(f.forward).negate());
    target.position.fromArray(local(id,s,x,y,origin,f));
    target.quaternion.setFromRotationMatrix(basis);
  };
  const instance=(mesh,index,id,s,x,y,size,origin,f)=>{
    pose(dummy,id,s,x,y,origin,f);dummy.scale.set(...size);dummy.updateMatrix();
    mesh.setMatrixAt(index,dummy.matrix);
  };
  const clearHeroes=()=>{
    for(const mat of heroMaterials)mat.dispose();heroMaterials=[];
    for(const hero of heroGroup.children)hero.traverse(o=>{if(o.userData.ownGeometry)o.geometry.dispose();}); // merged landmark buffers
    while(heroGroup.children.length)heroGroup.remove(heroGroup.children[0]);
  };
  function configure(id, detailedHero=false){
    if(id===active)return;
    clearHeroes();clearChunks();sceneryTrack=null;active=id;
    if (id === 'tokyo') paintAtlas ??= createTokyoRoadMarkingMaterial();
    if (rack) releaseChunk(rack);
    rack = buildShaderRack(id, kit, tunnelKit, marks, paintAtlas, {parent:sceneryLayer,extra:id==='taipei'?taipeiRiverbank.shaderSample():undefined});
    cachedOrigin=null;cachedQuality=null; // theme switch must invalidate world geometry
    const theme=WORLD_THEMES[id];
    roadMat.color.set(ROAD_CHARACTER[id].pavement);
    roadMat.roughness=ROAD_CHARACTER[id].roughness;roadMat.metalness=ROAD_CHARACTER[id].metalness;
    glowMat.color.set(ROAD_CHARACTER[id].edge);
    stripeMat.color.set(ROAD_CHARACTER[id].lane);
    shoulderMat.map=id==='tokyo' ? (pavingTile ??= createTokyoPavingTile())
      : id==='taipei' ? (taipeiPavingTile ??= createTaipeiSidewalkTile()) : null;
    shoulderMat.roughnessMap=id==='tokyo' ? shoulderMat.map : null;
    shoulderMat.needsUpdate=true;
    shoulderMat.color.set(id==='taipei'?'#ffffff':ROAD_CHARACTER[id].shoulder);
    portalMat.color.set(id==='cosmic'?'#688b9a':id==='tokyo'?'#55c6d7':'#9b9587');
    portalSecondary.color.set(id==='cosmic'?'#8b819f':id==='tokyo'?'#dd83c5':'#aa9b83');
    glassMat.color.set(ROAD_CHARACTER[id].edge);
    architectureMat.color.set(theme.buildings);
    terrainMat.color.set(theme.rock);
    windowMat.color.set(theme.prop==='neon'?'#ff68be':theme.prop==='city'?'#ffdc9b':'#b7eaff');
    water.visible=theme.prop==='coast';
    stars.visible=theme.prop==='space';
    skyline.visible=windows.visible=false; // Retired looping cube skyline; authored chunks replace it.
    terrain.visible=false; // Retired looping conical mountain placeholders.
    asteroids.visible=false; // Distance-anchored debris now comes from the scenery kit.
    crosswalk.visible=tokyoPaint.mesh.visible=id==='tokyo';
    roadEdges.visible=laneMarks.visible=!crosswalk.visible;
    for(const item of theme.landmarks){
      const hero=makeWorldTourHero(id,item,detailedHero,theme);
      // Independent landmark LODs own their geometry and retain the canonical entry.
      heroGroup.add(hero);
      hero.traverse(object=>{if(object.isMesh)heroMaterials.push(object.material);});
    }
  }
  return {
    road, sceneryLayer,
    detailedLook: {
      attachKit(source, part) {
        tokyo ??= createTokyoScenery(() => tunnelKit.lining);
        tokyo.attach(source, part);
        group.add(tokyo.root);
      },
      detachKit: detachTokyo, infra: motion.infra, traffic: motion.traffic,
      show(on, sunny) {
        motion.shopFallback.light(sunny); if (!tokyo) return;
        const previous = tokyo.active;
        tokyo.show(on, sunny);
        if (previous !== tokyo.active) { clearChunks(); cachedOrigin = null; }
      },
      // The concrete set joined or left (outside a race): rebuild the lined chunks and the rack that warms them.
      line(material) { tunnelKit.line(material); tokyo?.surface(); active = null; }, marks(material) { marks = material; active = null; },
      pave(material) {
        if (material) { material.side = THREE.DoubleSide; material.envMap = roadEnvironment; material.envMapIntensity = .12; material.color.set('#8993a1'); material.name = 'tokyo_asphalt'; }
        road.material = material ?? roadMat; branchRoad?.pave(road.material);
      },
    },
    update(id,distance,quality='high',sections=[],time=0,reducedMotion=false,endless=false,seed=0,liveRace=false,hasReferencePlanet=false,preview=false,preset='track',authoredOpening=false){
      if (!Object.hasOwn(WORLD_THEMES, id)) { group.visible = false; return; }
      if(endlessActive!==endless){cachedOrigin=null;homeOrigin=null;clearChunks();}
      const detailedHero=!endless&&((id==='coastal'&&quality!=='low')||(id==='alpine'&&(quality==='medium'||quality==='high')));
      endlessActive=endless; configure(id,detailedHero);
      if((id==='coastal'||id==='alpine')&&syncWorldTourHeroLook(heroGroup,id,detailedHero,heroMaterials,WORLD_THEMES[id]))cachedOrigin=null;
      group.visible=true;
      const theme=WORLD_THEMES[id],low=quality==='low',landscape=theme.prop;
      // The world is authored in camera-relative coordinates. Moving the
      // *entire group* by the centreline delta is exact; regenerating every
      // static InstancedMesh/road vertex each animation frame is not.
      // Before: >1000 CPU transforms + GPU instance-buffer uploads per frame.
      // Now: only when travelling into the next 12 m road sector.
      const origin=Math.floor(Math.max(0,distance)/STEP)*STEP, start=Math.max(0,origin-160);
      setAtlasRoadSurface(roadMat,endless?'':id,quality,-1,NaN,start); marketGlaze(id,preset,quality,endless||preview,start);
      const home=trackPoint(id,origin,endlessActive),current=trackPoint(id,distance,endlessActive);
      group.position.set(home.x-current.x,home.y-current.y,home.z-current.z);
      sceneryLayer.position.set(-home.x,-home.y,-home.z);
      if (crosswalk.visible) crosswalk.position.copy(sceneryLayer.position);
      if (id === 'tokyo' && !branchRoad) { branchRoad = createTokyoShortcutRoad(road.material); group.add(branchRoad.group); }
      branchRoad?.update(id === 'tokyo' && !endless, sceneryLayer.position, current, liveRace && quality === 'medium');
      streamScenery(id,distance,quality,sections,authoredOpening); taipeiRiverbank.update(id,distance,quality,time,reducedMotion,endless);
      motion.update(id,distance,quality,time,reducedMotion,endless,!!tokyo?.active,seed,tokyo?.hasShopKit);
      if (tokyo?.active) { tokyo.root.position.copy(sceneryLayer.position); const kitted=tokyo.roadsideKitted; tokyo.stream(distance,quality,time,seed,reducedMotion,endlessActive); if(kitted!==tokyo.roadsideKitted){clearChunks();cachedOrigin=null;} } // the streets drop or restore their facades
      const tunnel=sections.find(s=>s.type==='boost-tunnel' && Math.abs(distance-(s.from+s.to)/2)<(id==='tokyo'?1300:1500));
      const cosmicPreview=id==='cosmic'&&preview;
      const rebuild=cachedOrigin!==origin||cachedQuality!==quality||cachedTunnel!==tunnel?.from||cachedCosmicPreview!==cosmicPreview;
      if(rebuild){
        cachedOrigin=origin;cachedQuality=quality;cachedTunnel=tunnel?.from;cachedCosmicPreview=cosmicPreview;
        for(let i=0;i<=ROWS;i++){
        const s=start+i*STEP,f=drawnFrame(id,s);
        for(let side=0;side<2;side++){
          const index=(i*2+side)*3;
          positions.set(local(id,s,side?HALF:-HALF,0,origin,f),index);
          normals.set(f.up,index);
          geometry.attributes.uv.setXY(i*2+side,side,(s-start+start%ROAD_UV_METRES)/ROAD_UV_METRES);
        }
        if(i===ROWS)continue;
        const a=i*2,k=i*6;
        const hole=sections.some(entry=>entry.type==='gap'&&s+STEP/2>=entry.from&&s+STEP/2<entry.to);
        indices.set(hole?[a,a,a,a,a,a]:[a,a+1,a+2,a+1,a+3,a+2],k);
        const character=ROAD_CHARACTER[id].markings, edgeFrame=drawnFrame(id,s+STEP*.5);
        placeWorldTourRoadEdges(roadEdges,shoulders,instance,id,character,i,s+STEP*.5,origin,STEP,edgeFrame,!low&&!endless);
        if(laneMarks.visible)placeWorldTourLaneMarks(laneMarks,instance,id,character,i,s,origin,ROWS,STEP);
      }
      appendWorldTourDetailMarks(laneMarks,instance,id,start,start+ROWS*STEP,origin,quality,endless);
      if(tokyoPaint.mesh.visible)tokyoPaint.update(start);
      geometry.attributes.position.needsUpdate=geometry.attributes.normal.needsUpdate=geometry.index.needsUpdate=true;
      geometry.attributes.uv.needsUpdate=true;
      roadEdges.instanceMatrix.needsUpdate=shoulders.instanceMatrix.needsUpdate=laneMarks.instanceMatrix.needsUpdate=true;
      // Retired generic roadside box/cone instances are not rendered.
      // Authored, persistent 120m chunks are streamed independently above.
      skyline.count=windows.count=terrain.count=asteroids.count=0;
      placeWorldTourLandmarks(heroGroup,id,pose,origin,!low&&!endless,low&&!endless,!cosmicPreview);
      if(water.visible)water.position.set(0,COASTAL_SEA_LEVEL-home.y,-450); // Fixed sea level in world coordinates.
      }
      updateWorldTourHeroVisibility(heroGroup,distance,time,reducedMotion||low||endless,!!tokyo?.active,hasReferencePlanet);
      water.visible=landscape==='coast';
      if(water.visible){styleWater(low,endless);animateWater(current.x,current.z,time,reducedMotion);}
      if(stars.visible){
        stars.position.set(0,0,0);stars.geometry.setDrawRange(0,low?400:quality==='medium'?800:Infinity); // Fewer stars on weaker tiers.
        stars.rotation.y=reducedMotion?0:Math.sin(time*.015)*.015;
      }
      // Physical driving reward is granted by game.js; portals are only the
      // matching visible markers along the main driving lane.
      boostGroup.visible=!!tunnel;
      arrowGroup.visible=boostGroup.visible && (id==='tokyo'||id==='cosmic');
      sideGlass.visible=ceilingGlass.visible=id==='tokyo';
      if(tunnel){
        if(rebuild){
          const spacing=(tunnel.to-tunnel.from)/(portals.length-1);
          sideGlass.count=low?16:32;ceilingGlass.count=low?8:16;
          for(let i=0;i<portals.length;i++){
            const s=tunnel.from+i*spacing; pose(portals[i],id,s,0,0,origin); if(!sideGlass.visible)continue;
            const mid=Math.min(tunnel.to,s+spacing*.45);
            for(const side of [-1,1]){
              instance(sideGlass,i*2+(side===1?1:0),id,mid,side*12.65,6.8,[.35,12.5,spacing],origin);
            }
            instance(ceilingGlass,i,id,mid,0,16.15,[24,.25,spacing],origin);
          }
          if(sideGlass.visible)sideGlass.instanceMatrix.needsUpdate=ceilingGlass.instanceMatrix.needsUpdate=true;
          for(let i=0;i<boostArrows.length;i++){
            const s=tunnel.from+12+i*(tunnel.to-tunnel.from-24)/boostArrows.length;
            pose(boostArrows[i],id,s,0,0,origin);
          }
        }
        if(boostGroup.visible){
          for(let i=0;i<portals.length;i++){
            const s=tunnel.from+i*(tunnel.to-tunnel.from)/(portals.length-1);
            // Realistic alpine rock bores and coastal/Taipei arcades have no
            // identical high-intensity rings. Distinct tunnel architecture is
            // built from absolute-distance tunnel sections by tunnelKit.
            const enabled=id==='cosmic'||id==='tokyo';
            portals[i].visible=s>=distance-150&&s<=distance+1400&&(i%(id==='cosmic'?4:5)===0||!low&&i===1);
            portals[i].children.forEach(mesh=>{mesh.visible=enabled;});
            const twinkle=reducedMotion?1:1+.045*Math.sin(time*3.5+i*.8);
            portals[i].scale.setScalar(twinkle);
          }
          for(let i=0;i<boostArrows.length;i++){
            const s=tunnel.from+12+i*(tunnel.to-tunnel.from-24)/boostArrows.length;
            boostArrows[i].visible=s>distance-70&&s<distance+1250&&!low;
          }
        }
      }
    },
    landmarks(){return tokyo?.active ? [tokyo.tower] : heroGroup.children;},
    hide(){group.visible=false;motion.parkAlpineTrain();},
    dispose(){
      branchRoad?.dispose();detachTokyo();motion.dispose();clearHeroes();clearChunks();marketRearFrontage.dispose();kit.dispose();tunnelKit.dispose();group.removeFromParent();
      geometry.dispose();roadMat.dispose();glowMat.dispose();architectureMat.dispose();windowMat.dispose();terrainMat.dispose();stripeMat.dispose();shoulderMat.dispose();
      taipeiPavingTile?.dispose();
      pavingTile?.dispose();paintAtlas?.dispose();crosswalk.dispose();tokyoPaint.dispose();roadEdges.dispose();shoulders.dispose();laneMarks.dispose();skyline.dispose();windows.dispose();terrain.dispose();asteroids.dispose();
      if(rack)releaseChunk(rack);
      taipeiRiverbank.dispose();water.geometry.dispose();water.material.dispose();starGeo.dispose();stars.material.dispose();portalGeo.dispose();portalMat.dispose();portalSecondary.dispose();glassMat.dispose();sideGlass.dispose();ceilingGlass.dispose();
    },
  };
}
