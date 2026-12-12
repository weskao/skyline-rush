// Draws Tokyo's residential lanes (tokyo-homes.ts plan) under the World Tour scenery layer, in absolute road-frame
// coordinates. On Medium+ with the GLB attached each kit node is one InstancedMesh per source mesh (Medium draws the
// lighter `_medium` houses); on Low, before the load and after a failed one, two instanced pools draw every house as
// a plastered box under a gable roof and every lot wall as a low box. Both pools exist from creation so the shader
// warmup compiles them before GO; kit materials join only through the loader's attach, outside a race. Matrices are
// rewritten only when the 65 m window, the tier or the mode changes. The layer borrows the GLB's geometry and
// materials and disposes only its own instance buffers, lamp materials and fallback resources.
import {
  BoxGeometry, BufferGeometry, DynamicDrawUsage, Float32BufferAttribute, Group, InstancedMesh, Matrix4, MeshBasicMaterial,
  MeshStandardMaterial, Object3D, type Material, type Mesh,
} from 'three';
import { TOKYO_HOME_PIECES, TOKYO_HOMES_MODEL, tokyoHomeMedium, type TokyoHomePiece } from './tokyo-homes-manifest.ts';
import { TOKYO_HOME_BOUNDS, tokyoHomesPlan, type TokyoHomeItem } from './tokyo-homes.ts';
import { createTokyoPlacer } from './tokyo-placement.ts';
import { REFLECT_LAYER } from './wet-reflection.ts';
import { tokyoLampGain } from './world-tour-lighting.ts';

/** Streaming window, as the Tokyo kit streams (tokyo-scenery.ts): rewrite per 65 m cell, 200 m behind, ahead by tier. */
export const TOKYO_HOMES_WINDOW = { cell: 65, back: 200, ahead: { low: 840, medium: 840, high: 1200 } as Record<string, number> };
const EAVES = .62; // fallback wall height as a share of the house's measured top; the gable fills the rest
const HOUSES: ReadonlySet<string> = new Set(TOKYO_HOME_PIECES);
const WALLS: ReadonlySet<string> = new Set(['wall_block', 'wall_board', 'wall_gate', 'jp_wall', 'jp_wall_corner', 'jp_pillar', 'jp_gate']);
type KitMesh = Mesh<BufferGeometry, MeshStandardMaterial>;
interface Pool { sources: KitMesh[]; instances: InstancedMesh[]; count: number }

/** A unit gable roof: eaves at y 0 along x = ±0.5, ridge at y 1 along z = 0, gables at x = ±0.5. */
function gable(): BufferGeometry {
  const a = [-.5, 0, .5], b = [.5, 0, .5], c = [.5, 0, -.5], d = [-.5, 0, -.5], r0 = [-.5, 1, 0], r1 = [.5, 1, 0];
  const faces = [a, b, r1, a, r1, r0, c, d, r0, c, r0, r1, d, a, r0, b, c, r1];
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(faces.flat(), 3));
  geometry.computeVertexNormals();
  return geometry;
}

function pool(geometry: BufferGeometry, material: Material, capacity: number, name: string): InstancedMesh {
  const mesh = new InstancedMesh(geometry, material, Math.max(1, capacity));
  mesh.name = name;
  mesh.count = 0;
  mesh.visible = false;
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  return mesh;
}

/** Most plan items of a kind inside any one window, so no pool ever overflows. */
function capacity(items: readonly TokyoHomeItem[], keep: (item: TokyoHomeItem) => boolean): number {
  const width = TOKYO_HOMES_WINDOW.back + Math.max(...Object.values(TOKYO_HOMES_WINDOW.ahead));
  const stations = items.filter(keep).map(item => item.at);
  let first = 0, largest = 0;
  for (const [last, station] of stations.entries()) {
    while (station - stations[first]! > width) first += 1;
    largest = Math.max(largest, last - first + 1);
  }
  return largest;
}

export function createTokyoHomesLayer(parent: Object3D) {
  const root = new Group();
  root.name = 'Tokyo residential lanes';
  root.visible = false;
  parent.add(root);
  const boxGeometry = new BoxGeometry(1, 1, 1).translate(0, .5, 0), roofGeometry = gable();
  const plaster = new MeshStandardMaterial({ color: '#8d857a', roughness: .9, name: 'Tokyo homes fallback plaster' });
  const tile = new MeshStandardMaterial({ color: '#3b4048', roughness: .7, name: 'Tokyo homes fallback tile' });
  let bodies = pool(boxGeometry, plaster, 1, 'Tokyo homes fallback bodies');
  let roofs = pool(roofGeometry, tile, 1, 'Tokyo homes fallback roofs');
  root.add(bodies, roofs);
  const kit = new Map<string, Pool>(), lamps = new Map<MeshStandardMaterial, MeshBasicMaterial>();
  const merged = new Matrix4(), local = new Matrix4();
  let items: readonly TokyoHomeItem[] = [], poses: Matrix4[] = [];
  let cell = -1, tier = '', drawingKit = false, daylit = false;

  /** The plan and its poses: computed on Tokyo's first frame, never for another track. */
  function ensurePlan(): void {
    if (poses.length) return;
    items = tokyoHomesPlan().items;
    const place = createTokyoPlacer(), dummy = new Object3D();
    poses = items.map(item => { place(dummy, item); return dummy.matrix.clone(); });
    const resized = [
      pool(boxGeometry, plaster, capacity(items, item => HOUSES.has(item.piece) || WALLS.has(item.piece)), bodies.name),
      pool(roofGeometry, tile, capacity(items, item => HOUSES.has(item.piece)), roofs.name),
    ];
    root.remove(bodies, roofs); bodies.dispose(); roofs.dispose();
    [bodies, roofs] = resized as [InstancedMesh, InstancedMesh];
    root.add(bodies, roofs);
  }

  function light(material: MeshStandardMaterial): Material {
    if (!material.emissive?.getHex()) return material;
    let owned = lamps.get(material);
    if (!owned) {
      owned = new MeshBasicMaterial({ name: material.name });
      owned.color.copy(material.emissive).multiplyScalar(material.emissiveIntensity * tokyoLampGain(material.name, daylit));
      lamps.set(material, owned);
    }
    return owned;
  }

  function detach(): void {
    for (const entry of kit.values()) for (const mesh of entry.instances) { mesh.removeFromParent(); mesh.dispose(); }
    for (const lamp of lamps.values()) lamp.dispose();
    kit.clear(); lamps.clear();
    cell = -1;
  }

  /** Throws on a missing node: the loader then detaches and keeps the fallback (coast-assets.ts lateModel). */
  function attach(source: Object3D): void {
    detach();
    ensurePlan();
    source.updateMatrixWorld(true);
    for (const name of TOKYO_HOMES_MODEL.nodes) {
      const sources: KitMesh[] = [];
      source.getObjectByName(name)?.traverse(child => { if ((child as KitMesh).isMesh) sources.push(child as KitMesh); });
      if (!sources.length) { detach(); throw new Error(`Missing Tokyo homes Blender model ${name}`); }
      const piece = name.replace(/_medium$/, '') as TokyoHomePiece;
      const instances = sources.map(mesh => {
        const material = light(mesh.material), instance = pool(mesh.geometry, material, capacity(items, item => item.piece === piece), name);
        if (material !== mesh.material) instance.layers.enable(REFLECT_LAYER);
        root.add(instance);
        return instance;
      });
      kit.set(name, { sources, instances, count: 0 });
    }
  }

  function writeKit(entry: Pool, pose: Matrix4): void {
    for (const [i, mesh] of entry.instances.entries()) mesh.setMatrixAt(entry.count, merged.multiplyMatrices(pose, entry.sources[i]!.matrixWorld));
    entry.count += 1;
  }

  function writeFallback(item: TokyoHomeItem, pose: Matrix4): void {
    const [x0, z0, x1, z1, top] = TOKYO_HOME_BOUNDS[item.piece], cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const house = HOUSES.has(item.piece), walls = house ? top * EAVES : top;
    local.makeScale(x1 - x0, walls, z1 - z0).setPosition(cx, 0, cz);
    bodies.setMatrixAt(bodies.count++, merged.multiplyMatrices(pose, local));
    if (!house) return;
    const overhang = item.piece !== 'home_japanese';
    local.makeScale((x1 - x0) * (overhang ? 1.06 : 1), top - walls, (z1 - z0) * (overhang ? 1.08 : 1)).setPosition(cx, walls, cz);
    roofs.setMatrixAt(roofs.count++, merged.multiplyMatrices(pose, local));
  }

  function upload(mesh: InstancedMesh): void {
    mesh.visible = mesh.count > 0;
    if (!mesh.visible) return;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }

  /** Per frame. `on`: Tokyo's authored race or preview; `useKit`: the GLB is attached and the tier wants it. */
  function update(on: boolean, quality: string, distance: number, sunny: boolean, useKit: boolean): void {
    root.visible = on;
    if (!on) return;
    ensurePlan();
    if (sunny !== daylit) {
      daylit = sunny;
      for (const [source, lamp] of lamps) lamp.color.copy(source.emissive).multiplyScalar(source.emissiveIntensity * tokyoLampGain(source.name, sunny));
    }
    const kitted = useKit && kit.size > 0, window = Math.floor(Math.max(0, distance) / TOKYO_HOMES_WINDOW.cell);
    if (window === cell && quality === tier && kitted === drawingKit) return;
    cell = window; tier = quality; drawingKit = kitted;
    const origin = window * TOKYO_HOMES_WINDOW.cell, from = origin - TOKYO_HOMES_WINDOW.back;
    const to = origin + (TOKYO_HOMES_WINDOW.ahead[quality] ?? TOKYO_HOMES_WINDOW.ahead.high!);
    bodies.count = roofs.count = 0;
    for (const entry of kit.values()) { entry.count = 0; for (const mesh of entry.instances) mesh.count = 0; }
    for (const [i, item] of items.entries()) {
      if (item.at < from || item.at > to) continue;
      if (!kitted) { if (HOUSES.has(item.piece) || WALLS.has(item.piece)) writeFallback(item, poses[i]!); continue; }
      writeKit(kit.get(quality === 'medium' && HOUSES.has(item.piece) ? tokyoHomeMedium(item.piece) : item.piece)!, poses[i]!);
    }
    for (const entry of kit.values()) for (const mesh of entry.instances) { mesh.count = entry.count; upload(mesh); }
    upload(bodies); upload(roofs);
  }

  return {
    root, attach, detach, update,
    dispose(): void {
      detach();
      bodies.dispose(); roofs.dispose(); boxGeometry.dispose(); roofGeometry.dispose(); plaster.dispose(); tile.dispose();
      root.removeFromParent();
    },
  };
}
export type TokyoHomesLayer = ReturnType<typeof createTokyoHomesLayer>;
