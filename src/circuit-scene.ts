import {attachHarborBeaconGallery} from './harbor-beacon-gallery.ts';
import {applyHarborBeaconLantern} from './harbor-beacon-lantern.ts';
import { createHarborServiceBerths, showHarborServiceBerths } from './harbor-service-berths.ts';
import { createHarborWorkboat } from './harbor-workboat.ts';
import { prepareHarborRockyWaterfront } from './harbor-rocky-waterfront.ts';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import { roadRibbon } from './geometry.ts';
import { skipHiddenMatrixWork } from './scene-matrix-culling.ts';
import { CIRCUIT_BEACON, CIRCUIT_HALF_WIDTH, CIRCUIT_LENGTH, CIRCUIT_RADIUS, circuitFrame } from './circuit-track.ts';

// Immutable complete loop: geometry is built once, then translated by the same periodic origin as cars.
function circuitRibbon(halfWidth = CIRCUIT_HALF_WIDTH, height = 0, rows = 1000): THREE.BufferGeometry {
  const geometry = roadRibbon(rows), vertices = geometry.attributes.position;
  for (let i = 0; i <= rows; i++) {
    const frame = circuitFrame(i * CIRCUIT_LENGTH / rows);
    for (let side = 0; side < 2; side++) {
      const x = (side * 2 - 1) * halfWidth;
      vertices.setXYZ(i * 2 + side, frame.point.x + frame.right[0] * x, height, frame.point.z + frame.right[2] * x);
    }
  }
  vertices.needsUpdate = true;
  geometry.computeBoundingSphere();
  return geometry;
}
const LAND_COLOR = { low: '#537d70', detailed: '#777a64' } as const;

function buildCircuitScenery(group: THREE.Group) {
  const road = new THREE.Mesh(circuitRibbon(), new THREE.MeshStandardMaterial({ color: '#263941', roughness: .88 }));
  group.add(road);
  // Preserve both colors with one static submission each.
  for (const [laterals,color] of [[[-11.6,11.6],'#eea966'],[[-2.5,2.5],'#bdcaca']] as const) {
    const parts=laterals.map(lateral=>new THREE.RingGeometry(CIRCUIT_RADIUS-lateral-.08,CIRCUIT_RADIUS-lateral+.08,1000));
    const stripes=mergeGeometries(parts)!;
    for(const part of parts)part.dispose();
    const mesh=new THREE.Mesh(stripes,new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide}));
    // Keep the common original model matrix so the subpixel stripe edges rasterize unchanged.
    mesh.rotation.x=-Math.PI/2;mesh.position.set(CIRCUIT_RADIUS,.012,0);group.add(mesh);
  }
  const rails = new THREE.InstancedMesh(new THREE.TorusGeometry(CIRCUIT_RADIUS, .16, 4, 640),
    new THREE.MeshStandardMaterial({ color: '#e3a96a', roughness: .65 }), 2);
  rails.name = 'Harbor guardrail pair';
  rails.rotation.x = Math.PI / 2;
  rails.position.set(CIRCUIT_RADIUS, .65, 0);
  const railScale = new THREE.Matrix4();
  for (const [index, side] of [-1, 1].entries()) {
    const scale = (CIRCUIT_RADIUS + side * CIRCUIT_HALF_WIDTH) / CIRCUIT_RADIUS;
    rails.setMatrixAt(index, railScale.makeScale(scale, scale, 1));
  }
  rails.instanceMatrix.needsUpdate = true;
  rails.computeBoundingSphere();
  group.add(rails);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(CIRCUIT_RADIUS + 160, 96),
    new THREE.MeshStandardMaterial({ color: LAND_COLOR.low, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(CIRCUIT_RADIUS, -.08, 0); group.add(ground);
  const {sea,rocks,setRockFootTone,updateSurf}=prepareHarborRockyWaterfront(ground.geometry);group.add(sea,rocks);
  // A tall beacon gives the new venue a distinct, visible home landmark clear of the road.
  const beacon = new THREE.Group(); beacon.name = 'Harbor beacon';
  const beaconFrame = circuitFrame(CIRCUIT_BEACON.at);
  beacon.position.set(beaconFrame.point.x - beaconFrame.right[0] * CIRCUIT_BEACON.offset, 0, beaconFrame.point.z - beaconFrame.right[2] * CIRCUIT_BEACON.offset);
  beacon.scale.setScalar(CIRCUIT_BEACON.scale);
  const column = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 3, 32, 12),
    new THREE.MeshStandardMaterial({ color: '#c6d9d5', roughness: .8 }));
  const setLanternQuality=applyHarborBeaconLantern(column.material);
  column.position.y = 16; beacon.add(column);
  const crown = new THREE.Mesh(new THREE.ConeGeometry(4, 8, 12), new THREE.MeshStandardMaterial({ color: '#ed9959' }));
  crown.position.y = 36; beacon.add(crown); group.add(beacon);
  return {beacon,gallery:attachHarborBeaconGallery(crown),land:ground.material,setLanternQuality,setRockFootTone,updateSurf};
}

export function createCircuitScene(scene: THREE.Scene) {
  const group = new THREE.Group(); group.name = 'Harbor Circuit'; group.visible = false;
  scene.add(skipHiddenMatrixWork(group)); // Other tracks park an empty root.
  let workboat:ReturnType<typeof createHarborWorkboat>|undefined;
  let serviceBerths:ReturnType<typeof createHarborServiceBerths>|undefined;
  let scenery: ReturnType<typeof buildCircuitScenery> | undefined, disposed = false;
  let lanternTier='low';
  let landTier: keyof typeof LAND_COLOR = 'low';
  const ensureScenery = () => scenery ??= buildCircuitScenery(group);
  return {
    update(distance: number,quality:string='low',time=0,reduced=false): void {
      if(disposed)return;
      const {gallery,land,setLanternQuality,setRockFootTone,updateSurf}=ensureScenery(), nextLandTier=quality==='low'?'low':'detailed';
      updateSurf(quality!=='low',time,reduced);
      if(quality!==lanternTier){setLanternQuality(quality);lanternTier=quality;}
      if(nextLandTier!==landTier){
        land.color.set(LAND_COLOR[nextLandTier]);
        setRockFootTone(nextLandTier==='detailed');
        gallery.setDetailed(nextLandTier==='detailed');
        landTier=nextLandTier;
      }
      if(quality!=='low'&&!workboat){workboat=createHarborWorkboat();group.add(workboat.mesh);}
      workboat?.update(time,reduced,quality);
      const showBerths=showHarborServiceBerths(distance,quality);
      if(showBerths&&!serviceBerths){serviceBerths=createHarborServiceBerths();group.add(serviceBerths);}
      if(serviceBerths)serviceBerths.visible=showBerths;
      const p = circuitFrame(distance).point;
      group.visible = true;
      group.position.set(-p.x, -p.y, -p.z);
    },
    hide(): void { group.visible = false; },
    // The selected course preview can load its beacon before gameplay's first update.
    landmarks: (): THREE.Object3D[] => disposed?[]:[ensureScenery().beacon],
    dispose(): void {
      if(disposed)return;
      disposed=true;
      group.removeFromParent();
      scenery?.gallery.disposeDetachedGeometry();
      const geometries = new Set<THREE.BufferGeometry>(), materials = new Set<THREE.Material>();
      group.traverse(object => {
          if (object instanceof THREE.InstancedMesh) object.dispose();
          if (object instanceof THREE.Mesh) { geometries.add(object.geometry); for (const material of [object.material].flat()) materials.add(material); }
      });
      for (const geometry of geometries) geometry.dispose();
      for (const material of materials) material.dispose();
      group.clear();
      scenery=undefined; serviceBerths=undefined; workboat=undefined;
    },
  };
}
