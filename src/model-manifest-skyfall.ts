// Skyfall Archipelago model manifest entries, spread into MODEL_MANIFEST by src/model-manifest.ts.
import type { ModelManifestEntry } from './model-manifest.ts';

export const SKYFALL_MODELS: Record<string, ModelManifestEntry> = {
  // Landmark kit: eleven nodes on one material and one 2K atlas (base colour, normal, ORM, emissive from CC0 scans),
  // each in the local space of the procedural part it replaces on Medium/High (src/courses/skyfall-kit.ts). Node
  // envelopes and lamp luminance: assets-src/skyfall-landmarks/build.py and contract.json.
  'skyfall-landmarks': {
    id: 'skyfall-landmarks',
    url: 'models/skyfall-landmarks/skyfall-landmarks.glb',
    source: {
      master: 'assets-src/skyfall-landmarks/skyfall-landmarks.blend',
      script: 'assets-src/skyfall-landmarks/build.py',
      masterSha256: '3e75e539824bbfcf167a197d102757379019ff831ad8abc5a3fff928d2e9eeb8',
      scriptSha256: '64c3be911aa76d2bb5e9edfbf4787cd7f36c3528fd1cda27d64501e989965463',
    },
    glb: { sha256: '91714fd3ca2fe9ba5ccd8800f0d2c5b98a9bb002204d65e18b6115f6fcf57df6', bytes: 671_200 },
    license: {
      id: 'CC0-1.0',
      creator: 'Poly Haven (sandstone, painted plate and concrete sets in assets-src/skyfall-landmarks/sources.json); pieces and atlas by Skyline Rush project',
      sourceUrl: 'https://polyhaven.com/a/large_sandstone_blocks',
    },
    provenance: {
      blender: '5.2.3',
      exporter: '5.2.41',
      gltfTransform: '4.5.1',
      commands: [
        'python3 -I assets-src/skyfall-landmarks/fetch_sources.py',
        '$BLENDER_BIN --background --factory-startup --python assets-src/skyfall-landmarks/build.py',
        'node scripts/assets/export-glb.mjs skyfall-landmarks',
        'node scripts/assets/optimize-glb.mjs skyfall-landmarks',
        'node scripts/assets/check-glb.mjs skyfall-landmarks --promote',
      ],
    },
    nodes: ['sky_ring_105', 'sky_ring_84', 'sky_ring_69', 'checkpoint_ring', 'finish_ring', 'bridge_rib', 'relic_pillar', 'bridge_beam', 'bridge_pylon', 'bridge_socket', 'bridge_cable'],
    materials: ['skyfall_landmarks'],
    lods: [],
    fallback: 'procedural-scenery',
    decoders: ['meshopt', 'ktx2'],
    budgets: { triangles: 16_000, bytes: 1_500_000, textureMaxPx: 2048 },
  },
};
