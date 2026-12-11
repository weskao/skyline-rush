import type { ModelManifestEntry } from './model-manifest.ts';

/** Tokyo's back-street homes kit (assets-src/tokyo-homes): houses, lane walls, gardens and alley strips behind the street front. */
export const TOKYO_HOMES_ID = 'tokyo-homes';
export const TOKYO_PROCEDURAL_HOMES = ['home_kominka', 'home_flat', 'home_shed', 'home_apartment'] as const;
export const TOKYO_HOME_PIECES = [...TOKYO_PROCEDURAL_HOMES, 'home_japanese'] as const;
export const TOKYO_YARD_PIECES = ['wall_block', 'wall_board', 'wall_gate', 'garden_pine', 'garden_maple', 'garden_hedge', 'alley_lane'] as const;
export type TokyoHomePiece = (typeof TOKYO_HOME_PIECES)[number] | (typeof TOKYO_YARD_PIECES)[number];
/** Each house has a lower-triangle node for Medium. */
export const tokyoHomeMedium = (piece: string) => `${piece}_medium`;

export const TOKYO_HOMES_MODEL: ModelManifestEntry = {
  id: TOKYO_HOMES_ID,
  url: 'models/tokyo-homes/tokyo-homes.glb',
  source: {
    master: 'assets-src/tokyo-homes/tokyo-homes.blend',
    script: 'assets-src/tokyo-homes/build.py',
    masterSha256: 'd4054060b0e61425b6799dc5fa4726d45be4dd92760cd7cb5667eabe0958453f',
    scriptSha256: 'c0092e8b390d1f86fd849b4c1a863b996acd05fd6bf2f92e97a99796adb9b4f1',
  },
  glb: { sha256: '3317971d27299be065a031fa811714d93b292c5c32c89c63a521028b5d365bd7', bytes: 188_196 },
  license: {
    id: 'project-owned-and-Tripo-output-terms',
    creator: 'Skyline Rush project; Japanese house generated with Tripo AI',
    sourceUrl: 'https://www.tripo3d.ai/terms',
  },
  provenance: {
    blender: '5.2.3',
    exporter: '5.2.41',
    gltfTransform: '4.5.1',
    commands: [
      '$BLENDER_BIN --background --factory-startup --python assets-src/tokyo-homes/build.py',
      'node scripts/assets/export-glb.mjs tokyo-homes',
      'node scripts/assets/optimize-glb.mjs tokyo-homes',
      'node scripts/assets/check-glb.mjs tokyo-homes --promote',
    ],
  },
  nodes: [...TOKYO_HOME_PIECES, ...TOKYO_HOME_PIECES.map(tokyoHomeMedium), ...TOKYO_YARD_PIECES],
  materials: ['Street structure', 'Amber fixtures', 'Japanese house plaster and tile'],
  lods: [],
  fallback: 'procedural-scenery',
  decoders: ['meshopt', 'ktx2'],
  budgets: { triangles: 7_000, bytes: 230_000, textureMaxPx: 512 },
};
