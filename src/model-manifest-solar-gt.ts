import type { ModelManifestEntry } from './model-manifest.ts';

// The packed source stays untouched. The builder reprojects its livery and cuts the four wheel wells.
export const SOLAR_GT_MODEL: ModelManifestEntry = {
  id: 'solar-vortex-gt',
  url: 'models/cars/solar-vortex-gt/solar-vortex-gt.glb',
  source: {
    master: 'assets-src/cars/solar-vortex-gt/solar-vortex-gt.blend',
    script: 'assets-src/cars/solar-vortex-gt/build.py',
    masterSha256: 'fc7411b833413a77264238d2a5811f34cf9d84ccecfc646ae488f4d51afbbd73',
    scriptSha256: 'b9f6626a2484097e1184087d2d74c7b5112a38e6dab183047af39dd76c66844b',
  },
  glb: { sha256: '3a6bd9039cf1c6808cc6b9d3330ceb85b313831c397c7231c002a3aad9867944', bytes: 673764 },
  license: { id: 'project-supplied', creator: 'Skyline Rush project' },
  provenance: {
    blender: '5.3.1', exporter: '5.3.43', gltfTransform: '4.5.1',
    commands: [
      'blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P assets-src/cars/solar-vortex-gt/build.py',
      'node scripts/assets/export-glb.mjs solar-vortex-gt',
      'node scripts/assets/optimize-glb.mjs solar-vortex-gt',
      'node scripts/assets/check-glb.mjs solar-vortex-gt --promote',
      'node scripts/assets/optimize-glb.mjs solar-vortex-gt --lod low',
      'node scripts/assets/check-glb.mjs solar-vortex-gt --lod low --promote',
      'node scripts/assets/generate-garage-car-proxies.mjs',
    ],
  },
  nodes: [
    'body', 'wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr', 'wheel_fl_spin', 'wheel_fr_spin', 'wheel_rl_spin', 'wheel_rr_spin',
    'wing', 'wing_blade', 'wing_tip_l', 'wing_tip_r', 'wing_rams', 'brake_strip',
    'thruster_01', 'thruster_02', 'thruster_03', 'thruster_04', 'nozzle_rear_01', 'nozzle_rear_02', 'nozzle_rear_03', 'nozzle_rear_04',
    'lift_fans', 'lift_fan_01', 'lift_fan_02', 'lift_fan_03', 'lift_fan_04',
  ],
  materials: ['solar_paint', 'solar_light', 'solar_shutline', 'solar_interior', 'solar_fan', 'solar_nozzle', 'solar_trim',
    'solar_caliper', 'solar_disc', 'solar_rim', 'solar_tire'],
  lods: [{ quality: 'low', url: 'models/cars/solar-vortex-gt/solar-vortex-gt-low.glb' }],
  fallback: 'procedural-car',
  decoders: ['meshopt', 'ktx2'],
  budgets: { triangles: 60_000, bytes: 1_500_000, textureMaxPx: 1024 },
};
