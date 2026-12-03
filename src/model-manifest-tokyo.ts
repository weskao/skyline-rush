import type { ModelManifestEntry } from './model-manifest.ts';

export const TOKYO_MODEL_ID = 'tokyo-afterdark';
export const TOKYO_PIECES = ['crossing_podium', 'retail_corner', 'office_mid', 'office_tall', 'tower', 'tower_far',
  'rail_span', 'commuter_car', 'work_crane', 'work_barrier', 'service_hall',
  'station_stair_canopy', 'station_kiosk', 'station_wayfinding_pylon'] as const;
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
    masterSha256: '31b06c28090421629d4e3c9c2d2ebd54521183d6a91906a46493ff48a99879bb',
    scriptSha256: 'a54245f7e99830ba33629e7719e9c05835222388ff311c1ba880cf6cfac07936',
  },
  glb: { sha256: '96c082d0339439280c7db42bf9d7d49db04ef1dc8b4da0d25e3b60d9ddd930b9', bytes: 303_240 },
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
