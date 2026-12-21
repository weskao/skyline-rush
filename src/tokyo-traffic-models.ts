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
const BUS_SLOTS = [['lit', 21], ['lamp', 8]] as const;
const slotsFor = (id: string) => id === 'tokyo-bus' ? BUS_SLOTS : SLOTS;
const FLIGHT = /^(lift_fan|thruster|nozzle_rear)/;
const TAXI = 'tokyo-taxi', LOW_TAXI = 'tokyo-taxi-low';
const MEDIUM_TAXI_DETAIL_METRES = 120;
// shortcut: no hysteresis, a bus crossing this radius swaps LOD at once; add a margin if the swap shows in captures.
const NEAR_RANGE = 40; // m: within it a bus draws its cabin and see-through glass (LOD0), beyond it the opaque LOD1 glass
type Mount = 'front' | 'rear' | 'left' | 'right';
type Lod = 'near' | 'far';
interface Part { shape: THREE.BufferGeometry; material: THREE.Material; mount?: Mount; lod?: Lod }
interface Look {
  lit: Part[];
  lamp: Part[];
  hubs?: Readonly<Record<'front' | 'rear', THREE.Vector3>>;
}
interface State {
  slot: string;
  vehicle: TrafficVehicle;
  look: Look;
  keys: { key: string; mount?: Mount; lod?: Lod }[];
  low?: boolean;
  token: number;
  loading?: Promise<void>;
}
export interface TrafficVehiclePoolOptions { baseUrl?: string; fetch?: ModelCacheOptions['fetch']; loadKtx2?: ModelCacheOptions['loadKtx2'] }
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

/** Parts one LOD has and the other lacks: the bus's cabin (LOD0) or its far-only glass and boards (LOD1). */
interface Split { other: ReadonlySet<string>; lod: Lod; ownOnly: boolean }
function namesOf(scene: THREE.Object3D): Set<string> {
  const names = new Set<string>();
  scene.traverse(object => names.add(object.name));
  return names;
}

/** Keeps its source's texture (LED board, seat weave): the only maps the pool draws. */
function bakedMaterial(source: THREE.MeshStandardMaterial): THREE.Material {
  const glow = source.emissive.getHex() !== 0;
  const material = glow ? lamp(source.emissive.clone().multiplyScalar(source.emissiveIntensity)) : lit(source.color, source.metalness, source.roughness);
  material.map = (glow ? source.emissiveMap : source.map) ?? null;
  material.name = source.name;
  if (source.transparent) {
    material.transparent = true;
    material.opacity = source.opacity;
    material.depthWrite = source.depthWrite;
  }
  return material;
}

/** Merge by material within each of the bus's independently animated mounts and, with `split`, its LOD-only parts. */
function bake(scene: THREE.Object3D, bus: boolean, distant: boolean, split?: Split): Look {
  type Group = { source: THREE.MeshStandardMaterial; shapes: THREE.BufferGeometry[]; mount?: Mount; lod?: Lod };
  const groups = new Map<string, Group>(), look: Look = { lit: [], lamp: [] };
  const visit = (object: THREE.Object3D, inherited?: Mount, own = false): void => {
    if (FLIGHT.test(object.name)) return;
    const wheel = distant && object.name.startsWith('wheel_');
    if (wheel && /_(rim|vents)$/.test(object.name)) return;
    const mount = bus ? busMount(object.name, inherited) : undefined;
    const mine = own || (!!split && !split.other.has(object.name)), lod = mine ? split?.lod : undefined;
    const mesh = object as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
    if (mesh.isMesh && (mine || !split?.ownOnly)) {
      const original = plainGeometry(mesh);
      const shape = wheel && object.name.endsWith('_tire') ? distantTire(original) : original;
      const textured = !!(mesh.material.map || mesh.material.emissiveMap);
      for (const name of Object.keys(shape.attributes)) if (name !== 'position' && name !== 'normal' && !(textured && name === 'uv')) shape.deleteAttribute(name);
      const uv = shape.getAttribute('uv');
      if (uv && !(uv.array instanceof Float32Array)) {
        // Meshopt can quantize clamped UVs while leaving tiled UVs as floats in the same material group.
        const floats = new THREE.BufferAttribute(new Float32Array(uv.count * 2), 2);
        for (let i = 0; i < uv.count; i++) floats.setXY(i, uv.getX(i), uv.getY(i));
        shape.setAttribute('uv', floats);
      }
      const key = `${mesh.material.uuid}${mount}${lod}`;
      if (!groups.has(key)) groups.set(key, { source: mesh.material, shapes: [], mount, lod });
      groups.get(key)!.shapes.push(shape);
    }
    for (const child of object.children) visit(child, mount, mine);
  };
  visit(scene);
  for (const { source, shapes, mount, lod } of groups.values()) {
    const material = bakedMaterial(source);
    look[material.type === 'MeshBasicMaterial' ? 'lamp' : 'lit'].push({ shape: join(shapes), material, mount, lod });
  }
  if (bus) look.hubs = {
    front: scene.getObjectByName('wheel_fl_spin')!.getWorldPosition(new THREE.Vector3()),
    rear: scene.getObjectByName('wheel_rl_spin')!.getWorldPosition(new THREE.Vector3()),
  };
  return look;
}

/** A look the pool can wear (within its slots), or null after releasing it so the stand-in stays. */
function fitted(look: Look, id: string): Look | null {
  if (look.lit.length && slotsFor(id).every(([kind, max]) => look[kind].length <= max)) return look;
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
  const names = slots.flatMap(id => slotsFor(id).flatMap(([kind, count]) => Array.from({ length: count }, (_, i) => [`${id}:${kind}${i}`, idle])));
  const pool = createMarkerPool('TrafficVehicles', empty, Object.fromEntries(names), capacity);
  const moved = new THREE.Matrix4(), local = new THREE.Matrix4(), spinning = new THREE.Matrix4(), seen = new THREE.Vector3();
  let eye: THREE.Vector3 | undefined, envMap: THREE.Texture | undefined, tier: string | undefined, cache: Promise<ModelCache> | undefined, revision = 0;
  for (const mesh of pool.group.children) if (mesh.name.includes(':lamp')) mesh.layers.enable(REFLECT_LAYER);

  function wear(state: State, look: Look): void {
    state.keys.length = 0;
    for (const [kind, slots] of slotsFor(state.vehicle.id)) {
      const parts = look[kind];
      for (let i = 0; i < slots; i++) {
        const key = `${state.slot}:${kind}${i}`, part = parts[i];
        pool.swap(key, part?.shape ?? empty, part?.material ?? idle);
        if (part) state.keys.push({ key, mount: part.mount, lod: part.lod });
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
      baseUrl, ...(options.fetch && { fetch: options.fetch }), ...(options.loadKtx2 && { loadKtx2: options.loadKtx2 }), retainReleasedModels: () => true,
    }));
    const models = await cache, bus = vehicle.id === 'tokyo-bus', signal = abort.signal;
    // Above Low the bus wears LOD0 near the camera and LOD1's own parts beyond it, sharing LOD0's shell.
    const qualities = bus && !wantLow ? ['high', 'low'] as const : [wantLow ? 'low' : 'high'] as const;
    const results = await Promise.allSettled(qualities.map(quality => models.load(vehicle.id, { signal, quality })));
    const [main, far] = results.map(result => result.status === 'fulfilled' && result.value.kind === 'model' ? result.value : undefined);
    try {
      if (!main) return null;
      if (!far) return fitted(bake(main.instance(), bus, slot === LOW_TAXI), vehicle.id);
      const near = main.instance(), distant = far.instance();
      const look = bake(near, bus, false, { other: namesOf(distant), lod: 'near', ownOnly: false });
      const extra = bake(distant, bus, false, { other: namesOf(near), lod: 'far', ownOnly: true });
      look.lit.push(...extra.lit);
      look.lamp.push(...extra.lamp);
      return fitted(look, vehicle.id);
    } finally { main?.release(); far?.release(); }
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
    /** `eye`: the camera's world position this frame; without one every vehicle draws its far LOD. */
    begin(quality?: string, camera?: THREE.Vector3): void {
      tier = quality;
      eye = camera && pool.group.worldToLocal(seen.copy(camera)); // instance matrices are in the pool's space
      pool.begin();
    },
    add(kind: string, matrix: THREE.Matrix4, motion?: BusMotion): boolean {
      const p = matrix.elements;
      const distant = kind === TAXI && tier === 'medium'
        && p[12]! ** 2 + p[13]! ** 2 + p[14]! ** 2 > MEDIUM_TAXI_DETAIL_METRES ** 2;
      const slot = distant ? LOW_TAXI : kind;
      const state = states.get(slot);
      if (!state) return false;
      request(state, slot === LOW_TAXI || tier === 'low');
      const lod: Lod = eye && (p[12]! - eye.x) ** 2 + (p[13]! - eye.y) ** 2 + (p[14]! - eye.z) ** 2 < NEAR_RANGE ** 2 ? 'near' : 'far';
      let drawn = false;
      for (const { key, mount, lod: only } of state.keys) {
        if (only && only !== lod) continue;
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
