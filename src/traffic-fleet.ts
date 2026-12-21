// Ordinary traffic as one instanced pool (marker-pool.js). An ordinary traffic car never moves a part (no steering, brake light,
// wing or lift fans), so each style's makeCar() model is baked into one geometry per material and every car of that
// style is an instance: at most 3 styles x 7 materials = 21 draw calls whatever the car count, where each car's own
// group cost 15. The wet-road mirror pass (wet-reflection.ts) draws the two unlit lamp materials per style.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TRAFFIC_CAR_STYLES, makeCar } from './car-model.js';
import { TRAFFIC_DISPLAY_SCALE, trafficBodyIndex } from './vehicle-contact-size.js';
import { createMarkerPool } from './marker-pool.js';
import { createTrafficVehiclePool, type BusMotion, type TrafficVehiclePoolOptions } from './tokyo-traffic-models.ts';
import { TRAFFIC_VEHICLES } from './tokyo-traffic-vehicles.ts';

export const TRAFFIC_COLORS = ['#6e879c', '#ded6c9', '#a15b60', '#8c99a4', '#48545e'];
const PAINT = 'paint';
type Shapes = Record<string, THREE.BufferGeometry>;
type Materials = Record<string, THREE.Material>;
interface RoadTraffic { kind?: string; distance?: number; x?: number }
interface BusLane { car?: RoadTraffic; x: number; direction: BusMotion['signal']; until: number }
const BUS_TYRE = TRAFFIC_VEHICLES['tokyo-bus']!.wheelRadius;

function moveBus(pose: THREE.Object3D, car: RoadTraffic, lane: BusLane, reduced: boolean, motion: BusMotion): BusMotion {
  const distance: number = pose.userData.roadDistance ?? car.distance ?? 0;
  const x = car.x ?? 0, change = lane.car === car ? x - lane.x : 0;
  if (lane.car !== car) { lane.car = car; lane.direction = null; lane.until = 0; }
  if (Math.abs(change) > .001) {
    lane.direction = change < 0 ? 'left' : 'right';
    lane.until = distance + 16;
  }
  lane.x = x;
  motion.roll = -distance / BUS_TYRE;
  motion.bounce = reduced ? 0 : (.5 + .5 * Math.sin(distance * .92)) * .012;
  motion.pitch = reduced ? 0 : Math.sin(distance * .61) * .003;
  motion.signal = !reduced && distance < lane.until && THREE.MathUtils.euclideanModulo(distance, 25) < 11 ? lane.direction : null;
  return motion;
}

/** One geometry per material of a style, keyed `<prefix><material>`; the hidden lift fans are left out. */
function bakeStyle(style: unknown, prefix: string, shapes: Shapes, materials: Materials): void {
  const car = makeCar(style, '#ffffff'); // white paint: each instance brings its own colour
  const paint = car.userData.body.material, parts = new Map<string, THREE.BufferGeometry[]>();
  car.updateMatrixWorld(true);
  car.traverseVisible(object => {
    const { isMesh, geometry, material: m } = object as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
    if (!isMesh) return;
    // makeCar clones a material per merged part: parts that look the same share one instanced mesh.
    const key = prefix + (m === paint ? PAINT : [m.type, m.color.toArray(), m.metalness, m.roughness].join());
    const baked = geometry.clone().applyMatrix4(object.matrixWorld);
    baked.deleteAttribute('uv'); // unused by these untextured materials; merging needs matching attributes
    materials[key] ??= m;
    parts.set(key, [...(parts.get(key) ?? []), baked]);
  });
  for (const [key, list] of parts) shapes[key] = mergeGeometries(list);
}

/**
 * `count` traffic cars under `parent`. `cars` are poses only and never join the scene: world.js places them like any
 * other car (updateCar: road frame, visibility window, render interpolation) and `sync()` uploads the visible ones.
 * Culling stays on: marker-pool.js rebuilds each mesh's bound from this frame's cars, and an idle mesh is hidden.
 */
export function createTrafficFleet(parent: THREE.Object3D, count: number, options?: TrafficVehiclePoolOptions) {
  const shapes: Shapes = {}, materials: Materials = {}, styles = TRAFFIC_CAR_STYLES.length;
  TRAFFIC_CAR_STYLES.forEach((style: unknown, s: number) => bakeStyle(style, `${s}:`, shapes, materials));
  const pool = createMarkerPool('Traffic', shapes, materials, Math.ceil(count / styles));
  const vehicles = createTrafficVehiclePool(parent, Math.ceil(count / styles) + 1, options); // includes a parked copy of each kind
  const keys = TRAFFIC_CAR_STYLES.map((_: unknown, s: number) => Object.keys(shapes).filter(key => key.startsWith(`${s}:`)));
  const paints = TRAFFIC_CAR_STYLES.map((_: unknown, s: number) => pool.group.getObjectByName(`${s}:${PAINT}`) as THREE.InstancedMesh);
  const colors = TRAFFIC_COLORS.map(color => new THREE.Color(color));
  // The parked instance carries a colour so the instanced-colour program is warmed before racing (pickup-aura.js).
  for (const paint of paints) paint.setColorAt(0, colors[0]!);
  const cars = Array.from({ length: count }, () => { const car = new THREE.Object3D(); car.scale.setScalar(TRAFFIC_DISPLAY_SCALE); return car; });
  const busLanes = cars.map((): BusLane => ({ x: 0, direction: null, until: 0 }));
  const busMotion: BusMotion = { roll: 0, bounce: 0, pitch: 0, signal: null };
  const drawn: number[] = pool.group.userData.drawn; // [mesh, slot, ...] of this frame
  parent.add(pool.group);
  return {
    group: pool.group, cars, vehicles, dress: vehicles.dress, preload: vehicles.preload,
    dispose(): void { pool.dispose(); vehicles.dispose(); },
    /**
     * Draw the cars world.js left visible this frame; style and paint follow the car's index, as the old pool did.
     * `traffic[i].kind` (tokyo-traffic-vehicles.ts) draws car i as that vehicle instead, at its own size.
     */
    sync(traffic?: readonly RoadTraffic[], quality?: string, park?: () => void, reduced = false, eye?: THREE.Vector3): void {
      pool.begin();
      vehicles.begin(quality, eye);
      for (let i = 0; i < count; i++) {
        const car = cars[i]!, style = trafficBodyIndex(i), paint = paints[style]!, state = traffic?.[i], kind = state?.kind;
        if (!car.visible) continue;
        car.scale.setScalar(kind ? 1 : TRAFFIC_DISPLAY_SCALE); // a vehicle's model is its collision size
        car.updateMatrix();
        const motion = state && kind === 'tokyo-bus' ? moveBus(car, state, busLanes[i]!, reduced, busMotion) : undefined;
        if (kind && vehicles.add(kind, car.matrix, motion)) continue;
        for (const key of keys[style]!) pool.add(key, car.matrix);
        paint.setColorAt(drawn[drawn.length - 1], colors[i % colors.length]!); // the slot the pool just gave this car, the same in every mesh of its style
      }
      park?.();
      pool.end();
      vehicles.end();
      for (const paint of paints) paint.instanceColor!.needsUpdate = paint.visible;
    },
  };
}
