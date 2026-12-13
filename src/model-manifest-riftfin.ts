import type { ModelManifestEntry } from './model-manifest.ts';

// Riftfin T2, the third player car (src/car-catalog.ts): the Tripo-generated mesh, decimated, on the contract pivots.
// Two rear nozzles (src/rear-ports.ts reads their pivots); the wing nodes ship empty (no wing on this body).
export const RIFTFIN_T2_MODEL: ModelManifestEntry = {
  id: 'riftfin-t2',
  url: 'models/cars/riftfin-t2/riftfin-t2.glb',
  source: {
    master: 'assets-src/cars/riftfin-t2/riftfin-t2.blend',
    script: 'assets-src/cars/riftfin-t2/build.py',
    masterSha256: '3494787c8b72bda63f16cb3b44bc7c5feab531352621a9c7352a8a9c97b4c879',
    scriptSha256: '65d6a453b5638399320dd4c1cd1a374636c41ff08b240ff45a1a4db08273b07b',
  },
  glb: { sha256: '40083ef3fe425dbeb01df6446ed301a9262752c87cc9eb4de873dd60ea7e66bd', bytes: 159_528 },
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
      'node scripts/assets/optimize-glb.mjs riftfin-t2 --lod low',
      'node scripts/assets/check-glb.mjs riftfin-t2 --lod low --promote',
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
