import { hasStormlineDeckParapet, stormlineDeckParapetGeometry } from './stormline-deck-parapet.ts';
import * as THREE from 'three';
import { stormlineFloodFarBank } from './stormline-floodway.ts';
import { STORMLINE_MEGACITY, type Point3 } from './stormline-megacity.ts';
import { stormlineCanopyParts } from './stormline-canopies.ts';
import { stormlineEntryDrains, stormlineEntryStreetside, stormlineEntryWetLamps } from './stormline-entry-streetside.ts';
import { stormlineSubstationAnchors, stormlineSubstationParts, stormlineYardReplacesTower } from './stormline-substation.ts';
import { stormlineRoadLength } from './stormline-course-graph.ts';
import { addStormlineFacade } from './stormline-facade.ts';
import { createStormlineMarkMaterial, type StormlineCachedMarkKind, type StormlineSceneLattice } from './stormline-scene-lattice.ts';
import { createStormlineSignMaterial } from './stormline-sign-face.ts';
import { addWetReflections } from './stormline-road-material.ts';

/** The graph integrator supplies the SAME canonical road frame used for physics, AI and cameras. */
export interface CourseRoadFrame {
  point: Point3;
  right: Point3;
  up: Point3;
}
export type RoadSampler = (edgeId: string, localS: number) => CourseRoadFrame;
type Quality = 'low' | 'medium' | 'high';
const hash = (n: number) => { const x = Math.sin(n * 127.1 + 11.3) * 43758.5453; return x - Math.floor(x); };
const v3 = (point: Point3) => new THREE.Vector3(...point);
const curveStripeSpans: Partial<Record<string, [number, number]>> = {
  'hairpin-west': [50, 2150],
  'north-arterial': [24, 935],
};
// Absolute metres on hairpin-west, limited to the first road catchment downstream.
const floodExitGrates: [number, number] = [96, 600];
/** One streamable segment; add its group to the EXISTING world.js scene and dispose on eviction. */
type CityGeometry = {
  users: number; billboard: THREE.BoxGeometry; pier: THREE.CylinderGeometry; guide: THREE.BoxGeometry;
};
let cityGeometry: CityGeometry | undefined;
function retainCityGeometry() {
  const shared = cityGeometry ??= {users:0,billboard:new THREE.BoxGeometry(12,7,.8),
    pier:new THREE.CylinderGeometry(1.4,2,1,8),guide:new THREE.BoxGeometry(.65,3.2,.65)};
  shared.users++;
  return shared;
}
function releaseCityGeometry(shared: CityGeometry): void {
  if (--shared.users !== 0) return;
  cityGeometry=undefined;
  shared.billboard.dispose(); shared.pier.dispose(); shared.guide.dispose();
}

export function createStormlineChunk(edgeId: string, startS: number, endS: number,
  sample: RoadSampler, quality: Quality, stormFlash?: { value: number },
  facadeEnabled = { value: 1 }, lattice?: StormlineSceneLattice, gridForward?: Point3) {
  const edge = STORMLINE_MEGACITY.edges.find(item => item.id === edgeId);
  if (!edge) throw new Error(`Unknown Stormline edge ${edgeId}`);
  // Chunk boundaries use the SAME smooth arc-length metres as the canonical road sampler.
  const limit = stormlineRoadLength(edgeId);
  const from = Math.max(0, Math.min(startS, limit));
  const to = Math.max(from, Math.min(endS, limit));
  const group = new THREE.Group();
  group.name = `stormline:chunk:${edgeId}:${from}`;
  // Adjacent stream windows may collapse to one point; never allocate degenerate road GPU buffers.
  if (from === to) return {
    group, update(_timeSeconds: number, _reducedMotion: boolean) {}, setSubstationLow(_low: boolean) {},
    dispose() { group.removeFromParent(); },
  };
  const shared = retainCityGeometry();
  const roadMat = new THREE.MeshStandardMaterial({ color: edge.surface === 'tunnel' ? 0x10172a : 0x171d35,
    metalness: 0.28, roughness: 0.55, side: THREE.DoubleSide });
  const wetDetail = quality !== 'low' && edge.mode === 'drive';
  const streetDrain = edgeId === 'night-start' || edgeId === 's-boulevard'
    ? { width: edge.width, enabled: facadeEnabled, lamps: wetDetail ? stormlineEntryWetLamps(edgeId,from,to) : [] } : undefined;
  const span = curveStripeSpans[edgeId];
  const curve = wetDetail && span ? { width: edge.width, enabled: facadeEnabled, span,
    floodExitGrates: edgeId === 'hairpin-west' && to > floodExitGrates[0] && from < floodExitGrates[1]
      ? floodExitGrates : undefined } : undefined;
  if (wetDetail) addWetReflections(roadMat, stormFlash, streetDrain, curve, facadeEnabled);
  // Keep each opaque rail in its original material-ID order at coplanar seams.
  const railMat = createStormlineMarkMaterial('rails');
  const structureMat = new THREE.MeshStandardMaterial({ color: 0x1b2541, metalness: 0.42, roughness: 0.57 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x1b244a, metalness: 0.58, roughness: 0.28 });
  const ownedMaterials: THREE.Material[] = [roadMat, railMat, structureMat, glassMat];
  const markMaterial = (kind: StormlineCachedMarkKind) => {
    if (lattice) return lattice.mark(kind);
    const material = createStormlineMarkMaterial(kind);
    ownedMaterials.push(material);
    return material;
  };
  // Even Low needs a tight chord limit at hairpins to keep rendered asphalt beneath wheels.
  const step = 8;
  const steps = Math.max(2, Math.ceil((to - from) / step));
  const frame = (i: number) => sample(edgeId, from + (to - from) * i / steps);
  let oldRails:THREE.LineSegments|undefined, deckRails:THREE.Mesh|undefined;
  if (edge.mode === 'drive') {
    const positions: number[] = [], indices: number[] = [], wetUV: number[] = [];
    const curveStations = curve || streetDrain?.lamps.length ? new Float32Array((steps + 1) * 2) : undefined;
    const railLines = [[], []] as number[][];
    const glowLines = [[], []] as number[][];
    for (let i = 0; i <= steps; i++) {
      const { point, right, up } = frame(i);
      if (curveStations) curveStations[i*2] = curveStations[i*2+1] = from + (to-from)*i/steps;
      for (let side = 0; side < 2; side++) {
        const sign = side === 0 ? 1 : -1;
        const offset = sign * edge.width / 2;
        const p = v3(point).addScaledVector(v3(right), offset);
        positions.push(p.x, p.y, p.z);
        if (wetDetail) wetUV.push(side, point[0] * .683 - point[2] * .731); // phase stays fixed across chunk and edge joins
        const rail = p.clone().addScaledVector(v3(up), 0.62);
        railLines[side].push(rail.x, rail.y, rail.z);
        const glow = p.clone().addScaledVector(v3(up), 0.07);
        glowLines[side].push(glow.x, glow.y, glow.z);
      }
      if (!lattice && i < steps) { const n = i * 2; indices.push(n, n + 1, n + 2, n + 1, n + 3, n + 2); }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    if (wetDetail) geometry.setAttribute('uv', new THREE.Float32BufferAttribute(wetUV, 2));
    if (curveStations) geometry.setAttribute('atlasStormCurveStation', new THREE.BufferAttribute(curveStations, 1));
    geometry.setIndex(lattice ? lattice.road(steps) : indices); geometry.computeVertexNormals();
    const road = new THREE.Mesh(geometry, roadMat); road.name = `stormline:road:${edgeId}`;
    road.receiveShadow = true; group.add(road);
    const back = gridForward && v3(gridForward).multiplyScalar(-96);
    // Pair the kerbs by material. Indexed segments preserve each side's
    // contour; a single line strip would draw an extra beam across the road.
    for (const [lines, label] of [[railLines,'rails'],[glowLines,'glow']] as const) {
      const coordinates: number[] = [], chords: number[] = [];
      for (const line of lines) {
        const first = coordinates.length / 3;
        coordinates.push(...line);
        for (let i=0; i<line.length/3-1; i++) chords.push(first+i,first+i+1);
        if(back){
          const at=coordinates.length/3;
          coordinates.push(line[0]!+back.x,line[1]!+back.y,line[2]!+back.z);
          chords.push(at,first);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(coordinates,3));
      geo.setIndex(chords);
      const batch = new THREE.LineSegments(geo, label==='rails'?railMat:markMaterial(label));
      batch.name = `stormline:kerb-${label}:${edgeId}`;
      if(label==='rails')oldRails=batch;
      group.add(batch);
    }
    if(quality!=='low'&&hasStormlineDeckParapet(edgeId)){
      const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.76,metalness:.18,side:THREE.DoubleSide});
      ownedMaterials.push(material);
      deckRails=new THREE.Mesh(stormlineDeckParapetGeometry(edgeId,from,to,edge.width,sample),material);
      deckRails.name=`stormline:deck-parapet:${edgeId}`;
      group.add(deckRails);
      oldRails!.visible=false;
      group.userData.stormlineParapet=true;
    }
    // Fixed-distance dashed lane guide remains readable in rain across arbitrary stream splits.
    // Use the same canonical road frame; these non-solid meshes never enter collision physics.
    const guides: number[] = [], faces: number[] = [];
    const dashStep = 24;
    for (let index = Math.floor(from / dashStep); index * dashStep < to; index++) {
      const start = Math.max(from, index * dashStep + 4);
      const end = Math.min(to, index * dashStep + 15);
      if (start >= end) continue;
      for (const distance of [start, end]) {
        const pose = sample(edgeId, distance);
        for (const offset of [-0.22, 0.22]) {
          const point = v3(pose.point).addScaledVector(v3(pose.right), offset)
            .addScaledVector(v3(pose.up), 0.11);
          guides.push(point.x, point.y, point.z);
        }
      }
      const n = guides.length / 3 - 4;
      faces.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
    }
    if(gridForward){
      const f=frame(0), p=v3(f.point), right=v3(f.right), up=v3(f.up), forward=v3(gridForward);
      for(let i=-4;i<0;i++){
        for(const d of [i*dashStep+4,i*dashStep+15])for(const x of [-.22,.22])
          guides.push(...p.clone().addScaledVector(forward,d).addScaledVector(right,x).addScaledVector(up,.11).toArray());
        const n=guides.length/3-4;faces.push(n,n+1,n+2,n+1,n+3,n+2);
      }
    }
    if (guides.length) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(guides, 3));
      geometry.setIndex(faces); geometry.computeVertexNormals();
      const laneGuides = new THREE.Mesh(geometry, markMaterial('lane'));
      laneGuides.name = `stormline:lane-guides:${edgeId}`;
      group.add(laneGuides);
    }
  }
  // Flight is an actual road gap: guide markers live OUTSIDE the air corridor.
  // Distances are absolute on the canonical graph so rebatching cannot move or double them.
  if (edge.mode === 'flight') {
    const markerMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    ownedMaterials.push(markerMat);
    const spacing = 90, first = 30;
    const distances: number[] = [];
    for (let s = first + Math.max(0, Math.ceil((from - first) / spacing)) * spacing;
      s < to; s += spacing) distances.push(s);
    const landing = limit - 35;
    if (landing >= from && landing < to && !distances.includes(landing)) distances.push(landing);
    if (distances.length) {
      const guides = new THREE.InstancedMesh(shared.guide, markerMat, distances.length * 2);
      guides.name = `stormline:flight-guides:${edgeId}`;
      const dummy = new THREE.Object3D();
      for (const [i, s] of distances.entries()) {
        const pose = sample(edgeId, s);
        for (const [j, side] of ([-1, 1] as const).entries()) {
          dummy.position.copy(v3(pose.point)
            .addScaledVector(v3(pose.right), side * (edge.width / 2 + 6))
            .addScaledVector(v3(pose.up), 2));
          dummy.updateMatrix();
          const index = i * 2 + j;
          guides.setMatrixAt(index, dummy.matrix);
          guides.setColorAt(index, new THREE.Color(side < 0 ? 0x38e8ff : 0xdb5ef4));
        }
      }
      guides.instanceMatrix.needsUpdate = true;
      if (guides.instanceColor) guides.instanceColor.needsUpdate = true;
      group.add(guides);
    }
  }
  // Tunnel enclosure follows the identical canonical 3D frame as the asphalt.
  // Collision boundaries belong to shared course physics; these meshes are visuals only.
  if (edge.layer === 'tunnel' && edge.mode === 'drive') {
    const tunnelMat = new THREE.MeshStandardMaterial({ color: 0x26324c,
      emissive: 0x050913, metalness: 0.24, roughness: 0.78, side: THREE.DoubleSide });
    ownedMaterials.push(tunnelMat);
    const halfWidth = edge.width / 2 + 1.2;
    const strip = (name: string, a: [number, number], b: [number, number]) => {
      const vertices: number[] = [], faces: number[] = [];
      for (let i = 0; i <= steps; i++) {
        const pose = frame(i);
        for (const [lateral, height] of [a, b]) {
          const p = v3(pose.point).addScaledVector(v3(pose.right), lateral)
            .addScaledVector(v3(pose.up), height);
          vertices.push(p.x, p.y, p.z);
        }
        if (i < steps) {
          const n = i * 2;
          faces.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
        }
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
      geometry.setIndex(faces); geometry.computeVertexNormals();
      const mesh = new THREE.Mesh(geometry, tunnelMat);
      mesh.name = `stormline:tunnel:${name}:${edgeId}`;
      group.add(mesh);
    };
    strip('left', [-halfWidth, 0], [-halfWidth, 7]);
    strip('right', [halfWidth, 0], [halfWidth, 7]);
    strip('roof', [-halfWidth, 7], [halfWidth, 7]);
  }
  // Repeated real 3D building volumes remain clear of the road, not JPEG planes.
  // Buildings are anchored to absolute edge-distance cells, never relative chunk indices.
  // Re-slicing a stream window must not move towers or change their deterministic palette.
  const spacing = quality === 'low' ? 75 : 42;
  const firstTower = spacing / 2 + Math.max(0, Math.ceil((from - spacing / 2) / spacing)) * spacing;
  const cells = stormlineSubstationAnchors(edgeId, limit);
  const yard = stormlineSubstationParts(edgeId, cells.filter(s => s >= from && s < to), edge.width, sample);
  const canopies = quality==='low' ? null : stormlineCanopyParts(edgeId,from,to,edge.width,sample);
  const streetside = quality === 'low' ? null : stormlineEntryStreetside(edgeId,from,to,edge.width,sample);
  const drains = quality === 'low' ? null : stormlineEntryDrains(edgeId,from,to,edge.width,sample);
  const parts = quality === 'low' ? yard.primary : [...yard.primary, ...yard.detail, ...(canopies?.parts ?? []),
    ...(streetside?.parts ?? []), ...(drains?.parts ?? [])];
  let yardBatch: THREE.InstancedMesh | undefined;
  const towers: { s: number; index: number; side: number }[] = [];
  for (let s = firstTower; edge.layer !== 'tunnel' && s < to; s += spacing) {
    const index = Math.round((s - spacing / 2) / spacing) + edgeId.length * 19;
    const side = index % 2 ? -1 : 1;
    if (!stormlineYardReplacesTower(cells, s, side)) towers.push({s,index,side});
  }
  if (towers.length + parts.length > 0) {
    const towerTint = glassMat.color.clone();
    if (parts.length) glassMat.color.set(0xffffff); // one batch: tint normal towers back to their exact original colour
    const buildings = new THREE.InstancedMesh(lattice?.tower() ?? new THREE.BoxGeometry(1, 1, 1), glassMat, towers.length + parts.length);
    buildings.name = `stormline:buildings:${edgeId}`;
    const canopySoffit = Boolean(canopies?.parts.length);
    const facade = quality !== 'low' && (towers.length > 0 || canopySoffit) ? new Float32Array(buildings.count * 3) : undefined;
    if (facade) {
      buildings.geometry.setAttribute('atlasStormFacade', new THREE.InstancedBufferAttribute(facade, 3));
      // Use the existing closer street podium finish around the downcity service decks too.
      const streetFrontage = edgeId === 'night-start' || edgeId === 's-boulevard' || edgeId === 'downcity-s';
      addStormlineFacade(glassMat, facadeEnabled, canopySoffit, streetFrontage);
    }
    const dummy = new THREE.Object3D(), color = new THREE.Color();
    for (const [i, {s,index,side}] of towers.entries()) {
      const p = sample(edgeId, s);
      const originalSetback = edge.width / 2 + 38 + hash(index) * 28;
      const height = 36 + hash(index + 31) * 124, width = 16 + hash(index + 2) * 20, depth = 18 + hash(index + 5) * 18;
      // A box corner, not just its center, must clear the far edge of the channel.
      const radialFoot=(Math.abs(p.right[0])*width+Math.abs(p.right[2])*depth)*.5;
      const setback=edgeId==='flood-street'&&side<0
        ? Math.max(originalSetback,stormlineFloodFarBank(edge.width)+3+radialFoot) : originalSetback;
      const pos = v3(p.point).addScaledVector(v3(p.right), setback * side);
      // This S Boulevard corner touches the stacked service-deck flight lane.
      if(edgeId==='s-boulevard'&&s===21){pos.x-=5;pos.z+=40;}
      dummy.position.set(pos.x, height / 2, pos.z);
      dummy.scale.set(width, height, depth);
      if (facade) {
        const columns = Math.max(4, Math.round(dummy.scale.x / 3.6));
        // Existing +X approach faces only, independent of the current stream slice.
        facade[i*3] = edgeId === 'hairpin-east' && (s === 315 || s === 777) ? -columns : columns;
        facade[i*3+1] = Math.max(8, Math.round(height / 4.3));
        facade[i*3+2] = .01 + hash(index + 17) * .98;
      }
      dummy.updateMatrix(); buildings.setMatrixAt(i, dummy.matrix);
      color.setHex(index % 5 === 0 ? 0x304477 : 0x172443);
      buildings.setColorAt(i, parts.length ? color.multiply(towerTint) : color);
    }
    if(yard.primary.length)buildings.userData.substationFirstInstance=towers.length;
    if(canopies?.parts.length){
      buildings.userData.canopyFirstInstance=towers.length+yard.primary.length+yard.detail.length;
      buildings.userData.canopyStations=canopies.stations;
    }
    const drainCount = drains?.parts.length ?? 0;
    if (streetside?.parts.length) {
      buildings.userData.entryStreetsideFirstInstance = buildings.count - drainCount - streetside.parts.length;
      buildings.userData.entryStreetsideStations = streetside.stations;
    }
    if (drainCount) {
      buildings.userData.entryDrainFirstInstance = buildings.count - drainCount;
      buildings.userData.entryDrainStations = drains!.stations;
    }
    if(parts.length)yardBatch=buildings;
    for (const [i, part] of parts.entries()) {
      const index = i + towers.length;
      if (facade && "canopySoffit" in part && part.canopySoffit) facade[index*3+2] = -1;
      buildings.setMatrixAt(index, part.matrix);
      buildings.setColorAt(index, color.setHex(part.color));
    }
    if (yardBatch) buildings.computeBoundingSphere(); // cache full-tier bounds even if the first frame is Low
    buildings.instanceMatrix.needsUpdate = true; group.add(buildings);
  }
  // Neon billboard volumes reuse the same world frame and remain outside the sightline.
  const billboardMat = createStormlineSignMaterial(facadeEnabled);
  ownedMaterials.push(billboardMat);
  if (edge.layer !== 'tunnel' && quality !== 'low') {
    // Anchor neon signs to the edge's absolute distance, independent of stream chunk size.
    for (let s = 170 + Math.max(0, Math.ceil((from - 170) / 380)) * 380; s < to; s += 380) {
      const pose = sample(edgeId, s);
      const sign = new THREE.Mesh(shared.billboard, billboardMat);
      sign.position.copy(v3(pose.point).addScaledVector(v3(pose.right), edge.width / 2 + 27)
        .addScaledVector(v3(pose.up), 18));
      sign.name = `stormline:billboard:${edgeId}`;
      group.add(sign);
    }
  }
  if (edge.layer === 'viaduct' && edge.mode === 'drive') {
    for (let s = 65 + Math.max(0, Math.ceil((from - 65) / 140)) * 140; s < to; s += 140) {
      const p = sample(edgeId, s).point;
      if (p[1] < 5) continue;
      const pillar = new THREE.Mesh(shared.pier, structureMat);
      pillar.position.set(p[0], p[1] / 2, p[2]); pillar.scale.y = p[1];
      group.add(pillar);
    }
  }
  // Visual hazards reflect authored physics data; traffic entities are left to existing AI host.
  const barrierMat = new THREE.MeshStandardMaterial({ color: 0xeb9136, roughness: 0.68 });
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x296e9a, metalness: 0.8, roughness: 0.17, transparent: true, opacity: 0.67,
  });
  ownedMaterials.push(barrierMat, waterMat);
  for (const hazard of STORMLINE_MEGACITY.obstacles.filter(item => item.edge === edgeId && item.s >= from && item.s < to)) {
    if (hazard.kind === 'traffic' || hazard.kind === 'slow-car') continue;
    const pose = sample(edgeId, hazard.s);
    const position = v3(pose.point).addScaledVector(v3(pose.right), hazard.lateral);
    position.addScaledVector(v3(pose.up), hazard.height / 2);
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(hazard.radius * 2, hazard.height, hazard.radius * 1.25),
      hazard.kind === 'puddle' ? waterMat : barrierMat,
    );
    mesh.position.copy(position); mesh.name = `stormline:hazard:${hazard.id}`; group.add(mesh);
  }
  let disposed = false;
  return { group, setSubstationLow(low: boolean) {
    if (yardBatch) yardBatch.count = towers.length + (low ? yard.primary.length : parts.length);
    if(deckRails&&oldRails){deckRails.visible=!low;oldRails.visible=low;}
  }, update(timeSeconds: number, reducedMotion: boolean) {
    billboardMat.emissiveIntensity = reducedMotion ? 0.72 : 0.72 + 0.14 * Math.sin(timeSeconds * 1.5);
  }, dispose() {
    if (disposed) return;
    disposed = true; group.removeFromParent();
    const geometries = new Set<THREE.BufferGeometry>();
    group.traverse(object => {
      if (object instanceof THREE.InstancedMesh) object.dispose(); // its per-chunk transform and color buffers
      if ('geometry' in object && object.geometry instanceof THREE.BufferGeometry &&
          object.geometry!==shared.billboard && object.geometry!==shared.pier && object.geometry!==shared.guide) {
        geometries.add(object.geometry);
      }
    });
    for (const geometry of geometries) geometry.dispose();
    releaseCityGeometry(shared);
    for (const material of ownedMaterials) material.dispose();
  } };
}
