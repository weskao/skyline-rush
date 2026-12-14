// Skyfall Archipelago landmark kit (skyfall-landmarks.glb): Blender-built stone, steel and crystal pieces drawn in
// place of the procedural sky rings, gate rings, undercroft ribs, terrace relics and cable-stayed bridge on Medium and
// High. Low never asks for it. Each procedural part names its node (`userData.kitNode`, or `userData.kitPieces` for the
// merged bridge); the kit draws that node with the procedural part's own matrices, so footprint and lane clearance
// are the procedural ones (every node is authored inside its procedural envelope: tests/skyfall-landmarks-glb.test.js).
// While the kit stands in, its procedural placement stays hidden (rule 28 of 3d-asset-pipeline.md).
// Ready bridge chunks use a lightweight placement proxy; a procedural world still builds the complete bridge.
import * as THREE from 'three';
import type { ModelHandle, ModelResult } from '../asset-model-loader.ts';

export const SKYFALL_KIT_ID = 'skyfall-landmarks';
export const SKYFALL_KIT_NODES = ['sky_ring_105', 'sky_ring_84', 'sky_ring_69', 'checkpoint_ring', 'finish_ring', 'bridge_rib',
  'relic_pillar', 'bridge_beam', 'bridge_pylon', 'bridge_socket', 'bridge_cable'] as const;
export type SkyfallKitNode = (typeof SKYFALL_KIT_NODES)[number];
/** One placed piece of a merged procedural mesh: its node and its matrix in that mesh's space. */
export interface SkyfallKitPiece { node: SkyfallKitNode; matrix: THREE.Matrix4 }
interface Part { geometry: THREE.BufferGeometry; material: THREE.Material; local: THREE.Matrix4 }
/** The kit's nodes, ready to instance. Geometry and material belong to the model cache: never dispose them here. */
export type SkyfallKit = ReadonlyMap<SkyfallKitNode, Part>;
/** emissiveIntensity of the kit's crystal bands: the atlas stores the procedural glow colours at full level. */
export const SKYFALL_KIT_EMISSIVE = 1;

export function skyfallKitFrom(source: THREE.Object3D): SkyfallKit {
  source.updateMatrixWorld(true);
  const rootInverse = source.matrixWorld.clone().invert(), kit = new Map<SkyfallKitNode, Part>();
  for (const node of SKYFALL_KIT_NODES) {
    const mesh = source.getObjectByName(node) as THREE.Mesh | undefined;
    if (!mesh?.isMesh) throw new Error(`skyfall kit node ${node} is missing`);
    // the node's own (meshopt dequantization) transform, applied after each procedural matrix
    kit.set(node, { geometry: mesh.geometry, material: mesh.material as THREE.Material, local: rootInverse.clone().multiply(mesh.matrixWorld) });
  }
  for (const { material } of kit.values()) (material as THREE.MeshStandardMaterial).emissiveIntensity = SKYFALL_KIT_EMISSIVE;
  return kit;
}

export const isSkyfallKitMesh = (object: THREE.Object3D): boolean => object.userData.skyfallKit === true;

const scratch = new THREE.Matrix4();
function pool(kit: SkyfallKit, node: SkyfallKitNode, matrices: (out: THREE.Matrix4, i: number) => THREE.Matrix4, count: number) {
  const part = kit.get(node)!, mesh = new THREE.InstancedMesh(part.geometry, part.material, count);
  for (let i = 0; i < count; i++) mesh.setMatrixAt(i, matrices(scratch, i).multiply(part.local));
  mesh.name = `Skyfall kit ${node}`;
  mesh.userData.skyfallKit = true;
  mesh.computeBoundingSphere();
  return mesh;
}

/** Swaps every procedural part under `target` that names a kit node for that node, built once (no per-frame work). */
export function dressSkyfallKit(target: THREE.Object3D, kit: SkyfallKit): void {
  const parts: THREE.Object3D[] = [];
  target.traverse(object => { if (object.userData.kitNode || object.userData.kitPieces) parts.push(object); });
  for (const part of parts) {
    const made: THREE.InstancedMesh[] = [];
    const pieces = part.userData.kitPieces as readonly SkyfallKitPiece[] | undefined;
    if (pieces) {
      for (const node of new Set(pieces.map(piece => piece.node))) {
        const own = pieces.filter(piece => piece.node === node);
        made.push(pool(kit, node, (out, i) => out.copy(own[i].matrix), own.length));
      }
    } else {
      const source = part as THREE.InstancedMesh;
      made.push(source.isInstancedMesh
        ? pool(kit, part.userData.kitNode, (out, i) => { source.getMatrixAt(i, out); return out; }, source.count)
        : pool(kit, part.userData.kitNode, out => out.identity(), 1));
    }
    for (const mesh of made) {
      mesh.position.copy(part.position); mesh.quaternion.copy(part.quaternion); mesh.scale.copy(part.scale);
      part.parent!.add(mesh);
    }
    part.visible = false;
  }
}

/** Fetches the kit once per stay on Skyfall. `pending()` starts the fetch and is true while it is in flight. */
export function createSkyfallKitLoader(load?: (id: string) => Promise<ModelResult>) {
  let state: 'idle' | 'loading' | 'ready' | 'failed' = 'idle', handle: ModelHandle | null = null, kit: SkyfallKit | null = null, generation = 0;
  return {
    pending(): boolean {
      if (state === 'idle' && load) {
        state = 'loading';
        const mine = ++generation;
        load(SKYFALL_KIT_ID).then(result => {
          if (result.kind === 'fallback') { if (mine === generation) state = 'failed'; return; }
          if (mine !== generation) { result.release(); return; } // released while loading
          try { kit = skyfallKitFrom(result.instance()); handle = result; state = 'ready'; } catch { result.release(); state = 'failed'; }
        }, () => { if (mine === generation) state = 'failed'; });
      }
      return state === 'loading';
    },
    /** The loaded kit, or null (not asked for, loading, or failed: the procedural parts stay). */
    kit: (): SkyfallKit | null => kit,
    /** Gives the GLB back to its cache; the next `pending()` fetches it again (shortcut: a failure is not retried until then). */
    release(): void { generation++; handle?.release(); handle = null; kit = null; state = 'idle'; },
  };
}
