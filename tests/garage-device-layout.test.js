import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolveFoldableLayout } from '../src/foldable-layout.ts';
import {
  GARAGE_LAYOUT_TIERS, resolveGarageLayoutTier, garageNavPlacement, garageSegmentPanes,
} from '../src/garage-device-layout.ts';

const tier = (width, height, extra = {}) => resolveGarageLayoutTier({ width, height, coarse: false, fold: null, ...extra });

// The QA matrix from the overhaul brief: CSS viewports, never device names.
const MATRIX = [
  ['desktop', [[1440, 810], [1440, 900], [1920, 1080]]],
  ['ultrawide', [[2100, 900], [2560, 1080], [3440, 1440]]],
  ['mobile-portrait', [[320, 568], [360, 800], [390, 844], [430, 932]]],
  ['mobile-landscape', [[844, 390], [932, 430]]],
  ['tablet-portrait', [[820, 1180]]],
  ['tablet-landscape', [[1180, 820], [1366, 1024]]],
  ['square', [[884, 780]]],
];

test('every QA viewport resolves to its layout tier from size and aspect alone', () => {
  for (const [expected, sizes] of MATRIX) {
    for (const [width, height] of sizes) assert.equal(tier(width, height), expected, `${width}x${height}`);
  }
  assert.ok(MATRIX.every(([name]) => GARAGE_LAYOUT_TIERS.includes(name)));
});

test('a folded cover display shares the phone portrait tier instead of a device-name special case', () => {
  assert.equal(tier(360, 800, { coarse: true }), 'mobile-portrait');
  assert.equal(tier(300, 640, { coarse: true }), 'mobile-portrait');
});

test('segment data wins over size for both hinge directions, and invalid segments fall back gracefully', () => {
  const vertical = resolveFoldableLayout({ width: 884, height: 720 },
    [{ left: 0, top: 0, width: 430, height: 720 }, { left: 454, top: 0, width: 430, height: 720 }]);
  const horizontal = resolveFoldableLayout({ width: 884, height: 720 },
    [{ left: 0, top: 0, width: 884, height: 348 }, { left: 0, top: 372, width: 884, height: 348 }]);
  assert.equal(tier(884, 720, { fold: vertical }), 'segmented');
  assert.equal(tier(884, 720, { fold: horizontal }), 'segmented');
  assert.equal(tier(884, 720, { fold: null }), 'square');
});

test('segmented panes keep the live preview and the controls on opposite sides of the hinge', () => {
  const vertical = resolveFoldableLayout({ width: 884, height: 720 },
    [{ left: 0, top: 0, width: 430, height: 720 }, { left: 454, top: 0, width: 430, height: 720 }]);
  const horizontal = resolveFoldableLayout({ width: 884, height: 720 },
    [{ left: 0, top: 0, width: 884, height: 348 }, { left: 0, top: 372, width: 884, height: 348 }]);
  for (const fold of [vertical, horizontal]) {
    const { preview, controls } = garageSegmentPanes(fold);
    const overlaps = (a, b) => a.left < b.left + b.width && b.left < a.left + a.width && a.top < b.top + b.height && b.top < a.top + a.height;
    assert.equal(overlaps(preview, fold.hinge), false, `${fold.axis} preview clears the hinge`);
    assert.equal(overlaps(controls, fold.hinge), false, `${fold.axis} controls clear the hinge`);
    assert.equal(overlaps(preview, controls), false, `${fold.axis} panes are distinct`);
  }
  // Same pane roles as Home: vertical keeps controls on the left, horizontal keeps them below.
  assert.equal(garageSegmentPanes(vertical).controls.left, 0);
  assert.equal(garageSegmentPanes(horizontal).controls.top, 372);
});

test('narrow touch portraits all dock the six tabs in one place, including 320 and 360 px', () => {
  for (const [width, height] of [[320, 568], [360, 800], [390, 844], [430, 932]]) {
    assert.equal(garageNavPlacement({ width, height, coarse: true, fold: null }), 'dock', `${width}x${height}`);
  }
  // Desktop keeps its top dock; landscape phones and segmented panes keep the catalog rail.
  assert.equal(garageNavPlacement({ width: 1440, height: 900, coarse: false, fold: null }), 'desktop');
  assert.equal(garageNavPlacement({ width: 844, height: 390, coarse: true, fold: null }), 'catalog');
  const fold = resolveFoldableLayout({ width: 360, height: 844 },
    [{ left: 0, top: 0, width: 360, height: 410 }, { left: 0, top: 434, width: 360, height: 410 }]);
  assert.equal(garageNavPlacement({ width: 360, height: 844, coarse: true, fold }), 'catalog');
  // A mouse-driven narrow window keeps the existing inline rail.
  assert.equal(garageNavPlacement({ width: 390, height: 844, coarse: false, fold: null }), 'catalog');
});

test('the Garage panel reads its navigation placement from the shared resolver', () => {
  const panel = readFileSync(new URL('../src/GaragePanel.vue', import.meta.url), 'utf8');
  const observer = readFileSync(new URL('../src/garage-layout-observer.ts', import.meta.url), 'utf8');
  assert.match(panel, /useGarageLayout\(\)/);
  assert.match(observer, /garageNavPlacement\(input\)/);
  assert.match(observer, /resolveGarageLayoutTier\(input\)/);
  assert.match(panel, /data-garage-layout/);
  assert.doesNotMatch(panel, /min-width: 390px\) and \(max-width: 550px\)/, 'no second copy of the portrait breakpoint');
});
