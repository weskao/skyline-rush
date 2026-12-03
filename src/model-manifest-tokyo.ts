import type { ModelManifestEntry } from './model-manifest.ts';

export const TOKYO_MODEL_ID = 'tokyo-afterdark';
export const TOKYO_PIECES = ['crossing_podium', 'crossing_signal', 'retail_corner', 'office_mid', 'office_tall', 'tower', 'tower_far',
  'rail_span', 'rail_span_detail', 'commuter_car', 'work_crane', 'work_barrier', 'service_hall',
  'house_gable', 'house_hip', 'noren_shop', 'street_tree',
  'station_stair_canopy', 'station_kiosk', 'station_wayfinding_pylon'] as const;
export const TOKYO_MEDIUM_PIECES: Partial<Record<(typeof TOKYO_PIECES)[number], string>> = {
  crossing_podium: 'crossing_podium_medium', retail_corner: 'retail_corner_medium',
  office_mid: 'office_mid_medium', office_tall: 'office_tall_medium', work_barrier: 'work_barrier_medium',
  commuter_car: 'commuter_car_medium', house_gable: 'house_gable_medium',
  house_hip: 'house_hip_medium', noren_shop: 'noren_shop_medium',
};
export const TOKYO_ROADSIDE_PIECES = ['street_vending', 'street_viaduct'] as const;

export const TOKYO_MODEL: ModelManifestEntry = {
  id: TOKYO_MODEL_ID,
  url: 'models/tokyo-afterdark/tokyo-afterdark.glb',
  source: {
    master: 'assets-src/tokyo-afterdark/tokyo-afterdark.blend',
    script: 'assets-src/tokyo-afterdark/build.py',
    masterSha256: '80897eb92feff0df2ef3c5e67b61a23d30738ef644170e8bdfbfd1a7b99d8c01',
    scriptSha256: 'fef8362c27f488ce8f34133020d9c5caa5e15f416cd43b78e2d80053df8732c5',
  },
  glb: { sha256: 'e6e44391433e47e8f335a0b3d9c0f6f720779d493a4f1d8b9349a290f74d4cd4', bytes: 304_464 },
  license: { id: 'owned', creator: 'Skyline Rush project' },
  provenance: {
    blender: '5.2.3',
    exporter: '5.2.41',
    gltfTransform: '4.5.1',
    commands: [
      '$BLENDER_BIN --background --factory-startup --python assets-src/tokyo-afterdark/build.py',
      'node scripts/assets/export-glb.mjs tokyo-afterdark',
      'node scripts/assets/optimize-glb.mjs tokyo-afterdark',
      'node scripts/assets/check-glb.mjs tokyo-afterdark --promote',
    ],
  },
  nodes: [...TOKYO_PIECES, ...Object.values(TOKYO_MEDIUM_PIECES), ...TOKYO_ROADSIDE_PIECES],
  materials: ['Street structure', 'Amber fixtures', 'Cyan signage', 'Vermilion light', 'Jade wayfinding', 'Tower wash'],
  lods: [],
  fallback: 'procedural-scenery',
  decoders: ['meshopt'],
  budgets: { triangles: 23_000, bytes: 315_000, textureMaxPx: 0 },
};
