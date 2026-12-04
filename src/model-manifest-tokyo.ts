import type { ModelManifestEntry } from './model-manifest.ts';

export const TOKYO_MODEL_ID = 'tokyo-afterdark';
export const TOKYO_PIECES = ['crossing_podium', 'crossing_signal', 'sidewalk_guard', 'retail_corner', 'office_mid', 'office_tall', 'tower', 'tower_far',
  'rail_span', 'rail_span_detail', 'commuter_car', 'work_crane', 'work_barrier', 'service_hall',
  'house_gable', 'house_hip', 'noren_shop', 'street_tree',
  'station_stair_canopy', 'station_kiosk', 'station_wayfinding_pylon', 'station_bicycle_rack',
  'street_planter', 'work_site_fence'] as const;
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
    masterSha256: '4751d308117454b3fbe69232e2b884ef97df060aff0b04148cf2b9d072268878',
    scriptSha256: '60832a4cca7dec985938eb6a2d780369121c596ecf32563c39413a2979455f33',
  },
  glb: { sha256: 'd87fcedbed0895979af4da79336ac609b0a8dcd29c8427bd99e65d80c77bfdee', bytes: 308_888 },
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
