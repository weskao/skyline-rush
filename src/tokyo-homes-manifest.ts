import type { ModelManifestEntry } from './model-manifest.ts';

/** Tokyo's back-street homes kit (assets-src/tokyo-homes): houses, lane walls, gardens and alley strips behind the street front. */
export const TOKYO_HOMES_ID = 'tokyo-homes';
export const TOKYO_PROCEDURAL_HOMES = ['home_kominka', 'home_flat', 'home_shed', 'home_apartment'] as const;
/** The Japanese house's perimeter kit (jp-perimeter.blend master). */
export const TOKYO_JP_PARCEL_PIECES = ['jp_wall', 'jp_wall_corner', 'jp_pillar', 'jp_gate'] as const;
export const TOKYO_HOME_PIECES = [...TOKYO_PROCEDURAL_HOMES, 'home_japanese'] as const;
export const TOKYO_YARD_PIECES = ['wall_block', 'wall_board', 'wall_gate', 'garden_pine', 'garden_maple', 'garden_hedge', 'alley_lane', ...TOKYO_JP_PARCEL_PIECES] as const;
export type TokyoHomePiece = (typeof TOKYO_HOME_PIECES)[number] | (typeof TOKYO_YARD_PIECES)[number];
/** Each house has a lower-triangle node for Medium. */
export const tokyoHomeMedium = (piece: string) => `${piece}_medium`;

export const TOKYO_HOMES_MODEL: ModelManifestEntry = {
  id: TOKYO_HOMES_ID,
  url: 'models/tokyo-homes/tokyo-homes.glb',
  source: {
    master: 'assets-src/tokyo-homes/tokyo-homes.blend',
    script: 'assets-src/tokyo-homes/build.py',
    masterSha256: 'cb4f1970392c187b47c2b59411f2f14d01ec7e5ae1515a044d9ae19e024bc24f',
    scriptSha256: 'e3357a8e8e58e36ee73ece1dcbb4d10d988898df89a349d99df2c72186cf4c03',
  },
  glb: { sha256: 'fc46790a0628a6df4b4208b675f78a4db0172395f2ae43a35f8542e013cfd19c', bytes: 171_628 },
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
      '$BLENDER_BIN --background --factory-startup --python assets-src/tokyo-homes/jp_masters.py',
      '$BLENDER_BIN --background --factory-startup --python assets-src/tokyo-homes/build.py',
      'node scripts/assets/export-glb.mjs tokyo-homes',
      'node scripts/assets/optimize-glb.mjs tokyo-homes',
      'node scripts/assets/check-glb.mjs tokyo-homes --promote',
    ],
  },
  nodes: [...TOKYO_HOME_PIECES, ...TOKYO_HOME_PIECES.map(tokyoHomeMedium), ...TOKYO_YARD_PIECES],
  materials: ['Street structure', 'Amber fixtures', 'Japanese house plaster and tile', 'Japanese perimeter wall'],
  lods: [],
  fallback: 'procedural-scenery',
  decoders: ['meshopt', 'ktx2'],
  budgets: { triangles: 7_000, bytes: 230_000, textureMaxPx: 512 },
};
