import { shopVariantNode, TOKYO_SHOP_VARIANTS } from './tokyo-shop-variants.ts';
import type { ModelManifestEntry } from './model-manifest.ts';
export const TOKYO_SHOP_PIECES = [
  'shop_ramen', 'shop_konbini', 'shop_izakaya', 'arcade_canopy', 'shop_shutter', 'shop_soba', 'shop_koban',
] as const;

export const TOKYO_SHOP_NODES = [...TOKYO_SHOP_PIECES, ...TOKYO_SHOP_VARIANTS.map(shopVariantNode)];

export const TOKYO_SHOPS_MODEL_ID = 'tokyo-shops';
export const TOKYO_SHOPS_MODEL: ModelManifestEntry = {
  id: TOKYO_SHOPS_MODEL_ID,
  url: 'models/tokyo-shops/tokyo-shops.glb',
  source: {
    master: 'assets-src/tokyo-shops/tokyo-shops.blend',
    script: 'assets-src/tokyo-shops/build.py',
    masterSha256: 'b031dad107aac7f705b1c2a2370d893100367639182307af530d997011d0fd05',
    scriptSha256: 'a23fb4a98862568a67891942e9cca80e16aaf8f50e2de9bfb4c33e80fde96ca8',
  },
  glb: { sha256: '807753d7e181abc6f2ede51c91901a30b53d58306635bbb2290792bf20aa1581', bytes: 334_396 },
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
  nodes: TOKYO_SHOP_NODES.flatMap(piece => [piece, piece + '_lod1']),
  materials: ['Street structure', 'Shop glow'],
  lods: [],
  fallback: 'procedural-scenery',
  decoders: ['meshopt'],
  budgets: { triangles: 27_000, bytes: 340_000, textureMaxPx: 0 },
};
