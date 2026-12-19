declare const __SOLAR_VORTEX_GT_ENABLED__: boolean;
const solarEnabled = typeof __SOLAR_VORTEX_GT_ENABLED__ !== 'undefined' && __SOLAR_VORTEX_GT_ENABLED__;
/** Build-time release visibility also covers the car's branded factory paint; stored identity stays valid. */
export const isCarContentAvailable = (id: unknown): boolean =>
  solarEnabled || (id !== 'solar-vortex-gt' && id !== 'eclipse-yellow');
