import * as THREE from 'three';
import { updateScenicFlow } from '../scenic-flame.ts';
import { SKYFALL_COURSE, SKYFALL_GROUND_PATH, getSkyfallEdgeLength } from './skyfall-archipelago.ts';
import { createRoadRunout } from '../road-runout.ts';
import { COLORS, sampleSkyfallRoad, makeRoad, addRoadDetails, addLandingGuides, addTakeoffGuides, addRealObstacles, type Tier } from './skyfall-world-roads.ts';
import { addBridgeRibs, addFloatingIslands, addLandmarks, addCloudOcean } from './skyfall-world-landmarks.ts';
import { addSkyfallCableBridge } from './skyfall-bridge-dressing.ts';
import { addSkyfallGapPlinths } from './skyfall-gap-plinths.ts';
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
  const chunks = new Map<string, THREE.Group>();
  const cascade = addLandmarks(group);
  if (kit) dressSkyfallKit(group, kit);
  const clouds = addCloudOcean(group, quality);
  let disposed = false;

  function unload(key: string): void {
    const chunk = chunks.get(key);
    if (!chunk) return;
    chunk.traverse(obj => {
      if (!(obj instanceof THREE.Mesh)) return;
      if (obj instanceof THREE.InstancedMesh) obj.dispose();
      if (isSkyfallKitMesh(obj)) return; // geometry and material belong to the model cache
      obj.geometry.dispose();
      for (const material of Array.isArray(obj.material) ? obj.material : [obj.material]) {
        if (material !== ground && material !== air) material.dispose();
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
      const road = new THREE.Mesh(makeRoad(edgeId, start, end),
        edge.mode === 'air' ? air : ground);
      road.name = `Skyfall ${edgeId} banked playable road`;
      chunk.add(road);
      addRoadDetails(chunk, edgeId, start, end, quality);
      addBridgeRibs(chunk, edgeId, start, end, quality);
      addSkyfallCableBridge(chunk, edgeId, start, end);
      addFloatingIslands(chunk, quality, edgeId, start, end);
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
      ground.dispose();
      air.dispose();
      group.clear();
    },
  };
}
