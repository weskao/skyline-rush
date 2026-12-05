import { test } from 'node:test';
import assert from 'node:assert/strict';
import { changedGeometry, compareVisualRecord, expectedStage17Change, geometryMeasurements } from '../scripts/motorsport-visual-compare.mjs';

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
