// Tokyo's decorative vehicles share prewarmed instanced lit and lamp slots. A late GLB or a quality
// change swaps geometry and materials within the same material classes and retains the procedural fallback on failure.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { ModelCache, ModelCacheOptions } from './asset-model-loader.ts';
import { applyCarReflections } from './car-reflections.ts';
import { createMarkerPool } from './marker-pool.js';
import { plainGeometry } from './pickup-models.ts';
import { REFLECT_LAYER } from './wet-reflection.ts';
import { TRAFFIC_VEHICLES, type TrafficVehicle } from './tokyo-traffic-vehicles.ts';

const SLOTS = [['lit', 10], ['lamp', 6]] as const;
const FLIGHT = /^(lift_fan|thruster|nozzle_rear)/;
const TAXI = 'tokyo-taxi', LOW_TAXI = 'tokyo-taxi-low';
const MEDIUM_TAXI_DETAIL_METRES = 120;
type Mount = 'front' | 'rear' | 'left' | 'right';
interface Part { shape: THREE.BufferGeometry; material: THREE.Material; mount?: Mount }
interface Look {
  lit: Part[];
  lamp: Part[];
  hubs?: Readonly<Record<'front' | 'rear', THREE.Vector3>>;
}
interface State {
  slot: string;
  vehicle: TrafficVehicle;
  look: Look;
  keys: { key: string; mount?: Mount }[];
  low?: boolean;
  token: number;
  loading?: Promise<void>;
}
export interface TrafficVehiclePoolOptions { baseUrl?: string; fetch?: ModelCacheOptions['fetch'] }
export interface BusMotion { roll: number; bounce: number; pitch: number; signal: 'left' | 'right' | null }

const lit = (color: THREE.ColorRepresentation, metalness: number, roughness: number) => new THREE.MeshStandardMaterial({ color, metalness, roughness });
const lamp = (color: THREE.Color) => new THREE.MeshBasicMaterial({ color });
const box = (w: number, h: number, l: number, x: number, y: number, z: number) => new THREE.BoxGeometry(w, h, l).translate(x, y, z);

function join(shapes: THREE.BufferGeometry[]): THREE.BufferGeometry {
  if (shapes.length === 1) return shapes[0]!;
  const shape = mergeGeometries(shapes);
  for (const geometry of shapes) geometry.dispose();
  return shape;
}

/** Sized by the model envelope, with the lit cabin or roof sign readable even when the GLB cannot load. */
function standIn(v: TrafficVehicle): Look {
  const { width: w, height: h, length: l, wheelRadius: r } = v, sill = r * 0.8, x = w / 2 - 0.16, z = v.wheelbase / 2;
  const centre = (v.body.rear - v.body.front) / 2, bus = v.id === 'tokyo-bus', top = bus ? h : h - 0.16;
  const front = new THREE.Vector3(0, r, centre - z), rear = new THREE.Vector3(0, r, centre + z);
  const tyre = (sx: number, at: number) => new THREE.CylinderGeometry(r, r, 0.3, 12).rotateZ(Math.PI / 2).translate(sx * x, r, at);
  const pair = (sz: number) => join([-1, 1].map(sx => box(0.3, 0.14, 0.06, sx * (w / 2 - 0.3), sill + 0.3, centre + sz * l / 2)));
  const wheels = [tyre(-1, front.z), tyre(1, front.z), tyre(-1, rear.z), tyre(1, rear.z)];
  return {
    hubs: bus ? { front, rear } : undefined,
    lit: [
      { shape: box(w, top - sill, l, 0, (top + sill) / 2, centre), material: lit(v.paint, 0.1, 0.4) },
      { shape: box(w + 0.02, top * 0.16, l + 0.02, 0, sill + top * 0.2, centre), material: lit(v.band, 0.1, 0.4) },
      ...(bus
        ? [{ shape: join(wheels.slice(0, 2)), material: lit('#303035', 0, 0.82), mount: 'front' as const },
          { shape: join(wheels.slice(2)), material: lit('#303035', 0, 0.82), mount: 'rear' as const }]
        : [{ shape: join(wheels), material: lit('#303035', 0, 0.82) }]),
    ],
    lamp: [
      { shape: pair(-1), material: lamp(new THREE.Color(1.5, 2.1, 2.6)) },
      { shape: pair(1), material: lamp(new THREE.Color(2.6, 0.3, 0.3)) },
      { shape: bus ? box(w + 0.02, h * 0.24, l + 0.02, 0, h * 0.68, centre) : box(.42, .16, .21, 0, h - .08, centre),
        material: lamp(new THREE.Color(.35, .22, .09)) },
    ],
  };
}

function busMount(name: string, inherited?: Mount): Mount | undefined {
  if (name === 'turn_signal_l') return 'left';
  if (name === 'turn_signal_r') return 'right';
  if (name === 'wheel_fl' || name === 'wheel_fr') return 'front';
  if (name === 'wheel_rl' || name === 'wheel_rr') return 'rear';
  return inherited;
}

function distantTire(shape: THREE.BufferGeometry): THREE.BufferGeometry {
  shape.computeBoundingBox();
  const size = shape.boundingBox!.getSize(new THREE.Vector3());
  const centre = shape.boundingBox!.getCenter(new THREE.Vector3());
  shape.dispose();
  return new THREE.CylinderGeometry(.5, .5, 1, 12).rotateZ(Math.PI / 2)
    .scale(size.x, size.y, size.z).translate(centre.x, centre.y, centre.z);
}

/** Merge by material within each of the bus's independently animated mounts. */
function bake(scene: THREE.Object3D, bus: boolean, distant: boolean): Look | null {
  type Group = { source: THREE.MeshStandardMaterial; shapes: THREE.BufferGeometry[]; mount?: Mount };
  const groups = new Map<string, Group>(), look: Look = { lit: [], lamp: [] };
  const visit = (object: THREE.Object3D, inherited?: Mount): void => {
    if (FLIGHT.test(object.name)) return;
    const wheel = distant && object.name.startsWith('wheel_');
    if (wheel && /_(rim|vents)$/.test(object.name)) return;
    const mount = bus ? busMount(object.name, inherited) : undefined;
    const mesh = object as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
    if (mesh.isMesh) {
      const original = plainGeometry(mesh);
      const shape = wheel && object.name.endsWith('_tire') ? distantTire(original) : original;
      for (const name of Object.keys(shape.attributes)) if (name !== 'position' && name !== 'normal') shape.deleteAttribute(name);
      const key = mesh.material.uuid + mount;
      if (!groups.has(key)) groups.set(key, { source: mesh.material, shapes: [], mount });
      groups.get(key)!.shapes.push(shape);
    }
    for (const child of object.children) visit(child, mount);
  };
  visit(scene);
  for (const { source, shapes, mount } of groups.values()) {
    const shape = join(shapes), glow = source.emissive.getHex() !== 0;
    const material = glow ? lamp(source.emissive.clone().multiplyScalar(source.emissiveIntensity)) : lit(source.color, source.metalness, source.roughness);
    material.name = source.name;
    if (source.transparent) {
      material.transparent = true;
      material.opacity = source.opacity;
      material.depthWrite = source.depthWrite;
    }
    look[glow ? 'lamp' : 'lit'].push({ shape, material, mount });
  }
  if (bus) look.hubs = {
    front: scene.getObjectByName('wheel_fl_spin')!.getWorldPosition(new THREE.Vector3()),
    rear: scene.getObjectByName('wheel_rl_spin')!.getWorldPosition(new THREE.Vector3()),
  };
  if (look.lit.length && SLOTS.every(([kind, max]) => look[kind].length <= max)) return look;
  disposeLook(look);
  return null;
}

function disposeLook(look: Look): void {
  for (const [kind] of SLOTS) for (const part of look[kind]) {
    part.shape.dispose();
    part.material.dispose();
  }
}

export function createTrafficVehiclePool(parent: THREE.Object3D, capacity: number, options: TrafficVehiclePoolOptions = {}) {
  const idle = new THREE.MeshBasicMaterial(), empty = new THREE.BufferGeometry(), abort = new AbortController();
  const states = new Map<string, State>();
  const slots = [...Object.keys(TRAFFIC_VEHICLES), LOW_TAXI];
  const names = slots.flatMap(id => SLOTS.flatMap(([kind, count]) => Array.from({ length: count }, (_, i) => [`${id}:${kind}${i}`, idle])));
  const pool = createMarkerPool('TrafficVehicles', empty, Object.fromEntries(names), capacity);
  const moved = new THREE.Matrix4(), local = new THREE.Matrix4(), spinning = new THREE.Matrix4();
  let envMap: THREE.Texture | undefined, tier: string | undefined, cache: Promise<ModelCache> | undefined, revision = 0;
  for (const mesh of pool.group.children) if (mesh.name.includes(':lamp')) mesh.layers.enable(REFLECT_LAYER);

  function wear(state: State, look: Look): void {
    state.keys.length = 0;
    for (const [kind, slots] of SLOTS) {
      const parts = look[kind];
      for (let i = 0; i < slots; i++) {
        const key = `${state.slot}:${kind}${i}`, part = parts[i];
        pool.swap(key, part?.shape ?? empty, part?.material ?? idle);
        if (part) state.keys.push({ key, mount: part.mount });
      }
    }
    if (envMap) applyCarReflections(new THREE.Mesh(undefined, look.lit.map(part => part.material)), envMap, 'outdoor');
    disposeLook(state.look);
    state.look = look;
    revision++;
  }

  async function load({ vehicle, slot }: State, wantLow: boolean): Promise<Look | null> {
    const baseUrl = options.baseUrl ?? import.meta.env?.BASE_URL ?? '/';
    cache ??= import('./asset-model-loader.ts').then(({ createModelCache }) => createModelCache({
      baseUrl, ...(options.fetch && { fetch: options.fetch }), retainReleasedModels: () => true,
    }));
    const result = await (await cache).load(vehicle.id, { signal: abort.signal, quality: wantLow ? 'low' : 'high' });
    if (result.kind !== 'model') return null;
    try { return bake(result.instance(), vehicle.id === 'tokyo-bus', slot === LOW_TAXI); } finally { result.release(); }
  }

  function request(state: State, wantLow: boolean): void {
    if (state.low === wantLow || abort.signal.aborted) return;
    const token = ++state.token;
    state.low = wantLow;
    state.loading = load(state, wantLow).then(look => {
      if (!look) return;
      if (token === state.token && !abort.signal.aborted) wear(state, look);
      else disposeLook(look);
    }, () => {});
  }

  function pose(matrix: THREE.Matrix4, state: State, mount: Mount | undefined, motion?: BusMotion): THREE.Matrix4 {
    if (!motion) return matrix;
    if (mount === 'front' || mount === 'rear') {
      const hub = state.look.hubs![mount];
      local.makeTranslation(0, -hub.y, -hub.z);
      spinning.makeRotationX(motion.roll).setPosition(0, hub.y, hub.z);
      return moved.multiplyMatrices(matrix, spinning.multiply(local));
    }
    return moved.multiplyMatrices(matrix, local.makeRotationX(motion.pitch).setPosition(0, motion.bounce, 0));
  }

  for (const slot of slots) {
    const vehicle = TRAFFIC_VEHICLES[slot === LOW_TAXI ? TAXI : slot]!;
    const state: State = { slot, vehicle, look: { lit: [], lamp: [] }, keys: [], token: 0 };
    wear(state, standIn(vehicle));
    states.set(slot, state);
  }
  parent.add(pool.group);
  return {
    group: pool.group as THREE.Group,
    get revision(): number { return revision; },
    preload(quality: string): Promise<void> {
      for (const state of states.values()) {
        if (state.slot === LOW_TAXI && quality !== 'medium') continue;
        request(state, state.slot === LOW_TAXI || quality === 'low');
      }
      return Promise.all([...states.values()].map(state => state.loading)).then(() => {});
    },
    begin(quality?: string): void { tier = quality; pool.begin(); },
    add(kind: string, matrix: THREE.Matrix4, motion?: BusMotion): boolean {
      const p = matrix.elements;
      const distant = kind === TAXI && tier === 'medium'
        && p[12]! ** 2 + p[13]! ** 2 + p[14]! ** 2 > MEDIUM_TAXI_DETAIL_METRES ** 2;
      const slot = distant ? LOW_TAXI : kind;
      const state = states.get(slot);
      if (!state) return false;
      request(state, slot === LOW_TAXI || tier === 'low');
      let drawn = false;
      for (const { key, mount } of state.keys) {
        if (motion && (mount === 'right' || mount === 'left') && mount !== motion.signal) continue;
        drawn = pool.add(key, pose(matrix, state, mount, motion)) || drawn;
      }
      return drawn;
    },
    end(): void { pool.end(); },
    dress(map: THREE.Texture): void { envMap = map; applyCarReflections(pool.group, map, 'outdoor'); },
    settled: (): Promise<unknown> => Promise.all([...states.values()].map(state => state.loading)),
    dispose(): void {
      if (abort.signal.aborted) return;
      abort.abort();
      for (const state of states.values()) disposeLook(state.look);
      pool.dispose();
      idle.dispose();
      empty.dispose();
      pool.group.removeFromParent();
      void cache?.then(models => models.dispose());
    },
  };
}
