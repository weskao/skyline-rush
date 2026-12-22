import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { RIM_MODEL_DIR, WHEEL_RIMS } from '../src/wheel-rim-catalog.ts';
import { PAINTS } from '../src/appearance.ts';

// Each marker is a string its development-only module needs at runtime, so minification cannot strip it.
const RELEASE_LEAK_MARKERS = {
  SKYLINE_RUSH_DEV_UNLOCK_ALL_ONLY: 'development unlock code',
  'data-garage-playtest-equip': 'development Store equip action',
  'skyline-rush-crash-log': 'diagnostic crash log / live panel (VITE_DIAG build)',
  '__diag/log': 'diagnostic log relay client (VITE_DIAG build)',
  'diag-relay-token': 'diagnostic log relay token (VITE_DIAG dev server)',
};
const files = [];
function scan(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) scan(path);
    else if (/\.(?:js|html|css|map)$/.test(entry.name)) files.push(path);
  }
}
const dist = process.argv[2] ?? 'dist';
scan(dist);
// CI's default build remains fail-closed. An approved Pages release explicitly pins trial.
const mode = process.env.GARAGE_VFX_RELEASE_MODE || 'coming-soon';
if (!['coming-soon', 'trial', 'released'].includes(mode)) {
  console.error('Invalid GARAGE_VFX_RELEASE_MODE during production bundle audit:', mode);
  process.exit(1);
}
const locked = mode === 'coming-soon';
if (locked) {
  for (const marker of ['thruster-ion', 'thruster-plasma', 'thruster-void', 'airflow-slipstream', 'airflow-vortex', 'airflow-prism', 'nitro-trail-cyan', 'nitro-trail-gold', 'nitro-trail-red', 'launch-flare-blue', 'launch-flare-ring', 'launch-flare-pulse', 'nitro-trail-purple', 'launch-flare-gold', 'launch-flare-red', 'launch-flare-cyan', 'launch-flare-magenta', 'launch-flare-white', 'drift-trail-flame', 'drift-trail-rainbow', 'drift-trail-ice', 'drift-trail-arc', 'drift-trail-stardust', 'live-shared-aero', 'Free trial', 'Ion thruster']) {
    RELEASE_LEAK_MARKERS[marker] = 'unreleased garage trial catalog/runtime';
  }
  // Must equal SKIN_PICK_STORAGE_KEY in src/garage-skin-preference.ts (trial runtime only).
  RELEASE_LEAK_MARKERS['skyline-rush-garage-skin-picks'] = 'garage skin pick storage (trial runtime)';
}
const demoEnabled = mode === 'trial' || (mode === 'released' && process.env.VITE_WAVE3_FIRESTORE_PREVIEW === '1');
if (!demoEnabled) {
  RELEASE_LEAK_MARKERS['data-car-buy'] = 'unreleased Garage car offer';
  for (const { id } of WHEEL_RIMS) RELEASE_LEAK_MARKERS[id] = 'unreleased Wheel Rim Studio catalog';
}
const rimAssets = demoEnabled
  ? WHEEL_RIMS.flatMap(({ file }) => [`${dist}/${RIM_MODEL_DIR}${file}.glb`, `${dist}/feature-assets/wheel-rims/${file}.webp`])
      .filter(path => !existsSync(path)).map(path => `demo wheel rim asset missing: ${path}`)
  : [`${dist}/${RIM_MODEL_DIR}`, `${dist}/feature-assets/wheel-rims`].filter(existsSync)
      .map(path => `unreleased demo wheel rim asset directory: ${path}`);
const assetLeak = locked && existsSync(`${dist}/feature-assets/garage-vfx-skins`)
  ? [`unreleased garage asset directory in ${dist}/feature-assets/garage-vfx-skins`] : [];
const leaked = assetLeak.concat(rimAssets, Object.entries(RELEASE_LEAK_MARKERS).flatMap(([marker, what]) =>
  files.filter(path => readFileSync(path, 'utf8').includes(marker)).map(path => `${what} in ${path}`)));

// These Garage cards ship in every release mode, outside the unpublished VFX fence.
const publicArtwork = {
  'garage-public/car-picker': ['roadster', 'crimson-gt', 'riftfin-t2', 'cyan-widebody-gt', 'solar-vortex-gt'],
  'garage-public/paint-cards': Object.keys(PAINTS),
  'garage-rewards-and-missions/raster': [
    'mission-race', 'mission-time', 'mission-drift', 'mission-combo',
    'trophy-bronze', 'trophy-silver', 'trophy-gold', 'trophy-platinum',
  ],
};
for (const [directory, ids] of Object.entries(publicArtwork)) {
  for (const id of ids) {
    const path = `${dist}/feature-assets/${directory}/${id}@3x.webp`;
    if (!existsSync(path)) leaked.push(`public Garage artwork missing: ${path}`);
  }
}

// Fail release if a public trial accidentally builds the locked UI or omits artwork.
// This is an artifact-integrity check; it is not a server-side entitlement system.
if (mode === 'trial') {
  const mustShip = [
    `${dist}/feature-assets/garage-vfx-skins/raster/thruster-ion@3x.webp`,
    `${dist}/feature-assets/garage-vfx-skins/raster/airflow-vortex@3x.svg`,
    `${dist}/feature-assets/garage-vfx-skins/raster/badge-trial@3x.webp`,
  ];
  for (const path of mustShip) if (!existsSync(path)) leaked.push(`trial artwork missing: ${path}`);
  if (!files.some(path => path.endsWith('.js') && readFileSync(path, 'utf8').includes('thruster-ion'))) {
    leaked.push('public trial UI/catalog is missing from compiled JavaScript');
  }
}
if (leaked.length) {
  console.error('Refusing production build: bundle audit failed:', leaked.join('; '));
  process.exitCode = 1;
} else {
  console.log(`Production ${mode} bundle checked: no development-only unlock or diagnostic module found.`);
}
