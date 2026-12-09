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
    masterSha256: '0bac0ee1fe96fde91ddaa119228cf82306be0b64f4795dd25655553731722196',
    scriptSha256: 'c94a092cb5bf5ef5eaee50eb27c55dd3bc7c7ac5ebc6b9eeaebb08477759d0b9',
  },
  glb: { sha256: '1787b1cf8f5965c4c55cc35e2861472a18a26b2623345d43a66e10033838d82f', bytes: 287_388 },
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
  budgets: { triangles: 21_000, bytes: 290_000, textureMaxPx: 0 },
};
