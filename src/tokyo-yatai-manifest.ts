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
    masterSha256: '521618367aae7fe1358b2a9cddf38d8e80493cdfd5c00b6d535def945ea5fa14',
    scriptSha256: '26293c8e8d0e61b2c8a98ebcee93f3003f614a383893236c2aa4e9b46ebb59cf',
  },
  glb: { sha256: '2840a5f79d1f73841b58b508de7bfb860c3b067bbf163918a1e4008aad54148c', bytes: 89_044 },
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
