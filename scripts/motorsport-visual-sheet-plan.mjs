import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { evidenceSurfaces } from '../tests/helpers/motorsport-visual-matrix.mjs';

const concepts = 'docs/designs/motorsport-ui-overhaul/concept-art';
const previous = name => `${concepts}/${name}.webp`;
const current = name => `${concepts}/color-followup/${name}.webp`;

export function conceptFor(surface, { width, height }) {
  if (['race', 'countdown', 'flight'].includes(surface)) {
    const cockpit = width <= height ? 'portrait' : width < 1000 ? 'landscape' : 'desktop';
    return current(`race-hud-${cockpit}`);
  }
  switch (surface) {
    // This multi-screen board includes desktop, portrait and landscape targets.
    case 'home': case 'modes': case 'tracks': return current('track-mode-overhaul');
    case 'garage': case 'studio': return current('garage-overhaul');
    case 'results': case 'results-ordinary': return current('results-overhaul');
    case 'settings': return current('settings-overhaul');
    // No new dedicated pause frame: keep the original cockpit context.
    case 'pause': return previous('10-desktop-race');
    default: throw new Error(`No art mapping for ${surface}`);
  }
}

function readCases(root, side) {
  const dir = join(root, side);
  const cases = new Map();
  for (const file of readdirSync(dir, { recursive: true }).filter(path => /(?:^|\/)visual-records\.json$/.test(path)).sort()) {
    const record = JSON.parse(readFileSync(join(dir, file), 'utf8'));
    const { viewport: { width, height }, locale } = record;
    if (![width, height].every(Number.isSafeInteger) || !/^[a-zA-Z-]+$/.test(locale))
      throw new Error(`Invalid viewport or locale: ${side}/${file}`);
    const key = `${width}x${height}-${locale}`;
    if (cases.has(key)) throw new Error(`Duplicate visual case: ${side}/${key}`);
    cases.set(key, { ...record, directory: join(side, dirname(file)) });
  }
  return cases;
}

export function sheetPlan(root) {
  const cases = new Map(['baseline', 'redesign', 'candidate', 'mode-reference'].map(side => [side, readCases(root, side)]));
  if (!cases.get('candidate').size) throw new Error('No candidate visual records found');
  return [...cases.get('candidate')].flatMap(([key, { viewport }]) => evidenceSurfaces.map(surface => {
    const sources = ['baseline', surface === 'modes' ? 'mode-reference' : 'redesign', 'candidate'];
    const captures = sources.map(side => {
      const run = cases.get(side).get(key);
      const screenshot = run?.records?.find(record => record.surface === surface)?.screenshot;
      if (!screenshot || !/^[a-zA-Z0-9.-]+\.png$/.test(screenshot))
        throw new Error(`Missing or invalid screenshot: ${side}/${key}/${surface}`);
      return { side, sha: run.sha, path: join(run.directory, screenshot) };
    });
    return { filename: `${key}-${surface}.png`, captures, concept: conceptFor(surface, viewport) };
  }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  console.log(JSON.stringify(sheetPlan(process.argv[2]), null, 2));
