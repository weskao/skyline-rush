import type { ModelManifestEntry } from './model-manifest.ts';

// Original reference-driven Blender asset; separate wheel pivots, four exhausts and fixed GT aero.
export const CYAN_GT_MODEL: ModelManifestEntry = {
  id: 'cyan-widebody-gt',
  url: 'models/cars/cyan-widebody-gt/cyan-widebody-gt.glb',
  source: {
    master: 'assets-src/cars/cyan-widebody-gt/cyan-widebody-gt.blend',
    script: 'assets-src/cars/cyan-widebody-gt/build.py',
    masterSha256: '18f4670b01ba8378af20a2c1716884e31c37265b49c2b7ae360b63f7347a2bde',
    scriptSha256: '2c2674d2bd0377094dc203fd0c685ef96742c539b1e17a8b6207165bed4a4c17',
  },
  glb: { sha256: '3f595ddc4394ae58ad7d362fe49aa4d6b1cc24de7990aff4dba1b76b3cece2a7', bytes: 287684 },
  license: { id: 'owned', creator: 'Skyline Rush project' },
  provenance: {
    blender: '5.2.3', exporter: '5.2.41', gltfTransform: '4.5.1',
    commands: [
      '$BLENDER_BIN --background --factory-startup --python assets-src/cars/cyan-widebody-gt/build.py -- /tmp/cyan-gt',
      'pnpm exec gltf-transform optimize /tmp/cyan-gt/cyan-widebody-gt.glb public/models/cars/cyan-widebody-gt/cyan-widebody-gt.glb --compress meshopt --texture-compress false --flatten false --join false --palette false --simplify false --instance false --prune false',
      'pnpm exec gltf-transform optimize /tmp/cyan-gt/cyan-widebody-gt-low.glb public/models/cars/cyan-widebody-gt/cyan-widebody-gt-low.glb --compress meshopt --texture-compress false --flatten false --join false --palette false --simplify false --instance false --prune false',
    ],
  },
  nodes: ["body", "wheel_fl", "wheel_fr", "wheel_rl", "wheel_rr", "wheel_fl_spin", "wheel_fr_spin", "wheel_rl_spin", "wheel_rr_spin", "wing", "wing_blade", "wing_tip_l", "wing_tip_r", "wing_rams", "thruster_01", "thruster_02", "thruster_03", "thruster_04", "nozzle_rear_01", "nozzle_rear_02", "nozzle_rear_03", "nozzle_rear_04", "lift_fans", "lift_fan_01", "lift_fan_02", "lift_fan_03", "lift_fan_04", "tail_ring_01", "tail_ring_02", "tail_ring_03", "tail_ring_04"],
  materials: ["cyan_gt_paint", "cyan_gt_glass", "cyan_gt_carbon", "cyan_gt_accent", "cyan_gt_throat", "cyan_gt_lamp", "cyan_gt_lens", "cyan_gt_light", "cyan_gt_nozzle", "cyan_gt_caliper", "cyan_gt_tire", "cyan_gt_rim"],
  lods: [{ quality: 'low', url: 'models/cars/cyan-widebody-gt/cyan-widebody-gt-low.glb' }],
  fallback: 'procedural-car',
  decoders: ['meshopt'],
  budgets: { triangles: 60_000, bytes: 1_500_000, textureMaxPx: 0 },
};
