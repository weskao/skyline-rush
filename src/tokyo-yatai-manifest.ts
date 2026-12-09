import type { ModelManifestEntry } from './model-manifest.ts';

export const TOKYO_YATAI_ID = 'tokyo-yatai';
/** Shared small species other Tokyo agents attach to their buildings: hang or stand them by node name. */
export const TOKYO_SPECIES = ['paper_lantern', 'paper_lantern_round', 'paper_lantern_izakaya',
  'noren_curtain', 'noren_curtain_short', 'noren_curtain_izakaya', 'vending_machine', 'vending_machine_wide', 'ac_unit',
  'potted_plant', 'potted_plant_tall', 'menu_board', 'shop_sign', 'shop_sign_wide'] as const;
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
    masterSha256: '2fdeaf2c2294e278a0287747902d4ec89305724b2ce986bc86f1c8321630ab0c',
    scriptSha256: 'bf8c284be1e324041a66511ceed43a21f052d4d073ea90937d46c6dcc17dc092',
  },
  glb: { sha256: '3b2661b2f3401873a3e5acf880504e201d6dcd65db5a159b885bbcf51e1044f1', bytes: 79_508 },
  license: { id: 'owned', creator: 'Skyline Rush project' },
  provenance: {
    blender: '5.2.3',
    exporter: '5.2.41',
    gltfTransform: '4.5.1',
    commands: [
      '$BLENDER_BIN --background --factory-startup --python-exit-code 1 --python assets-src/tokyo-yatai/build.py',
      'node scripts/assets/export-glb.mjs tokyo-yatai',
      'node scripts/assets/optimize-glb.mjs tokyo-yatai',
      'node scripts/assets/check-glb.mjs tokyo-yatai --promote',
    ],
  },
  nodes: [...TOKYO_SPECIES, ...TOKYO_STALLS, ...Object.values(TOKYO_STALL_FAR)],
  materials: ['Street structure', 'Amber fixtures', 'Cyan signage', 'Display glazing', 'Lantern paper', 'Brushed stainless steel'],
  lods: [],
  fallback: 'procedural-scenery',
  decoders: ['meshopt'],
  budgets: { triangles: 4_500, bytes: 90_000, textureMaxPx: 0 },
};
