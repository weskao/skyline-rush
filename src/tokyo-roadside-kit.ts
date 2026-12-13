// Tokyo's roadside low-rise blocks drawn from the Blender kit (assets-src/tokyo-roadside) on Medium and above:
// one instanced pool per variant node and LOD, posed on the procedural block plan (tokyo-roadside.ts), so the
// clearance boxes and every block's place, size and wall tone stay the plan's. Low, Endless and a kit that is
// missing or failed keep the procedural facades the streets mesh draws.
import {
  Color, DynamicDrawUsage, Group, InstancedMesh, Matrix4, MeshBasicMaterial, Object3D,
  type BufferGeometry, type Mesh, type MeshStandardMaterial,
} from 'three';
import type { createTokyoPlacer } from './tokyo-placement.ts';
import { TOKYO_ROADSIDE, tokyoRoadsideBlocks, type RoadsideBlock } from './tokyo-roadside.ts';
import { WALLS } from './tokyo-roadside-facade.ts';
import { roadsideNode, TOKYO_ROADSIDE_NOMINAL } from './tokyo-roadside-manifest.ts';
import { REFLECT_LAYER } from './wet-reflection.ts';
import { tokyoLampGain } from './world-tour-lighting.ts';

type KitMesh = Mesh<BufferGeometry, MeshStandardMaterial>;
type Pool = { meshes: InstancedMesh[]; matrices: Matrix4[]; count: number };

const WALL = new Color(0x47453f); // the kit's wall colour (WALL in assets-src/tokyo-roadside/roadside.py)

export const isTokyoRoadside = (source: Object3D): boolean => !!source.getObjectByName(roadsideNode(0, 2, false));

/** Where a block's model stands: the plan's centre, street face (model +z) to the road, stretched to the plan's size. */
export const roadsidePose = (block: RoadsideBlock) => ({
  at: block.at,
  lateral: block.side * (block.near + block.far) / 2,
  yaw: -block.side * Math.PI / 2,
  scale: [block.length / TOKYO_ROADSIDE_NOMINAL.length, 1, (block.far - block.near) / TOKYO_ROADSIDE_NOMINAL.depth] as [number, number, number],
});

/** GLB geometry and its structure material belong to the model cache; this layer owns its instances and glow. */
export function createTokyoRoadsideKit(place: ReturnType<typeof createTokyoPlacer>) {
  const root = new Group();
  root.name = 'Tokyo roadside blocks';
  const blocks = tokyoRoadsideBlocks(0, TOKYO_ROADSIDE.until + TOKYO_ROADSIDE.bay);
  const variant = (block: RoadsideBlock) => roadsideNode(block.facade, block.floors, false);
  const tints = blocks.map(block => {
    const tone = new Color(WALLS[block.tone]!);
    return tone.setRGB(tone.r / WALL.r, tone.g / WALL.g, tone.b / WALL.b);
  });
  const pools = new Map<string, readonly [Pool, Pool]>();
  const poses: Matrix4[] = [];
  const lamps = new Map<MeshStandardMaterial, MeshBasicMaterial>();
  const dummy = new Object3D(), merged = new Matrix4(), white = new Color(1, 1, 1);
  let daylit = false, kitted = false;

  const glow = (source: MeshStandardMaterial, lamp: MeshBasicMaterial) =>
    lamp.color.copy(source.emissive).multiplyScalar(source.emissiveIntensity * tokyoLampGain(source.name, daylit));

  function partsOf(source: Object3D, name: string): KitMesh[] {
    const parts: KitMesh[] = [];
    source.getObjectByName(name)?.traverse(child => { if ((child as KitMesh).isMesh) parts.push(child as KitMesh); });
    if (parts.length !== 2 || !parts.some(mesh => mesh.material.name === 'Street structure')
      || !parts.some(mesh => mesh.material.name === 'Shop glow' && mesh.material.emissive?.getHex())
      || parts.some(mesh => !mesh.geometry.hasAttribute('color'))) throw new Error(`Invalid Tokyo roadside node ${name}`);
    return parts;
  }

  function makePool(name: string, parts: KitMesh[], capacity: number): Pool {
    return {
      matrices: parts.map(mesh => mesh.matrixWorld.clone()),
      meshes: parts.map(mesh => {
        let lamp = lamps.get(mesh.material);
        if (!lamp && mesh.material.name === 'Shop glow') {
          lamp = new MeshBasicMaterial({ name: mesh.material.name, vertexColors: true });
          glow(mesh.material, lamp);
          lamps.set(mesh.material, lamp);
        }
        const instance = new InstancedMesh(mesh.geometry, lamp ?? mesh.material, capacity);
        instance.name = name;
        instance.count = 0;
        instance.visible = false;
        instance.instanceMatrix.setUsage(DynamicDrawUsage);
        if (lamp) instance.layers.enable(REFLECT_LAYER);
        // The tone buffer exists from attach, so the warm-up compiles the instance-colour program before GO.
        else for (let i = 0; i < capacity; i++) instance.setColorAt(i, white);
        root.add(instance);
        return instance;
      }),
      count: 0,
    };
  }

  function attach(source: Object3D): void {
    source.updateMatrixWorld(true);
    const counts = new Map<string, number>();
    for (const block of blocks) counts.set(variant(block), (counts.get(variant(block)) ?? 0) + 1);
    const drafts = [...counts].map(([name, capacity]) =>
      ({ name, capacity, parts: [partsOf(source, name), partsOf(source, name + '_medium')] as const }));
    detach();
    for (const { name, capacity, parts } of drafts)
      pools.set(name, [makePool(name, parts[0], capacity), makePool(name + '_medium', parts[1], capacity)]);
    for (const block of blocks) {
      place(dummy, roadsidePose(block));
      poses.push(dummy.matrix.clone());
    }
  }

  function detach(): void {
    for (const mesh of root.children as InstancedMesh[]) mesh.dispose();
    root.clear();
    for (const lamp of lamps.values()) lamp.dispose();
    lamps.clear();
    pools.clear();
    poses.length = 0;
    kitted = false;
  }

  /** Rewrites the blocks whose centre lies in [from, to); called only when that window or the tier changes. */
  function stream(from: number, to: number, tier: string, endless = false): void {
    kitted = pools.size > 0 && tier !== 'low' && !endless;
    const medium = tier === 'medium' ? 1 : 0;
    for (const pair of pools.values()) for (const pool of pair) pool.count = 0;
    if (kitted) for (const [index, block] of blocks.entries()) {
      if (block.at < from || block.at >= to) continue;
      const pool = pools.get(variant(block))![medium];
      for (const [i, mesh] of pool.meshes.entries()) {
        mesh.setMatrixAt(pool.count, merged.multiplyMatrices(poses[index]!, pool.matrices[i]!));
        if (mesh.instanceColor) mesh.setColorAt(pool.count, tints[index]!);
      }
      pool.count++;
    }
    for (const pair of pools.values()) for (const pool of pair) for (const mesh of pool.meshes) {
      mesh.count = pool.count;
      mesh.visible = pool.count > 0;
      if (!mesh.visible) continue;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  }

  return {
    root, attach, detach, stream,
    get attached() { return pools.size > 0; },
    /** True while the kit draws the blocks, so the streets leave their procedural facades out. */
    get kitted() { return kitted; },
    light(sunny: boolean): void {
      if (daylit === sunny) return;
      daylit = sunny;
      for (const [source, lamp] of lamps) glow(source, lamp);
    },
  };
}
