import type { ModelManifestEntry } from './model-manifest.ts';

export const TOKYO_YATAI_ID = 'tokyo-yatai';
/** Shared small species other Tokyo agents attach to their buildings: hang or stand them by node name. */
export const TOKYO_SPECIES = ['paper_lantern', 'paper_lantern_round', 'noren_curtain', 'noren_curtain_short', 'vending_machine',
  'vending_machine_wide', 'ac_unit', 'potted_plant', 'potted_plant_tall', 'menu_board', 'shop_sign', 'shop_sign_wide'] as const;
/** The stalls and the simplified far node each is swapped for beyond `TOKYO_YATAI_FAR_FROM`. */
export const TOKYO_STALLS = ['yatai_ramen', 'yatai_oden'] as const;
export const TOKYO_STALL_FAR: Record<(typeof TOKYO_STALLS)[number], string> = {
  yatai_ramen: 'yatai_ramen_far', yatai_oden: 'yatai_oden_far',
};

export const TOKYO_YATAI_MODEL: ModelManifestEntry = {
  id: TOKYO_YATAI_ID,
  url: 'models/tokyo-yatai/tokyo-yatai.glb',
  source: {
    master: 'assets-src/tokyo-yatai/tokyo-yatai.blend',
    script: 'assets-src/tokyo-yatai/build.py',
    masterSha256: 'e6d00a25676e3a819587a92925669568c92c383f1a75d5cf6829a213aa6a555d',
    scriptSha256: 'faa26d5f3e06093fbc39d61283557e206c93bc6d9f9c079955473f6b43996254',
  },
  glb: { sha256: '57facb4fe0aee7c3bde7699c958cafdde9a3d77b64ee91f8f9acd58f10c318d0', bytes: 82_192 },
  license: { id: 'owned', creator: 'Skyline Rush project' },
  provenance: {
    blender: '5.2.3',
    exporter: '5.2.41',
    gltfTransform: '4.5.1',
    commands: [
      '$BLENDER_BIN --background --factory-startup --python assets-src/tokyo-yatai/build.py',
      'node scripts/assets/export-glb.mjs tokyo-yatai',
      'node scripts/assets/optimize-glb.mjs tokyo-yatai',
      'node scripts/assets/check-glb.mjs tokyo-yatai --promote',
    ],
  },
  nodes: [...TOKYO_SPECIES, ...TOKYO_STALLS, ...Object.values(TOKYO_STALL_FAR)],
  materials: ['Street structure', 'Amber fixtures', 'Cyan signage', 'Vermilion light'],
  lods: [],
  fallback: 'procedural-scenery',
  decoders: ['meshopt'],
  budgets: { triangles: 4_500, bytes: 90_000, textureMaxPx: 0 },
};
