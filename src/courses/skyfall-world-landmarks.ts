import * as THREE from 'three';
import { SKYFALL_COURSE, SKYFALL_GROUND_PATH, getSkyfallEdgeLength, type SkyfallFrame } from './skyfall-archipelago.ts';
import { COLORS, sampleSkyfallRoad, framePoint, roadClearance, nearbyRoadHeights, type Tier } from './skyfall-world-roads.ts';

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
export function addBridgeRibs(group: THREE.Group, edgeId: string, start: number, end: number, quality: Tier) {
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

export function addFloatingIslands(group: THREE.Group, quality: Tier,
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

export function addLandmarks(group: THREE.Group): THREE.Mesh[] {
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

export function addCloudOcean(group: THREE.Group, quality: Tier): THREE.InstancedMesh {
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

