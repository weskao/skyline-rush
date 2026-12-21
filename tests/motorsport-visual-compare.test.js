import { test } from 'node:test';
import assert from 'node:assert/strict';
import { changedGeometry, compareVisualRecord, expectedStage17Change, geometryMeasurements, withModeGeometry, withPortraitResultGeometry, withWideColorGeometry, withPortraitColorGeometry, withLandscapeColorGeometry, withPortraitReceiptGeometry, withPortraitGarageGeometry, withReviewedGeometry } from '../scripts/motorsport-visual-compare.mjs';

const box = (x=0,y=0,width=.2,height=.1) => ({x,y,width,height});
const baseline = {surface:'home',locale:'en',quality:'low',track:'coast',mode:'classic',phase:'ready',carModel:'roadster',viewport:{width:1440,height:900,dpr:1},boxes:{dock:box(),start:box(),hidden:null}};
const after = {...baseline,boxes:{dock:box(0,0,.5,.1),start:box(.2,0),hidden:box()}};
const cases = [
  () => JSON.stringify(compareVisualRecord(baseline,after))===JSON.stringify({matched:true,changes:['dock','start']}),
  () => changedGeometry({a:box()},{a:box(.005)}).length===0,
  () => changedGeometry({a:null},{a:box()}).length===0,
  () => compareVisualRecord(baseline,{...after,locale:'zh-TW'}).matched===false,
  () => compareVisualRecord(baseline,{...after,viewport:{...after.viewport,dpr:.25}}).matched===false,
  () => compareVisualRecord(baseline,{...after,carModel:'other'}).changes.length===0
];

for (const [i, check] of cases.entries()) test('visual comparison contract ' + (i + 1), () => assert.ok(check()));

test('preservation flags hidden controls, newly visible controls and layout movement', () => {
  const result = compareVisualRecord(baseline, { ...after, boxes: { ...after.boxes, start: null } }, 'preserve');
  assert.deepEqual(result.changes, ['dock', 'start', 'hidden']);
  assert.deepEqual(compareVisualRecord(baseline, { ...after, boxes: { ...after.boxes, start: null } }, 'preserve-current'), result);
});

test('reviewed Studio bounds preserve unrelated controls and detect a missing preview', () => {
  const old = { ...baseline, surface: 'studio', boxes: {
    '#garage-preview': box(), '.garage-preview-controls': box(0, .2), '#garage-studio-back': box(),
  } };
  const reviewed = { ...old, boxes: { '#garage-preview': box(.1), '.garage-preview-controls': box(.1, .3) } };
  const proof = withReviewedGeometry(old, reviewed);
  assert.deepEqual(proof.boxes, { ...old.boxes, ...reviewed.boxes });
  assert.deepEqual(compareVisualRecord(proof, { ...proof, boxes: { ...proof.boxes, '#garage-preview': null } },
    'preserve-current').changes, ['#garage-preview']);
  assert.equal(withReviewedGeometry(old, { ...reviewed, locale: 'zh-TW' }), null);
});

test('preservation review reports changed bounds in CSS pixels without exempting a moved gauge', () => {
  const selector = '.speedometer';
  const from = { ...baseline, surface: 'race', boxes: { [selector]: box(40 / 1440, 705 / 900, 200 / 1440, 130 / 900), hidden: null } };
  const to = { ...from, boxes: { [selector]: box(1160 / 1440, 568 / 900, 240 / 1440, 142 / 900), hidden: box(.5, .5) } };
  const { changes } = compareVisualRecord(from, to, 'preserve');
  assert.deepEqual(geometryMeasurements(from, to, changes), [
    { selector, before: [40, 705, 200, 130], after: [1160, 568, 240, 142] },
    { selector: 'hidden', before: null, after: [720, 450, 288, 90] },
  ]);
  assert.equal(expectedStage17Change(from, to, selector), false);
});

test('only the measured portrait arc correction is expected to move', () => {
  const selector = '.speedometer';
  const before = { ...baseline, surface: 'race', viewport: { width: 390, height: 844, dpr: 1 },
    boxes: { [selector]: box(0, 0, 130 / 390, .1) } };
  const after = { ...before, boxes: { [selector]: box(0, 5.5 / 844, 120 / 390, .1 - 5.5 / 844) } };
  assert.equal(expectedStage17Change(before, after, selector), true);
  assert.equal(expectedStage17Change(before, { ...after, boxes: { [selector]: null } }, selector), false);
  assert.equal(expectedStage17Change(before, { ...after, boxes: { [selector]: box(.1, 0, 120 / 390, .1) } }, selector), false);
  assert.equal(expectedStage17Change(before, after, '.fuel-stat'), false);
});

test('evidence matrix covers both locales, six required sizes and twelve distinct surfaces', async () => {
  const { evidenceViewports, evidenceLocales, evidenceSurfaces } = await import('../tests/helpers/motorsport-visual-matrix.mjs');
  assert.deepEqual(new Set(evidenceViewports.map(({ width, height }) => `${width}x${height}`)),
    new Set(['1440x900', '1920x1080', '390x844', '320x568', '844x390', '820x1180']));
  assert.deepEqual(evidenceLocales, ['en', 'zh-TW']);
  assert.deepEqual(new Set(evidenceSurfaces), new Set([
    'home', 'modes', 'tracks', 'garage', 'studio', 'race', 'countdown', 'flight', 'pause', 'results', 'results-ordinary', 'settings',
  ]));
});

test('mode recalibration preserves the old Home frame and Start and requires matched records', () => {
  const gallery = '#lobby-mode-options';
  const feature = '#lobby-mode-options button[data-race-mode="classic"]';
  const more = '#lobby-mode-options button[data-race-mode="custom"]';
  const old = { ...baseline, surface: 'modes',
    boxes: { '#intro': box(), '#start-button': box(), [gallery]: box(), [feature]: box(), [more]: box() } };
  const reviewed = { ...old,
    boxes: { '#intro': box(.5), '#start-button': box(.3), [gallery]: box(.25), [feature]: box(.4), [more]: box(.45) } };
  const proof = withModeGeometry(old, reviewed);
  assert.deepEqual(compareVisualRecord(proof, reviewed, 'preserve-current').changes, ['#intro', '#start-button']);
  const moved = { ...proof, boxes: { ...proof.boxes, [gallery]: box(.27), [feature]: null } };
  assert.deepEqual(compareVisualRecord(proof, moved, 'preserve-current').changes, [gallery, feature]);
  assert.equal(withModeGeometry(old, { ...reviewed, locale: 'zh-TW' }), null);
  assert.equal(withModeGeometry(old, { ...reviewed, boxes: {} }), null);
  assert.equal(withModeGeometry(baseline, reviewed), null);
});

test('only portrait Results use their reviewed layout and still reject occlusion or metadata mismatch', () => {
  const old = { ...baseline, surface: 'results', phase: 'finished', viewport: { width: 390, height: 844, dpr: 1 } };
  const reviewed = { ...old, boxes: { ...old.boxes, dock: box(.4, .2), start: box(.1, .7) } };
  const proof = withPortraitResultGeometry(old, reviewed);
  assert.deepEqual(compareVisualRecord(proof, reviewed, 'preserve-current').changes, []);
  assert.deepEqual(compareVisualRecord(proof, { ...reviewed, boxes: { ...reviewed.boxes, start: null } }, 'preserve-current').changes, ['start']);
  assert.equal(withPortraitResultGeometry(old, { ...reviewed, locale: 'zh-TW' }), null);
  assert.equal(withPortraitResultGeometry(old, { ...reviewed, boxes: {} }), null);
  for (const [surface, viewport] of [['pause', old.viewport], ['results', baseline.viewport],
    ['results-ordinary', { width: 844, height: 390, dpr: 1 }]]) {
    assert.equal(withPortraitResultGeometry({ ...old, surface, viewport }, { ...reviewed, surface, viewport }), null);
  }
});

test('reviewed desktop Garage geometry only updates its rail and preview', () => {
  const old = { ...baseline, surface: 'garage', boxes: {
    '#garage-preview': box(), '.garage-section-nav': box(), '#garage-studio-open': box(),
  } };
  const reviewed = { ...old, boxes: {
    '#garage-preview': box(.1), '.garage-section-nav': box(.2), '#garage-studio-open': box(.3),
  } };
  const proof = withWideColorGeometry(old, reviewed);
  assert.deepEqual(compareVisualRecord(proof, reviewed, 'preserve-current').changes, ['#garage-studio-open']);
  const hidden = { ...proof, boxes: { ...proof.boxes, '.garage-section-nav': null } };
  assert.deepEqual(compareVisualRecord(proof, hidden, 'preserve-current').changes, ['.garage-section-nav']);
  assert.equal(withWideColorGeometry(old, { ...reviewed, boxes: hidden.boxes }), null);
  assert.equal(withWideColorGeometry(old, { ...reviewed, locale: 'zh-TW' }), null);
  for (const other of [
    { ...old, surface: 'studio' }, { ...old, surface: 'countdown' },
    { ...old, viewport: { width: 844, height: 390, dpr: 1 } },
    { ...old, mode: 'time' },
  ]) assert.equal(withWideColorGeometry(other, other), null);
});

test('the independently captured phone HUD applies only to the 390px portrait case', () => {
  const boxes = Object.fromEntries(['.speedometer', '#flight-state', '.altitude-stat', '.fuel-stat', '#race-route-map', '.protected-control'].map(selector => [selector, box()]));
  const old = { ...baseline, surface: 'flight', phase: 'racing', viewport: { width: 390, height: 844, dpr: 1 }, boxes };
  const reviewed = { ...old, boxes: { ...boxes, '.speedometer': box(.1), '.protected-control': box(.4) } };
  const proof = withPortraitColorGeometry(old, reviewed);
  assert.deepEqual(compareVisualRecord(proof, reviewed, 'preserve-current').changes, ['.protected-control']);
  assert.deepEqual(compareVisualRecord(proof, { ...proof, boxes: { ...proof.boxes, '.speedometer': null } }, 'preserve-current').changes, ['.speedometer']);
  assert.equal(withPortraitColorGeometry(old, { ...reviewed, track: 'neon' }), null);
  for (const [width, height] of [[320, 568], [820, 1180], [844, 390], [1440, 900]]) {
    const other = { ...old, viewport: { width, height, dpr: 1 } };
    assert.equal(withPortraitColorGeometry(other, other), null);
  }
});


test('the narrow landscape snapshot preserves viewport identity and unrelated controls', () => {
  const boxes = Object.fromEntries(['.speedometer', '#flight-state', '.altitude-stat', '.fuel-stat', '#race-route-map', '#pause-button'].map(selector => [selector, box()]));
  const old = { ...baseline, surface: 'flight', phase: 'racing', viewport: { width: 844, height: 390, dpr: 1 }, boxes };
  const reviewed = { ...old, boxes: { ...boxes, '.speedometer': box(.1), '#pause-button': box(.4) } };
  const proof = withLandscapeColorGeometry(old, reviewed);
  assert.deepEqual(compareVisualRecord(proof, reviewed, 'preserve-current').changes, ['#pause-button']);
  assert.equal(withLandscapeColorGeometry(old, { ...reviewed, viewport: { ...reviewed.viewport, dpr: .25 } }), null);
  for (const [width, height] of [[390, 844], [740, 360], [1024, 768], [1440, 900]]) {
    const other = { ...old, viewport: { width, height, dpr: 1 } };
    assert.equal(withLandscapeColorGeometry(other, other), null);
  }
});


test('the collapsed portrait receipt relocates the ordinary result summary but still checks the action buttons', () => {
  const boxes = { '.overlay-summary': box(), '#overlay-title': box(), '#result-stats': box(), '#again-button': box() };
  const old = { ...baseline, surface: 'results-ordinary', phase: 'finished', viewport: { width: 390, height: 844, dpr: 1 }, boxes };
  const reviewed = { ...old, boxes: { ...boxes, '.overlay-summary': box(.07), '#again-button': null } };
  const proof = withPortraitReceiptGeometry(old, reviewed);
  assert.deepEqual(compareVisualRecord(proof, reviewed, 'preserve-current').changes, ['#again-button']);
  assert.equal(withPortraitReceiptGeometry({ ...old, surface: 'results' }, { ...reviewed, surface: 'results' }), null);
});

test('portrait Garage anchors only its moved dock, catalog and showroom on the reviewed phone', () => {
  const before = { ...baseline, surface: 'garage', viewport: { width: 390, height: 844, dpr: 1 }, boxes: {
    '#garage-screen': box(), '#garage-preview': box(), '.garage-collection': box(), '.garage-section-nav': box(),
    '#garage-studio-open': box(),
  } };
  const reference = { ...before, boxes: {
    '#garage-preview': box(0, .1), '.garage-collection': box(0, .6), '.garage-section-nav': box(0, .9),
    '#garage-studio-open': box(.2),
  } };
  const reviewed = withPortraitGarageGeometry(before, reference);
  assert.deepEqual(changedGeometry(before.boxes, reviewed.boxes), ['#garage-preview', '.garage-collection', '.garage-section-nav']);
  const unrelated = { ...reviewed, boxes: { ...reviewed.boxes, '#garage-studio-open': box(.4) } };
  assert.deepEqual(compareVisualRecord(reviewed, unrelated, 'preserve-current').changes, ['#garage-studio-open']);
  assert.equal(withPortraitGarageGeometry({ ...before, surface: 'studio' }, reference), null);
  const otherViewport = { width: 320, height: 568, dpr: 1 };
  assert.equal(withPortraitGarageGeometry({ ...before, viewport: otherViewport }, { ...reference, viewport: otherViewport }), null);
});

test('approved snapshots update only listed bounds and still catch shifts, missing controls and metadata drift', async () => {
  const { withReviewedGeometry } = await import('../scripts/motorsport-visual-compare.mjs');
  const chosen = '#track-choose-confirm';
  const stable = '#track-choose-map';
  const old = { ...baseline, surface: 'tracks', boxes: { [chosen]: box(), [stable]: box() } };
  const review = { ...old, boxes: { [chosen]: box(.3) } };
  const proof = withReviewedGeometry(old, review);
  assert.deepEqual(compareVisualRecord(proof, { ...old, boxes: { [chosen]: box(.306), [stable]: box() } }, 'preserve-current').changes, []);
  assert.deepEqual(compareVisualRecord(proof, { ...old, boxes: { [chosen]: box(.32), [stable]: null } }, 'preserve-current').changes, [chosen, stable]);
  assert.deepEqual(compareVisualRecord(proof, { ...old, boxes: { [chosen]: null, [stable]: box(.03) } }, 'preserve-current').changes, [chosen, stable]);
  assert.equal(withReviewedGeometry(old, { ...review, locale: 'zh-TW' }), null);
  assert.equal(withReviewedGeometry(old, { ...review, boxes: { [chosen]: null } }), null);
  assert.equal(withReviewedGeometry(old, { ...review, boxes: { '#other': box() } }), null);
  assert.equal(withReviewedGeometry(old, { ...review, boxes: { '.track-select': box() } }), null);
  assert.equal(withReviewedGeometry(baseline, { ...review, surface: 'home' }), null);
});


test('settled opening proof changes only the existing desktop poster width and rejects wrong width or state', async () => {
  const { withOpenedTrackPosterWidth, hasOpenedTrackPosterWidth } = await import('../scripts/motorsport-visual-compare.mjs');
  const coast = '[data-track="coast"]', rail = '.track-select';
  for (const [width, height, growth] of [[1440, 900, 115.2], [1920, 1080, 144]]) for (const locale of ['en', 'zh-TW']) {
    const old = { ...baseline, locale, surface: 'tracks', viewport: { width, height, dpr: 1 },
      boxes: { [coast]: box(.04, .2, .2, .5), [rail]: box(.04, .2, .9, .5) } };
    const reference = withOpenedTrackPosterWidth(old);
    const actual = { ...reference, appliedTrackPoster: { id: 'coast', applied: true, selected: true, composition: 'wide' } };
    assert.ok(Math.abs(reference.boxes[coast].width * width - .2 * width - growth) < .001);
    assert.deepEqual(reference.boxes[coast], { ...old.boxes[coast], width: reference.boxes[coast].width });
    assert.equal(hasOpenedTrackPosterWidth(reference, actual), true);
    assert.equal(hasOpenedTrackPosterWidth(reference, { ...old, appliedTrackPoster: actual.appliedTrackPoster }), false);
    assert.equal(hasOpenedTrackPosterWidth(reference, { ...actual, appliedTrackPoster: { ...actual.appliedTrackPoster, composition: 'compact' } }), false);
    assert.equal(hasOpenedTrackPosterWidth(reference, { ...actual, appliedTrackPoster: { ...actual.appliedTrackPoster, selected: false } }), false);
    const wrongWidth = { ...actual, boxes: { ...actual.boxes, [coast]: { ...reference.boxes[coast], width: reference.boxes[coast].width + 2 / width } } };
    assert.equal(hasOpenedTrackPosterWidth(reference, wrongWidth), false);
    const wrongRail = { ...actual, boxes: { ...actual.boxes, [rail]: null } };
    assert.deepEqual(compareVisualRecord(reference, wrongRail, 'preserve-current').changes, [rail]);
    assert.equal(withOpenedTrackPosterWidth({ ...old, viewport: { width: 844, height: 390, dpr: 1 } }), null);
    assert.equal(withOpenedTrackPosterWidth({ ...old, track: 'neon' }), null);
  }
});
