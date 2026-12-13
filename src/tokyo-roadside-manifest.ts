import type { ModelManifestEntry } from './model-manifest.ts';

/** Tokyo's roadside low-rise blocks (assets-src/tokyo-roadside): the 0–3,120 m street blocks on Medium and above. */
export const TOKYO_ROADSIDE_ID = 'tokyo-roadside';
/** One node per silhouette and floor count `facadeFloors` can give (tokyo-roadside-facade.ts), built at this size. */
export const TOKYO_ROADSIDE_VARIANTS = ['shop2', 'apt3', 'apt4', 'office2', 'office3'] as const;
export const TOKYO_ROADSIDE_NOMINAL = { length: 18, depth: 12 } as const;
export const roadsideNode = (facade: number, floors: number, medium: boolean) =>
  `roadside_${['shop', 'apt', 'office'][facade]}${floors}${medium ? '_medium' : ''}`;
const NODES = TOKYO_ROADSIDE_VARIANTS.flatMap(variant => [`roadside_${variant}`, `roadside_${variant}_medium`]);

export const TOKYO_ROADSIDE_MODEL: ModelManifestEntry = {
  id: TOKYO_ROADSIDE_ID,
  url: 'models/tokyo-roadside/tokyo-roadside.glb',
  source: {
    master: 'assets-src/tokyo-roadside/tokyo-roadside.blend',
    script: 'assets-src/tokyo-roadside/build.py',
    masterSha256: '184317df3bf634b5d21d1366bd1f7f3fa08f16e8c362aaba110ba34705527180',
    scriptSha256: '6a5dfd8630bc63d49348d069099ad142ef9ea37470f7e5beee3711deccdef199',
  },
  glb: { sha256: '4d93d854f8be8abd9daa433fc6c66321dd6883488637425f40fbabb93b6787b1', bytes: 74_988 },
  license: { id: 'owned', creator: 'Skyline Rush project' },
  provenance: {
    blender: '5.2.3',
    exporter: '5.2.41',
    gltfTransform: '4.5.1',
    commands: [
      '$BLENDER_BIN --background --factory-startup --python assets-src/tokyo-roadside/build.py',
      'node scripts/assets/export-glb.mjs tokyo-roadside',
      'node scripts/assets/optimize-glb.mjs tokyo-roadside',
      'node scripts/assets/check-glb.mjs tokyo-roadside --promote',
    ],
  },
  nodes: NODES,
  materials: ['Street structure', 'Shop glow'],
  lods: [],
  fallback: 'procedural-scenery',
  decoders: ['meshopt'],
  budgets: { triangles: 6_000, bytes: 80_000, textureMaxPx: 0 },
};
