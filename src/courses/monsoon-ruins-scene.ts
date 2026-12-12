import * as THREE from 'three';
import { roadMesh } from './monsoon-road-mesh.ts';
import { createScenicMist, createScenicWaterfall, updateScenicFlow } from '../scenic-flame.ts';
import { isMonsoonEntryFigChunk, MONSOON_ENTRY_FIG } from './monsoon-entry-fig.ts';
import { monsoonTempleClearing } from './monsoon-temple-clearing.ts';
import { makeMonsoonPatinaBox } from './monsoon-ruin-patina.ts';
import { chipMonsoonCascadeLedge, monsoonCascadeAt, monsoonFallsAnchor, monsoonFallsYaw, monsoonGorgeClearing, MONSOON_FALLS_STATION } from './monsoon-gorge.ts';
import { acquireMonsoonCanopy, measureMonsoonFullCanopyBounds } from './monsoon-canopy-shape.ts';
import { makeMonsoonCanopyToggle, monsoonLowerCrown, shiftMonsoonCrown } from './monsoon-lower-canopy.ts';
import { monsoonTerrainMesh, setMonsoonDrainQuality } from './monsoon-terrain-mesh.ts';
import { makeMonsoonRain } from './monsoon-scene-rain.ts';
import { acquireMonsoonRidgeFern } from './monsoon-ridge-fern.ts';
import { setMonsoonRoadFilm } from './monsoon-wet-road.ts';
import { hasMonsoonCourtyardAshlar } from './monsoon-courtyard-ashlar.ts';
import { hasMonsoonCourtyardStair } from './monsoon-courtyard-stair.ts';
import { buildMonsoonGuardianBacking } from './monsoon-guardian-backing.ts';
import { setupMonsoonGroundPatina } from './monsoon-terrain-patina.ts';
import { hasMonsoonRidgeMortar } from './monsoon-ridge-dressing.ts';
import {
  MONSOON_RUINS_COURSE, MONSOON_RUNOUT, sampleMonsoonRoute, monsoonWetContact,
  monsoonTerrainHeight,
  type MonsoonEdgeId, type Vec3,
} from './monsoon-ruins.ts';

type Quality = 'low' | 'medium' | 'high';
export interface MonsoonChunkOptions {
  edgeId?: MonsoonEdgeId;
  from: number;
  to: number;
  quality?: Quality;
}
const palette = {
  road: '#514c3a', mud: '#595a43', jungle: '#244e36',
  moss: '#326849', bark: '#433e30', stone: '#657466',
  shadow: '#313e39', water: '#7caeb0', falls: '#c0e3d8',
};
const seed = (n: number) => {
  const s = Math.sin(n * 127.1 + 78.233) * 43758.5453;
  return s - Math.floor(s);
};
const vec = (p: Vec3) => new THREE.Vector3(...p);
const location = (distance: number, side: number, edgeId: MonsoonEdgeId = 'ground') => {
  const f = sampleMonsoonRoute(edgeId, distance);
  return new THREE.Vector3(...f.point).addScaledVector(vec(f.right), side);
};
const box = (group: THREE.Group, name: string, size: [number, number, number],
  at: THREE.Vector3, material: THREE.Material, patina: boolean | 'relief' | 'steps' = false) => {
  const mesh = new THREE.Mesh(patina ? makeMonsoonPatinaBox(size, at, patina === 'steps' ? 'steps' : patina === 'relief') : new THREE.BoxGeometry(...size), material);
  mesh.name = name;
  mesh.position.copy(at);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
};
const jungleDensity=(metres:number,tier:Quality)=>Math.max(1,Math.round((tier==='low'?35:tier==='medium'?90:150)*metres/250));
function makeForest(group: THREE.Group, from: number, to: number,
  tier: Quality, wood: THREE.Material, dark: THREE.Material, light: THREE.Material) {
  const span=to-from, count=jungleDensity(span,tier);
  const kit = acquireMonsoonCanopy(wood,dark,light);
  const batches = kit.assets.map(({geometry,material})=>new THREE.InstancedMesh(geometry,material,count));
  const [trunk,canopy,crown] = batches;
  const dummy = new THREE.Object3D(), shade = new THREE.Color();
  const hasEntryFig=isMonsoonEntryFigChunk(from,to);
  const lowerCrown: {index:number;matrix:THREE.Matrix4}[]=[], lowerTop: typeof lowerCrown=[];
  const lowerScale=new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    const key = i + Math.floor(from / 17) * 241;
    const fig=hasEntryFig&&i===MONSOON_ENTRY_FIG.slot;
    const s = fig ? MONSOON_ENTRY_FIG.station : from + (to - from) * seed(key * 7);
    const lateral = fig ? MONSOON_ENTRY_FIG.lateral : (i % 2 ? 1 : -1) * (27 + seed(key + 18) * 145);
    const base = location(s, lateral);
    base.y = monsoonTerrainHeight(s, lateral);
    const clearing=Math.max(monsoonTempleClearing(s,lateral),monsoonGorgeClearing(s,lateral)), crownScale=1-clearing*.57;
    const height = (12 + seed(key * 11) * 22)*(1-clearing*.88);
    dummy.position.copy(base);
    dummy.position.y += height / 2;
    if(fig)dummy.scale.set(4.3,height,3.9);
    else dummy.scale.set(1.3 + seed(key) * .5, height, 1.3);
    dummy.rotation.set(0, seed(key * 3) * Math.PI * 2, 0);
    dummy.updateMatrix(); trunk.setMatrixAt(i, dummy.matrix);
    dummy.position.y += height / 2 + 3.5*crownScale;
    if(fig)dummy.scale.set(13.5,8.4,10.8);
    else dummy.scale.set(5.5 + seed(key + 3) * 3, 6 + seed(key + 5) * 3, 5.5).multiplyScalar(crownScale);
    dummy.updateMatrix(); canopy.setMatrixAt(i, dummy.matrix);
    const droop=monsoonLowerCrown({metres:s,lateral,height,clearance:clearing,slot:i,fig});
    if(droop){
      const matrix=shiftMonsoonCrown(dummy.matrix,droop.drop).scale(lowerScale.set(droop.spread,1.13,droop.spread));
      lowerCrown.push({index:i,matrix});
    }
    const tone = seed(key * 23 + 119);
    shade.setRGB(.79 + .21 * tone, .88 + .12 * tone, .74 + .22 * tone);
    canopy.setColorAt(i, shade);
    dummy.position.y += 5*crownScale;
    dummy.scale.multiplyScalar(.72);
    dummy.updateMatrix(); crown.setMatrixAt(i, dummy.matrix);
    if(droop)lowerTop.push({index:i,matrix:shiftMonsoonCrown(dummy.matrix,droop.drop)});
    crown.setColorAt(i, shade);
  }
  for (const m of batches) {
    m.name = 'monsoon-mixed-rainforest-canopy'; m.userData.sharedMonsoonCanopy = true;
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.receiveShadow = true;
    group.add(m);
  }
  const toggles=[makeMonsoonCanopyToggle(canopy,lowerCrown),makeMonsoonCanopyToggle(crown,lowerTop)];
  const toggleLowerCrown=(detailed:boolean)=>toggles.forEach(toggle=>toggle(detailed));
  toggleLowerCrown(tier!=='low');
  let last=count, far=false;
  const detailed=batches.map(mesh=>mesh.geometry);
  return {update(active:Quality,distant=false) {
    toggleLowerCrown(active!=='low');
    measureMonsoonFullCanopyBounds(batches,count);
    const nextFar=distant&&active!=='low';
    if(nextFar!==far){
      far=nextFar;
      // Keep the same instance buffers, material and conservative near bounds.
      const variant=far?kit.distantCanopy:detailed;
      batches.forEach((mesh,i)=>{mesh.geometry=variant[i]!;});
    }
    const next=Math.min(count,jungleDensity(span,active));
    if(next===last)return;
    last=next;
    for(const m of batches)m.count=next;
  }, release:kit.release};
}
function makeLandmarks(group: THREE.Group, from: number, to: number,
  stone: THREE.Material, dark: THREE.Material, water: THREE.Material,
  flow: THREE.Group, mist: THREE.Group) {
  const inRange = (s: number) => s >= from && s < to;
  // Only patina boxes carry vertex colors; leave nearby road and ruins on the base materials.
  const patinaStone = inRange(5300) || inRange(MONSOON_FALLS_STATION) ? Object.assign(stone.clone(), { vertexColors: true }) : stone;
  let cascade: THREE.ShaderMaterial | undefined;
  if (inRange(5300)) {
    const root = new THREE.Group();
    root.name = 'monsoon-colossal-guardian-temple';
    root.position.copy(location(5300, -135));
    root.position.y = monsoonTerrainHeight(5300, -135);
    group.add(root);
    root.add(buildMonsoonGuardianBacking(patinaStone));
    const patinaDark = Object.assign(dark.clone(), { vertexColors: true });
    for (let i = 0; i < 6; i++) {
      box(root, 'moss-covered stepped sanctuary',
        [69 - 7 * i, 3.5, 58 - 5 * i], new THREE.Vector3(0, 3.5 + i * 3.5, 0), i % 2 ? patinaDark : patinaStone, 'steps');
    }
    for (const x of [-23, -12, 12, 23]) {
      box(root, 'carved temple pillar', [5, 22, 6], new THREE.Vector3(x, 33, 4), patinaStone, 'relief');
      box(root, 'guardian lintel', [7, 3, 7], new THREE.Vector3(x, 44, 4), dark);
    }
    const face = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), stone);
    face.name = 'colossal-ancient-guardian-face';
    face.scale.set(17, 23, 10);
    face.position.set(0, 66, 0);
    root.add(face);
    for (const x of [-7, 7]) {
      box(root, 'guardian eye socket', [5, 2, 2], new THREE.Vector3(x, 70, 9), dark);
      box(root, 'guardian cheek', [8, 2, 3], new THREE.Vector3(x, 62, 9), stone);
      box(root, 'guardian-brow', [9, 3, 4], new THREE.Vector3(x, 75, 9), dark);
    }
    box(root, 'guardian-nose', [5, 12, 6], new THREE.Vector3(0, 63, 11), stone);
    box(root, 'guardian-mouth', [13, 2, 4], new THREE.Vector3(0, 55, 10), dark);
    for (let i = -3; i <= 3; i++) {
      const crown = new THREE.Mesh(new THREE.ConeGeometry(3.7, 15 + (3 - Math.abs(i)) * 2, 5), stone);
      crown.name = 'guardian-stone-headdress';
      crown.position.set(i * 7.7, 89 + (3 - Math.abs(i)) * 1.5, -1);
      crown.rotation.z = i * -.08;
      root.add(crown);
    }
  }
  if (inRange(MONSOON_FALLS_STATION)) {
    cascade = createScenicWaterfall('#69aebd', 'cascade');
    const root = new THREE.Group();
    root.name = 'monsoon-river-gorge-triple-waterfall';
    root.position.set(...monsoonFallsAnchor());
    root.rotation.y=monsoonFallsYaw();
    const yaw=root.rotation.y, up=new THREE.Vector3(0,1,0), positioned=(p:THREE.Vector3)=>p.applyAxisAngle(up,yaw).add(root.position);
    group.add(root);
    const mistMaterial = createScenicMist(palette.falls);
    for (let i = 0; i < 3; i++) {
      const {x,width,height,ledgeY,ledgeZ,fallZ} = monsoonCascadeAt(i);
      const ledge=box(root, 'waterfall basalt ledge', [24, 7, 15],
        new THREE.Vector3(x, ledgeY, ledgeZ), patinaStone, true);
      chipMonsoonCascadeLedge(ledge.geometry,i);
      const fall = new THREE.Mesh(new THREE.PlaneGeometry(width, height), cascade);
      fall.name = 'animated-waterfall-cascade';
      fall.position.copy(positioned(new THREE.Vector3(x,height/2,fallZ))); fall.rotation.y=yaw;
      flow.add(fall);
      box(root, 'misty-waterfall-plunge-basin', [22, .25, 14],
        new THREE.Vector3(x, .1, 5), water);
      const fog = new THREE.Mesh(new THREE.PlaneGeometry(26, 7), mistMaterial);
      fog.position.copy(positioned(new THREE.Vector3(x,5,6))); fog.rotation.y=yaw;
      mist.add(fog);
    }
  }
  if (inRange(6950)) {
    const bridge = new THREE.Group();
    bridge.name = 'monsoon-high-arched-stone-viaduct';
    const crossing = sampleMonsoonRoute('waterfall-skybridge', 6950);
    bridge.position.copy(vec(crossing.point));
    bridge.rotation.y = Math.atan2(-crossing.forward[2], crossing.forward[0]);
    group.add(bridge);
    const groundY = sampleMonsoonRoute('ground', 6950).point[1] - 13;
    const pierHeight = Math.max(6, crossing.point[1] - groundY);
    for (let i = 0; i < 6; i++) {
      const x = (i - 2.5) * 16;
      box(bridge, 'mossy-stone-bridge-pier', [5, pierHeight, 6],
        new THREE.Vector3(x, -1.5 - pierHeight / 2, 0), stone);
      box(bridge, 'bridge-arch-cap', [16, 4, 6],
        new THREE.Vector3(x + 8, -3.5, 0), dark);
    }
    // Structural deck sits directly under the route-owned road mesh; it is not a second drivable surface.
    box(bridge, 'elevated-bridge-deck', [95, 3, 15],
      new THREE.Vector3(0, -1.5, 0), stone);
  }
  return cascade;
}
function makeVisibleObstacles(group: THREE.Group, from: number, to: number,
  edgeId: MonsoonEdgeId, stone: THREE.Material, bark: THREE.Material) {
  for (const obstacle of MONSOON_RUINS_COURSE.obstacles) {
    if (obstacle.edgeId !== edgeId || obstacle.at < from || obstacle.at >= to) continue;
    const pos = location(obstacle.at, obstacle.lateral, edgeId);
    pos.y += obstacle.height / 2;
    if (obstacle.kind === 'fallen-tree' || obstacle.kind === 'roots') {
      const tree = new THREE.Mesh(new THREE.CylinderGeometry(obstacle.radius * .28,
        obstacle.radius * .48, obstacle.height * 2, 7), bark);
      tree.rotation.z = 1.3;
      tree.position.copy(pos);
      tree.name = 'solid-' + obstacle.id;
      group.add(tree);
    } else {
      const rubble = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 0), stone);
      rubble.name = 'solid-' + obstacle.id;
      rubble.position.copy(pos);
      rubble.scale.set(obstacle.radius, obstacle.height / 2, obstacle.radius * .9);
      group.add(rubble);
    }
  }
}
// The host may stream neighboring chunks, but owns the renderer, camera, cars, race, and lifetime.
export function createMonsoonRuinsChunk(options: MonsoonChunkOptions) {
  const { from, to, edgeId = 'ground', quality = 'medium' } = options;
  const branch = MONSOON_RUINS_COURSE.branches.find(e => e.id === edgeId);
  const rangeFrom = branch?.from ?? 0, rangeTo = branch?.to ?? MONSOON_RUINS_COURSE.length + MONSOON_RUNOUT;
  if (!Number.isFinite(from) || !Number.isFinite(to) || from < rangeFrom || to > rangeTo || to <= from) {
    throw new RangeError('Monsoon chunk must be inside its route edge');
  }
  const root = new THREE.Group();
  root.name = 'monsoon-course-chunk-' + edgeId;
  const owned = [
    new THREE.MeshStandardMaterial({ color: palette.road, roughness: .67, metalness: .06,
      side: THREE.DoubleSide }),
    new THREE.MeshStandardMaterial({ color: palette.stone, roughness: .95, side: THREE.DoubleSide }),
    new THREE.MeshStandardMaterial({ color: palette.mud, roughness: .97, vertexColors: true, side: THREE.DoubleSide }),
    new THREE.MeshStandardMaterial({ color: palette.bark, roughness: 1 }),
    new THREE.MeshStandardMaterial({ color: palette.shadow, roughness: 1 }),
    new THREE.MeshStandardMaterial({ color: palette.jungle, roughness: .98 }),
    new THREE.MeshStandardMaterial({ color: palette.moss, roughness: .94 }),
    new THREE.MeshPhysicalMaterial({ color: palette.water, roughness: .43, metalness: .07,
      clearcoat: .28, clearcoatRoughness: .37, transparent: true, opacity: .56,
      depthWrite: false, side: THREE.DoubleSide }),
  ];
  const [mud, stone, terrain, bark, shadow, foliage, crown, water] = owned;
  root.add(roadMesh(from, to, edgeId, branch?.width ?? 27,
    edgeId === 'ground' || edgeId === 'river-ford' ? mud : stone, .07, 0, edgeId === 'ground'));
  if (edgeId === 'ground' && from < 4850 && to > 2850) {
    const a = Math.max(from, 2850), b = Math.min(to, 4850);
    if (b - a > 3) {
      const river = roadMesh(a, b, 'ground', 34, water, -5, 104);
      river.name = 'monsoon-running-river';
      root.add(river);
    }
  }
  if (edgeId === 'river-ford') {
    const river = roadMesh(from, to, edgeId, (branch?.width ?? 24) * .92, water, s => .075 + monsoonWetContact(edgeId, s).depth);
    river.name = 'monsoon-shallow-river-ford';
    root.add(river);
  }
  if (edgeId === 'waterfall-skybridge') {
    for (let s = Math.ceil(from / 48) * 48; s < to; s += 48) {
      const bridge = sampleMonsoonRoute(edgeId, s).point;
      const baseY = sampleMonsoonRoute('ground', s).point[1] - 13;
      const height = bridge[1] - baseY;
      if (height <= 5) continue;
      box(root, 'monsoon-bridge-support-pier', [4, height, 4],
        new THREE.Vector3(bridge[0], baseY + height / 2, bridge[2]), stone);
    }
  }
  const togglePatina=edgeId==='ground' ? setupMonsoonGroundPatina(terrain, hasMonsoonRidgeMortar(from,to), hasMonsoonCourtyardAshlar(from,to)||hasMonsoonCourtyardStair(from,to)) : undefined;
  const banks: THREE.Mesh[] = [];
  let forest: ReturnType<typeof makeForest> | undefined;
  if (edgeId === 'ground') {
    for (const side of [-1, 1] as const) banks.push(monsoonTerrainMesh(from, to, side, terrain, palette, quality !== 'low'));
    root.add(...banks);
    forest=makeForest(root, from, to, quality, bark, foliage, crown);
  }
  const flow = new THREE.Group(), mist = new THREE.Group(), leaves = new THREE.Group();
  const fernAt: THREE.Vector3[] = [], sway = new THREE.Object3D();
  const midpoint = (from + to) / 2;
  const ridgeFerns = midpoint >= 9246;
  root.add(flow, mist, leaves);
  let cascade: THREE.ShaderMaterial | undefined, releaseRidgeFern: (() => void) | undefined;
  if (edgeId === 'ground') {
    cascade = makeLandmarks(root, from, to, stone, shadow, water, flow, mist);
    // One instanced draw; all ground chunks reuse the same ten-triangle blades.
    if (quality !== 'low') {
      const shared = acquireMonsoonRidgeFern();
      releaseRidgeFern = shared.release;
      const ferns = new THREE.InstancedMesh(shared.geometry, crown, 12);
      ferns.userData.sharedMonsoonFern = true;
      const fernTint = new THREE.Color();
      ferns.name = 'monsoon-wind-swaying-fern';
      for (let i = 0; i < 12; i++) {
        const s = from + (to - from) * seed(i * 8 + from);
        const side = (i % 2 ? 1 : -1) * (ridgeFerns ? 20 + 6 * seed(s + i * 19) : 23);
        const at = location(s, side);
        // The middle valley banks have coarser facets than the height field.
        at.y = monsoonTerrainHeight(s, side) - (midpoint < 2613 || ridgeFerns ? .025 : .145);
        ferns.setColorAt(i, fernTint.setRGB(.85 + .30 * seed(s+12), .94 + .22 * seed(s+22), .70 + .31 * seed(s+32)));
        fernAt.push(at);
      }
      leaves.add(ferns);
    }
    for (let s = Math.ceil(from / 125) * 125; s < to; s += 125) {
      const depth = monsoonWetContact('ground', s).depth;
      if (depth <= .01) continue; // No visible standing water on a dry road section.
      const puddle = new THREE.Mesh(new THREE.CircleGeometry(3.4, 14), water);
      puddle.name = 'monsoon-rain-reflective-puddle';
      puddle.position.copy(location(s, s % 250 ? 5 : -5));
      puddle.position.y += .075 + depth; // Road is +.07m; keep water 5mm above physical depth.
      puddle.rotation.x = -Math.PI / 2;
      root.add(puddle);
    }
  }
  makeVisibleObstacles(root, from, to, edgeId, stone, bark);
  const animateRain = makeMonsoonRain(root, from, to, quality, seed, location);
  mist.name = 'monsoon-mist-sheets';
  const mistX = mist.children.map(c => c.position.x);
  const mistFlow=(mist.children[0] as THREE.Mesh<THREE.BufferGeometry,THREE.ShaderMaterial> | undefined)?.material;
  const backing = from<=5300&&5300<to?root.getObjectByName('guardian fractured backing'):undefined;
  let disposed = false;
  let lastFernTime=Number.NaN, lastFernReduced=false, wetRoad=false;
  let lastNearBank=true;
  function update(timeSeconds: number, reducedMotion = false, activeQuality:Quality = quality, distantCanopy=false, nearBank=true) {
    if (disposed) return;
    const t = Number.isFinite(timeSeconds) ? timeSeconds : 0;
    const useFilm=edgeId==='ground'&&activeQuality!=='low';
    if(backing&&backing.visible!==useFilm)backing.visible=useFilm;
    if(useFilm!==wetRoad||lastNearBank!==nearBank) setMonsoonDrainQuality(banks,useFilm,nearBank);
    lastNearBank=nearBank;
    if(useFilm!==wetRoad){
      wetRoad=useFilm;
      setMonsoonRoadFilm(mud,wetRoad);
      togglePatina?.(wetRoad);
    }
    animateRain(t, reducedMotion, activeQuality);
    forest?.update(activeQuality,distantCanopy);
    const ferns = leaves.children[0] as THREE.InstancedMesh | undefined;
    const fernTime=reducedMotion?0:t;
    if (ferns && (fernTime!==lastFernTime || reducedMotion!==lastFernReduced)) {
      lastFernTime=fernTime; lastFernReduced=reducedMotion;
      fernAt.forEach((at, i) => {
        sway.position.copy(at); sway.rotation.z = reducedMotion ? 0 : .12 * Math.sin(t * .7 + i);
        sway.updateMatrix(); ferns.setMatrixAt(i, sway.matrix);
      });
      ferns.instanceMatrix.needsUpdate = true;
    }
    if (cascade) updateScenicFlow(cascade, t, reducedMotion);
    if (mistFlow) updateScenicFlow(mistFlow, t, reducedMotion);
    mist.children.forEach((fog, i) => {
      const swell = reducedMotion ? 0 : Math.sin(t * .68 + i * 1.23);
      fog.position.x = mistX[i] + swell * 2;
      fog.scale.set(1 + swell * .14, 1 + swell * .09, 1);
    });
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    const geometries = new Set<THREE.BufferGeometry>(), materials = new Set<THREE.Material>(owned);
    root.traverse(node => {
      if (node instanceof THREE.Mesh || node instanceof THREE.LineSegments) {
        if (node instanceof THREE.InstancedMesh) node.dispose();
        if (node.userData.sharedMonsoonCanopy) return;
        if (!node.userData.sharedMonsoonFern) geometries.add(node.geometry);
        const mats = Array.isArray(node.material) ? node.material : [node.material];
        mats.forEach(mat => materials.add(mat));
      }
    });
    forest?.release();
    releaseRidgeFern?.();
    geometries.forEach(geometry => geometry.dispose());
    materials.forEach(material => material.dispose());
    root.removeFromParent();
  }
  update(0);
  return { group: root, update, dispose };
}
