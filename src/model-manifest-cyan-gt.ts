import type { ModelManifestEntry } from './model-manifest.ts';

// Original reference-driven Blender asset; separate wheel pivots, four exhausts and fixed GT aero.
export const CYAN_GT_MODEL: ModelManifestEntry = {
  id: 'cyan-widebody-gt',
  url: 'models/cars/cyan-widebody-gt/cyan-widebody-gt.glb',
  source: {
    master: 'assets-src/cars/cyan-widebody-gt/cyan-widebody-gt.blend',
    script: 'assets-src/cars/cyan-widebody-gt/build.py',
    masterSha256: '60e26b04bb9e78f74f215996dc4d7a824b8030f3c6f7eccfeb8cc29a8fa053ad',
    scriptSha256: '801271a546af5b6b79b7062b59efc6ce49023b949a6b519da161a8fc299a530c',
  },
  glb: { sha256: '6bfb4a66b1275c9cad4bf10ca20bdfff80c773b1cd0401d2d6bbd2b2b887f31a', bytes: 243428 },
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
