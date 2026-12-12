import * as THREE from 'three';
import { updateScenicFlow } from '../scenic-flame.ts';
import type { VfxQuality as Tier } from '../vfx-settings.ts';
import { addSkyfallCloudOcean } from './skyfall-cloud-ocean.ts';
import { addSkyfallTurfVines, createSkyfallFlightTurf, tintSkyfallTurf } from './skyfall-island-turf.ts';
import { shadeSkyfallIslandStone } from './skyfall-island-lithology.ts';
import { addSkyfallCascades } from './skyfall-cascades.ts';
import { SKYFALL_COURSE, SKYFALL_GROUND_PATH, getSkyfallEdgeLength } from './skyfall-archipelago.ts';
import { createRoadRunout } from '../road-runout.ts';
import { addSkyfallCableBridge, createSkyfallBridgeMaterial } from './skyfall-bridge-dressing.ts';
import { constrainSkyfallIslandY } from './skyfall-island-clearance.ts';
import { createSkyfallFlightCliff, placeSkyfallFlightSilhouettes, skyfallFlightSilhouettes } from './skyfall-flight-silhouettes.ts';
import { addSkyfallGapPlinths } from './skyfall-gap-plinths.ts';
import { addSkyfallOuterRail } from './skyfall-descent-rail.ts';
import { addSkyfallCurvedCliff } from './skyfall-curved-cliff.ts';
import { applySkyfallRoadFinish } from './skyfall-road-finish.ts';


function createSkyfallIslandAssets(quality: Tier) {
  const strata = new THREE.ConeGeometry(1,1.7,11,3);
  const positions = strata.getAttribute('position');
  const bandColors = [0x929387,0x747c77,0x88887b,0x596777].map(hex => new THREE.Color(hex));
  const swatches = new Float32Array(positions.count * 3);
  // This cone is flipped by its instances: original bottom rim is turf-side.
  for (let i = 0; i < positions.count; i++) {
    const x=positions.getX(i), y=positions.getY(i), z=positions.getZ(i);
    const band = Math.round((y + .85) * 3 / 1.7);
    const angle = Math.atan2(x,z);
    const layers = .5+.5*Math.sin(angle*3+band*1.92)*Math.cos(angle*5-band*1.73);
    const inward = 1 - layers*(band===0 ? .036 : .20+band*.055);
    positions.setXYZ(i,x*inward,y,z*inward);
    const tint = .82+.20*layers;
    const color = bandColors[band];
    swatches.set([color.r*tint,color.g*tint,color.b*tint],i*3);
  }
  strata.computeVertexNormals();
  strata.setAttribute('color', new THREE.BufferAttribute(swatches,3));
  const turf = new THREE.CylinderGeometry(1,1.04,.065,13);
  const layered = quality !== 'low';
  if(layered){tintSkyfallTurf(turf);addSkyfallTurfVines(turf);}
  const stone = new THREE.MeshStandardMaterial({vertexColors:true,roughness:.96,flatShading:true});
  const grass = new THREE.MeshStandardMaterial({color:layered?0xffffff:0x70a797,vertexColors:layered,roughness:.98,flatShading:true});
  if(layered)shadeSkyfallIslandStone(stone);
  return { strata, turf, stone, grass, flightTurf:layered?createSkyfallFlightTurf(turf):null, flightStrata:layered?createSkyfallFlightCliff():null };
}

// Local approach stations, left-bank offsets, exposed heights, and footprints.
const APPROACH_CRAGS = [
  [160,-66,20,15,21], [195,-72,31,18,26], [232,-79,23,17,23],
  [656,-66,16,16,21], [698,-79,29,19,28], [740,-71,22,16,25], [719,-80,20,18,27],
  [1384,-72,18,18,27], [1400,-78,26,20,26], [1440,-72,22,16,28], [1484,-77,16,18,24],
  // Visible from the 1.476 km approach, beyond the already passed rock ledge.
  [1502,-68,23,13,20], [1519,-61,31,14,20], [1538,-58,25,15,19],
] as const;

// Distant silhouettes around the waterfall descent and finish, outside both playable branches.
const DESCENT_CRAGS = [
  [812,-94,34,26,31], [829,133,44,36,39],
  [1525,-111,34,39,37], [1570,145,46,33,43],
] as const;

function addFloatingIslands(group: THREE.Group, quality: Tier,
  edgeId: string, start: number, end: number, assets: ReturnType<typeof createSkyfallIslandAssets>): void {
  const isGround=SKYFALL_GROUND_PATH.some(id=>id===edgeId);
  const flight=skyfallFlightSilhouettes(edgeId,start,end,quality);
  if(!isGround&&!flight.length)return;
  const samples: { point: THREE.Vector3; index: number }[] = [];
  const spacing = quality === 'low' ? 930 : quality === 'medium' ? 670 : 490;
  const len = getSkyfallEdgeLength(edgeId);
  let index = 0;
  for (let s = 100; isGround && s < len - 80; s += spacing) {
    if (s >= start && s < end) {
      const f = sampleSkyfallRoad(edgeId, s);
      samples.push({ point: framePoint(f, ((index % 3) - 1) * 95, -22), index });
    }
    index++;
  }
  if (!samples.length && !flight.length) return;
  const authoredCrags=edgeId==='approach'?APPROACH_CRAGS:edgeId==='descent'?DESCENT_CRAGS:[];
  const crags=quality==='low'?[]:authoredCrags.filter(([s])=>start<=s&&s<end);
  const rock = new THREE.InstancedMesh(flight.length?assets.flightStrata!:assets.strata,assets.stone,samples.length+crags.length+flight.length);
  const grass = new THREE.InstancedMesh(flight.length?assets.flightTurf!:assets.turf,assets.grass,samples.length+crags.length+flight.length);
  rock.userData.baseIslandCount=grass.userData.baseIslandCount=samples.length;
  const treesPerIsland = quality === 'low' ? 3 : quality === 'medium' ? 6 : 10;
  const trees = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({color: COLORS.foliage, roughness: 1, flatShading: true}), samples.length * treesPerIsland);
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(.35,.65,1,5), new THREE.MeshStandardMaterial({color:0x826b53,roughness:1}), samples.length * treesPerIsland);
  const relics = new THREE.InstancedMesh(new THREE.CylinderGeometry(.7,1,1,6), new THREE.MeshStandardMaterial({color: COLORS.relic, roughness:.9,flatShading:true}), samples.length * 3);
  const m=new THREE.Object3D();
  samples.forEach(({point,index},i)=>{
    const radius=quality==='low'?120:145+(index%5)*25;
    const surfaceY = constrainSkyfallIslandY(point.x, Math.min(point.y + 12, nearbyRoadHeights(point, radius * 1.18).min - 22), point.z, radius);
    const hangingHeight = 80 + (index % 3) * 30;
    m.position.copy(point); m.position.y = surfaceY - hangingHeight * .85;
    m.rotation.set(Math.PI,0,0); m.scale.set(radius,hangingHeight,radius);
    m.updateMatrix();rock.setMatrixAt(i,m.matrix);
    m.position.copy(point);m.position.y=surfaceY;
    m.rotation.set(0,0,0);m.scale.set(radius*.94,1,radius*.94);
    m.updateMatrix();grass.setMatrixAt(i,m.matrix);
    for (let j = 0; j < treesPerIsland; j++) {
      const angle=j*2.39996+index*1.7, share=.28+.12*(j%4), h=4+j%3, k=i*treesPerIsland+j;
      m.position.set(point.x+Math.cos(angle)*radius*share,surfaceY+h*.45,point.z+Math.sin(angle)*radius*share*.85);
      m.rotation.set(0,angle,0);m.scale.set(1,h,1);m.updateMatrix();trunks.setMatrixAt(k,m.matrix);
      m.position.y=surfaceY+h+2.5;m.scale.set(3.8,h*.9,3.6);m.updateMatrix();trees.setMatrixAt(k,m.matrix);
    }
    for (let j=0;j<3;j++) {
      m.position.set(point.x+(j-1)*12,surfaceY+5,point.z-radius*.38);
      m.rotation.set(0,index*.7,0);m.scale.set(3.5,10,3.5);m.updateMatrix();relics.setMatrixAt(i*3+j,m.matrix);
    }
  });
  // Linked, flat-topped crags expose the rock strata above the same island's
  // rim. Both the crags and their turf caps reuse the existing two draw batches.
  crags.forEach(([station,lateral,top,width,depth],i)=>{
    const f=sampleSkyfallRoad(edgeId,station);
    const heading=Math.atan2(f.forward[0],-f.forward[2])+.21*Math.sin(station);
    const index=samples.length+i;
    const cap=framePoint(f,lateral,top);
    const lowered=edgeId==='descent'
      ? constrainSkyfallIslandY(cap.x,cap.y,cap.z,Math.max(width,depth)*1.06)-cap.y : 0;
    m.position.copy(framePoint(f,lateral,(top-38)*.5));
    m.position.y+=lowered;
    m.rotation.set(0,heading,0);
    m.rotateX(Math.PI);
    m.scale.set(width,(top+38)/1.7,depth);
    m.updateMatrix();
    rock.setMatrixAt(index,m.matrix);
    m.position.copy(cap); m.position.y+=lowered;
    m.rotation.set(0,heading,0);
    m.scale.set(width*.94,1,depth*.94);
    m.updateMatrix();
    grass.setMatrixAt(index,m.matrix);
  });
  placeSkyfallFlightSilhouettes(rock,grass,samples.length+crags.length,edgeId,flight,framePoint,m);
  rock.userData.flightIslandCount=grass.userData.flightIslandCount=flight.length;
  rock.name='Skyfall playable hanging island meshes';
  grass.name='Skyfall playable island terraces';
  rock.instanceMatrix.needsUpdate=grass.instanceMatrix.needsUpdate=true;
  trees.name='Skyfall island terrace groves'; trunks.name='Skyfall terrace tree trunks'; relics.name='Skyfall ancient terrace relics'; relics.userData.kitNode='relic_pillar';
  trees.instanceMatrix.needsUpdate=trunks.instanceMatrix.needsUpdate=relics.instanceMatrix.needsUpdate=true;
  group.add(rock,grass,trees,trunks,relics);
}

function addLandmarks(group: THREE.Group, detailed:boolean): THREE.ShaderMaterial {
  const cascade = addSkyfallCascades(group,detailed);
  const stone=new THREE.MeshStandardMaterial({color:0x9aadaf,roughness:1,flatShading:true});
  const glow=new THREE.MeshBasicMaterial({color:0xa7ecff,transparent:true,opacity:.48,depthWrite:false});
  for(const [id,ratio,radius] of [
    ['midway-one',.62,105],['midway-two',.48,84],['descent',.26,69],
  ] as const) {
    const f=sampleSkyfallRoad(id,getSkyfallEdgeLength(id)*ratio);
    const ring=new THREE.Group();ring.name='Skyfall giant stone sky ring';ring.userData.kitNode=`sky_ring_${radius}`;
    ring.position.copy(framePoint(f,145,radius+20));
    ring.position.y = Math.max(ring.position.y, nearbyRoadHeights(ring.position, radius + 9).max + radius + 24);
    ring.rotation.y=Math.atan2(f.forward[0],-f.forward[2]);
    ring.add(new THREE.Mesh(new THREE.TorusGeometry(radius,8,9,44),stone));
    const rim=new THREE.Mesh(new THREE.TorusGeometry(radius+.7,1.1,4,44),glow);
    rim.position.z=7;ring.add(rim);
    group.add(ring);
  }
  const beamMat=new THREE.MeshBasicMaterial({color:0xe3f6ff,transparent:true,opacity:.10,
    depthWrite:false,side:THREE.DoubleSide});
  for (let i=0;i<6;i++) {
    const f=sampleSkyfallRoad('midway-two',Math.min(getSkyfallEdgeLength('midway-two'),250+i*340));
    const beam=new THREE.Mesh(new THREE.CylinderGeometry(11,78,460,9,1,true),beamMat);
    beam.name='Skyfall volumetric sky beam';
    beam.position.copy(framePoint(f,200+i%2*140,220));group.add(beam);
  }
  // Visual only: the shared CourseGraph engine will own signed gate crossing.
  const checkpointMaterial = new THREE.MeshBasicMaterial({color:0x98f0ff});
  const checkpointGeometry = new THREE.TorusGeometry(22, 1.8, 8, 32);
  for (const nodeId of SKYFALL_COURSE.checkpoints) {
    const finish = nodeId===SKYFALL_COURSE.finish;
    // The gantry already marks the signed finish. Keep the old gold ring on Low only.
    if(finish&&detailed)continue;
    const arriving = SKYFALL_COURSE.edges.find(edge => edge.to === nodeId && edge.mode === 'ground')!;
    const end = sampleSkyfallRoad(arriving.id, getSkyfallEdgeLength(arriving.id));
    const marker = new THREE.Group();
    marker.name = `Skyfall checkpoint marker ${nodeId}`;
    marker.position.set(end.point.x, end.point.y + 39, end.point.z);
    marker.rotation.y = Math.atan2(end.forward[0], -end.forward[2]);
    const ring = new THREE.Mesh(checkpointGeometry,
      finish ? new THREE.MeshBasicMaterial({color:0xffdb91}) : checkpointMaterial);
    ring.name = `Skyfall checkpoint ring ${nodeId}`;
    ring.userData.kitNode = nodeId === 'finish' ? 'finish_ring' : 'checkpoint_ring';
    marker.add(ring);
    group.add(marker);
  }
  return cascade;
}

import { COLORS, framePoint, sampleSkyfallRoad, makeRoad, nearbyRoadHeights, addRoadDetails, addLandingGuides, addTakeoffGuides, addRealObstacles } from './skyfall-world-roads.ts';
import { addBridgeRibs } from './skyfall-world-landmarks.ts';
import { dressSkyfallKit, isSkyfallKitMesh, type SkyfallKit } from './skyfall-kit.ts';

/** Scene-only assembly. Never creates a renderer, starts a loop, or owns race physics. */
const CHUNK_METERS = 420, RUNOUT = 'finish:runout';
type Focus = { edgeId: string; localS: number };

/** `kit`: the Blender landmark kit, drawn in place of the procedural buildings on Medium and High (never on Low). */
export function createSkyfallWorld(scene: THREE.Scene, quality: Tier = 'medium', offered: SkyfallKit | null = null) {
  const kit = quality === 'low' ? null : offered;
  const group = new THREE.Group();
  group.name = 'Skyfall playable world';
  scene.add(group);
  const ground = new THREE.MeshStandardMaterial({
    color: COLORS.ground, roughness: .91, side: THREE.DoubleSide, vertexColors: true,
  });
  const air = new THREE.MeshStandardMaterial({
    color: COLORS.air, roughness: .84, side: THREE.DoubleSide, vertexColors: true,
    polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, // shared fork pads: prefer ground deck in coplanar regions
  });
  const paintedRoad = quality !== 'low';
  if (paintedRoad) {
    applySkyfallRoadFinish(ground,false);
    applySkyfallRoadFinish(air,true);
  }
  const islands = createSkyfallIslandAssets(quality);
  const bridge = createSkyfallBridgeMaterial();
  const sharedGeometry = new Set<THREE.BufferGeometry>([islands.strata,islands.turf]);
  for(const geometry of [islands.flightStrata,islands.flightTurf])if(geometry)sharedGeometry.add(geometry);
  const sharedMaterials = new Set<THREE.Material>([ground,air,islands.stone,islands.grass,bridge]);
  const chunks = new Map<string, THREE.Group>();
  const cascade = addLandmarks(group,quality!=='low');
  if (kit) dressSkyfallKit(group, kit);
  const clouds = addSkyfallCloudOcean(group, quality, framePoint);
  let disposed = false;

  function unload(key: string): void {
    const chunk = chunks.get(key);
    if (!chunk) return;
    chunk.traverse(obj => {
      if (!(obj instanceof THREE.Mesh)) return;
      if (obj instanceof THREE.InstancedMesh) obj.dispose();
      if (isSkyfallKitMesh(obj)) return; // geometry and material belong to the model cache
      if (!sharedGeometry.has(obj.geometry)) obj.geometry.dispose();
      for (const material of Array.isArray(obj.material) ? obj.material : [obj.material]) {
        if (!sharedMaterials.has(material)) material.dispose();
      }
    });
    group.remove(chunk);
    chunk.clear();
    chunks.delete(key);
  }

  /** Pass camera and all rival positions; off-screen edges release their GPU data. */
  function setFocus(foci: readonly Focus[]): void {
    if (disposed) return;
    const wanted = new Set<string>();
    const include = (edgeId: string, index: number): void => {
      const count = Math.ceil(getSkyfallEdgeLength(edgeId) / CHUNK_METERS);
      if (index >= 0 && index < count) wanted.add(`${edgeId}:${index}`);
    };
    for (const focus of foci) {
      const edge = SKYFALL_COURSE.edges.find(e => e.id === focus.edgeId);
      if (!edge || !Number.isFinite(focus.localS)) continue;
      const length = getSkyfallEdgeLength(edge.id);
      const localS = Math.max(0, Math.min(length, focus.localS));
      const index = Math.min(Math.ceil(length / CHUNK_METERS) - 1,
        Math.floor(localS / CHUNK_METERS));
      // Draw ahead far enough for the chase camera, and retain nearby live chunks across boundary jitter.
      for (const step of [-1, 0, 1, 2]) include(edge.id, index + step);
      for (const key of chunks.keys()) {
        if (!key.startsWith(edge.id + ':')) continue;
        const k = Number(key.slice(edge.id.length + 1));
        if (Number.isInteger(k) && localS >= k * CHUNK_METERS - 2 * CHUNK_METERS - 45 && localS <= (k + 2) * CHUNK_METERS + 45) wanted.add(key);
      }
      // Common platforms remain present even with only the time-trial player.
      const twins=SKYFALL_COURSE.edges.filter(e=>e.id!==edge.id&&e.from===edge.from&&e.to===edge.to);
      for(const twin of twins){
        const count=Math.ceil(getSkyfallEdgeLength(twin.id)/CHUNK_METERS);
        if(localS<CHUNK_METERS){include(twin.id,0);include(twin.id,1);}
        if(length-localS<CHUNK_METERS){include(twin.id,count-1);include(twin.id,count-2);}
      }
      if (localS < CHUNK_METERS) {
        for (const previous of SKYFALL_COURSE.edges.filter(e => e.to === edge.from)) {
          include(previous.id, Math.ceil(getSkyfallEdgeLength(previous.id) / CHUNK_METERS) - 1);
        }
      }
      if (length - localS < CHUNK_METERS) {
        if (edge.to === SKYFALL_COURSE.finish) wanted.add(RUNOUT);
        for (const next of SKYFALL_COURSE.edges.filter(e => e.from === edge.to)) {
          include(next.id, 0);
        }
      }
    }
    for (const key of chunks.keys()) if (!wanted.has(key)) unload(key);
    for (const key of wanted) {
      if (chunks.has(key)) continue;
      if (key === RUNOUT) {
        // FINISH has no outgoing edge: the road runs on past it for two chunks (drawing only; rules/road-runout.md).
        const last = SKYFALL_GROUND_PATH[SKYFALL_GROUND_PATH.length - 1], end = sampleSkyfallRoad(last, getSkyfallEdgeLength(last));
        const runout = createRoadRunout({ ...end, point: [end.point.x, end.point.y, end.point.z] }, { width: end.width,
          length: 2 * CHUNK_METERS, road: { color: COLORS.ground, roughness: .91 },
          rail: COLORS.groundEdge, mark: COLORS.shoulder, bed: COLORS.fascia }).group;
        group.add(runout); chunks.set(key, runout); continue; // unload() frees it like any chunk
      }
      const separator = key.lastIndexOf(':');
      const edgeId = key.slice(0, separator);
      const index = Number(key.slice(separator + 1));
      const edge = SKYFALL_COURSE.edges.find(e => e.id === edgeId)!;
      const start = index * CHUNK_METERS;
      const end = Math.min(start + CHUNK_METERS, getSkyfallEdgeLength(edgeId));
      const chunk = new THREE.Group();
      chunk.name = `Skyfall streamed chunk ${key}`;
      const road = new THREE.Mesh(makeRoad(edgeId, start, end, paintedRoad),
        edge.mode === 'air' ? air : ground);
      road.name = `Skyfall ${edgeId} banked playable road`;
      chunk.add(road);
      addRoadDetails(chunk, edgeId, start, end, quality);
      addBridgeRibs(chunk, edgeId, start, end, quality);
      addSkyfallCableBridge(chunk, edgeId, start, end, bridge, !!kit);
      if(paintedRoad){
        addSkyfallOuterRail(chunk,edgeId,start,end,bridge);
        addSkyfallCurvedCliff(chunk,edgeId,start,end,islands.stone);
      }
      addFloatingIslands(chunk, quality, edgeId, start, end, islands);
      addRealObstacles(chunk, edgeId, start, end);
      addLandingGuides(chunk, edgeId, start, end);
      addTakeoffGuides(chunk, edgeId, start, end);
      addSkyfallGapPlinths(chunk, edgeId, start, end);
      if (kit) dressSkyfallKit(chunk, kit);
      group.add(chunk);
      chunks.set(key, chunk);
    }
  }

  setFocus([{ edgeId: 'approach', localS: 0 }]);
  return {
    group,
    setFocus,
    update(seconds: number, reducedMotion = false) {
      if (disposed) return;
      const time = Number.isFinite(seconds) ? seconds : 0;
      clouds.position.x = reducedMotion ? 0 : Math.sin(time * .035) * 18;
      updateScenicFlow(cascade,time,reducedMotion || quality === 'low');
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const key of Array.from(chunks.keys())) unload(key);
      group.removeFromParent(); // the shared CourseGraph host reparents this world under its single scene root
      const geometries = new Set<THREE.BufferGeometry>();
      const materials = new Set<THREE.Material>();
      group.traverse(obj => {
        if (obj instanceof THREE.Mesh) {
          if (obj instanceof THREE.InstancedMesh) obj.dispose();
          if (isSkyfallKitMesh(obj)) return;
          geometries.add(obj.geometry);
          for (const material of Array.isArray(obj.material) ? obj.material : [obj.material]) {
            materials.add(material);
          }
        }
      });
      geometries.forEach(geometry => geometry.dispose());
      materials.forEach(material => material.dispose());
      sharedGeometry.forEach(geometry => geometry.dispose());
      sharedMaterials.forEach(material => material.dispose());
      group.clear();
    },
  };
}
