import type { ModelManifestEntry } from './model-manifest.ts';

/** Tokyo's back-street homes kit (assets-src/tokyo-homes): houses, lane walls, gardens and alley strips behind the street front. */
export const TOKYO_HOMES_ID = 'tokyo-homes';
export const TOKYO_HOME_PIECES = ['home_kominka', 'home_flat', 'home_shed', 'home_apartment'] as const;
export const TOKYO_YARD_PIECES = ['wall_block', 'wall_board', 'wall_gate', 'garden_pine', 'garden_maple', 'garden_hedge', 'alley_lane'] as const;
export type TokyoHomePiece = (typeof TOKYO_HOME_PIECES)[number] | (typeof TOKYO_YARD_PIECES)[number];
/** Each house has a lighter node for Medium (no lattice slats, roof ribs, gutters or sash bars). */
export const tokyoHomeMedium = (piece: string) => `${piece}_medium`;

export const TOKYO_HOMES_MODEL: ModelManifestEntry = {
  id: TOKYO_HOMES_ID,
  url: 'models/tokyo-homes/tokyo-homes.glb',
  source: {
    master: 'assets-src/tokyo-homes/tokyo-homes.blend',
    script: 'assets-src/tokyo-homes/build.py',
    masterSha256: '22ba9c4ed32aabdbca78bfb2495e95f73ac4087174485bfc684b2e4de3f21152',
    scriptSha256: 'd4bb37e299c83992b104103e641761bd05f6de1f2bae20ff8590bd7126089474',
  },
  glb: { sha256: '809be5ff39e71b9f558f17aa117e495b86d7c68abc5aad9f4923427baf64213c', bytes: 65_264 },
  license: { id: 'owned', creator: 'Skyline Rush project' },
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
  materials: ['Street structure', 'Amber fixtures'],
  lods: [],
  fallback: 'procedural-scenery',
  decoders: ['meshopt'],
  budgets: { triangles: 4_000, bytes: 80_000, textureMaxPx: 0 },
};
