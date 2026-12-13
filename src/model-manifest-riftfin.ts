import type { ModelManifestEntry } from './model-manifest.ts';

// Riftfin T2, the third player car (src/car-catalog.ts): the Tripo-generated mesh, decimated, on the contract pivots.
// Two rear nozzles (src/rear-ports.ts reads their pivots); the wing nodes ship empty (no wing on this body).
export const RIFTFIN_T2_MODEL: ModelManifestEntry = {
  id: 'riftfin-t2',
  url: 'models/cars/riftfin-t2/riftfin-t2.glb',
  source: {
    master: 'assets-src/cars/riftfin-t2/riftfin-t2.blend',
    script: 'assets-src/cars/riftfin-t2/build.py',
    masterSha256: '29d563a33c289e4b43079940abc63cf6e8968d628063aabffd6067564e80148d',
    scriptSha256: '6c415fd5bda0e8346eb162066595b5d226e9a60d9277ca8b91b91920e050c58d',
  },
  glb: { sha256: '1d7df17d407ccc1e1b5c96e103bcda0a8be50cbeb6966f93349d3e5ce7fa3a9c', bytes: 159_528 },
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
