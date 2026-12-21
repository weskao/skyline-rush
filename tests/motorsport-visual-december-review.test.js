import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compareVisualRecord } from '../scripts/motorsport-visual-compare.mjs';
import { withDecemberReview, loadDecemberReview } from '../scripts/motorsport-visual-1140487-review.mjs';
import { evidenceLocales, evidenceViewports } from './helpers/motorsport-visual-matrix.mjs';

const box = (x = .1) => ({ x, y: .1, width: .2, height: .2 });
const fixture = (surface, phase, width = 844, height = 390) => ({
  surface, locale: 'en', quality: 'low', track: 'coast', mode: 'classic', phase, carModel: 'roadster2',
  viewport: { width, height, dpr: 1 },
});

test('the December review contains only its 48 scenes and 88 measured selectors, independent of the candidate', () => {
  const source = '1140487469591a2bd93a53d9325482f941c0db2a';
  const preservation = '4e907434cdab9ff80515df560c9756b443c3d544';
  const gallery = 'f81b7a85f244cfdefd541e787e1a8bd16b31fac7';
  const expected = new Set(evidenceViewports.flatMap(({ width, height }) => evidenceLocales.map(locale => `${width}x${height}/${locale}`)));
  assert.equal(loadDecemberReview(preservation, source, 'redesign', gallery, expected), null);
  assert.throws(() => loadDecemberReview(preservation, source, 'preserve-current', gallery, expected), /independent/);
  const review = loadDecemberReview(preservation, 'a'.repeat(40), 'preserve-current', gallery, expected);
  assert.equal(review.byScene.size, 48);
  assert.equal([...review.byScene.values()].flatMap(r => Object.keys(r.boxes)).length, 88);
  assert.equal(review.byScene.has('844x390/en/home'), false);
  const omitted = [...review.byScene.entries()].flatMap(([scene, r]) =>
    Object.keys(r.boxes).filter(s => r.boxes[s] === null).map(s => [scene, s]));
  assert.deepEqual(omitted, [
    ['844x390/en/countdown', '.telemetry'],
    ['844x390/zh-TW/countdown', '.telemetry'],
  ]);
});

test('reviewed geometry does not hide a missing tick, unapproved box or different scene', () => {
  const tick = '.speed-ticks > i:first-of-type';
  const before = { ...fixture('race', 'racing'), boxes: { [tick]: box(), '#race-route-map': box() } };
  const reviewed = { ...before, boxes: { [tick]: box(.5) } };
  const candidate = { ...before, boxes: { [tick]: box(.5), '#race-route-map': box() } };
  const calibrated = withDecemberReview(before, reviewed, candidate);
  assert.deepEqual(compareVisualRecord(calibrated, candidate, 'preserve-current').changes, []);
  assert.deepEqual(compareVisualRecord(calibrated,
    { ...candidate, boxes: { [tick]: null, '#race-route-map': box(.7) } }, 'preserve-current').changes,
    [tick, '#race-route-map']);
  assert.equal(withDecemberReview(before, reviewed, { ...candidate, boxes: {} }), null);
  assert.equal(withDecemberReview(before, { ...reviewed, locale: 'zh-TW' }, candidate), null);
  assert.equal(withDecemberReview(before, { ...reviewed, boxes: { '#race-route-map': box(.5) } }, candidate), null);
});

test('the two null Countdown wrappers still require successful, in-bounds capture of the real instruments', () => {
  const before = { ...fixture('countdown', 'countdown'), boxes: { '.telemetry': box() } };
  const reference = { ...before, boxes: { '.telemetry': null } };
  const instruments = { '.speedometer': box(), '.fuel-stat': box(), '#race-route-map': box() };
  const candidate = { ...reference, countdownInstruments: instruments };
  assert.deepEqual(withDecemberReview(before, reference, candidate).boxes, reference.boxes);
  assert.equal(withDecemberReview(before, reference, reference), null);
  for (const selector of Object.keys(instruments)) {
    assert.equal(withDecemberReview(before, reference, {
      ...candidate, countdownInstruments: { ...instruments, [selector]: null },
    }), null);
    assert.equal(withDecemberReview(before, reference, {
      ...candidate, countdownInstruments: { ...instruments, [selector]: box(.9) },
    }), null);
  }
  const matchingPhone = (record) => ({ ...record, viewport: { width: 390, height: 844, dpr: 1 } });
  assert.equal(withDecemberReview(matchingPhone(before), matchingPhone(reference), matchingPhone(candidate)), null);
});

test('the approved prestart rule hides only the in-bounds countdown minimap', () => {
  const before = { ...fixture('countdown', 'countdown'), boxes: { '.telemetry': box() } };
  const reference = { ...before, boxes: { '.telemetry': null } };
  const instruments = { '.speedometer': box(), '.fuel-stat': box(), '#race-route-map': null };
  const candidate = { ...reference, countdownInstruments: instruments, prestartMinimapBox: box() };
  assert.deepEqual(withDecemberReview(before, reference, candidate)?.boxes, reference.boxes);
  for (const map of [null, box(.9)]) {
    assert.equal(withDecemberReview(before, reference, { ...candidate, prestartMinimapBox: map }), null);
  }
  assert.equal(withDecemberReview(before, reference, {
    ...candidate, countdownInstruments: { ...instruments, '#race-route-map': box() },
  }), null);
  assert.equal(withDecemberReview(before, reference, {
    ...candidate, countdownInstruments: { ...instruments, '.speedometer': null },
  }), null);
});

test('Pocket HUD approval layers only thirteen boxes in the four explicitly approved scenes', async () => {
  const { loadPocketHudReview, withDecemberReview } = await import('../scripts/motorsport-visual-1140487-review.mjs');
  const preserve = '4e907434cdab9ff80515df560c9756b443c3d544';
  const modes = 'f81b7a85f244cfdefd541e787e1a8bd16b31fac7';
  const head = 'fc7ef0e516759ad817539f4f62006df84134426f';
  const expected = new Set(['320x568/en', '320x568/zh-TW']);
  const review = loadPocketHudReview(preserve, head, 'preserve-current', modes, expected);
  const selectors = {
    '320x568/en/countdown': ['#countdown', '#countdown-label', '#countdown-number'],
    '320x568/en/race': ['.speed-number', '.speed-ticks', '.speed-ticks > i:first-of-type', '.speed-ticks > i:nth-of-type(12)', '.speedometer'],
    '320x568/en/flight': ['.speedometer'],
    '320x568/zh-TW/countdown': ['#countdown', '#countdown-label', '#countdown-number', '.telemetry'],
  };
  assert.deepEqual([...review.byScene.keys()].sort(), Object.keys(selectors).sort());
  for (const [key, record] of review.byScene) {
    assert.deepEqual(Object.keys(record.boxes).sort(), selectors[key]);
    const untouched = { x: .1, y: .1, width: .1, height: .1 };
    const before = { ...record, boxes: Object.fromEntries(selectors[key].map(selector => [selector, untouched])) };
    before.boxes['#race-route-map'] = untouched;
    const merged = withDecemberReview(before, record, before);
    assert.deepEqual(merged.boxes, { ...record.boxes, '#race-route-map': untouched });
    assert.notDeepEqual(merged.boxes, before.boxes, 'must keep comparing against fixed reviewed values, not the new candidate');
    const missing = { ...before, boxes: { ...before.boxes } };
    delete missing.boxes[selectors[key][0]];
    assert.equal(withDecemberReview(before, record, missing), null, 'missing candidate boxes remain failures');
  }
  assert.equal(loadPocketHudReview(preserve, head, undefined, modes, expected), null, 'the original design must not change');
  assert.equal(loadPocketHudReview(preserve, head, 'preserve', modes, expected), null, 'legacy preservation behavior must not change');
  assert.throws(() => loadPocketHudReview(preserve, review.sha, 'preserve-current', modes, expected), /independent/);
});
