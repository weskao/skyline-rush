import type { ModelManifestEntry } from './model-manifest.ts';

export const TOKYO_MODEL_ID = 'tokyo-afterdark';
export const TOKYO_PIECES = ['crossing_podium', 'crossing_signal', 'sidewalk_guard', 'retail_corner', 'office_mid', 'office_tall', 'tower', 'tower_far',
  'rail_span', 'rail_span_detail', 'rail_span_portal', 'commuter_car', 'work_crane', 'work_barrier', 'service_hall',
  'house_gable', 'house_hip', 'noren_shop', 'street_tree',
  'station_stair_canopy', 'station_kiosk', 'station_wayfinding_pylon', 'station_bicycle_rack',
  'street_planter', 'work_site_fence', 'work_site_props', 'road_arrow'] as const;
export const TOKYO_MEDIUM_PIECES: Partial<Record<(typeof TOKYO_PIECES)[number], string>> = {
  crossing_podium: 'crossing_podium_medium', retail_corner: 'retail_corner_medium',
  office_mid: 'office_mid_medium', office_tall: 'office_tall_medium', work_barrier: 'work_barrier_medium',
  commuter_car: 'commuter_car_medium', house_gable: 'house_gable_medium',
  house_hip: 'house_hip_medium', noren_shop: 'noren_shop_medium',
};
export const TOKYO_ROADSIDE_PIECES = ['street_vending', 'street_viaduct', 'street_rail_bed', 'street_lamp'] as const;

export const TOKYO_MODEL: ModelManifestEntry = {
  id: TOKYO_MODEL_ID,
  url: 'models/tokyo-afterdark/tokyo-afterdark.glb',
  source: {
    master: 'assets-src/tokyo-afterdark/tokyo-afterdark.blend',
    script: 'assets-src/tokyo-afterdark/build.py',
    masterSha256: '7ab7e3f1ac0b8ba8a196e927b1db503a0c70abafc5e5473d20eb26d321a6ae8f',
    scriptSha256: '507bc08b2cbaefd220eec6a27c5e4be047638a080ddef0d8f1dd086d7f791a08',
  },
  glb: { sha256: 'f7472fdeb0fddf48f17f5cd45031155b09b5911c47dce311bf869f1af23626d1', bytes: 306_008 },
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
