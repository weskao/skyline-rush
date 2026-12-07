// A map's own traffic vehicles (tokyo-traffic-vehicles.ts) as a second instanced pool beside traffic-fleet.ts's.
// Each vehicle owns LIT lit slots and LAMPS unlit lamp slots, fixed at creation: the wet-road mirror tags lamp meshes by
// material class at race start and warmupShaders draws every pooled mesh once, so a GLB that arrives mid-race only swaps
// geometry and materials of the classes the fleet already warmed (instanced MeshStandardMaterial with the car envMap,
// MeshBasicMaterial) and compiles no shader. Until its GLB loads, and whenever the load fails, a vehicle is a stand-in
// built from its definition. Low draws `<id>-low.glb`, Medium/High/Ultra the full GLB.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { ModelCache, ModelCacheOptions } from './asset-model-loader.ts';
import { applyCarReflections } from './car-reflections.ts';
import { createKtx2Provider } from './garage-model.ts';
import { createMarkerPool } from './marker-pool.js';
import { MODEL_MANIFEST } from './model-manifest.ts';
import type { ModelManifestEntry } from './model-manifest.ts';
import { TOKYO_BUS_MODEL } from './model-manifest-tokyo-traffic.ts';
import { plainGeometry } from './pickup-models.ts';
import { TRAFFIC_VEHICLES } from './tokyo-traffic-vehicles.ts';
import type { TrafficVehicle } from './tokyo-traffic-vehicles.ts';

const SLOTS = [['lit', 8], ['lamp', 4]] as const;
const FLIGHT = /^(lift_fan|thruster|nozzle_rear)/; // playable-car rig hardware a road vehicle never shows
interface Part { shape: THREE.BufferGeometry; material: THREE.Material }
interface Look { lit: Part[]; lamp: Part[] }
interface State { vehicle: TrafficVehicle; look: Look; keys: string[]; low?: boolean; token: number; loading?: Promise<void> }
export interface TrafficVehiclePoolOptions { baseUrl?: string; fetch?: ModelCacheOptions['fetch'] }

const lit = (color: THREE.ColorRepresentation, metalness: number, roughness: number): THREE.Material => new THREE.MeshStandardMaterial({ color, metalness, roughness });
const lamp = (color: THREE.Color): THREE.Material => new THREE.MeshBasicMaterial({ color });
const box = (w: number, h: number, l: number, x: number, y: number, z: number): THREE.BufferGeometry => new THREE.BoxGeometry(w, h, l).translate(x, y, z);

/** The procedural fallback: a box of the vehicle's size on four tyres of its wheel radius, with head and tail lamps. */
function standIn(v: TrafficVehicle): Look {
  const { width: w, height: h, length: l, wheelRadius: r } = v, sill = r * 0.8, x = w / 2 - 0.16, z = v.wheelbase / 2;
  const centre = (v.body.rear - v.body.front) / 2;
  const tyre = (sx: number, sz: number) => new THREE.CylinderGeometry(r, r, 0.3, 12).rotateZ(Math.PI / 2).translate(sx * x, r, centre + sz * z);
  const pair = (sz: number) => mergeGeometries([-1, 1].map(sx => box(0.3, 0.14, 0.06, sx * (w / 2 - 0.3), sill + 0.3, centre + sz * l / 2)));
  return {
    lit: [
      { shape: box(w, h - sill, l, 0, (h + sill) / 2, centre), material: lit(v.paint, 0.1, 0.4) },
      { shape: box(w + 0.02, h * 0.16, l + 0.02, 0, sill + h * 0.2, centre), material: lit(v.band, 0.1, 0.4) },
      { shape: box(w + 0.02, h * 0.24, l + 0.02, 0, h * 0.68, centre), material: lit('#1d1f22', 0.04, 0.16) },
      { shape: mergeGeometries([tyre(-1, -1), tyre(1, -1), tyre(-1, 1), tyre(1, 1)]), material: lit('#303035', 0, 0.82) },
    ],
    lamp: [{ shape: pair(-1), material: lamp(new THREE.Color(1.5, 2.1, 2.6)) }, { shape: pair(1), material: lamp(new THREE.Color(2.6, 0.3, 0.3)) }],
  };
}

/**
 * One geometry per GLB material, in the vehicle's own frame. Glowing materials become unlit lamps and the rest plain
 * standard materials: a traffic copy has no clear coat, which would be a shader the fleet never warmed.
 * shortcut: base colours only, a textured model draws untextured; give the pool a warmed textured slot before using one.
 */
function bake(scene: THREE.Object3D): Look | null {
  const groups = new Map<THREE.MeshStandardMaterial, THREE.BufferGeometry[]>(), look: Look = { lit: [], lamp: [] };
  const visit = (object: THREE.Object3D): void => {
    if (FLIGHT.test(object.name)) return;
    const mesh = object as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
    if (mesh.isMesh) {
      const shape = plainGeometry(mesh);
      for (const name of Object.keys(shape.attributes)) if (name !== 'position' && name !== 'normal') shape.deleteAttribute(name);
      groups.set(mesh.material, [...(groups.get(mesh.material) ?? []), shape]);
    }
    object.children.forEach(visit);
  };
  visit(scene);
  for (const [m, shapes] of groups) {
    const shape = mergeGeometries(shapes), glow = m.emissive.r + m.emissive.g + m.emissive.b > 0;
    if (!shape) return null;
    if (glow) look.lamp.push({ shape, material: lamp(m.emissive.clone().multiplyScalar(m.emissiveIntensity)) });
    else look.lit.push({ shape, material: lit(m.color, m.metalness, m.roughness) });
  }
  // shortcut: parts past a vehicle's slots take the last slot's material; raise SLOTS for a model with more materials.
  for (const [kind, slots] of SLOTS) for (const parts = look[kind]; parts.length > slots;) {
    const extra = parts.pop()!, last = parts[parts.length - 1]!;
    last.shape = mergeGeometries([last.shape, extra.shape]) ?? last.shape;
  }
  return look.lit.length ? look : null;
}

// A vehicle whose GLB is not in the manifest yet (agent G's taxi) loads from its contract paths, names unchecked.
const entryFor = (v: TrafficVehicle, ktx2: boolean): ModelManifestEntry => MODEL_MANIFEST[v.id] ?? {
  ...TOKYO_BUS_MODEL, id: v.id, url: v.glb, lods: [{ quality: 'low', url: v.lowGlb }], nodes: [], materials: [], decoders: ktx2 ? ['meshopt', 'ktx2'] : ['meshopt'],
};

/** `capacity` instances per vehicle under `parent`. Nothing is fetched until a vehicle is first drawn. */
export function createTrafficVehiclePool(parent: THREE.Object3D, capacity: number, options: TrafficVehiclePoolOptions = {}) {
  const idle = new THREE.Material(), states = new Map<string, State>(), abort = new AbortController();
  const names = Object.values(TRAFFIC_VEHICLES).flatMap(v => SLOTS.flatMap(([kind, slots]) => Array.from({ length: slots }, (_, i) => [`${v.id}:${kind}${i}`, idle])));
  const pool = createMarkerPool('TrafficVehicles', new THREE.BufferGeometry(), Object.fromEntries(names), capacity);
  let envMap: THREE.Texture | undefined, renderer: object | undefined, low = false, cache: Promise<ModelCache> | undefined;

  /** Puts `look` on the vehicle's slots; a slot past the look's parts idles on its first part and is never drawn. */
  function wear(state: State, look: Look): void {
    state.keys.length = 0;
    for (const [kind, slots] of SLOTS) {
      const parts = look[kind];
      if (!parts.length) continue; // these slots keep what they hold and draw nothing
      for (let i = 0; i < slots; i++) {
        const key = `${state.vehicle.id}:${kind}${i}`, part = parts[i] ?? parts[0]!;
        pool.swap(key, part.shape, part.material);
        if (parts[i]) state.keys.push(key);
      }
      for (const old of state.look[kind]) { old.shape.dispose(); old.material.dispose(); }
      state.look[kind] = parts;
    }
    // Not idempotent (it softens roughness), so once per new material: the stand-ins are dressed by dress().
    if (envMap) applyCarReflections(new THREE.Mesh(undefined, look.lit.map(part => part.material)), envMap, 'outdoor');
  }

  async function load(vehicle: TrafficVehicle, wantLow: boolean): Promise<Look | null> {
    const baseUrl = options.baseUrl ?? import.meta.env.BASE_URL;
    cache ??= import('./asset-model-loader.ts').then(({ createModelCache }) => createModelCache({
      baseUrl, ...(options.fetch && { fetch: options.fetch }), ...(renderer && { loadKtx2: createKtx2Provider(renderer, baseUrl) }),
      manifest: Object.fromEntries(Object.values(TRAFFIC_VEHICLES).map(v => [v.id, entryFor(v, !!renderer)])),
    }));
    const result = await (await cache).load(vehicle.id, { signal: abort.signal, quality: wantLow ? 'low' : 'high' });
    if (result.kind !== 'model') return null;
    try { return bake(result.instance()); } finally { result.release(); } // baked copies: the cache's originals can go
  }

  /** Starts this tier's model; a result that a newer request or dispose() overtook is dropped. */
  function request(state: State): void {
    const token = ++state.token;
    state.low = low;
    state.loading = load(state.vehicle, low).then(look => { if (look && token === state.token) wear(state, look); }, () => {});
  }

  for (const vehicle of Object.values(TRAFFIC_VEHICLES)) {
    const state: State = { vehicle, look: { lit: [], lamp: [] }, keys: [], token: 0 };
    wear(state, standIn(vehicle));
    states.set(vehicle.id, state);
  }
  parent.add(pool.group);
  return {
    group: pool.group as THREE.Group,
    begin(quality?: string): void { low = quality === 'low'; pool.begin(); },
    /** Draws one `kind` at `matrix`; false when the kind is unknown or its pool is full. */
    add(kind: string, matrix: THREE.Matrix4): boolean {
      const state = states.get(kind);
      if (!state) return false;
      if (state.low !== low) request(state);
      let drawn = false;
      for (const key of state.keys) drawn = pool.add(key, matrix);
      return drawn;
    },
    end(): void { pool.end(); },
    /** The car reflections for every vehicle, and the renderer a KTX2 model needs. Call once. */
    dress(map: THREE.Texture, owner?: object): void { envMap = map; renderer = owner; applyCarReflections(pool.group, map, 'outdoor'); },
    /** Resolves when no model is loading: tests wait on it. */
    settled: (): Promise<unknown> => Promise.all([...states.values()].map(state => state.loading)),
    dispose(): void { for (const state of states.values()) state.token++; abort.abort(); },
  };
}
