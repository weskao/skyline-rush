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
    masterSha256: 'c0f3781e17629a5cd6f2c309508bcbc0dfdda38079940bab9a8ce222574c3f83',
    scriptSha256: '12dea7ac61914e4b2f2df4755c12fb17c523eb1da92a8d9ab031f5775de82a52',
  },
  glb: { sha256: 'e3afd69ddd68cfc2e364a4add821b8bb32a913b37f1933fe06db93654894a563', bytes: 332_348 },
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
  budgets: { triangles: 23_000, bytes: 345_000, textureMaxPx: 0 },
};
