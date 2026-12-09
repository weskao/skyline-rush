import {
  DynamicDrawUsage, Group, InstancedMesh, Matrix4, MeshBasicMaterial, Object3D, Mesh,
  type BufferGeometry, type MeshStandardMaterial,
} from 'three';
import type { TokyoPlacement } from './tokyo-layout.ts';
import type { createTokyoPlacer } from './tokyo-placement.ts';
import { TOKYO_SHOP_PIECES, tokyoShopPlan, type TokyoShop } from './tokyo-shops-plan.ts';
import { buildTokyoShopDetail } from './tokyo-shop-detail-geometry.ts';
import { shopVariantNode, tokyoShopVariant, TOKYO_SHOP_VARIANTS } from './tokyo-shop-variants.ts';
import { REFLECT_LAYER } from './wet-reflection.ts';
import { tokyoLampGain } from './world-tour-lighting.ts';

type ShopMesh = Mesh<BufferGeometry, MeshStandardMaterial>;
type Pool = { meshes: InstancedMesh[]; matrices: Matrix4[]; count: number };

export function isTokyoShops(source: Object3D): boolean {
  return TOKYO_SHOP_PIECES.some(piece => source.getObjectByName(piece) || source.getObjectByName(piece + '_lod1'));
}

/** GLB geometry belongs to the model cache; this stream owns only its instances and glow material. */
export function createTokyoShops(layout: readonly TokyoPlacement[], place: ReturnType<typeof createTokyoPlacer>) {
  const root = new Group();
  root.name = 'Tokyo shop streets';
  const plan = tokyoShopPlan(layout);
  const plots = new Set(plan.map(item => item.replaces));
  const pools = new Map<string, readonly [Pool, Pool]>();
  const ownedGeometries = new Set<BufferGeometry>();
  const nodeOf = (shop: TokyoShop) => {
    const variant = tokyoShopVariant(shop);
    return variant ? shopVariantNode(variant) : shop.piece;
  };
  const poses = new Map<TokyoShop, Matrix4>();
  const lamps = new Map<MeshStandardMaterial, MeshBasicMaterial>();
  const konbini = new Map<MeshStandardMaterial, MeshBasicMaterial>();
  const dummy = new Object3D(), merged = new Matrix4();
  let daylit = false;
  let quality = '';

  function updateGlow(source: MeshStandardMaterial, lamp: MeshBasicMaterial, gain = 1) {
    lamp.color.copy(source.emissive).multiplyScalar(source.emissiveIntensity * tokyoLampGain(source.name, daylit) * gain);
  }

  function attach(source: Object3D): void {
    source.updateMatrixWorld(true);
    const drafts = TOKYO_SHOP_PIECES.map(piece => {
      const names = [piece, piece + '_lod1'] as const;
      const sources = names.map(name => {
        const parts: ShopMesh[] = [];
        source.getObjectByName(name)?.traverse(child => {
          if ((child as ShopMesh).isMesh) parts.push(child as ShopMesh);
        });
        if (parts.length !== 2 || !parts.some(mesh => mesh.material.name === 'Shop glow' && mesh.material.emissive?.getHex()) ||
          !parts.some(mesh => mesh.material.name === 'Street structure') || parts.some(mesh => !mesh.geometry.hasAttribute('color'))) {
          throw new Error(`Invalid Tokyo shops node ${name}`);
        }
        return parts;
      });
      return { piece, names, sources, capacity: plan.filter(item => item.piece === piece).length };
    });
    detach();
    const makePool = (name: string, sources: ShopMesh[], capacity: number): Pool => ({
      matrices: sources.map(mesh => mesh.matrixWorld.clone()),
      meshes: sources.map(mesh => {
        const materials = name.startsWith('shop_konbini') || name.startsWith('shop_detail_konbini') ? konbini : lamps;
        let material = materials.get(mesh.material);
        if (!material && mesh.material.name === 'Shop glow') {
          material = new MeshBasicMaterial({ name: mesh.material.name, vertexColors: true });
          updateGlow(mesh.material, material);
          materials.set(mesh.material, material);
        }
        const instance = new InstancedMesh(mesh.geometry, material ?? mesh.material, capacity);
        instance.name = name;
        instance.count = 0;
        instance.instanceMatrix.setUsage(DynamicDrawUsage);
        if (material) instance.layers.enable(REFLECT_LAYER);
        root.add(instance);
        return instance;
      }),
      count: 0,
    });
    for (const { piece, names, sources, capacity } of drafts) {
      pools.set(piece, [makePool(names[0], sources[0]!, capacity), makePool(names[1], sources[1]!, capacity)]);
    }
    // Reuse the delivered materials and existing two-batch instancer; the interim
    // geometry is owned here and can later be replaced by Blender-authored nodes.
    const template = drafts[0]!.sources[0]!;
    const structure = template.find(mesh => mesh.material.name === 'Street structure')!.material;
    const glow = template.find(mesh => mesh.material.name === 'Shop glow')!.material;
    for (const kind of TOKYO_SHOP_VARIANTS) {
      const name = shopVariantNode(kind);
      const capacity = plan.filter(shop => nodeOf(shop) === name).length;
      if (!capacity) continue;
      const pair = [false, true].map(medium => {
        const parts = buildTokyoShopDetail(kind, medium);
        ownedGeometries.add(parts.body);
        ownedGeometries.add(parts.glow);
        return makePool(name + (medium ? '_lod1' : ''), [new Mesh(parts.body, structure), new Mesh(parts.glow, glow)], capacity);
      }) as [Pool, Pool];
      pools.set(name, pair);
    }
    for (const shop of plan) {
      place(dummy, shop);
      poses.set(shop, dummy.matrix.clone());
    }
  }

  function detach(): void {
    for (const mesh of root.children as InstancedMesh[]) mesh.dispose();
    root.clear();
    for (const geometry of ownedGeometries) geometry.dispose();
    ownedGeometries.clear();
    for (const material of lamps.values()) material.dispose();
    for (const material of konbini.values()) material.dispose();
    lamps.clear();
    konbini.clear();
    pools.clear();
    poses.clear();
  }

  function stream(from: number, to: number, tier: string): void {
    quality = tier;
    if (!pools.size) return;
    const medium = tier === 'medium';
    for (const pair of pools.values()) for (const pool of pair) pool.count = 0;
    if (tier !== 'low') for (const shop of plan) {
      if (shop.at < from || shop.at > to || medium && shop.highOnly) continue;
      const pool = pools.get(nodeOf(shop))![medium ? 1 : 0];
      for (let i = 0; i < pool.meshes.length; i++) {
        merged.multiplyMatrices(poses.get(shop)!, pool.matrices[i]!);
        pool.meshes[i]!.setMatrixAt(pool.count, merged);
      }
      pool.count++;
    }
    for (const pair of pools.values()) for (const pool of pair) for (const mesh of pool.meshes) {
      mesh.visible = pool.count > 0;
      mesh.count = pool.count;
      if (!mesh.visible) continue;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  }

  return {
    root, plan, attach, detach, stream,
    get attached() { return pools.size > 0; },
    replaces: (item: TokyoPlacement) => pools.size > 0 && quality !== 'low' && plots.has(item),
    ambience(time: number, reducedMotion: boolean): void {
      const gain = reducedMotion ? 1 : 1 + Math.sin(time * 2.1) * .016 + Math.sin(time * 5.2) * .004;
      for (const [source, lamp] of konbini) updateGlow(source, lamp, gain);
    },
    light(sunny: boolean): void {
      if (daylit === sunny) return;
      daylit = sunny;
      for (const [source, lamp] of lamps) updateGlow(source, lamp);
      for (const [source, lamp] of konbini) updateGlow(source, lamp);
    },
  };
}
