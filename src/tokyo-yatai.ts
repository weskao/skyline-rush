import {
  DynamicDrawUsage, Group, InstancedMesh, Matrix4, MeshBasicMaterial, Object3D, Vector3,
  type BufferGeometry, type Material, type Mesh, type MeshStandardMaterial,
} from 'three';
import { createTokyoPlacer } from './tokyo-placement.ts';
import { TOKYO_YATAI_MODEL } from './tokyo-yatai-manifest.ts';
import { tokyoYataiPlan, type YataiItem } from './tokyo-yatai-plan.ts';
import { REFLECT_LAYER } from './wet-reflection.ts';
import { tokyoLampGain } from './world-tour-lighting.ts';
import { createTokyoYataiSteam } from './tokyo-yatai-steam.ts';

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
type Mount = { origin: Vector3; rest: Matrix4; kind: 'lantern' | 'noren' };
type Part = { source: KitMesh; instance: InstancedMesh; mount?: Mount };
type Pool = { parts: Part[]; moving: Part[]; poses: Matrix4[]; count: number };

const triangles = (geometry: BufferGeometry) => (geometry.index?.count ?? geometry.attributes.position!.count) / 3;

function findMount(mesh: KitMesh, node: Object3D): Mount | undefined {
  for (let object: Object3D | null = mesh; object; object = object.parent) {
    const kind = /(?:_lantern|paper_lantern_(?:round|izakaya))$/.test(object.name) ? 'lantern'
      : /(?:_noren|noren_curtain(?:_short|_izakaya)?)$/.test(object.name) ? 'noren' : undefined;
    if (kind) {
      const origin = new Vector3().setFromMatrixPosition(object.matrixWorld);
      const rest = new Matrix4().makeTranslation(-origin.x, -origin.y, -origin.z).multiply(mesh.matrixWorld);
      return { origin, rest, kind };
    }
    if (object === node) return undefined;
  }
}

/** Instances borrow the cached GLB's geometry; only the lamp materials and the instance buffers are owned here. */
export function createTokyoYatai(
  plan: () => readonly YataiItem[] = tokyoYataiPlan, nodes: readonly string[] = TOKYO_YATAI_MODEL.nodes ?? [],
  showFixture: (item: YataiItem, quality: string) => boolean = () => true,
) {
  let items: readonly YataiItem[] = []; // the plan (0.4 s once) is read when the models attach
  const root = new Group();
  root.name = 'Tokyo Afterdark street vendors and props';
  root.visible = false;
  const place = createTokyoPlacer(), dummy = new Object3D(), merged = new Matrix4(), swing = new Matrix4();
  const poses = new Map<YataiItem, Matrix4>();
  const pools = new Map<string, Pool>();
  const lamps = new Map<MeshStandardMaterial, MeshBasicMaterial>();
  const vending = new Map<MeshStandardMaterial, MeshBasicMaterial>();
  const capacity = new Map<string, number>();
  let enabled = false, loaded = false, daylit = false, cell = -1, tier: Tier | '' = '';
  let steam: ReturnType<typeof createTokyoYataiSteam> | undefined, lastTime = NaN;

  /** Emissive kit materials draw unlit at their glow; the corner colours carry the baked light and shade (3d-asset-pipeline). */
  function light(material: MeshStandardMaterial, machine: boolean): Material {
    if (!material.emissive?.getHex()) return material;
    const materials = machine ? vending : lamps;
    let owned = materials.get(material);
    if (!owned) {
      owned = new MeshBasicMaterial({
        color: material.emissive.clone().multiplyScalar(material.emissiveIntensity * tokyoLampGain(material.name, daylit)), name: material.name, vertexColors: true,
      });
      materials.set(material, owned);
    }
    return owned;
  }

  function detach(): void {
    for (const pool of pools.values()) for (const { instance } of pool.parts) { instance.removeFromParent(); instance.dispose(); }
    for (const lamp of lamps.values()) lamp.dispose();
    for (const lamp of vending.values()) lamp.dispose();
    steam?.dispose();
    steam = undefined;
    pools.clear(); lamps.clear(); vending.clear(); poses.clear();
    root.visible = enabled = loaded = false;
    cell = -1; tier = '';
  }

  function attach(source: Object3D): void {
    source.updateMatrixWorld(true);
    items = plan();
    capacity.clear();
    for (const item of items) for (const name of item.far ? [item.node, item.far] : [item.node]) capacity.set(name, (capacity.get(name) ?? 0) + 1);
    const found = new Map<string, { node: Object3D; meshes: KitMesh[] }>();
    for (const name of nodes) {
      const node = source.getObjectByName(name), meshes: KitMesh[] = [];
      node?.traverse(child => { if ((child as KitMesh).isMesh) meshes.push(child as KitMesh); });
      if (!node || !meshes.length) throw new Error(`Missing Tokyo yatai model ${name}`);
      found.set(name, { node, meshes });
    }
    detach();
    for (const [name, { node, meshes }] of found) {
      const parts = meshes.map(mesh => {
        const material = light(mesh.material, name.startsWith('vending_machine')), mount = findMount(mesh, node);
        const instance = new InstancedMesh(mesh.geometry, material, Math.max(1, capacity.get(name) ?? 0));
        instance.name = mount && name.startsWith('yatai_') ? `${name}:${mount.kind}` : name;
        instance.count = 0;
        instance.visible = false;
        instance.instanceMatrix.setUsage(DynamicDrawUsage);
        if (material !== mesh.material) instance.layers.enable(REFLECT_LAYER);
        root.add(instance);
        return { source: mesh, instance, mount };
      });
      pools.set(name, { parts, moving: parts.filter(part => part.mount), poses: [], count: 0 });
    }
    steam = createTokyoYataiSteam(Math.max(1, items.filter(item => item.far).length));
    root.add(steam.mesh);
    loaded = true;
  }

  function write(pool: Pool, matrix: Matrix4): void {
    for (const { source, instance } of pool.parts) {
      merged.multiplyMatrices(matrix, source.matrixWorld);
      instance.setMatrixAt(pool.count, merged);
    }
    if (pool.moving.length) pool.poses.push(matrix);
    pool.count += 1;
  }

  function updateWindow(distance: number, quality: Tier): void {
    const band = BANDS[quality], origin = distance * CELL;
    steam?.reset();
    for (const pool of pools.values()) { pool.count = 0; pool.poses.length = 0; }
    for (const item of items) {
      const ahead = item.at - origin;
      if (ahead < -band.back) continue;
      if (ahead > band.far) break; // the plan is sorted by distance
      const stall = item.far !== undefined;
      if (!stall && ahead > band.small) continue;
      if ((item.shop || item.host) && !showFixture(item, quality)) continue;
      let matrix = poses.get(item);
      if (!matrix) { place(dummy, item); matrix = dummy.matrix.clone(); poses.set(item, matrix); }
      const far = stall && ahead > band.near;
      write(pools.get(far ? item.far! : item.node)!, matrix);
      if (stall && !far) steam?.add(matrix, item.at, item.node);
    }
    for (const pool of pools.values()) for (const { instance, mount } of pool.parts) {
      instance.count = pool.count; instance.visible = pool.count > 0; instance.instanceMatrix.needsUpdate = true;
      if (instance.visible) {
        instance.computeBoundingSphere();
        if (mount) instance.boundingSphere!.radius += .12;
      }
    }
  }

  function animate(time: number, windowChanged: boolean): void {
    if (!windowChanged && Object.is(time, lastTime)) return;
    lastTime = time;
    const moving = Number.isFinite(time);
    for (const pool of pools.values()) for (const { mount, instance } of pool.moving) {
      if (!mount || !instance.visible) continue;
      const { origin, rest, kind } = mount;
      for (let i = 0; i < pool.count; i++) {
        const pose = pool.poses[i]!, phase = pose.elements[14]! * .09;
        const angle = !moving ? 0 : kind === 'lantern' ? Math.sin(time * 1.7 + phase) * .095 : Math.sin(time * 2.3 + phase) * .07;
        swing.makeRotationX(angle).setPosition(origin);
        instance.setMatrixAt(i, merged.multiplyMatrices(pose, swing).multiply(rest));
      }
      instance.instanceMatrix.needsUpdate = true;
    }
    steam?.update(time);
    const gain = moving ? 1 + Math.sin(time * 1.6) * .014 + Math.sin(time * 4.3) * .005 : 1;
    for (const [source, lamp] of vending) updateGlow(source, lamp, gain);
  }

  function updateGlow(source: MeshStandardMaterial, lamp: MeshBasicMaterial, gain = 1): void {
    lamp.color.copy(source.emissive).multiplyScalar(source.emissiveIntensity * tokyoLampGain(source.name, daylit) * gain);
  }

  function stream(distance: number, quality: string, time = NaN, reducedMotion = false): void {
    if (!enabled) return;
    const next = quality === 'low' || quality === 'medium' ? quality : 'high', now = Math.floor(distance / CELL);
    const changed = now !== cell || next !== tier;
    if (changed) { cell = now; tier = next; updateWindow(now, next); }
    animate(reducedMotion ? NaN : time, changed);
  }

  return {
    root, attach, detach, stream,
    invalidate(): void { cell = -1; },
    get active() { return enabled; },
    /** Deterministic cost of what is streamed now (diagnostics and tests; not read per frame). */
    get stats() {
      let instances = 0, draws = 0, tris = 0;
      for (const pool of pools.values()) {
        instances += pool.count;
        for (const { instance } of pool.parts) if (instance.visible) { draws += 1; tris += instance.count * triangles(instance.geometry); }
      }
      if (steam?.mesh.visible) { draws += 1; tris += steam.mesh.count * triangles(steam.mesh.geometry); }
      return { instances, draws, triangles: tris };
    },
    /** `sunny`: lamps keep a fraction of their night glow in daylight (a colour write, on the change only). */
    show(on: boolean, sunny = false) {
      if (on !== enabled) cell = -1;
      root.visible = enabled = on && loaded;
      if (sunny === daylit) return;
      daylit = sunny;
      for (const [source, lamp] of lamps) updateGlow(source, lamp);
      for (const [source, lamp] of vending) updateGlow(source, lamp);
      lastTime = NaN;
    },
  };
}
