import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { isLitSpan, skyfallOuterRailGeometry } from './skyfall-descent-rail.ts';
import {
  SKYFALL_COURSE, SKYFALL_OBSTACLES,
  getSkyfallEdgeLength, hasSkyfallRoadContact,
  type SkyfallFrame,
} from './skyfall-archipelago.ts';
import { skyfallRoadMarks, skyfallRoadLanes, skyfallSharedPad, skyfallVisualFrame, skyfallVisualSurface, SKYFALL_DRIVE_LIMIT } from './skyfall-visual-surface.ts';

export type Tier = 'low' | 'medium' | 'high';
// Only fixed scene-building samples enter these caches, never live car distances.
const frames = new Map<string, SkyfallFrame>();
const surfaces = new Map<string, readonly [number,number,number]>();
export function sampleSkyfallRoad(edgeId: string, localS: number): SkyfallFrame {
  const key = edgeId + ':' + localS, cached = frames.get(key);
  if(cached)return cached;
  const f = skyfallVisualFrame(edgeId, localS);
  const result: SkyfallFrame = {point: {x:f.point[0],y:f.point[1],z:f.point[2]}, forward:[...f.forward],
    right:[...f.right], up:[...f.up], width:f.width, bank:0, edgeId, localS:f.localS};
  frames.set(key,result); return result;
}
export function framePoint(f: SkyfallFrame, lateral = 0, height = 0, deck = false): THREE.Vector3 {
  const key = f.edgeId+':'+f.localS+':'+lateral+':'+deck;
  let p = surfaces.get(key);
  if(!p) {p=skyfallVisualSurface(f.edgeId,f.localS,lateral,deck);surfaces.set(key,p);}
  return new THREE.Vector3(p[0]+f.up[0]*height,p[1]+f.up[1]*height,p[2]+f.up[2]*height);
}

// Track-local visual palette: matte blue slate decks against a bright cloud sea.
export const COLORS = {
  ground: 0x34485b, air: 0x296b80, fascia: 0x223444, shoulder: 0xeef4fa,
  groundEdge: 0xffc36b, airEdge: 0x8cf4ff, lane: 0xb8c9d7,
  rock: 0x536b81, terrace: 0x408c7d, foliage: 0x296d60, relic: 0xc7af86,
};
const DRIVE_LIMIT = SKYFALL_DRIVE_LIMIT;
const roadMarks = skyfallRoadMarks;
function quad(out: number[], a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3) {
  out.push(...a.toArray(), ...b.toArray(), ...c.toArray(), ...b.toArray(), ...d.toArray(), ...c.toArray());
}
function geometryFrom(xyz: number[]): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
  geo.computeVertexNormals();
  return geo;
}
// Preserve the original authored stations; add a short visual lead-in only to approach chunk zero.
const gridStations = (edgeId: string, start: number) => edgeId === 'approach' && start === 0 ? 6 : 0;
function visualRoadPoint(edgeId: string, station: number, lane: number, lift = 0, deck = false) {
  if(station>=0)return framePoint(sampleSkyfallRoad(edgeId,station),lane,lift,deck);
  const grid=sampleSkyfallRoad(edgeId,0);
  return framePoint(grid,lane,lift,deck).addScaledVector(new THREE.Vector3(...grid.forward),station);
}
export function makeRoad(edgeId: string, start: number, end: number, paint = false): THREE.BufferGeometry {
  const marks = roadMarks(edgeId, start, end), xyz: number[] = [], colors: number[] = [], uv: number[] = [];
  const width = SKYFALL_COURSE.edges.find(edge => edge.id === edgeId)!.width;
  const apron=gridStations(edgeId,start);
  for (let i = 1; i < marks.length + apron; i++) {
    const from = i < marks.length ? marks[i-1] : (i-marks.length-apron)*12;
    const to = i < marks.length ? marks[i] : from+12;
    if (from>=0 && !hasSkyfallRoadContact(edgeId, (from + to) / 2)) continue;
    // Exactly the same rows as the contact sampler; air pads need more lateral vertices.
    const lanes=skyfallRoadLanes(edgeId);
    const rowA=lanes.map(x=>from<0?visualRoadPoint(edgeId,from,x,0,true):new THREE.Vector3(...skyfallVisualSurface(edgeId,from,x,true)));
    const rowB=lanes.map(x=>to<0?visualRoadPoint(edgeId,to,x,0,true):new THREE.Vector3(...skyfallVisualSurface(edgeId,to,x,true)));
    for(let j=1;j<lanes.length;j++) {
      quad(xyz,rowA[j-1],rowA[j],rowB[j-1],rowB[j]);
      const left = lanes[j-1] / width + .5, right = lanes[j] / width + .5;
      if (paint) uv.push(left,from*.1, right,from*.1, left,to*.1, right,from*.1, right,to*.1, left,to*.1);
      const middle=(lanes[j-1]+lanes[j])/2;
      const shade=Math.abs(middle)<=DRIVE_LIMIT ? .97+.025*Math.cos((from+to)*.013) : .69;
      for(let v=0;v<6;v++)colors.push(shade,shade,shade);
    }
  }
  const geometry = geometryFrom(xyz);
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  if (paint) geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return geometry;
}

/** Medium and High: the open spans' outer rail and lamps join the opaque deck-side batch, so no draw is added.
 * Every deck side is vertex painted, so no program is compiled when the first railed span streams in. */
function bakeSpanRail(sides: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>, edgeId: string, start: number, end: number) {
  const base = sides.geometry, {r,g,b} = sides.material.color, paint: number[] = [];
  for (let i = base.getAttribute('position').count; i > 0; i--) paint.push(r,g,b);
  base.setAttribute('color', new THREE.Float32BufferAttribute(paint, 3));
  sides.material.color.set(0xffffff);
  sides.material.vertexColors = true;
  const rail = isLitSpan(edgeId) ? skyfallOuterRailGeometry(edgeId, start, end) : undefined;
  if (!rail) return;
  const parts = [base, rail.toNonIndexed()];
  sides.geometry = mergeGeometries(parts);
  for (const part of [...parts, rail]) part.dispose();
}

/** Streamed opaque strips and shallow deck sides; no geometry across a flight gap.
 * Keep air-branch paint away from the shared start/end pads to avoid stacked paint. */
export function addRoadDetails(group: THREE.Group, edgeId: string, start: number, end: number, quality: Tier) {
  const edge = SKYFALL_COURSE.edges.find(e => e.id === edgeId)!;
  const air = edge.mode === 'air', length = getSkyfallEdgeLength(edgeId);
  const marks = roadMarks(edgeId, start, end);
  const boundary: number[] = [], shoulder: number[] = [], lane: number[] = [], fascia: number[] = [];
  const apron=gridStations(edgeId,start);
  const at=(f:SkyfallFrame,s:number,lane:number,lift=0)=>s<0?visualRoadPoint(edgeId,s,lane,lift):framePoint(f,lane,lift);
  for (let i = 1; i < marks.length + apron; i++) {
    const from=i<marks.length?marks[i-1]:(i-marks.length-apron)*12, to=i<marks.length?marks[i]:from+12;
    const mid=(from+to)/2;
    if (from>=0 && !hasSkyfallRoadContact(edgeId, mid)) continue;
    if (air && (from < 45 || to > length - 45 || skyfallSharedPad(edgeId, mid))) continue;
    const a = sampleSkyfallRoad(edgeId, Math.max(0,from)), b = sampleSkyfallRoad(edgeId, to);
    const strip = (out: number[], x0: number, x1: number, w: number) =>
      quad(out, at(a,from, x0 - w / 2, .055), at(a,from, x0 + w / 2, .055),
        at(b,to, x1 - w / 2, .055), at(b,to, x1 + w / 2, .055));
    for (const side of [-1, 1]) {
      strip(boundary, side * DRIVE_LIMIT, side * DRIVE_LIMIT, .42);
      strip(shoulder, side * (a.width / 2 - .45), side * (b.width / 2 - .45), .32);
      quad(fascia, at(a,from, side * a.width / 2), at(a,from, side * a.width / 2, -1.6),
        at(b,to, side * b.width / 2), at(b,to, side * b.width / 2, -1.6));
    }
    if ((mid>=0 ? mid%28 : (mid%28+28)%28) < 10) strip(lane, 0, 0, .22);
  }
  const add = (vertices: number[], color: number, name: string, lit = false) => {
    if (!vertices.length) return undefined;
    const material = lit
      ? new THREE.MeshStandardMaterial({color, roughness: .9, side: THREE.DoubleSide})
      : new THREE.MeshBasicMaterial({color, side: THREE.DoubleSide, polygonOffset: true,
        polygonOffsetFactor: -1, polygonOffsetUnits: -1});
    const mesh = new THREE.Mesh(geometryFrom(vertices), material);
    mesh.name = `Skyfall ${edgeId} ${name}`;
    group.add(mesh);
    return mesh;
  };
  const sides = add(fascia, COLORS.fascia, 'deck fascia', true);
  if (sides && quality !== 'low') bakeSpanRail(sides as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>, edgeId, start, end);
  add(boundary, air ? COLORS.airEdge : COLORS.groundEdge, 'drive boundary');
  add(shoulder, COLORS.shoulder, 'outer edge');
  add(lane, COLORS.lane, 'lane guidance');

  // Sparse, instanced shoulder posts remain outside the drive corridor. Avoid
  // branch junctions, landing gaps and nearby crossing decks.
  const spacing = quality === 'low' ? 84 : quality === 'medium' ? 56 : 42;
  const poses: THREE.Vector3[] = [];
  for (let s = Math.ceil(start / spacing) * spacing; s < end; s += spacing) {
    if (s < 75 || s > length - 75 || !hasSkyfallRoadContact(edgeId, s) ||
        edge.gaps.some(g => Math.abs(s - g.from) < 10 || Math.abs(s - g.to) < 10) || skyfallSharedPad(edgeId, s)) continue;
    const f = sampleSkyfallRoad(edgeId, s);
    for (const side of [-1, 1]) {
      const p = framePoint(f, side * (f.width / 2 - .65), .85);
      if (!clearOfOtherRoads(p, edgeId, s)) continue;
      poses.push(p);
    }
  }
  if (!poses.length) return;
  const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(.55, 1.7, .55),
    new THREE.MeshStandardMaterial({color: air ? COLORS.airEdge : COLORS.groundEdge,
      emissive: air ? 0x194956 : 0x60411b, emissiveIntensity: .35, roughness: .55}), poses.length);
  const dummy = new THREE.Object3D();
  poses.forEach((p, i) => { dummy.position.copy(p); dummy.updateMatrix(); posts.setMatrixAt(i, dummy.matrix); });
  posts.instanceMatrix.needsUpdate = true;
  posts.name = `Skyfall ${edgeId} shoulder beacons`;
  group.add(posts);
}

// Cached route-wide conservative clearance, including the flight corridor.
// Nearby lower decks must never be buried by an island placed from a higher edge.
type ClearanceSample = { edgeId: string; s: number; x: number; y: number; z: number; half: number };
let clearanceSamples: ClearanceSample[] | undefined;
export function roadClearance(): ClearanceSample[] {
  if (clearanceSamples) return clearanceSamples;
  clearanceSamples = [];
  for (const edge of SKYFALL_COURSE.edges) {
    const length = getSkyfallEdgeLength(edge.id), count = Math.ceil(length / 10);
    for (let i = 0; i <= count; i++) {
      const s = length * i / count, f = sampleSkyfallRoad(edge.id, s);
      clearanceSamples.push({edgeId: edge.id, s, ...f.point, half: f.width / 2});
    }
  }
  return clearanceSamples;
}
export function nearbyRoadHeights(p: THREE.Vector3, radius: number) {
  let min = Infinity, max = -Infinity;
  for (const f of roadClearance()) {
    if (Math.hypot(p.x - f.x, p.z - f.z) > radius + f.half + 10) continue;
    min = Math.min(min, f.y); max = Math.max(max, f.y);
  }
  return {min, max};
}
function clearOfOtherRoads(p: THREE.Vector3, edgeId: string, s: number): boolean {
  return !roadClearance().some(f =>
    !(f.edgeId === edgeId && Math.abs(s - f.s) < 35) &&
    Math.abs(f.y - p.y) < 6 && Math.hypot(p.x - f.x, p.z - f.z) < f.half + 10);
}

/** Chunk-owned guide strips start on solid landing pavement, never above flight gaps. */
export function addLandingGuides(group: THREE.Group, edgeId: string,
  start: number, end: number): void {
  const edge = SKYFALL_COURSE.edges.find(item => item.id === edgeId);
  if (edge?.mode !== 'air') return;
  const vertices: number[] = [];
  const length = getSkyfallEdgeLength(edgeId);
  for (const gap of edge.gaps) for (const offset of [10, 26, 42]) {
    const nearS = gap.to + offset;
    if (nearS < start || nearS >= end) continue;
    const farS = Math.min(nearS + 3, end, length);
    if (farS - nearS < .05 || !hasSkyfallRoadContact(edgeId, nearS)
      || !hasSkyfallRoadContact(edgeId, farS)) continue;
    const a = sampleSkyfallRoad(edgeId, nearS), b = sampleSkyfallRoad(edgeId, farS);
    const l0 = framePoint(a, -a.width * .36, .12);
    const r0 = framePoint(a, a.width * .36, .12);
    const l1 = framePoint(b, -b.width * .36, .12);
    const r1 = framePoint(b, b.width * .36, .12);
    vertices.push(...l0.toArray(), ...r0.toArray(), ...l1.toArray(),
      ...r0.toArray(), ...r1.toArray(), ...l1.toArray());
  }
  if (!vertices.length) return;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  const material = new THREE.MeshBasicMaterial({
    color: COLORS.airEdge, depthWrite: true,
    side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });
  const guides = new THREE.Mesh(geometry, material);
  guides.name = `Skyfall ${edgeId} landing approach markings`;
  group.add(guides);
}

/** Amber takeoff bars on solid pavement only. Cyan bars remain exclusive to landing. */
export function addTakeoffGuides(group: THREE.Group, edgeId: string, start: number, end: number): void {
  const edge = SKYFALL_COURSE.edges.find(e => e.id === edgeId);
  if (edge?.mode !== 'air') return;
  const vertices: number[] = [];
  for (const gap of edge.gaps) for (const offset of [45, 30, 15]) {
    const from=gap.from-offset, to=from+2;
    if (from<start || to>end || from<0 || !hasSkyfallRoadContact(edgeId,from) || !hasSkyfallRoadContact(edgeId,to)) continue;
    const a=sampleSkyfallRoad(edgeId,from), b=sampleSkyfallRoad(edgeId,to);
    quad(vertices,framePoint(a,-a.width*.29,.08),framePoint(a,a.width*.29,.08),
      framePoint(b,-b.width*.29,.08),framePoint(b,b.width*.29,.08));
  }
  if(!vertices.length)return;
  const mesh=new THREE.Mesh(geometryFrom(vertices),new THREE.MeshBasicMaterial({
    color:COLORS.groundEdge,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));
  mesh.name=`Skyfall ${edgeId} takeoff warning markings`; group.add(mesh);
}

export function addRealObstacles(group: THREE.Group, edgeId: string,
  start: number, end: number): void {
  const obstacles = SKYFALL_OBSTACLES.filter(o =>
    o.edgeId === edgeId && o.distance >= start && o.distance < end);
  if (!obstacles.length) return;
  const stone=new THREE.MeshStandardMaterial({color:0x596f83,roughness:.93,flatShading:true});
  const warning=new THREE.MeshStandardMaterial({color:0xe4b46a,roughness:.7});
  for(const o of obstacles) {
    const f=sampleSkyfallRoad(o.edgeId,o.distance);
    const geo=o.kind==='column'?new THREE.CylinderGeometry(o.radius*.7,o.radius,12,7):
      new THREE.DodecahedronGeometry(o.radius,0);
    const obstacle=new THREE.Mesh(geo,o.kind==='crumbling-platform'?warning:stone);
    obstacle.name=`Skyfall solid obstacle ${o.id}`;
    obstacle.position.copy(framePoint(f,o.lateral,o.kind==='column'?6:2));
    obstacle.userData.skyfallObstacleId=o.id;
    group.add(obstacle);
  }
}

