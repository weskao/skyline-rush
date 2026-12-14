import type { ModelManifestEntry } from './model-manifest.ts';

// Riftfin T2, the third player car (src/car-catalog.ts): the Tripo-generated mesh, decimated, on the contract pivots.
// Two rear nozzles (src/rear-ports.ts reads their pivots); the wing nodes ship empty (no wing on this body).
export const RIFTFIN_T2_MODEL: ModelManifestEntry = {
  id: 'riftfin-t2',
  url: 'models/cars/riftfin-t2/riftfin-t2.glb',
  source: {
    master: 'assets-src/cars/riftfin-t2/riftfin-t2.blend',
    script: 'assets-src/cars/riftfin-t2/build.py',
    masterSha256: 'eda4d2282b300c277c679cb720183a5ccc71cf2c081af12bd8ecba40dd95aefe',
    scriptSha256: '8590e97eb63177ede529005cd649520af941ee8645a5a9ad8bdb7db798149130',
  },
  glb: { sha256: 'd177cac97545771adc6f81dcd506975b1d5d93b25e2b52f1fd274ba25d3dc7cc', bytes: 187_844 },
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
  materials: ['riftfin_paint', 'riftfin_trim', 'riftfin_glass', 'riftfin_rim', 'riftfin_tyre', 'riftfin_nozzle', 'riftfin_throat', 'riftfin_fan', 'riftfin_shutline'],
  lods: [{ quality: 'low', url: 'models/cars/riftfin-t2/riftfin-t2-low.glb' }],
  fallback: 'procedural-car',
  decoders: ['meshopt', 'ktx2'],
  budgets: { triangles: 60_000, bytes: 1_500_000, textureMaxPx: 1024 },
};
