import * as THREE from 'three';
import {
  SKYFALL_COURSE, SKYFALL_GROUND_PATH, SKYFALL_OBSTACLES,
  getSkyfallEdgeLength, hasSkyfallRoadContact,
  type SkyfallFrame,
} from './skyfall-archipelago.ts';
import { createRoadRunout } from '../road-runout.ts';
import { skyfallRoadMarks, skyfallRoadLanes, skyfallSharedPad, skyfallVisualFrame, skyfallVisualSurface, SKYFALL_DRIVE_LIMIT } from './skyfall-visual-surface.ts';

type Tier = 'low' | 'medium' | 'high';
// Only fixed scene-building samples enter these caches, never live car distances.
const frames = new Map<string, SkyfallFrame>();
const surfaces = new Map<string, readonly [number,number,number]>();
function sampleSkyfallRoad(edgeId: string, localS: number): SkyfallFrame {
  const key = edgeId + ':' + localS, cached = frames.get(key);
  if(cached)return cached;
  const f = skyfallVisualFrame(edgeId, localS);
  const result: SkyfallFrame = {point: {x:f.point[0],y:f.point[1],z:f.point[2]}, forward:[...f.forward],
    right:[...f.right], up:[...f.up], width:f.width, bank:0, edgeId, localS:f.localS};
  frames.set(key,result); return result;
}
function framePoint(f: SkyfallFrame, lateral = 0, height = 0, deck = false): THREE.Vector3 {
  const key = f.edgeId+':'+f.localS+':'+lateral+':'+deck;
  let p = surfaces.get(key);
  if(!p) {p=skyfallVisualSurface(f.edgeId,f.localS,lateral,deck);surfaces.set(key,p);}
  return new THREE.Vector3(p[0]+f.up[0]*height,p[1]+f.up[1]*height,p[2]+f.up[2]*height);
}

// Track-local visual palette: matte blue slate decks against a bright cloud sea.
const COLORS = {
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
function makeRoad(edgeId: string, start: number, end: number): THREE.BufferGeometry {
  const marks = roadMarks(edgeId, start, end), xyz: number[] = [], colors: number[] = [];
  for (let i = 1; i < marks.length; i++) {
    const from = marks[i-1], to = marks[i];
    if (!hasSkyfallRoadContact(edgeId, (from + to) / 2)) continue;
    // Exactly the same rows as the contact sampler; air pads need more lateral vertices.
    const lanes=skyfallRoadLanes(edgeId);
    const rowA=lanes.map(x=>new THREE.Vector3(...skyfallVisualSurface(edgeId,from,x,true)));
    const rowB=lanes.map(x=>new THREE.Vector3(...skyfallVisualSurface(edgeId,to,x,true)));
    for(let j=1;j<lanes.length;j++) {
      quad(xyz,rowA[j-1],rowA[j],rowB[j-1],rowB[j]);
      const middle=(lanes[j-1]+lanes[j])/2;
      const shade=Math.abs(middle)<=DRIVE_LIMIT ? .97+.025*Math.cos((from+to)*.013) : .69;
      for(let v=0;v<6;v++)colors.push(shade,shade,shade);
    }
  }
  const geometry = geometryFrom(xyz);
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geometry;
}

/** Streamed opaque strips and shallow deck sides; no geometry across a flight gap.
 * Keep air-branch paint away from the shared start/end pads to avoid stacked paint. */
function addRoadDetails(group: THREE.Group, edgeId: string, start: number, end: number, quality: Tier) {
  const edge = SKYFALL_COURSE.edges.find(e => e.id === edgeId)!;
  const air = edge.mode === 'air', length = getSkyfallEdgeLength(edgeId);
  const marks = roadMarks(edgeId, start, end);
  const boundary: number[] = [], shoulder: number[] = [], lane: number[] = [], fascia: number[] = [];
  for (let i = 1; i < marks.length; i++) {
    const from = marks[i - 1], to = marks[i], mid = (from + to) / 2;
    if (!hasSkyfallRoadContact(edgeId, mid)) continue;
    if (air && (from < 45 || to > length - 45 || skyfallSharedPad(edgeId, mid))) continue;
    const a = sampleSkyfallRoad(edgeId, from), b = sampleSkyfallRoad(edgeId, to);
    const strip = (out: number[], x0: number, x1: number, w: number) =>
      quad(out, framePoint(a, x0 - w / 2, .055), framePoint(a, x0 + w / 2, .055),
        framePoint(b, x1 - w / 2, .055), framePoint(b, x1 + w / 2, .055));
    for (const side of [-1, 1]) {
      strip(boundary, side * DRIVE_LIMIT, side * DRIVE_LIMIT, .42);
      strip(shoulder, side * (a.width / 2 - .45), side * (b.width / 2 - .45), .32);
      quad(fascia, framePoint(a, side * a.width / 2), framePoint(a, side * a.width / 2, -1.6),
        framePoint(b, side * b.width / 2), framePoint(b, side * b.width / 2, -1.6));
    }
    if (mid % 28 < 10) strip(lane, 0, 0, .22);
  }
  const add = (vertices: number[], color: number, name: string, lit = false) => {
    if (!vertices.length) return;
    const material = lit
      ? new THREE.MeshStandardMaterial({color, roughness: .9, side: THREE.DoubleSide})
      : new THREE.MeshBasicMaterial({color, side: THREE.DoubleSide, polygonOffset: true,
        polygonOffsetFactor: -1, polygonOffsetUnits: -1});
    const mesh = new THREE.Mesh(geometryFrom(vertices), material);
    mesh.name = `Skyfall ${edgeId} ${name}`;
    group.add(mesh);
  };
  add(fascia, COLORS.fascia, 'deck fascia', true);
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
function roadClearance(): ClearanceSample[] {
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
function nearbyRoadHeights(p: THREE.Vector3, radius: number) {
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

/** Layered fractured rock with a broad flat top and irregular hanging strata.
 * Unit geometry: all rock lies below Y=0, so the terrace clearance is explicit. */
function islandRockGeometry(): THREE.BufferGeometry {
  const n = 15, xyz: number[] = [], colors: number[] = [], indices: number[] = [];
  const rings = [[1,0],[.99,-.075],[.82,-.25],[.87,-.42],[.54,-.68],[.28,-.9],[.06,-1]];
  const tints = [1,.93,.72,.83,.57,.45,.38];
  for (let row = 0; row < rings.length; row++) for (let i = 0; i < n; i++) {
    const angle = i * Math.PI * 2 / n;
    const ragged = 1 + .12 * Math.sin(i * 2.37 + row * .85) + .045 * Math.cos(i * 4.1);
    xyz.push(Math.cos(angle) * rings[row][0] * ragged, rings[row][1], Math.sin(angle) * rings[row][0] * ragged);
    const shade = tints[row] * (.94 + .06 * Math.cos(i * 2.1));
    colors.push(shade, shade, shade);
    if (row > 0) {
      const a = (row-1)*n+i, b = (row-1)*n+(i+1)%n, c = row*n+i, d = row*n+(i+1)%n;
      indices.push(a,b,c,b,d,c);
    }
  }
  const top = xyz.length / 3;
  xyz.push(0,0,0); colors.push(1,1,1);
  for (let i=0;i<n;i++) indices.push(top,(i+1)%n,i);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices); geometry.computeVertexNormals();
  return geometry;
}

/** Repeating, low-poly bridge ribs beneath the deck; keep clear of other elevations. */
function addBridgeRibs(group: THREE.Group, edgeId: string, start: number, end: number, quality: Tier) {
  const edge = SKYFALL_COURSE.edges.find(e => e.id === edgeId)!;
  if (edge.mode !== 'ground') return;
  const spacing = quality === 'low' ? 140 : quality === 'medium' ? 100 : 76;
  const poses: SkyfallFrame[] = [], length = getSkyfallEdgeLength(edgeId);
  for (let s = Math.ceil(start / spacing) * spacing; s < end; s += spacing) {
    if (s < 75 || s > length - 75) continue;
    const f = sampleSkyfallRoad(edgeId, s);
    if (roadClearance().some(other => !(other.edgeId === edgeId && Math.abs(other.s - s) < 45)
      && Math.abs(other.y - f.point.y) < 14 && Math.hypot(other.x - f.point.x, other.z - f.point.z) < f.width / 2 + other.half + 12)) continue;
    poses.push(f);
  }
  if (!poses.length) return;
  const ribs = new THREE.InstancedMesh(new THREE.TorusGeometry(1, .12, 5, 14, Math.PI),
    new THREE.MeshStandardMaterial({color: COLORS.relic, roughness: .9}), poses.length);
  const dummy = new THREE.Object3D(), basis = new THREE.Matrix4();
  poses.forEach((f,i) => {
    dummy.position.copy(framePoint(f,0,-7));
    dummy.quaternion.setFromRotationMatrix(basis.makeBasis(new THREE.Vector3(...f.right),
      new THREE.Vector3(...f.up), new THREE.Vector3(...f.forward).negate()));
    dummy.scale.set(f.width*.44,5.4,4);
    dummy.updateMatrix(); ribs.setMatrixAt(i,dummy.matrix);
  });
  ribs.instanceMatrix.needsUpdate=true; ribs.name='Skyfall stone bridge undercroft ribs'; group.add(ribs);
}

function addFloatingIslands(group: THREE.Group, quality: Tier,
  edgeId: string, start: number, end: number): void {
  if (!SKYFALL_GROUND_PATH.some(id => id === edgeId)) return;
  const samples: { point: THREE.Vector3; index: number }[] = [];
  const spacing = quality === 'low' ? 930 : quality === 'medium' ? 670 : 490;
  const len = getSkyfallEdgeLength(edgeId);
  let index = 0;
  for (let s = 100; s < len - 80; s += spacing) {
    if (s >= start && s < end) {
      const f = sampleSkyfallRoad(edgeId, s);
      samples.push({ point: framePoint(f, ((index % 3) - 1) * 95, -22), index });
    }
    index++;
  }
  if (!samples.length) return;
  const rock = new THREE.InstancedMesh(islandRockGeometry(),
    new THREE.MeshStandardMaterial({color:COLORS.rock,roughness:.96,flatShading:true,vertexColors:true,side:THREE.DoubleSide}),samples.length);
  const grass = new THREE.InstancedMesh(new THREE.CylinderGeometry(1,1.04,.065,13),
    new THREE.MeshStandardMaterial({color:COLORS.terrace,roughness:.98,flatShading:true}),samples.length);
  const treesPerIsland = quality === 'low' ? 3 : quality === 'medium' ? 6 : 10;
  const trees = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0),
    new THREE.MeshStandardMaterial({color: COLORS.foliage, roughness: 1, flatShading: true}), samples.length * treesPerIsland);
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(.35,.65,1,5),
    new THREE.MeshStandardMaterial({color:0x826b53,roughness:1}),samples.length * treesPerIsland);
  const relics = new THREE.InstancedMesh(new THREE.CylinderGeometry(.7, 1, 1, 6),
    new THREE.MeshStandardMaterial({color: COLORS.relic, roughness: .9, flatShading: true}), samples.length * 3);
  const m=new THREE.Object3D();
  samples.forEach(({point,index},i)=>{
    const radius=quality==='low'?120:145+(index%5)*25;
    const surfaceY = Math.min(point.y + 8, nearbyRoadHeights(point, radius * 1.18).min - 22); // clear every nearby route
    const hangingHeight = 80 + (index % 3) * 30;
    m.position.copy(point); m.position.y = surfaceY;
    m.rotation.set(0,index * 1.7,0); m.scale.set(radius,hangingHeight,radius * .9);
    m.updateMatrix();rock.setMatrixAt(i,m.matrix);
    m.position.copy(point);m.position.y=surfaceY;
    m.rotation.set(0,0,0);m.scale.set(radius*.88,2.8,radius*.79);
    m.updateMatrix();grass.setMatrixAt(i,m.matrix);
    // Small terrace groves and ancient stone pillars stay below the clearance ceiling.
    for (let j = 0; j < treesPerIsland; j++) {
      const angle = j * 2.39996 + index * 1.7, radiusShare = .28 + .12 * (j % 4);
      const x = point.x + Math.cos(angle) * radius * radiusShare, z = point.z + Math.sin(angle) * radius * radiusShare * .85;
      const h = 4 + j % 3, k = i * treesPerIsland + j;
      m.position.set(x,surfaceY+h*.45,z); m.rotation.set(0,angle,0); m.scale.set(1,h,1);
      m.updateMatrix(); trunks.setMatrixAt(k,m.matrix);
      m.position.y = surfaceY + h + 2.5; m.scale.set(3.8,h*.9,3.6);
      m.updateMatrix(); trees.setMatrixAt(k,m.matrix);
    }
    for (let j = 0; j < 3; j++) {
      m.position.set(point.x + (j - 1) * 12, surfaceY + 5, point.z - radius * .38);
      m.rotation.set(0, index * .7, 0); m.scale.set(3.5, 10, 3.5);
      m.updateMatrix(); relics.setMatrixAt(i * 3 + j, m.matrix);
    }
  });
  rock.name='Skyfall playable hanging island meshes';
  grass.name='Skyfall playable island terraces';
  rock.instanceMatrix.needsUpdate=grass.instanceMatrix.needsUpdate=true;
  trees.name = 'Skyfall island terrace groves'; relics.name = 'Skyfall ancient terrace relics';
  trunks.name = 'Skyfall terrace tree trunks';
  trees.instanceMatrix.needsUpdate = trunks.instanceMatrix.needsUpdate = relics.instanceMatrix.needsUpdate = true;
  group.add(rock,grass,trees,trunks,relics);
}

function addLandmarks(group: THREE.Group): THREE.Mesh[] {
  const waterfalls: THREE.Mesh[] = [];
  const stone=new THREE.MeshStandardMaterial({color:0x9aadaf,roughness:1,flatShading:true});
  const glow=new THREE.MeshBasicMaterial({color:0xa7ecff,transparent:true,opacity:.48,depthWrite:false});
  for(const [id,ratio,radius] of [
    ['midway-one',.62,105],['midway-two',.48,84],['descent',.26,69],
  ] as const) {
    const f=sampleSkyfallRoad(id,getSkyfallEdgeLength(id)*ratio);
    const ring=new THREE.Group();ring.name='Skyfall giant stone sky ring';
    ring.position.copy(framePoint(f,145,radius+20));
    ring.position.y = Math.max(ring.position.y, nearbyRoadHeights(ring.position, radius + 9).max + radius + 24);
    ring.rotation.y=Math.atan2(f.forward[0],-f.forward[2]);
    ring.add(new THREE.Mesh(new THREE.TorusGeometry(radius,8,9,44),stone));
    const rim=new THREE.Mesh(new THREE.TorusGeometry(radius+.7,1.1,4,44),glow);
    rim.position.z=7;ring.add(rim);
    const inlay = new THREE.Mesh(new THREE.TorusGeometry(radius*.85,1.5,5,32),stone);
    inlay.position.z=-4; ring.add(inlay);
    group.add(ring);
  }
  for(const [id,ratio] of [['approach',.8],['b-ground',.8],['descent',.64]] as const) {
    const f=sampleSkyfallRoad(id,getSkyfallEdgeLength(id)*ratio);
    const waterfall=new THREE.Mesh(new THREE.PlaneGeometry(22,205),
      new THREE.MeshBasicMaterial({color:0x91ddff,transparent:true,opacity:.52,side:THREE.DoubleSide,depthWrite:false}));
    waterfall.name='Skyfall hanging waterfall';
    waterfall.position.copy(framePoint(f,125,-95));
    waterfall.position.y = Math.min(waterfall.position.y, nearbyRoadHeights(waterfall.position, 26).min - 126);
    waterfall.rotation.y = Math.atan2(f.forward[0], -f.forward[2]);
    waterfall.userData.baseY = waterfall.position.y;
    waterfalls.push(waterfall);
    group.add(waterfall);
  }
  const beamMat=new THREE.MeshBasicMaterial({color:0xe3f6ff,transparent:true,opacity:.055,
    depthWrite:false,side:THREE.DoubleSide});
  for (let i=0;i<6;i++) {
    const f=sampleSkyfallRoad('midway-two',Math.min(getSkyfallEdgeLength('midway-two'),250+i*340));
    const beam=new THREE.Mesh(new THREE.CylinderGeometry(11,78,460,9,1,true),beamMat);
    beam.name='Skyfall volumetric sky beam';
    beam.position.copy(framePoint(f,200+i%2*140,220));group.add(beam);
  }
  // Visual only: the shared CourseGraph engine will own signed gate crossing.
  const checkpointMaterial = new THREE.MeshBasicMaterial({color:0x98f0ff});
  const finishMaterial = new THREE.MeshBasicMaterial({color:0xffdb91});
  for (const nodeId of SKYFALL_COURSE.checkpoints) {
    const arriving = SKYFALL_COURSE.edges.find(edge => edge.to === nodeId && edge.mode === 'ground')!;
    const end = sampleSkyfallRoad(arriving.id, getSkyfallEdgeLength(arriving.id));
    const marker = new THREE.Group();
    marker.name = `Skyfall checkpoint marker ${nodeId}`;
    marker.position.set(end.point.x, end.point.y + 40, end.point.z);
    marker.rotation.y = Math.atan2(end.forward[0], -end.forward[2]);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(22, 1.8, 8, 32),
      nodeId === 'finish' ? finishMaterial : checkpointMaterial);
    ring.name = `Skyfall checkpoint ring ${nodeId}`;
    marker.add(ring);
    group.add(marker);
  }
  return waterfalls;
}

/** Chunk-owned guide strips start on solid landing pavement, never above flight gaps. */
function addLandingGuides(group: THREE.Group, edgeId: string,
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
function addTakeoffGuides(group: THREE.Group, edgeId: string, start: number, end: number): void {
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

function addRealObstacles(group: THREE.Group, edgeId: string,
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

function addCloudOcean(group: THREE.Group, quality: Tier): THREE.InstancedMesh {
  const count=quality==='low'?28:quality==='medium'?64:96;
  const cloud=new THREE.InstancedMesh(new THREE.SphereGeometry(1,8,6),
    new THREE.MeshStandardMaterial({color:0xd8edf8,roughness:1,emissive:0x607b8b,emissiveIntensity:.22}),count);
  cloud.name='Skyfall playable cloud ocean';
  const dummy=new THREE.Object3D();
  for(let i=0;i<count;i++){
    const f=sampleSkyfallRoad(SKYFALL_GROUND_PATH[i%SKYFALL_GROUND_PATH.length],
      getSkyfallEdgeLength(SKYFALL_GROUND_PATH[i%SKYFALL_GROUND_PATH.length]) * ((i*47%101)/101));
    dummy.position.copy(framePoint(f, 500*Math.sin(i*21.5),-130-(i%6)*18));
    dummy.scale.set(125+(i%5)*31,29+(i%4)*10,100+(i%8)*17);
    dummy.position.y = Math.min(dummy.position.y, nearbyRoadHeights(dummy.position, Math.max(dummy.scale.x, dummy.scale.z) + 20).min - dummy.scale.y - 28);
    dummy.updateMatrix();cloud.setMatrixAt(i,dummy.matrix);
  }
  cloud.instanceMatrix.needsUpdate=true;
  cloud.computeBoundingSphere();
  group.add(cloud);
  return cloud;
}

/** Scene-only assembly. Never creates a renderer, starts a loop, or owns race physics. */
const CHUNK_METERS = 420, RUNOUT = 'finish:runout';
type Focus = { edgeId: string; localS: number };

export function createSkyfallWorld(scene: THREE.Scene, quality: Tier = 'medium') {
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
  const waterfalls = addLandmarks(group);
  const clouds = addCloudOcean(group, quality);
  let disposed = false;

  function unload(key: string): void {
    const chunk = chunks.get(key);
    if (!chunk) return;
    chunk.traverse(obj => {
      if (!(obj instanceof THREE.Mesh)) return;
      obj.geometry.dispose();
      if (obj instanceof THREE.InstancedMesh) obj.dispose();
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
      addFloatingIslands(chunk, quality, edgeId, start, end);
      addRealObstacles(chunk, edgeId, start, end);
      addLandingGuides(chunk, edgeId, start, end);
      addTakeoffGuides(chunk, edgeId, start, end);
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
      const amplitude = reducedMotion || quality === 'low' ? 0
        : quality === 'medium' ? 3 : 5;
      clouds.position.x = reducedMotion ? 0 : Math.sin(time * .035) * 18;
      waterfalls.forEach((waterfall, i) => {
        waterfall.position.y = Number(waterfall.userData.baseY)
          + Math.sin(time * .7 + i) * amplitude;
      });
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
