import type { ModelManifestEntry } from './model-manifest.ts';
export const TOKYO_SHOP_PIECES = [
  'shop_ramen', 'shop_konbini', 'shop_izakaya', 'arcade_canopy', 'shop_shutter', 'shop_soba', 'shop_koban',
] as const;

export const TOKYO_SHOPS_MODEL_ID = 'tokyo-shops';
export const TOKYO_SHOPS_MODEL: ModelManifestEntry = {
  id: TOKYO_SHOPS_MODEL_ID,
  url: 'models/tokyo-shops/tokyo-shops.glb',
  source: {
    master: 'assets-src/tokyo-shops/tokyo-shops.blend',
    script: 'assets-src/tokyo-shops/build.py',
    masterSha256: 'fae22ddd6c8f0cb391fa731b2f0b309d1ad72b2239994233c65dea710d0f276e',
    scriptSha256: '2d318f1247e335a482506c1138a261d5fdafe8f9fdfcc55b0eb2b53e9366dc14',
  },
  glb: { sha256: '01b7f749b1a15c17c613fc62ba03843f5b81de26b792e90b6d2516050817b951', bytes: 83_788 },
  license: { id: 'owned', creator: 'Skyline Rush project' },
  provenance: {
    blender: '5.2.3',
    exporter: '5.2.41',
    gltfTransform: '4.5.1',
    commands: [
      '$BLENDER_BIN --background --factory-startup --python-exit-code 1 --python assets-src/tokyo-shops/build.py',
      'node scripts/assets/export-glb.mjs tokyo-shops',
      'node scripts/assets/optimize-glb.mjs tokyo-shops',
      'node scripts/assets/check-glb.mjs tokyo-shops --promote',
    ],
  },
  nodes: TOKYO_SHOP_PIECES.flatMap(piece => [piece, piece + '_lod1']),
  materials: ['Street structure', 'Shop glow'],
  lods: [],
  fallback: 'procedural-scenery',
  decoders: ['meshopt'],
  budgets: { triangles: 4_008, bytes: 90_000, textureMaxPx: 0 },
};
