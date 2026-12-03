import type { ModelManifestEntry } from './model-manifest.ts';

export const TOKYO_MODEL_ID = 'tokyo-afterdark';
export const TOKYO_PIECES = ['crossing_podium', 'retail_corner', 'office_mid', 'office_tall', 'tower', 'tower_far',
  'rail_span', 'commuter_car', 'work_crane', 'work_barrier', 'service_hall'] as const;

export const TOKYO_MODEL: ModelManifestEntry = {
  id: TOKYO_MODEL_ID,
  url: 'models/tokyo-afterdark/tokyo-afterdark.glb',
  source: {
    master: 'assets-src/tokyo-afterdark/tokyo-afterdark.blend',
    script: 'assets-src/tokyo-afterdark/build.py',
    masterSha256: 'f5a09c3632daad5f85e2f72f3df98de6e4d79724bb7ffbfca927ee0a6570572a',
    scriptSha256: 'f973d41d3e23c13021ac7d0960aa7bc434a24c2367dadf9e41c44de421f17812',
  },
  glb: { sha256: '69d0f651563681a8ced4f7b470b339352a33f086c15e37f6100496ddd5120360', bytes: 234_860 },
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
  materials: ['Street structure', 'Amber fixtures', 'Cyan signage', 'Rose trim', 'Vermilion light'],
  lods: [],
  fallback: 'procedural-scenery',
  decoders: ['meshopt'],
  budgets: { triangles: 19_000, bytes: 260_000, textureMaxPx: 0 },
};
