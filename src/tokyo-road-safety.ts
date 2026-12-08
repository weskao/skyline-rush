import { BufferGeometry, Float32BufferAttribute, Group, Matrix4, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, Object3D, Uint8BufferAttribute, Vector3 } from 'three';
import { createTokyoPlacer } from './tokyo-placement.ts';
import { createTokyoSafetyModels, type SafetyPart } from './tokyo-road-safety-models.ts';
import { planTokyoRoadSafety, type TokyoSafetyItem } from './tokyo-road-safety-plan.ts';
import type { VfxQuality } from './vfx-settings.ts';

const SECTOR = 60;
const AHEAD: Record<VfxQuality, number> = { low: 270, medium: 390, high: 490 };
const BEHIND = 100;

function buildBatch(items: readonly TokyoSafetyItem[], parts: (item: TokyoSafetyItem) => readonly SafetyPart[], lit = false) {
  const place = createTokyoPlacer(), anchor = new Object3D(), transform = new Matrix4(), point = new Vector3();
  const positions: number[] = [], colors: number[] = [], indices: number[] = [];
  const ranges = [0];
  for (const item of items) {
    place(anchor, item);
    for (const part of parts(item)) {
      transform.multiplyMatrices(anchor.matrix, part.transform);
      const vertices = part.geometry.attributes.position!;
      const base = positions.length / 3;
      const r = Math.round(part.color.r * 255), g = Math.round(part.color.g * 255), b = Math.round(part.color.b * 255);
      for (let i = 0; i < vertices.count; i++) {
        point.fromBufferAttribute(vertices, i).applyMatrix4(transform);
        positions.push(point.x, point.y, point.z);
        colors.push(r, g, b);
      }
      for (const index of part.geometry.index!.array) indices.push(base + index);
    }
    ranges.push(indices.length);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new Uint8BufferAttribute(colors, 3, true));
  geometry.setIndex(indices);
  if (!lit) geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  geometry.setDrawRange(0, 0);
  return { geometry, ranges };
}

function lowerBound(items: readonly TokyoSafetyItem[], station: number): number {
  let first = 0, last = items.length;
  while (first < last) {
    const mid = (first + last) >>> 1;
    if (items[mid]!.at < station) first = mid + 1;
    else last = mid;
  }
  return first;
}

/** Finite Tokyo only: two static draws and a station window that changes without GPU uploads. */
export function createTokyoRoadSafety() {
  const root = new Group();
  root.name = 'Tokyo road safety';
  root.visible = false;
  let sector = NaN, tier: VfxQuality | undefined;
  let batch: ReturnType<typeof makeBatch> | undefined;
  function makeBatch() {
    const items = planTokyoRoadSafety();
    const { models, dispose } = createTokyoSafetyModels();
    const solid = buildBatch(items, item => models[item.kind].filter(part => !part.lit));
    const reflectors = buildBatch(items, item => models[item.kind].filter(part => part.lit), true);
    dispose();
    const structure = new Mesh(solid.geometry, new MeshStandardMaterial({ vertexColors: true, roughness: .71, metalness: .12 }));
    structure.name = 'Tokyo road safety bodies';
    const lenses = new Mesh(reflectors.geometry, new MeshBasicMaterial({ vertexColors: true }));
    lenses.name = 'Tokyo road safety lenses';
    root.add(structure, lenses);
    return { items, solid, reflectors, structure, lenses };
  }

  return {
    root,
    update(id: string, distance: number, quality: VfxQuality, endless: boolean) {
      root.visible = id === 'tokyo' && !endless && Number.isFinite(distance);
      if (!root.visible) return;
      const next = Math.floor(distance / SECTOR);
      if (next === sector && quality === tier) return;
      const { items, solid, reflectors } = batch ??= makeBatch();
      const from = lowerBound(items, next * SECTOR - BEHIND), to = lowerBound(items, (next + 1) * SECTOR + AHEAD[quality]);
      solid.geometry.setDrawRange(solid.ranges[from]!, solid.ranges[to]! - solid.ranges[from]!);
      reflectors.geometry.setDrawRange(reflectors.ranges[from]!, reflectors.ranges[to]! - reflectors.ranges[from]!);
      sector = next;
      tier = quality;
    },
    dispose() {
      if (batch) for (const mesh of [batch.structure, batch.lenses]) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
      batch = undefined;
      root.clear().removeFromParent();
    },
  };
}
