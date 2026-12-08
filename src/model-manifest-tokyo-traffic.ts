import type { ModelManifestEntry } from './model-manifest.ts';

/** Rig contract nodes shared with the player cars (src/garage-model-rig.ts), so the bus can become one later. */
const RIG_NODES = [
  'body', 'wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr', 'wheel_fl_spin', 'wheel_fr_spin', 'wheel_rl_spin', 'wheel_rr_spin',
  'wing', 'wing_blade', 'wing_tip_l', 'wing_tip_r', 'wing_rams',
  'thruster_01', 'thruster_02', 'thruster_03', 'thruster_04', 'nozzle_rear_01', 'nozzle_rear_02', 'nozzle_rear_03', 'nozzle_rear_04',
  'lift_fans', 'lift_fan_01', 'lift_fan_02', 'lift_fan_03', 'lift_fan_04',
];

// Tokyo Afterdark traffic bus (TOK-BUS-01). LOD0 is the translucent cabin and full dot matrix.
const BUS_SHELL_NODES = [...RIG_NODES, 'livery', 'trim', 'roof_unit', 'bumpers', 'step_edges', 'mirror_l', 'mirror_r',
  'mirror_lenses', 'headlamp_l', 'headlamp_r',
  'tail_light_l', 'tail_light_r', 'turn_signals', 'turn_signal_l', 'turn_signal_r', 'stop_lamp_high',
  'destination_front_frame', 'destination_rear_frame', 'destination_side_frame'];
const BUS_SHELL_MATERIALS = ['bus_paint', 'bus_livery', 'bus_mirror', 'bus_trim', 'bus_tire', 'bus_rim',
  'bus_light', 'bus_lamp', 'bus_led', 'bus_nozzle', 'bus_fan', 'bus_pole'];

export const TOKYO_BUS_MODEL: ModelManifestEntry = {
  id: 'tokyo-bus',
  url: 'models/tokyo-bus/tokyo-bus.glb',
  source: {
    master: 'assets-src/tokyo-bus/tokyo-bus.blend',
    script: 'assets-src/tokyo-bus/build.py',
    masterSha256: 'bd415c25a4513591e4661b4fe56bd887a49129be7dfc84e00173b7221469734a',
    scriptSha256: 'fc3627b5443e92d57050a3334555ffc6cb2cd5ac88623e0e6443ad103c499482',
  },
  glb: { sha256: 'a654125ebc88dd76c370f799c9b0019d933d0234e746a6ee33bfb787f9b7b6ff', bytes: 309_884 },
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
  nodes: [...BUS_SHELL_NODES, 'glass', 'cabin_seats', 'cabin_wheel_tubs', 'cabin_floor', 'cabin_ceiling',
    'cabin_walls', 'cabin_poles', 'cabin_straps', 'cabin_lights', 'driver_station', 'driver_platform', 'fare_box',
    'ic_reader', 'driver_partition', 'rear_platform', 'wheelchair_area', 'stop_buttons',
    'destination_front', 'destination_rear', 'destination_side', 'roof_slats', 'body_seams'],
  materials: [...BUS_SHELL_MATERIALS, 'bus_glass', 'bus_lens', 'bus_cabin', 'bus_seat', 'bus_floor', 'bus_display'],
  lods: [{
    quality: 'low',
    url: 'models/tokyo-bus/tokyo-bus-low.glb',
    nodes: [...BUS_SHELL_NODES, 'glass_far', 'destination_front_far', 'destination_rear_far', 'destination_side_far'],
    materials: [...BUS_SHELL_MATERIALS, 'bus_glass_dark', 'bus_display_low'],
    glb: { sha256: '762be22e7d524e0601eca95c0682b5674785f1c2319aa1941fc9749ff0175efb', bytes: 94_912 },
    budgets: { triangles: 6_000, bytes: 120_000, textureMaxPx: 256 },
  }],
  fallback: 'procedural-car',
  decoders: ['meshopt', 'ktx2'],
  // Tight headroom above the packed LOD0 export, which carries the cabin, detail meshes and two KTX2 maps.
  budgets: { triangles: 19_700, bytes: 325_000, textureMaxPx: 512 },
};
