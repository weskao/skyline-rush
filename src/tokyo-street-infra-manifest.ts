import type { ModelManifestEntry } from './model-manifest.ts';
import { TOKYO_INFRA_PIECES, TOKYO_LENS_NODES } from './tokyo-street-infra-plan.ts';

export const TOKYO_INFRA_MODEL_ID = 'tokyo-street-infra';

// Hashes and bytes: `node assets-src/tokyo-street-infra/check.mjs` (bounds.json) and shasum of the sources.
export const TOKYO_INFRA_MODEL: ModelManifestEntry = {
  id: TOKYO_INFRA_MODEL_ID,
  url: 'models/tokyo-street-infra/tokyo-street-infra.glb',
  source: {
    master: 'assets-src/tokyo-street-infra/tokyo-street-infra.blend',
    script: 'assets-src/tokyo-street-infra/build.py',
    masterSha256: '24da35718ce72795fc0feefa1a772872c9f84aa061e995f21dffa51f87608e38',
    scriptSha256: '166fe56011d44400cd83a42a48832d4c556310ee1808488d33725c8dac593d44',
  },
  glb: { sha256: 'e904b9cf712d2f6802943acbba086fe3e1eeaf9202fb24465268e67387efa65b', bytes: 67_468 },
  license: { id: 'owned', creator: 'Skyline Rush project' },
  provenance: {
    blender: '5.2.3',
    exporter: '5.2.41',
    gltfTransform: '4.5.1',
    commands: ['bash assets-src/tokyo-street-infra/build.sh', 'node assets-src/tokyo-street-infra/check.mjs'],
  },
  nodes: [...TOKYO_INFRA_PIECES, ...Object.keys(TOKYO_LENS_NODES)],
  materials: ['Street structure', 'Cyan signage', 'Amber fixtures', 'Signal green', 'Signal amber', 'Signal red'],
  lods: [],
  fallback: 'procedural-scenery',
  decoders: ['meshopt'],
  budgets: { triangles: 6000, bytes: 120_000, textureMaxPx: 0 },
};
