// Draws Tokyo's street infrastructure (tokyo-street-infra.glb) where tokyo-street-infra-plan.ts puts it. One
// InstancedMesh per GLB mesh or proxy box; matrices are rewritten only when the
// car enters another sector. Signal lenses are their own pools, shown only in the crossing's legal state, on a
// shared scene clock that runs from the first countdown frame (countdown-scene-animation.md). Hosts pass the scenery
// layer's offset by moving `root`. The model cache owns the GLB geometry and materials; the caller's `material`
// factory owns the fallback materials.
import { BoxGeometry, BufferGeometry, Float32BufferAttribute, Group, InstancedMesh, LineBasicMaterial, LineSegments, Matrix4, Object3D, type Material, type Mesh } from 'three';
import type { LocalBox } from './tokyo-clash.ts';
import { createTokyoPlacer } from './tokyo-placement.ts';
import {
  TOKYO_INFRA_BOXES, TOKYO_INFRA_HIGH_ONLY, TOKYO_LENS_NODES, tokyoInfraCables, tokyoSignalPhase, tokyoStreetInfraPlan,
  type TokyoInfraPiece, type TokyoSignalLens, type TokyoSignalPhase,
} from './tokyo-street-infra-plan.ts';
import { tokyoResidentialPoles } from './tokyo-residential-poles.ts';
import { tokyoShortcutMirrors } from './tokyo-road-safety-plan.ts';
import type { VfxQuality } from './vfx-settings.ts';

/** Metres drawn behind and ahead of the car per tier; matrices are rewritten once per `sector`. */
export const TOKYO_INFRA_WINDOW = { behind: 240, ahead: { low: 600, medium: 900, high: 1200 } as Record<VfxQuality, number>, sector: 60 };
/** The stretch of road whose pieces are drawn with the car at `distance`. */
export function tokyoInfraWindow(distance: number, quality: VfxQuality): [number, number] {
  const start = Math.floor(distance / TOKYO_INFRA_WINDOW.sector) * TOKYO_INFRA_WINDOW.sector;
  return [start - TOKYO_INFRA_WINDOW.behind, start + TOKYO_INFRA_WINDOW.sector + TOKYO_INFRA_WINDOW.ahead[quality]];
}
const STRUCTURE = '#59606a', WIRE = '#202630';
const MEDIUM_DETAIL_DISTANCE = 420;
const MEDIUM_PROXY_PIECES = new Set<TokyoInfraPiece>(['guardrail_w', 'tactile_pad', 'utility_pole', 'curve_mirror']);

type Mode = 'glb' | 'fallback';
interface Pool { mesh: InstancedMesh; local: Matrix4; lens?: TokyoSignalLens }

export function createTokyoStreetInfra(material: (hex: string, glow?: boolean) => Material) {
  const root = new Group();
  root.name = 'Tokyo street infrastructure';
  root.visible = false;
  const street = tokyoStreetInfraPlan(), lane = tokyoResidentialPoles(), plan = [...street, ...lane, ...tokyoShortcutMirrors];
  const place = createTokyoPlacer(), at = new Object3D(), matrix = new Matrix4();
  const placed = plan.map(item => { place(at, item); return at.matrix.clone(); });
  const capacity = new Map<TokyoInfraPiece, number>();
  for (const item of plan) capacity.set(item.piece, (capacity.get(item.piece) ?? 0) + 1);
  const pools: Record<Mode, Map<TokyoInfraPiece, Pool[]>> = { glb: new Map(), fallback: new Map() };

  function pool(mode: Mode, mesh: InstancedMesh, piece: TokyoInfraPiece, local: Matrix4, lens?: TokyoSignalLens): void {
    mesh.name = `${mode}:${piece}${lens ? ':' + lens : ''}`;
    mesh.frustumCulled = false; // instances span the window; the pool's bounds would be stale
    mesh.count = 0; mesh.visible = false;
    mesh.userData = { mode, piece, lens };
    root.add(mesh);
    const list = pools[mode].get(piece) ?? [];
    list.push({ mesh, local, lens });
    pools[mode].set(piece, list);
  }
  const instanced = (geometry: BufferGeometry, made: Material, piece: TokyoInfraPiece) => new InstancedMesh(geometry, made, capacity.get(piece) ?? 1);
  const boxMatrix = ([x0, y0, z0, x1, y1, z1]: LocalBox) => new Matrix4().makeScale(x1 - x0, y1 - y0, z1 - z0).setPosition((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);

  // Fallback: built now so its materials sit in the scene before the warm-up.
  const cube = new BoxGeometry(), grey = material(STRUCTURE);
  for (const [piece, boxes] of Object.entries(TOKYO_INFRA_BOXES) as [TokyoInfraPiece, LocalBox[]][]) {
    if (TOKYO_INFRA_HIGH_ONLY.has(piece)) continue;
    for (const box of boxes) pool('fallback', instanced(cube, grey, piece), piece, boxMatrix(box));
  }
  for (const { piece, box, lens, hex } of Object.values(TOKYO_LENS_NODES)) pool('fallback', instanced(cube, material(hex, true), piece), piece, boxMatrix(box), lens);

  // Overhead wires between the poles: static, one draw on every tier.
  const wires = new LineSegments(new BufferGeometry(), new LineBasicMaterial({ color: WIRE }));
  wires.name = 'Tokyo infrastructure wires';
  wires.geometry.setAttribute('position', new Float32BufferAttribute(tokyoInfraCables(street, lane).flat(2), 3));
  wires.geometry.computeBoundingSphere();
  root.add(wires);

  let drawn: Mode | null = null, sector = NaN, tier: VfxQuality | undefined, disposed = false;
  const phase: TokyoSignalPhase = { vehicle: 'red', walk: 'stop' };

  function freeGlb(): void {
    for (const list of pools.glb.values()) for (const { mesh } of list) { mesh.removeFromParent(); mesh.dispose(); }
    pools.glb.clear();
    drawn = null;
  }
  /** Writes nearby detail and the distant Medium proxies into their existing pools. */
  function layout(mode: Mode, from: number, to: number, quality: VfxQuality): void {
    const mediumGlb = mode === 'glb' && quality === 'medium';
    const proxyAfter = to - TOKYO_INFRA_WINDOW.ahead.medium + MEDIUM_DETAIL_DISTANCE;
    for (const other of ['glb', 'fallback'] as const) for (const [piece, list] of pools[other]) for (const { mesh } of list) {
      const proxy = mediumGlb && other === 'fallback' && MEDIUM_PROXY_PIECES.has(piece);
      mesh.count = 0;
      mesh.visible = (other === mode || proxy) && (quality === 'high' || !TOKYO_INFRA_HIGH_ONLY.has(piece));
    }
    plan.forEach((item, i) => {
      if (item.at < from || item.at > to) return;
      // The fallback mirror box is too wide to stand at the alley's edge.
      const shortcutMirror = 'branch' in item && item.piece === 'curve_mirror';
      if (mode === 'fallback' && shortcutMirror) return;
      const proxy = mediumGlb && item.at > proxyAfter && !shortcutMirror && MEDIUM_PROXY_PIECES.has(item.piece);
      const pieceMode = proxy ? 'fallback' : mode;
      for (const { mesh, local } of pools[pieceMode].get(item.piece) ?? []) {
        if (mesh.visible) mesh.setMatrixAt(mesh.count++, matrix.multiplyMatrices(placed[i]!, local));
      }
    });
    for (const other of ['glb', 'fallback'] as const) for (const list of pools[other].values()) {
      for (const { mesh } of list) if (mesh.count) mesh.instanceMatrix.needsUpdate = true;
    }
  }

  return {
    root,
    /** Draws a parsed kit GLB on Medium and above; throws, leaving no pools behind, when a node is missing. */
    attach(source: Object3D): void {
      freeGlb();
      source.updateMatrixWorld(true);
      const rootInverse = source.matrixWorld.clone().invert();
      try {
        for (const name of [...Object.keys(TOKYO_INFRA_BOXES), ...Object.keys(TOKYO_LENS_NODES)]) {
          const node = source.getObjectByName(name);
          if (!node) throw new Error(`tokyo-street-infra: missing node ${name}`);
          const lens = TOKYO_LENS_NODES[name], piece = lens?.piece ?? name as TokyoInfraPiece;
          node.traverse(object => {
            const mesh = object as Mesh;
            if (mesh.isMesh) pool('glb', instanced(mesh.geometry, mesh.material as Material, piece), piece, rootInverse.clone().multiply(mesh.matrixWorld), lens?.lens);
          });
        }
      } catch (error) { freeGlb(); throw error; }
      drawn = null;
    },
    detach: freeGlb,
    /** Per frame, after the host has moved `root` with the scenery layer. */
    update(id: string, distance: number, quality: VfxQuality, endless: boolean, reducedMotion: boolean, time = 0): void {
      root.visible = id === 'tokyo' && !endless && Number.isFinite(distance);
      if (!root.visible) return;
      const mode: Mode = pools.glb.size && quality !== 'low' ? 'glb' : 'fallback';
      const next = Math.floor(distance / TOKYO_INFRA_WINDOW.sector);
      const changed = mode !== drawn || next !== sector || quality !== tier;
      if (changed) {
        const [from, to] = tokyoInfraWindow(distance, quality);
        layout(mode, from, to, quality);
        drawn = mode; sector = next; tier = quality;
      }
      const { vehicle, walk } = phase;
      tokyoSignalPhase(time, reducedMotion, phase);
      if (!changed && vehicle === phase.vehicle && walk === phase.walk) return;
      for (const list of pools[mode].values()) for (const { mesh, lens } of list) if (lens) mesh.visible = lens === phase.vehicle || lens === phase.walk;
    },
    /** Frees the layer's pools, box and wires, never the GLB's geometry or the caller's materials. */
    dispose(): void {
      if (disposed) return;
      disposed = true;
      freeGlb();
      for (const list of pools.fallback.values()) for (const { mesh } of list) mesh.dispose();
      pools.fallback.clear();
      cube.dispose(); wires.geometry.dispose(); (wires.material as Material).dispose();
      root.removeFromParent();
    },
  };
}
export type TokyoStreetInfra = ReturnType<typeof createTokyoStreetInfra>;
