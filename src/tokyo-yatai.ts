import {
  DynamicDrawUsage, Group, InstancedMesh, Matrix4, MeshBasicMaterial, Object3D,
  type BufferGeometry, type Material, type Mesh, type MeshStandardMaterial,
} from 'three';
import { createTokyoPlacer } from './tokyo-placement.ts';
import { TOKYO_YATAI_MODEL } from './tokyo-yatai-manifest.ts';
import { tokyoYataiPlan, type YataiItem } from './tokyo-yatai-plan.ts';
import { REFLECT_LAYER } from './wet-reflection.ts';
import { tokyoLampGain } from './world-tour-lighting.ts';

const CELL = 32; // the window is rewritten when the car enters another cell or the tier changes
/**
 * Metres around the cell's start: `back` behind, `near` a stall as its full model, `far` a stall as its far node, `small`
 * the wall and pavement props (only close to the car: they are unreadable beyond that). Medium keeps the same far node and
 * a shorter window.
 */
const BANDS = {
  high: { back: 60, near: 150, far: 560, small: 220 },
  medium: { back: 40, near: 90, far: 320, small: 120 },
  low: { back: 40, near: 60, far: 240, small: 80 }, // box stand-ins (tokyo-yatai-procedural.ts)
} as const;
type Tier = keyof typeof BANDS;
type KitMesh = Mesh<BufferGeometry, MeshStandardMaterial>;
type Pool = { sources: KitMesh[]; instances: InstancedMesh[]; count: number };

const triangles = (geometry: BufferGeometry) => (geometry.index?.count ?? geometry.attributes.position!.count) / 3;

/** Instances borrow the cached GLB's geometry; only the lamp materials and the instance buffers are owned here. */
export function createTokyoYatai(plan: () => readonly YataiItem[] = tokyoYataiPlan, nodes: readonly string[] = TOKYO_YATAI_MODEL.nodes ?? []) {
  let items: readonly YataiItem[] = []; // the plan (0.4 s once) is read when the models attach
  const root = new Group();
  root.name = 'Tokyo Afterdark street vendors and props';
  root.visible = false;
  const place = createTokyoPlacer(), dummy = new Object3D(), merged = new Matrix4();
  const poses = new Map<YataiItem, Matrix4>();
  const pools = new Map<string, Pool>();
  const lamps = new Map<Material, MeshBasicMaterial>();
  const capacity = new Map<string, number>();
  let enabled = false, loaded = false, daylit = false, cell = -1, tier: Tier | '' = '';

  /** Emissive kit materials draw unlit at their glow; the corner colours carry the baked light and shade (3d-asset-pipeline). */
  function light(material: MeshStandardMaterial): Material {
    if (!material.emissive?.getHex()) return material;
    let owned = lamps.get(material);
    if (!owned) {
      owned = new MeshBasicMaterial({
        color: material.emissive.clone().multiplyScalar(material.emissiveIntensity * tokyoLampGain(material.name, daylit)), name: material.name, vertexColors: true,
      });
      lamps.set(material, owned);
    }
    return owned;
  }

  function detach(): void {
    for (const pool of pools.values()) for (const mesh of pool.instances) { mesh.removeFromParent(); mesh.dispose(); }
    for (const lamp of lamps.values()) lamp.dispose();
    pools.clear(); lamps.clear(); poses.clear();
    root.visible = enabled = loaded = false;
    cell = -1; tier = '';
  }

  function attach(source: Object3D): void {
    source.updateMatrixWorld(true);
    items = plan();
    capacity.clear();
    for (const item of items) for (const name of item.far ? [item.node, item.far] : [item.node]) capacity.set(name, (capacity.get(name) ?? 0) + 1);
    const found = new Map<string, KitMesh[]>();
    for (const name of nodes) {
      const sources: KitMesh[] = [];
      source.getObjectByName(name)?.traverse(child => { if ((child as KitMesh).isMesh) sources.push(child as KitMesh); });
      if (!sources.length) throw new Error(`Missing Tokyo yatai model ${name}`);
      found.set(name, sources);
    }
    for (const [name, sources] of found) {
      const instances = sources.map(mesh => {
        const material = light(mesh.material);
        const instance = new InstancedMesh(mesh.geometry, material, Math.max(1, capacity.get(name) ?? 0));
        instance.name = name;
        instance.count = 0;
        instance.visible = false;
        instance.instanceMatrix.setUsage(DynamicDrawUsage);
        if (material !== mesh.material) instance.layers.enable(REFLECT_LAYER);
        root.add(instance);
        return instance;
      });
      pools.set(name, { sources, instances, count: 0 });
    }
    loaded = true;
  }

  function write(pool: Pool, matrix: Matrix4): void {
    for (const [i, mesh] of pool.instances.entries()) {
      merged.multiplyMatrices(matrix, pool.sources[i]!.matrixWorld);
      mesh.setMatrixAt(pool.count, merged);
    }
    pool.count += 1;
  }

  function stream(distance: number, quality: string): void {
    if (!enabled) return;
    const next = quality === 'low' || quality === 'medium' ? quality : 'high', now = Math.floor(distance / CELL);
    if (now === cell && next === tier) return;
    cell = now; tier = next;
    const band = BANDS[next], origin = now * CELL;
    for (const pool of pools.values()) pool.count = 0;
    for (const item of items) {
      const ahead = item.at - origin;
      if (ahead < -band.back) continue;
      if (ahead > band.far) break; // the plan is sorted by distance
      const stall = item.far !== undefined;
      if (!stall && ahead > band.small) continue;
      let matrix = poses.get(item);
      if (!matrix) { place(dummy, item); matrix = dummy.matrix.clone(); poses.set(item, matrix); }
      write(pools.get(stall && ahead > band.near ? item.far! : item.node)!, matrix);
    }
    for (const pool of pools.values()) for (const mesh of pool.instances) {
      mesh.count = pool.count; mesh.visible = pool.count > 0; mesh.instanceMatrix.needsUpdate = true;
      if (mesh.visible) mesh.computeBoundingSphere();
    }
  }

  return {
    root, attach, detach, stream,
    get active() { return enabled; },
    /** Deterministic cost of what is streamed now (diagnostics and tests; not read per frame). */
    get stats() {
      let instances = 0, draws = 0, tris = 0;
      for (const pool of pools.values()) {
        instances += pool.count;
        for (const mesh of pool.instances) if (mesh.visible) { draws += 1; tris += mesh.count * triangles(mesh.geometry); }
      }
      return { instances, draws, triangles: tris };
    },
    /** `sunny`: lamps keep a fraction of their night glow in daylight (a colour write, on the change only). */
    show(on: boolean, sunny = false) {
      if (on !== enabled) cell = -1;
      root.visible = enabled = on && loaded;
      if (sunny === daylit) return;
      daylit = sunny;
      for (const [source, lamp] of lamps as Map<MeshStandardMaterial, MeshBasicMaterial>)
        lamp.color.copy(source.emissive).multiplyScalar(source.emissiveIntensity * tokyoLampGain(source.name, sunny));
    },
  };
}
