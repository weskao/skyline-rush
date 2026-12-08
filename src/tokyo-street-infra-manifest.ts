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
    masterSha256: '24bd26a2fdecfc3192b7d19d48cefdc26f05814a717b646e9b205fe67c93795a',
    scriptSha256: 'f60e7a94ba6d27f44102a58ce0bea798390f8f5af29d449fafaca2fcf31c8f1e',
  },
  glb: { sha256: 'd1943cf7feb59d7351df4ee563a735e249957fe2142bc23b0b470a905a69fcf6', bytes: 73_676 },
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
