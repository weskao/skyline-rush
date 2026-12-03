import type { ModelManifestEntry } from './model-manifest.ts';

export const TOKYO_MODEL_ID = 'tokyo-afterdark';
export const TOKYO_PIECES = ['crossing_podium', 'retail_corner', 'office_mid', 'office_tall', 'tower', 'tower_far',
  'rail_span', 'commuter_car', 'work_crane', 'work_barrier', 'service_hall',
  'station_stair_canopy', 'station_kiosk', 'station_wayfinding_pylon'] as const;

export const TOKYO_MODEL: ModelManifestEntry = {
  id: TOKYO_MODEL_ID,
  url: 'models/tokyo-afterdark/tokyo-afterdark.glb',
  source: {
    master: 'assets-src/tokyo-afterdark/tokyo-afterdark.blend',
    script: 'assets-src/tokyo-afterdark/build.py',
    masterSha256: 'f83462d39a1c1d6e9901ada8e8cc9a753dc66207d28fd6061e69da54eb41e7f4',
    scriptSha256: 'eb0a16094bf83a4efc6f7be0aedf1f44e0c9942b8b32f549bd68b1a68350fe5e',
  },
  glb: { sha256: '00bde800a3946b607a3ccf2590b77f917ff5a065b40072ea5053d97aa2224777', bytes: 277_128 },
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
  nodes: [...TOKYO_PIECES],
  materials: ['Street structure', 'Amber fixtures', 'Cyan signage', 'Rose trim', 'Vermilion light', 'Jade wayfinding'],
  lods: [],
  fallback: 'procedural-scenery',
  decoders: ['meshopt'],
  budgets: { triangles: 22_000, bytes: 300_000, textureMaxPx: 0 },
};
