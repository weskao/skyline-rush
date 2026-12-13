import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { GARAGE_DEVICES, GARAGE_TABS, deviceFold } from './helpers/garage-device-matrix.js';
import { garageNavPlacement, resolveGarageLayoutTier } from '../src/garage-device-layout.ts';

const input = d => ({ width: d.width, height: d.height, coarse: d.touch, fold: deviceFold(d) });

test('the QA matrix covers all nine device classes and every required viewport', () => {
  assert.deepEqual([...new Set(GARAGE_DEVICES.map(d => d.deviceClass))].sort(), [
    'desktop', 'foldable-folded', 'foldable-segmented', 'foldable-unfolded', 'mobile-landscape', 'mobile-portrait',
    'tablet-landscape', 'tablet-portrait', 'ultrawide',
  ]);
  const sizes = GARAGE_DEVICES.map(d => `${d.width}x${d.height}`);
  for (const size of ['1440x810', '1440x900', '1920x1080', '2100x900', '2560x1080', '3440x1440', '320x568', '360x800',
    '390x844', '430x932', '844x390', '932x430', '820x1180', '1180x820', '1366x1024', '884x780', '884x720'])
    assert.ok(sizes.includes(size), size);
  assert.deepEqual(GARAGE_DEVICES.filter(d => d.segments).map(d => d.axis), ['vertical', 'horizontal']);
  assert.equal(GARAGE_DEVICES.length * GARAGE_TABS.length, 114);
});

test('each device resolves to the layout tier and tab placement the browser spec expects', () => {
  const expected = {
    desktop: ['desktop', 'desktop'], ultrawide: ['ultrawide', 'desktop'], 'mobile-portrait': ['mobile-portrait', 'dock'],
    'mobile-landscape': ['mobile-landscape', 'catalog'], 'tablet-portrait': ['tablet-portrait', 'catalog'],
    'tablet-landscape': ['tablet-landscape', 'catalog'], 'foldable-folded': ['mobile-portrait', 'dock'],
    'foldable-unfolded': ['square', 'catalog'], 'foldable-segmented': ['segmented', 'catalog'],
  };
  for (const d of GARAGE_DEVICES)
    assert.deepEqual([resolveGarageLayoutTier(input(d)), garageNavPlacement(input(d))], expected[d.deviceClass], d.id);
});

test('segments leave a hinge gap and stay inside the viewport', () => {
  for (const d of GARAGE_DEVICES.filter(item => item.segments)) {
    const [a, b] = d.segments;
    if (d.axis === 'vertical') assert.ok(a.left + a.width < b.left && b.left + b.width <= d.width, d.id);
    else assert.ok(a.top + a.height < b.top && b.top + b.height <= d.height, d.id);
  }
});

test('the browser matrix spec runs every device and tab and checks tier, tabs, targets, overflow and hinge', () => {
  const spec = readFileSync(new URL('./garage-device-matrix-browser.spec.js', import.meta.url), 'utf8');
  for (const needle of ['GARAGE_DEVICES', 'GARAGE_TABS', 'data-garage-layout', 'data-garage-nav', "'aria-pressed', 'true'",
    'toBeGreaterThanOrEqual(44)', 'scrollWidth', 'crossesHinge', 'GARAGE_QA_SCREENSHOTS', 'implementation-qa', 'catalogColumns'])
    assert.ok(spec.includes(needle), needle);
});
