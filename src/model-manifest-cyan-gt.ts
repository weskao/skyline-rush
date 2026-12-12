import type { ModelManifestEntry } from './model-manifest.ts';

// Original reference-driven Blender asset; separate wheel pivots, four exhausts and fixed GT aero.
export const CYAN_GT_MODEL: ModelManifestEntry = {
  id: 'cyan-widebody-gt',
  url: 'models/cars/cyan-widebody-gt/cyan-widebody-gt.glb',
  source: {
    master: 'assets-src/cars/cyan-widebody-gt/cyan-widebody-gt.blend',
    script: 'assets-src/cars/cyan-widebody-gt/build.py',
    masterSha256: '6c035d1ffaaf0b9eda95ce0758b8f6d7d43d2be625a7cbd4d20aaca3dd486792',
    scriptSha256: '3bb1de62d1ce90232ad797724cacdf8f619ebc85ed8816497eadd0d18ed071cf',
  },
  glb: { sha256: 'fbc92fb51181ad937295965ba4e708186d68ed8d0da106b053a985a217924a2e', bytes: 240824 },
  license: { id: 'owned', creator: 'Skyline Rush project' },
  provenance: {
    blender: '4.3.2', exporter: '4.3.47', gltfTransform: '4.5.1',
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
