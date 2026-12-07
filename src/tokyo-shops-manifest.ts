import type { ModelManifestEntry } from './model-manifest.ts';
export const TOKYO_SHOP_PIECES = [
  'shop_ramen', 'shop_konbini', 'shop_izakaya', 'arcade_canopy', 'shop_shutter', 'shop_soba',
] as const;

export const TOKYO_SHOPS_MODEL_ID = 'tokyo-shops';
export const TOKYO_SHOPS_MODEL: ModelManifestEntry = {
  id: TOKYO_SHOPS_MODEL_ID,
  url: 'models/tokyo-shops/tokyo-shops.glb',
  source: {
    master: 'assets-src/tokyo-shops/tokyo-shops.blend',
    script: 'assets-src/tokyo-shops/build.py',
    masterSha256: '454cef8bafb6ce546598148e01ee586dcaa4be6a6adc26b388123c8f5f0df0e2',
    scriptSha256: 'ff948f9a70998b8d658308f6a2d02f77b0ba89c6e1211f57e507353763d818e1',
  },
  glb: { sha256: 'f7ebe90ebb99c0050471dd481ad31ccb50cb47a065a4558cc565bfe909f474b1', bytes: 84536 },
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
