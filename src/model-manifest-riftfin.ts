import type { ModelManifestEntry } from './model-manifest.ts';

// Riftfin T2, the third player car (src/car-catalog.ts): the Tripo-generated mesh, decimated, on the contract pivots.
// Two rear nozzles (src/rear-ports.ts reads their pivots); the wing nodes ship empty (no wing on this body).
export const RIFTFIN_T2_MODEL: ModelManifestEntry = {
  id: 'riftfin-t2',
  url: 'models/cars/riftfin-t2/riftfin-t2.glb',
  source: {
    master: 'assets-src/cars/riftfin-t2/riftfin-t2.blend',
    script: 'assets-src/cars/riftfin-t2/build.py',
    masterSha256: 'c1bebc9c5006bb7725aaafe4d8608a4116f2e192673c39ed5ee4c324b61c9feb',
    scriptSha256: '7cfcaf6a436a6e876e9465263744ae8f325d222c76582195a682d38345a52eed',
  },
  glb: { sha256: '922c716b2a96e6b7417572c3247d054ec88b66c8f1325b5d9f3c9e8ee4bc1dc2', bytes: 137_224 },
  license: { id: 'owned', creator: 'Skyline Rush project' },
  provenance: {
    blender: '5.2.3',
    exporter: '5.2.41',
    gltfTransform: '4.5.1',
    commands: [
      '$BLENDER_BIN --background --factory-startup --python assets-src/cars/riftfin-t2/build.py',
      'node scripts/assets/export-glb.mjs riftfin-t2',
      'node scripts/assets/optimize-glb.mjs riftfin-t2',
      'node scripts/assets/check-glb.mjs riftfin-t2 --promote',
    ],
  },
  nodes: [
    'body', 'wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr', 'wheel_fl_spin', 'wheel_fr_spin', 'wheel_rl_spin', 'wheel_rr_spin',
    'wing', 'wing_blade', 'wing_tip_l', 'wing_tip_r', 'wing_rams',
    'thruster_01', 'thruster_02', 'thruster_03', 'thruster_04', 'nozzle_rear_01', 'nozzle_rear_02',
    'lift_fans', 'lift_fan_01', 'lift_fan_02', 'lift_fan_03', 'lift_fan_04',
  ],
  materials: ['riftfin_paint', 'riftfin_trim', 'riftfin_glass', 'riftfin_rim', 'riftfin_tyre', 'riftfin_nozzle', 'riftfin_throat', 'riftfin_fan'],
  lods: [{ quality: 'low', url: 'models/cars/riftfin-t2/riftfin-t2-low.glb' }],
  fallback: 'procedural-car',
  decoders: ['meshopt', 'ktx2'],
  budgets: { triangles: 60_000, bytes: 1_500_000, textureMaxPx: 1024 },
};
