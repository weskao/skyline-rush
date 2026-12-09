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
    masterSha256: '32eb7c80705f08e5b21771575e4c17ee970732a958ab85372ec435b06215da07',
    scriptSha256: '0709a270c7377fd8034aa7a645cebe1784dae81f5bc65b8f51b4a2441db90ac8',
  },
  glb: { sha256: '8b9ec24a120b9924499fe6d4274058d31dd7e0646befa48ef09fe77c937870f0', bytes: 77_164 },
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
  materials: ['Street structure', 'Amber fixtures', 'Cyan signage', 'Display glazing', 'Lantern paper'],
  lods: [],
  fallback: 'procedural-scenery',
  decoders: ['meshopt'],
  budgets: { triangles: 4_500, bytes: 90_000, textureMaxPx: 0 },
};
