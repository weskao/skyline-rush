import type { ModelManifestEntry } from './model-manifest.ts';

export const TOKYO_MODEL_ID = 'tokyo-afterdark';
export const TOKYO_PIECES = ['crossing_podium', 'crossing_signal', 'sidewalk_guard', 'retail_corner', 'office_mid', 'office_tall', 'tower', 'tower_far',
  'rail_span', 'rail_span_detail', 'rail_span_lights', 'rail_span_portal', 'commuter_car', 'work_crane', 'work_barrier', 'service_hall',
  'house_gable', 'house_hip', 'noren_shop', 'street_tree',
  'station_stair_canopy', 'station_kiosk', 'station_wayfinding_pylon', 'station_bicycle_rack', 'station_bicycle_shed',
  'street_planter', 'work_site_fence', 'work_site_props', 'road_arrow'] as const;
export const TOKYO_MEDIUM_PIECES: Partial<Record<(typeof TOKYO_PIECES)[number], string>> = {
  crossing_podium: 'crossing_podium_medium', retail_corner: 'retail_corner_medium',
  office_mid: 'office_mid_medium', office_tall: 'office_tall_medium', work_barrier: 'work_barrier_medium',
  commuter_car: 'commuter_car_medium', house_gable: 'house_gable_medium',
  house_hip: 'house_hip_medium', noren_shop: 'noren_shop_medium',
};
export const TOKYO_ROADSIDE_PIECES = ['street_vending', 'street_viaduct', 'street_rail_bed', 'street_lamp'] as const;

export const TOKYO_MODEL: ModelManifestEntry = {
  id: TOKYO_MODEL_ID,
  url: 'models/tokyo-afterdark/tokyo-afterdark.glb',
  source: {
    master: 'assets-src/tokyo-afterdark/tokyo-afterdark.blend',
    script: 'assets-src/tokyo-afterdark/build.py',
    masterSha256: '0f0c06b7f5ffe35c5999aae3c6186b5a6d955bab07d3d83d9d20b28bbb5931a3',
    scriptSha256: '66fb355f2ebeaf69603c1893033ad11ac6222003c335479a424ff56b694c68ea',
  },
  glb: { sha256: 'eb2e50a49d1b8adf4f217083560188a146e4e039caa1458023802bf4c8e9058e', bytes: 338_896 },
  license: { id: 'owned', creator: 'Skyline Rush project' },
  provenance: {
    blender: '5.2.3',
    exporter: '5.2.41',
    gltfTransform: '4.5.1',
    commands: [
      '$BLENDER_BIN --background --factory-startup --python assets-src/tokyo-afterdark/build.py',
      'node scripts/assets/export-glb.mjs tokyo-afterdark',
      'node scripts/assets/optimize-glb.mjs tokyo-afterdark',
      'node scripts/assets/check-glb.mjs tokyo-afterdark --promote',
    ],
  },
  nodes: [...TOKYO_PIECES, ...Object.values(TOKYO_MEDIUM_PIECES), ...TOKYO_ROADSIDE_PIECES],
  materials: ['Street structure', 'Amber fixtures', 'Cyan signage', 'Vermilion light', 'Jade wayfinding', 'Tower wash'],
  lods: [],
  fallback: 'procedural-scenery',
  decoders: ['meshopt'],
  budgets: { triangles: 23_000, bytes: 345_000, textureMaxPx: 0 },
};

// Tokyo black taxi (TOK-TAXI-01): road traffic now, a player car later, so it carries the playable-car rig
// (crimson-gt's nodes and contract pivots). No textures; Low LOD is the traffic copy.
export const TOKYO_TAXI_MODEL: ModelManifestEntry = {
  id: 'tokyo-taxi',
  url: 'models/tokyo-taxi/tokyo-taxi.glb',
  source: {
    master: 'assets-src/tokyo-taxi/tokyo-taxi.blend',
    script: 'assets-src/tokyo-taxi/build.py',
    masterSha256: 'a6b7e27f12dccef55c72732b4f62721aea1abfbcde9adc53c9301cbbbdce7563',
    scriptSha256: 'ef0082d241588206c0ad45b0152f8392ba092e7e007cdda6aa3256724198f7c0',
  },
  glb: { sha256: '208d1c9c1684dba33c8007a1e7071c554f859a7757f622d175d464cba9af583a', bytes: 158_348 },
  license: { id: 'owned', creator: 'Skyline Rush project' },
  provenance: {
    blender: '5.2.3',
    exporter: '5.2.41',
    gltfTransform: '4.5.1',
    commands: [
      '$BLENDER_BIN --background --factory-startup --python assets-src/tokyo-taxi/build.py',
      'node scripts/assets/export-glb.mjs tokyo-taxi',
      'node scripts/assets/optimize-glb.mjs tokyo-taxi',
      'node scripts/assets/optimize-glb.mjs tokyo-taxi --lod low',
      'node scripts/assets/check-glb.mjs tokyo-taxi --promote',
      'node scripts/assets/check-glb.mjs tokyo-taxi --lod low --promote',
    ],
  },
  nodes: [
    'body', 'wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr', 'wheel_fl_spin', 'wheel_fr_spin', 'wheel_rl_spin', 'wheel_rr_spin',
    'wing', 'wing_blade', 'wing_tip_l', 'wing_tip_r', 'wing_rams',
    'thruster_01', 'thruster_02', 'thruster_03', 'thruster_04', 'nozzle_rear_01', 'nozzle_rear_02', 'nozzle_rear_03', 'nozzle_rear_04',
    'lift_fans', 'lift_fan_01', 'lift_fan_02', 'lift_fan_03', 'lift_fan_04',
  ],
  materials: ['taxi_paint', 'taxi_glass', 'taxi_chrome', 'taxi_trim', 'taxi_tire', 'taxi_rim', 'taxi_light', 'taxi_lamp', 'taxi_amber', 'taxi_sign'],
  lods: [{ quality: 'low', url: 'models/tokyo-taxi/tokyo-taxi-low.glb' }],
  fallback: 'procedural-car',
  decoders: ['meshopt'],
  budgets: { triangles: 16_000, bytes: 400_000, textureMaxPx: 0 },
};
