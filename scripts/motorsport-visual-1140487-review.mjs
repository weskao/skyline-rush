import { readFileSync } from 'node:fs';

const allowed = {
  race: ['.speedometer', '.speed-number', '.speed-ticks',
    '.speed-ticks > i:first-of-type', '.speed-ticks > i:nth-of-type(12)'],
  countdown: ['.telemetry', '#countdown', '#countdown-number', '#countdown-label'],
  flight: ['.speedometer'],
  settings: ['#settings-panel', '#settings-audio', '#settings-close'],
  results: ['.overlay-summary', '#overlay-title'],
  'results-ordinary': ['.overlay-summary', '#overlay-title'],
};
const countdownInstruments = ['.speedometer', '.fuel-stat'];
const isBox = (box) => box &&
  ['x', 'y', 'width', 'height'].every(field => Number.isFinite(box[field])) &&
  box.width > 0 && box.height > 0;
const isInViewport = (box) => isBox(box) && box.x >= 0 && box.y >= 0 &&
  box.x + box.width <= 1 && box.y + box.height <= 1;
const wrapperOnly = (reference, selector) => reference.surface === 'countdown' &&
  reference.viewport.width === 844 && reference.viewport.height === 390 && reference.viewport.dpr === 1 &&
  ['en', 'zh-TW'].includes(reference.locale) && selector === '.telemetry';
const sceneFields = ['surface', 'locale', 'quality', 'track', 'mode', 'phase', 'carModel'];
const sameScene = (a, b) => sceneFields.every(field => a[field] === b[field]) &&
  ['width', 'height', 'dpr'].every(field => a.viewport[field] === b.viewport[field]);

function boundsEntries(record) {
  const entries = Object.entries(record.boxes ?? {});
  const selectors = Object.hasOwn(allowed, record.surface) ? allowed[record.surface] : [];
  return entries.length && entries.every(([selector, box]) =>
    selectors.includes(selector) && (isBox(box) || (box === null && wrapperOnly(record, selector))))
    ? entries : null;
}

// The two landscape countdown wrappers require visible speed and fuel, plus
// the minimap's reserved bounds when prestart intentionally hides the map.
export function withDecemberReview(before, reference, after) {
  if (!reference || !sameScene(before, reference) || !sameScene(reference, after)) return null;
  const entries = boundsEntries(reference);
  if (!entries || entries.some(([selector]) =>
    !Object.hasOwn(before.boxes, selector) || !Object.hasOwn(after.boxes, selector))) return null;
  if (entries.some(([, box]) => box === null)) {
    const instruments = after.countdownInstruments;
    const map = instruments?.['#race-route-map'];
    const validMap = after.prestartMinimapBox === undefined
      ? isInViewport(map)
      : map === null && isInViewport(after.prestartMinimapBox);
    if (!validMap || !countdownInstruments.every(selector => isInViewport(instruments?.[selector]))) return null;
  }
  return { ...before, boxes: { ...before.boxes, ...Object.fromEntries(entries) } };
}

export function loadDecemberReview(base, head, mode, modesSha, expected) {
  if (mode !== 'preserve-current') return null;
  const review = JSON.parse(readFileSync(new URL('./motorsport-visual-1140487-reviewed-bounds.json', import.meta.url), 'utf8'));
  if (base !== review.preservationSha || modesSha !== review.modeGallerySha) return null;
  if (!/^[0-9a-f]{40}$/.test(review.sha) || [head, base, modesSha].includes(review.sha)) {
    throw Error('Reviewed December bounds must come from an independent visual capture.');
  }
  const byScene = new Map();
  let measurements = 0;
  for (const record of review.records) {
    const key = `${record.viewport.width}x${record.viewport.height}/${record.locale}`;
    const scene = `${key}/${record.surface}`;
    const entries = boundsEntries(record);
    if (!expected.has(key) || byScene.has(scene) || !entries) {
      throw Error('Invalid or duplicate reviewed December bounds: ' + scene);
    }
    measurements += entries.length;
    byScene.set(scene, record);
  }
  if (byScene.size !== 48 || measurements !== 88) throw Error('Unexpected scope for reviewed December bounds.');
  return { sha: review.sha, sourceRun: review.sourceRun, byScene };
}

// The later pocket-phone review is a separate source. Do not repin the
// 48-scene approval or apply the new coordinates outside the 13 marked boxes.
const pocketSelectors = new Map([
  ['320x568/en/race', allowed.race],
  ['320x568/en/flight', allowed.flight],
  ['320x568/en/countdown', ['#countdown', '#countdown-number', '#countdown-label']],
  ['320x568/zh-TW/countdown', allowed.countdown],
]);

export function loadPocketHudReview(base, head, mode, modesSha, expected) {
  if (mode !== 'preserve-current') return null;
  const review = JSON.parse(readFileSync(new URL('./motorsport-visual-pocket-reviewed-bounds.json', import.meta.url), 'utf8'));
  if (base !== review.preservationSha || modesSha !== review.modeGallerySha) return null;
  if (!/^[0-9a-f]{40}$/.test(review.sha) || [head, base, modesSha].includes(review.sha)) {
    throw Error('Reviewed pocket HUD bounds must come from an independent visual capture.');
  }
  const byScene = new Map();
  for (const record of review.records) {
    const key = `${record.viewport.width}x${record.viewport.height}/${record.locale}`;
    const scene = `${key}/${record.surface}`;
    const selectors = pocketSelectors.get(scene);
    const entries = boundsEntries(record);
    if (!expected.has(key) || byScene.has(scene) || !selectors || !entries || entries.length !== selectors.length ||
        record.track !== 'coast' || record.mode !== 'classic' || record.quality !== 'low' ||
        record.carModel !== 'roadster2' || record.viewport.dpr !== 1 ||
        record.phase !== (record.surface === 'countdown' ? 'countdown' : 'racing') ||
        !selectors.every(selector => isInViewport(record.boxes[selector]))) {
      throw Error('Invalid or duplicate reviewed pocket HUD bounds: ' + scene);
    }
    byScene.set(scene, record);
  }
  if (byScene.size !== pocketSelectors.size) throw Error('Missing reviewed pocket HUD scenes.');
  return { sha: review.sha, sourceRun: review.sourceRun, byScene };
}
