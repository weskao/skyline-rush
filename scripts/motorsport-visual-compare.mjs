import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { loadDecemberReview, loadPocketHudReview, withDecemberReview } from './motorsport-visual-1140487-review.mjs';
import { evidenceLocales, evidenceSurfaces, evidenceViewports, modeGalleryGeometrySelectors } from '../tests/helpers/motorsport-visual-matrix.mjs';

// Count genuinely changed geometry, not screenshot color differences. Values are fractions of the viewport.
export function changedGeometry(before, after, threshold = .015, preserveVisibility = false) {
  return Object.keys(before).filter(key => {
    const a = before[key], b = after[key];
    if (!a || !b) return preserveVisibility && Boolean(a) !== Boolean(b);
    return ['x', 'y', 'width', 'height'].some(field =>
      Number.isFinite(a[field]) && Number.isFinite(b[field]) && Math.abs(a[field] - b[field]) >= threshold);
  });
}
const preservesGeometry = mode => mode === 'preserve' || mode === 'preserve-current';

export function compareVisualRecord(before, after, mode = 'redesign') {
  const fields = ['surface', 'locale', 'quality', 'track', 'mode', 'phase'];
  const matched = fields.every(field => before[field] === after[field]) &&
    ['width', 'height', 'dpr'].every(field => before.viewport[field] === after.viewport[field]) &&
    before.carModel === after.carModel;
  return { matched, changes: matched ? changedGeometry(before.boxes, after.boxes, .015, preservesGeometry(mode)) : [] };
}


// Calibrate only the explicitly redesigned gallery. The Home shell and Start still
// use the original preservation reference, with the same threshold and visibility gate.
export function withModeGeometry(before, reference) {
  if (before.surface !== 'modes' || !reference || !compareVisualRecord(before, reference).matched ||
      modeGalleryGeometrySelectors.some(selector => !Object.hasOwn(before.boxes, selector) || !Object.hasOwn(reference.boxes, selector))) return null;
  const boxes = { ...before.boxes };
  for (const selector of modeGalleryGeometrySelectors) boxes[selector] = reference.boxes[selector];
  return { ...before, boxes };
}

const portraitResultSurface = (record) => ['results', 'results-ordinary'].includes(record.surface) &&
  record.viewport.width <= 760 && record.viewport.height > record.viewport.width;

export function withPortraitResultGeometry(before, reference) {
  if (!portraitResultSurface(before) || !reference || !compareVisualRecord(before, reference).matched ||
      Object.keys(before.boxes).some(selector => !Object.hasOwn(reference.boxes, selector))) return null;
  return { ...before, boxes: Object.fromEntries(Object.keys(before.boxes).map(selector => [selector, reference.boxes[selector]])) };
}

// The new boards intentionally reposition only these live, wide-desktop instruments
// and the Garage rail. All other selectors retain the original baseline and tolerance.
const wideColorCases = [
  { width: 1440, height: 900 }, { width: 1920, height: 1080 },
];
const wideColorSelectors = {
  garage: ['#garage-preview', '.garage-section-nav'],
  race: ['.speedometer', '.speed-number', '.speed-ticks', '.speed-ticks > i:first-of-type',
    '.speed-ticks > i:nth-of-type(12)', '.position-stat', '#race-clock', '.fuel-stat', '#nitro-meter', '#race-route-map'],
  flight: ['.speedometer', '#flight-state', '.altitude-stat', '.fuel-stat', '#race-route-map'],
};
const phoneColorSelectors = { race: wideColorSelectors.race, flight: wideColorSelectors.flight };
const colorGroups = [
  { name: 'wide', sizes: wideColorCases, selectors: wideColorSelectors, label: 'wide Classic instruments and Garage rail' },
  { name: 'portrait', sizes: [{ width: 390, height: 844 }], selectors: phoneColorSelectors, label: 'tall portrait Classic instruments' },
  { name: 'landscape', sizes: [{ width: 844, height: 390 }], selectors: phoneColorSelectors, label: 'short landscape Classic instruments' },
  { name: 'receipt', sizes: [{ width: 390, height: 844 }], label: 'the ordinary portrait result summary',
    selectors: { 'results-ordinary': ['.overlay-summary', '#overlay-title', '#result-stats'] } },
  { name: 'garage-portrait', sizes: [{ width: 390, height: 844 }], label: 'portrait Garage category dock',
    selectors: { garage: ['#garage-preview', '.garage-collection', '.garage-section-nav'] } },
];
const isColorSurface = (group, record) => Object.hasOwn(group.selectors, record.surface) &&
  group.sizes.some(({ width, height }) => record.viewport.width === width && record.viewport.height === height);
const validColorBox = (box) => box &&
  ['x', 'y', 'width', 'height'].every(field => Number.isFinite(box[field])) &&
  box.width > 0 && box.height > 0;
function withColorGeometry(group, before, reference) {
  if (!isColorSurface(group, before) || !reference || before.mode !== 'classic' || !compareVisualRecord(before, reference).matched) return null;
  const selectors = group.selectors[before.surface];
  if (selectors.some(selector => !Object.hasOwn(before.boxes, selector) || !validColorBox(reference.boxes[selector]))) return null;
  return { ...before, boxes: { ...before.boxes, ...Object.fromEntries(selectors.map(selector => [selector, reference.boxes[selector]])) } };
}
export const withWideColorGeometry = (before, reference) => withColorGeometry(colorGroups[0], before, reference);
export const withPortraitColorGeometry = (before, reference) => withColorGeometry(colorGroups[1], before, reference);
export const withLandscapeColorGeometry = (before, reference) => withColorGeometry(colorGroups[2], before, reference);
export const withPortraitReceiptGeometry = (before, reference) => withColorGeometry(colorGroups[3], before, reference);
export const withPortraitGarageGeometry = (before, reference) => withColorGeometry(colorGroups[4], before, reference);

function loadColorReference(group, base, head) {
  const proof = JSON.parse(readFileSync(new URL(`./motorsport-visual-${group.name}-color-bounds.json`, import.meta.url), 'utf8'));
  if (!/^[0-9a-f]{40}$/.test(proof.sourceSha) || proof.sourceSha === head || proof.preservationSha !== base)
    throw Error('Color references must identify a separate captured revision: ' + group.name);
  const cases = new Map();
  const missing = new Set(group.sizes.flatMap(({ width, height }) => evidenceLocales.map(locale => `${width}x${height}/${locale}`)));
  for (const run of proof.cases) {
    const key = `${run.viewport.width}x${run.viewport.height}/${run.locale}`;
    if (!missing.delete(key) || run.records.length !== Object.keys(group.selectors).length ||
        new Set(run.records.map(record => record.surface)).size !== run.records.length ||
        run.records.some(record => !isColorSurface(group, record) || record.locale !== run.locale ||
          record.viewport.width !== run.viewport.width || record.viewport.height !== run.viewport.height ||
          record.mode !== 'classic' || !group.selectors[record.surface].every(selector => validColorBox(record.boxes[selector]))))
      throw Error('Invalid ' + group.name + ' color reference case: ' + key);
    cases.set(key, run.records);
  }
  if (missing.size) throw Error('Missing ' + group.name + ' color reference cases: ' + [...missing].join(', '));
  return { group, cases, sourceSha: proof.sourceSha };
}


const reviewedSelectors = {
  modes: ['#intro', ...modeGalleryGeometrySelectors],
  tracks: ['#track-chooser', '.track-select', '.track-chooser-footer',
    '[data-track="coast"]', '#track-choose-confirm', '#track-choose-map'],
  race: ['.speed-number'],
  countdown: ['.telemetry', '#countdown', '#countdown-number', '#countdown-label'],
  flight: ['#flight-state'],
  results: ['.overlay-content', '.overlay-summary', '.overlay-actions', '#overlay-title', '#result-stats',
    '#again-button', '#choose-track'],
  'results-ordinary': ['.overlay-content', '.overlay-summary', '.overlay-actions', '#overlay-title', '#result-stats',
    '#again-button'],
  settings: ['#settings-panel', '#settings-audio', '#settings-close'],
  garage: ['#garage-preview', '.garage-collection', '.garage-section-nav', '#garage-studio-open'],
  studio: ['#garage-preview', '.garage-collection', '.garage-preview-controls', '#garage-studio-back'],
  pause: ['.overlay-content', '.overlay-summary', '.overlay-actions', '#resume-button', '#again-button'],
};

function reviewedBoxEntries(reference) {
  const allowed = Object.hasOwn(reviewedSelectors, reference.surface) ? reviewedSelectors[reference.surface] : [];
  const entries = Object.entries(reference.boxes ?? {});
  return entries.length && entries.every(([selector, box]) => allowed.includes(selector) && validColorBox(box))
    ? entries : null;
}

// Apply only the audited coordinates onto existing expected bounds. The regular
// comparator still enforces scene identity, visibility and the .015 threshold.
export function withReviewedGeometry(before, reference) {
  if (!reference || !compareVisualRecord(before, reference).matched) return null;
  const entries = reviewedBoxEntries(reference);
  if (!entries || entries.some(([selector]) => !Object.hasOwn(before.boxes, selector))) return null;
  return { ...before, boxes: { ...before.boxes, ...Object.fromEntries(entries) } };
}

function loadReviewedGeometry(file, base, head, mode, modesSha, expected) {
  if (mode !== 'preserve-current') return null;
  const review = JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8'));
  if (base !== review.preservationSha || modesSha !== review.modeGallerySha) return null;
  if (!/^[0-9a-f]{40}$/.test(review.sha) || [head, base, modesSha].includes(review.sha)) {
    throw Error('Reviewed bounds must come from an independent visual capture.');
  }
  const byScene = new Map();
  for (const record of review.records) {
    const key = `${record.viewport.width}x${record.viewport.height}/${record.locale}`;
    const scene = `${key}/${record.surface}`;
    if (!expected.has(key) || byScene.has(scene) || !reviewedBoxEntries(record)) {
      throw Error('Invalid or duplicate reviewed bounds: ' + scene);
    }
    byScene.set(scene, record);
  }
  return { sha: review.sha, sourceRun: review.sourceRun, byScene };
}

const coastPoster = '[data-track="coast"]';

// The reviewed desktop capture measured the normal (unexpanded) shelf slot.
// Opening now uses the pre-existing selected width immediately. Apply only the
// authored clamp(86px, 8vw, 144px) increase to that one reviewed width; the
// position, height and all other owner-reviewed dimensions stay pinned.
export function withOpenedTrackPosterWidth(before) {
  if (!wideColorCases.some(v => v.width === before.viewport.width && v.height === before.viewport.height) ||
      !evidenceLocales.includes(before.locale) || before.surface !== 'tracks' || before.track !== 'coast' ||
      before.mode !== 'classic' || before.phase !== 'ready' || !validColorBox(before.boxes[coastPoster])) return null;
  const width = before.viewport.width;
  const poster = before.boxes[coastPoster];
  const authoredGrowth = Math.min(144, Math.max(86, width * .08));
  return { ...before, boxes: { ...before.boxes, [coastPoster]: { ...poster, width: poster.width + authoredGrowth / width } } };
}

export function hasOpenedTrackPosterWidth(reference, after) {
  const opening = after.appliedTrackPoster;
  return Boolean(compareVisualRecord(reference, after).matched && opening?.id === 'coast' &&
    opening.applied && opening.selected && opening.composition === 'wide' &&
    validColorBox(after.boxes[coastPoster]) &&
    Math.abs(reference.boxes[coastPoster].width - after.boxes[coastPoster].width) * after.viewport.width <= 1);
}

// Help reviewers distinguish an intentional layout change from unrelated movement, without changing the gate.
export function geometryMeasurements(before, after, selectors) {
  const bounds = ({ boxes, viewport }, selector) => {
    const box = boxes[selector];
    if (!box) return null;
    return ['x', 'y', 'width', 'height'].map((field, index) => {
      const value = box[field] * (index % 2 ? viewport.height : viewport.width);
      return Number.isFinite(value) ? Math.round(value * 10) / 10 : null;
    });
  };
  return selectors.map(selector => ({ selector, before: bounds(before, selector), after: bounds(after, selector) }));
}

// The portrait overflow fix narrows the 390px arc by 10 CSS px and lifts its bottom-aligned height by 5.5px.
export function expectedStage17Change(before, after, selector) {
  if (after.surface !== 'race' || after.viewport.width !== 390 || after.viewport.height !== 844 ||
      !['.speedometer', '.speed-ticks'].includes(selector)) return false;
  const a = before.boxes[selector], b = after.boxes[selector];
  return Boolean(a && b && Math.abs((a.width - b.width) * 390 - 10) <= 1 &&
    Math.abs(a.x - b.x) * 390 <= 1 && Math.abs(a.y - b.y) * 844 <= 8 &&
    Math.abs(a.height - b.height) * 844 <= 8);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [, , root, base, head, mode, modesSha] = process.argv;
  if (modesSha && (mode !== 'preserve-current' || modesSha === head || modesSha === base)) {
    throw Error('A mode reference must be a separate reviewed revision in current preservation mode.');
  }
  const expected = new Set(evidenceViewports.flatMap(({ width, height }) => evidenceLocales.map(locale => `${width}x${height}/${locale}`)));
  const surfaces = evidenceSurfaces;
  const required = new Set(['home', 'tracks', 'garage', 'race', 'results']);
  const load = (side, sha) => {
    const dir = join(root, side);
    const cases = new Map();
    for (const file of readdirSync(dir, { recursive: true }).filter(name => name.endsWith('visual-records.json'))) {
      const run = JSON.parse(readFileSync(join(dir, file), 'utf8'));
      const key = run.viewport.width + 'x' + run.viewport.height + '/' + run.locale;
      if (run.sha !== sha || !expected.has(key) || cases.has(key)) throw Error('Unexpected evidence identity: ' + side + ' ' + key);
      cases.set(key, run);
    }
    return cases;
  };
  const a = load(preservesGeometry(mode) ? 'redesign' : 'baseline', base), b = load('candidate', head);
  const modeReference = modesSha ? load('mode-reference', modesSha) : null;
  let portraitResultsReference = null;
  let portraitResultsLabel;
  // The covered layout is real Chromium evidence, versioned independently of the candidate.
  // This keeps the gate usable on feature branches without adding a new workflow job.
  if (mode === 'preserve-current' && base === '4e907434cdab9ff80515df560c9756b443c3d544') {
    const proposal = JSON.parse(readFileSync(new URL('./motorsport-visual-portrait-result-bounds.json', import.meta.url), 'utf8'));
    const keys = new Set(evidenceViewports
      .filter(viewport => portraitResultSurface({ viewport, surface: 'results' }))
      .flatMap(({ width, height }) => evidenceLocales.map(locale => `${width}x${height}/${locale}`)));
    if (!/^[0-9a-f]{40}$/.test(proposal.sha) || proposal.sha === head || proposal.preservationSha !== base) {
      throw Error('The reviewed portrait Results reference does not match this preservation baseline.');
    }
    portraitResultsLabel = proposal.sha;
    portraitResultsReference = new Map();
    for (const proof of proposal.cases) {
      const key = `${proof.viewport.width}x${proof.viewport.height}/${proof.locale}`;
      if (!keys.delete(key) || proof.records.length !== 2 ||
          new Set(proof.records.map(record => record.surface)).size !== 2 ||
          proof.records.some(record => !portraitResultSurface(record))) throw Error('Invalid portrait Results reference case: ' + key);
      portraitResultsReference.set(key, proof);
    }
    if (keys.size) throw Error('Missing portrait Results reference cases: ' + [...keys].join(', '));
  }
  const colorReferences = mode === 'preserve-current' && base === '4e907434cdab9ff80515df560c9756b443c3d544'
    ? colorGroups.map(group => loadColorReference(group, base, head)) : [];
  const reviewed = loadReviewedGeometry('./motorsport-visual-reviewed-bounds.json', base, head, mode, modesSha, expected);
  const currentReview = loadReviewedGeometry('./motorsport-visual-release-reviewed-bounds.json', base, head, mode, modesSha, expected);
  const decemberReview = loadDecemberReview(base, head, mode, modesSha, expected);
  const pocketReview = loadPocketHudReview(base, head, mode, modesSha, expected);
  let review = 0, incomplete = 0;
  console.log('# Motorsport structural geometry evidence');
  if (modesSha) console.log('Only redesigned mode gallery bounds reference ' + modesSha + '; Home and Start use the preservation baseline.');
  if (portraitResultsLabel) console.log('Only redesigned portrait Results bounds reference ' + portraitResultsLabel + '; landscape, desktop and pause use the preservation baseline.');
  for (const { group, sourceSha } of colorReferences) console.log('Only ' + group.label + ' use the color-board reference ' + sourceSha + '.');
  if (reviewed) console.log('Use only owner-reviewed bounds in ' + reviewed.byScene.size + ' scenes from ' + reviewed.sha +
    ' (visual run ' + reviewed.sourceRun + '); other bounds, visibility and tolerances are unchanged.');
  if (decemberReview) console.log('Layer only the 48 owner-reviewed HUD, Audio and Results scenes from ' +
    decemberReview.sha + ' (visual run ' + decemberReview.sourceRun + ').');
  if (pocketReview) console.log('Layer only the 13 owner-reviewed pocket HUD boxes from ' +
    pocketReview.sha + ' (visual run ' + pocketReview.sourceRun + ').');
  if (currentReview) console.log('Layer the reviewed release bounds in ' + currentReview.byScene.size + ' scenes from ' +
    currentReview.sha + ' (visual run ' + currentReview.sourceRun + ').');
  console.log('Baseline ' + base + ', candidate ' + head + '. Software WebGL; screenshots and camera/simulation metadata require review, not a pixel similarity score.');
  for (const key of expected) {
    const x = a.get(key), y = b.get(key);
    if (!x || !y) { incomplete++; console.log('- Missing case: ' + key); continue; }
    for (const surface of surfaces) {
      let before = x.records.find(record => record.surface === surface);
      const after = y.records.find(record => record.surface === surface);
      if (!before || !after) { incomplete++; console.log('- Missing surface: ' + key + '/' + surface); continue; }
      if (modeReference && surface === 'modes') {
        const source = modeReference.get(key)?.records;
        before = source?.length === 1 ? withModeGeometry(before, source[0]) : null;
        if (!before) { incomplete++; console.log('- Missing or unmatched mode reference: ' + key); continue; }
      }
      if (portraitResultsReference && portraitResultSurface(before)) {
        const source = portraitResultsReference.get(key)?.records;
        before = source?.length === 2 ? withPortraitResultGeometry(before, source.find(record => record.surface === surface)) : null;
        if (!before) { incomplete++; console.log('- Missing or unmatched portrait Results reference: ' + key + '/' + surface); continue; }
      }
      const color = colorReferences.find(({ group }) => isColorSurface(group, before));
      if (color) {
        before = withColorGeometry(color.group, before, color.cases.get(key)?.find(record => record.surface === surface));
        if (!before) { incomplete++; console.log('- Missing or unmatched ' + color.group.name + ' color reference: ' + key + '/' + surface); continue; }
      }
      const approved = reviewed?.byScene.get(`${key}/${surface}`);
      if (approved) {
        before = withReviewedGeometry(before, approved);
        if (!before) { incomplete++; console.log('- Missing or unmatched reviewed bounds: ' + key + '/' + surface); continue; }
      }
      const decemberApproved = decemberReview?.byScene.get(`${key}/${surface}`);
      if (decemberApproved) {
        before = withDecemberReview(before, decemberApproved, after);
        if (!before) { incomplete++; console.log('- Missing, unmatched or invisible reviewed bounds: ' + key + '/' + surface); continue; }
      }
      const pocketApproved = pocketReview?.byScene.get(`${key}/${surface}`);
      if (pocketApproved) {
        before = withDecemberReview(before, pocketApproved, after);
        if (!before) { incomplete++; console.log('- Missing or unmatched pocket HUD bounds: ' + key + '/' + surface); continue; }
      }
      const openingReference = approved?.boxes[coastPoster] ? withOpenedTrackPosterWidth(before) : null;
      if (openingReference) before = openingReference;
      const wrongOpening = openingReference && !hasOpenedTrackPosterWidth(openingReference, after);
      const currentApproved = currentReview?.byScene.get(`${key}/${surface}`);
      if (currentApproved) {
        before = withReviewedGeometry(before, currentApproved);
        if (!before) { incomplete++; console.log('- Missing or unmatched reviewed release bounds: ' + key + '/' + surface); continue; }
      }
      const result = compareVisualRecord(before, after, mode);
      const desktopGate = key.startsWith('1440x900/') && required.has(surface);
      const expectedChanges = mode === 'preserve'
        ? result.changes.filter(selector => expectedStage17Change(before, after, selector)) : [];
      const needsReview = wrongOpening || !result.matched || (preservesGeometry(mode)
        ? expectedChanges.length !== result.changes.length : desktopGate && result.changes.length < 2);
      if (needsReview) review++;
      console.log('- ' + key + '/' + surface + ': ' + (result.matched ? result.changes.length + ' changed boxes' : 'unmatched scene metadata') +
        (needsReview ? ' — REVIEW REQUIRED' : '') + (result.changes.length ? ' (' + result.changes.join(', ') + ')' : '') +
        (expectedChanges.length ? ' — portrait overflow correction: ' + expectedChanges.join(', ') : '') +
        (openingReference ? wrongOpening ? ' — incorrect applied poster composition or width' : ' — opening matches the settled desktop poster width' : ''));
      if (preservesGeometry(mode) && needsReview && result.matched) {
        const format = box => box ? `[${box.join(', ')}]` : 'not rendered';
        const pending = result.changes.filter(selector => !expectedChanges.includes(selector));
        for (const delta of geometryMeasurements(before, after, pending)) {
          console.log(`  - \`${delta.selector}\`: ${format(delta.before)} → ${format(delta.after)} (x, y, width, height in CSS px)`);
        }
      }
    }
  }
  console.log('Incomplete cases/surfaces: ' + incomplete + '; structural review flags: ' + review + '. Owner visual approval remains required.');
  if (incomplete || review) process.exitCode = 1;
}
