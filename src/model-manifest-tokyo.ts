import type { ModelManifestEntry } from './model-manifest.ts';

export const TOKYO_MODEL_ID = 'tokyo-afterdark';
export const TOKYO_PIECES = ['crossing_podium', 'retail_corner', 'office_mid', 'office_tall', 'tower', 'tower_far',
  'rail_span', 'commuter_car', 'work_crane', 'work_barrier', 'service_hall',
  'house_gable', 'house_hip', 'noren_shop', 'station_stair_canopy', 'station_kiosk', 'station_wayfinding_pylon'] as const;
export const TOKYO_MEDIUM_PIECES: Partial<Record<(typeof TOKYO_PIECES)[number], string>> = {
  crossing_podium: 'crossing_podium_medium', retail_corner: 'retail_corner_medium',
  office_mid: 'office_mid_medium', office_tall: 'office_tall_medium', work_barrier: 'work_barrier_medium',
};

export const TOKYO_MODEL: ModelManifestEntry = {
  id: TOKYO_MODEL_ID,
  url: 'models/tokyo-afterdark/tokyo-afterdark.glb',
  source: {
    master: 'assets-src/tokyo-afterdark/tokyo-afterdark.blend',
    script: 'assets-src/tokyo-afterdark/build.py',
    masterSha256: '8fa19f9cb57c905c30db2e03bc3a1ea2d84317cd49df415661c9b821d343b6d4',
    scriptSha256: '60bf86b3a2a3ae8674250b98862fd80bd70781b9901c1cf9e67c777dbe4824b9',
  },
  glb: { sha256: '7519da7fa671e5af20d06d8ab903a4fb2bb160095ee265332d4f58785a9da19a', bytes: 313_968 },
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
  nodes: [...TOKYO_PIECES, ...Object.values(TOKYO_MEDIUM_PIECES)],
  materials: ['Street structure', 'Amber fixtures', 'Cyan signage', 'Rose trim', 'Vermilion light', 'Jade wayfinding'],
  lods: [],
  fallback: 'procedural-scenery',
  decoders: ['meshopt'],
  budgets: { triangles: 23_000, bytes: 315_000, textureMaxPx: 0 },
};
