import type { ModelManifestEntry } from './model-manifest.ts';

/** Rig contract nodes shared with the player cars (src/garage-model-rig.ts), so the bus can become one later. */
const RIG_NODES = [
  'body', 'wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr', 'wheel_fl_spin', 'wheel_fr_spin', 'wheel_rl_spin', 'wheel_rr_spin',
  'wing', 'wing_blade', 'wing_tip_l', 'wing_tip_r', 'wing_rams',
  'thruster_01', 'thruster_02', 'thruster_03', 'thruster_04', 'nozzle_rear_01', 'nozzle_rear_02', 'nozzle_rear_03', 'nozzle_rear_04',
  'lift_fans', 'lift_fan_01', 'lift_fan_02', 'lift_fan_03', 'lift_fan_04',
];

// Tokyo Afterdark traffic bus (TOK-BUS-01): material colours only, no textures.
export const TOKYO_BUS_MODEL: ModelManifestEntry = {
  id: 'tokyo-bus',
  url: 'models/tokyo-bus/tokyo-bus.glb',
  source: {
    master: 'assets-src/tokyo-bus/tokyo-bus.blend',
    script: 'assets-src/tokyo-bus/build.py',
    masterSha256: 'cc51b9b20ac9a5fa310c6da25f6ecab8cb8d306056a9af60f50276f8fa77925f',
    scriptSha256: '850602281b7a8e75c7027f4ca9d72ab5141cc5646ca9e5b229705e046376e4b7',
  },
  glb: { sha256: '9c6a8d689ded07dea46007cc6f2848db75c62878333f586d96f0f837c653fe34', bytes: 118_452 },
  license: { id: 'owned', creator: 'Skyline Rush project' },
  provenance: {
    blender: '5.2.3',
    exporter: '5.2.41',
    gltfTransform: '4.5.1',
    commands: [
      '$BLENDER_BIN --background --factory-startup --python assets-src/tokyo-bus/build.py',
      'node scripts/assets/export-glb.mjs tokyo-bus',
      'node scripts/assets/optimize-glb.mjs tokyo-bus',
      'node scripts/assets/check-glb.mjs tokyo-bus --promote',
      'node scripts/assets/export-glb.mjs tokyo-bus --lod low',
      'node scripts/assets/optimize-glb.mjs tokyo-bus --lod low',
      'node scripts/assets/check-glb.mjs tokyo-bus --lod low --promote',
    ],
  },
  nodes: [...RIG_NODES, 'livery', 'glass', 'mirror_lenses', 'cabin_seats', 'cabin_wheel_tubs', 'cabin_rails', 'driver_station', 'cabin_windows', 'trim', 'roof_unit', 'headlamp', 'tail_light', 'turn_signals', 'turn_signal_l', 'turn_signal_r', 'destination_front', 'destination_rear'],
  materials: ['bus_paint', 'bus_livery', 'bus_glass', 'bus_mirror', 'bus_cabin', 'bus_trim', 'bus_tire', 'bus_rim', 'bus_light', 'bus_lamp', 'bus_led', 'bus_nozzle', 'bus_fan'],
  lods: [{ quality: 'low', url: 'models/tokyo-bus/tokyo-bus-low.glb' }],
  fallback: 'procedural-car',
  decoders: ['meshopt'],
  budgets: { triangles: 6_000, bytes: 120_000, textureMaxPx: 0 },
};
