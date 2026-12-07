/** Height bands (metres above a piece's origin) in which Tokyo kit footprints are measured. */
export const TOKYO_BANDS = [[.6, 2.6], [2.6, 6], [6, 14], [14, 400]] as const;

/** Plan footprint [minX, minZ, maxX, maxZ] per band for each streamed kit piece (High and Medium unioned). */
export type TokyoFootprint = readonly (readonly [number, number, number, number] | null)[];
// Measured from the shipped GLB by scripts/assets/tokyo-footprints.mjs; tests/tokyo-clearance.test.js keeps it in step.
export const TOKYO_FOOTPRINTS: Record<string, TokyoFootprint> = {
  crossing_podium: [[-12.81, -8.18, 12.81, 8.18], [-15.2, -9.16, 15.2, 9.16], [-12.87, -8.58, 12.87, 8.58], [-13, -8.14, 13, 8.14]],
  crossing_signal: [[-0.2, -0.17, 0.2, 0.17], [-0.2, -0.18, 2.81, 0.18], [-0.2, -0.18, 2.81, 0.18], null],
  sidewalk_guard: [[-0.11, -2.76, 0.05, 2.76], null, null, null],
  retail_corner: [[-11.61, -8.53, 11.61, 8.53], [-15.2, -9.5, 15.2, 9.5], [-11.67, -8.93, 11.67, 8.93], [-11.81, -8.88, 11.81, 8.88]],
  office_mid: [[-14, -12.58, 14, 12.58], [-14, -13.39, 14, 13.4], [-13.59, -12.12, 13.59, 12.12], [-13.59, -12.12, 13.59, 12.12]],
  office_tall: [[-17.01, -13.08, 17.01, 13.08], [-17.01, -13.9, 17.01, 13.9], [-16.04, -12.12, 16.04, 12.12], [-16.04, -12.62, 16.04, 12.12]],
  rail_span: [[-17.66, -2.65, 17.66, 2.65], [-17, -2.05, 17, 2.05], [-17.68, -14.01, 17.68, 14.01], null],
  rail_span_detail: [[-13.51, -1.47, 13.51, -1.33], [-13.51, -1.47, 13.51, -1.33], [-17.63, -14, 17.63, 14], [-17.35, -0.1, 17.35, 0.1]],
  rail_span_lights: [null, null, [-6.6, -7.35, 6.6, 7.35], null],
  rail_span_portal: [null, null, [-17.71, 14.01, 17.71, 14.72], null],
  work_crane: [[-4.01, -4.01, 4.01, 4.01], [-1.78, -1.78, 1.78, 1.78], [-1.78, -1.78, 1.78, 1.78], [-14, -1.78, 36.06, 2.34]],
  work_barrier: [[-0.36, -5.85, 0.36, 5.85], null, null, null],
  service_hall: [[-10.5, -14, 10.5, 14], [-10.07, -14.31, 10.07, 14.31], [-10.61, -14.1, 10.61, 14.1], null],
  house_gable: [[-4.28, -3, 4.21, 5.02], [-4.67, -3.42, 4.67, 3.93], [-4.68, -3.42, 4.68, 3.43], null],
  house_hip: [[-4.28, -3.01, 4.21, 5.03], [-4.68, -3.42, 4.68, 4.59], [-4.68, -3.42, 4.68, 4.64], null],
  noren_shop: [[-4.61, -3.01, 4.61, 4.05], [-5.08, -3.43, 5.08, 3.93], [-5.08, -3.43, 5.08, 3.43], null],
  street_tree: [[-0.23, -0.24, 1.18, 0.2], [-1.99, -1.49, 2.02, 1.35], null, null],
  station_stair_canopy: [[-2.05, -2.13, 2.05, 2.09], [-2.26, -2.61, 2.26, 2.63], null, null],
  station_kiosk: [[-1.9, -1.14, 1.9, 1.72], [-2.08, -1.14, 2.08, 1.76], null, null],
  station_wayfinding_pylon: [[-0.39, -0.23, 0.39, 0.23], [-0.39, -0.18, 0.39, 0.18], null, null],
  station_bicycle_rack: [[-1.32, -0.93, 1.32, 0.87], null, null, null],
  station_bicycle_shed: [[-1.55, -1.1, 1.55, -1], [-2, -1.25, 2, 1.1], null, null],
  street_planter: [[-1.66, -0.42, 1.68, 0.42], null, null, null],
  work_site_fence: [[-0.1, -6.91, 0.2, 6.91], null, null, null],
  work_site_props: [[-2.28, -4.78, 2.46, 4.27], [-1.31, -4.77, 1.26, 4.27], [-0.88, 3.49, -0.51, 4.9], null],
  road_arrow: [null, null, null, null],
  street_vending: [[-0.69, -0.47, 0.69, 0.53], null, null, null],
  street_lamp: [[-0.16, -0.16, 0.16, 0.16], [-0.13, -0.13, 0.13, 0.14], [-0.13, -0.19, 2.06, 0.19], null],
};
