import { Group, Mesh, MeshStandardMaterial, Object3D, SRGBColorSpace, TextureLoader, type Texture } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createTokyoPlacer } from './tokyo-placement.ts';
import { TOKYO_ROAD_SIGNS } from './tokyo-road-sign-plan.ts';
import { tokyoRoadSignModel } from './tokyo-road-sign-model.ts';
import { TOKYO_ROAD_ATLASES } from './tokyo-road-atlases.ts';
import { TOKYO_INFRA_WINDOW, tokyoInfraWindow } from './tokyo-street-infra.ts';
import type { VfxQuality } from './vfx-settings.ts';

function signBatch() {
  const place = createTokyoPlacer(), target = new Object3D();
  const models = new Map<TokyoRoadSignKind, ReturnType<typeof tokyoRoadSignModel>>();
  const offsets = [0];
  const parts = TOKYO_ROAD_SIGNS.map(sign => {
    if (!models.has(sign.face)) models.set(sign.face, tokyoRoadSignModel(sign.face));
    place(target, sign);
    const item = models.get(sign.face)!.clone().applyMatrix4(target.matrix);
    offsets.push(offsets[offsets.length - 1]! + item.index!.count);
    return item;
  });
  const geometry = mergeGeometries(parts)!;
  for (const item of [...parts, ...models.values()]) item.dispose();
  geometry.computeBoundingSphere();
  return { geometry, offsets };
}
type TokyoRoadSignKind = typeof TOKYO_ROAD_SIGNS[number]['face'];

export function createTokyoRoadSigns() {
  const root = new Group();
  root.name = 'Tokyo roadside traffic signs';
  root.visible = false;
  let sector = NaN, tier: VfxQuality | undefined, batch: ReturnType<typeof signBatch> | undefined;
  let mesh: Mesh | undefined, material: MeshStandardMaterial | undefined, atlas: Texture | undefined;

  function initialize() {
    batch = signBatch();
    if (typeof document !== 'undefined') {
      atlas = new TextureLoader().load(`${import.meta.env.BASE_URL}${TOKYO_ROAD_ATLASES.signs.url}`);
      atlas.colorSpace = SRGBColorSpace;
    }
    material = new MeshStandardMaterial({ map: atlas ?? null, emissiveMap: atlas ?? null,
      emissive: atlas ? '#969da7' : '#000000', emissiveIntensity: .74, roughness: .66 });
    mesh = new Mesh(batch.geometry, material);
    mesh.name = 'Tokyo sign faces and galvanized mounts';
    root.add(mesh);
    return batch;
  }

  return {
    root,
    update(distance: number, quality: VfxQuality): void {
      const next = Math.floor(distance / TOKYO_INFRA_WINDOW.sector);
      if (next === sector && quality === tier) return;
      sector = next;
      tier = quality;
      const { geometry, offsets } = batch ?? initialize();
      const [from, to] = tokyoInfraWindow(distance, quality);
      const first = TOKYO_ROAD_SIGNS.findIndex(sign => sign.at >= from);
      const after = TOKYO_ROAD_SIGNS.findIndex(sign => sign.at > to);
      const start = offsets[first] ?? offsets[offsets.length - 1]!;
      const end = offsets[after] ?? offsets[offsets.length - 1]!;
      geometry.setDrawRange(start, end - start);
      if (mesh) mesh.visible = end > start;
    },
    dispose(): void {
      root.removeFromParent();
      root.clear();
      batch?.geometry.dispose();
      material?.dispose();
      atlas?.dispose();
      batch = mesh = material = atlas = undefined;
      sector = NaN;
    },
  };
}
