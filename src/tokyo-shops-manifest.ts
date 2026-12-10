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
    masterSha256: '335f918c3aeca70eb34592537c09ea9b44de3e302a46a0df7fa9b08219184934',
    scriptSha256: '2a5836331b1006b46c38a3943ac0d00c0ee62c145976b84982975631092da100',
  },
  glb: { sha256: '6d47707e920fcabe0521c19b4faa5911dc8d9555e004185bce6bdc6d9cb52a76', bytes: 289_004 },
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
