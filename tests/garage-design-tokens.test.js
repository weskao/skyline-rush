import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { GARAGE_BRAND, GARAGE_SELECTION, contrastRatio } from '../src/garage-design-tokens.ts';

const css = name => readFileSync(new URL(`../src/${name}`, import.meta.url), 'utf8');
const tokenCss = css('garage-design-tokens.css');
const declared = name => tokenCss.match(new RegExp(`${name}:\\s*([^;]+);`))?.[1].trim();

test('brand palette matches the approved Garage contract', () => {
  assert.deepEqual(GARAGE_BRAND, {
    base: '#08121c', panel: '#142431', action: '#ff8248', selection: '#6de6f4', ink: '#eaf4ff',
  });
  for (const [key, value] of Object.entries(GARAGE_BRAND)) assert.equal(declared(`--garage-${key}`), value, key);
});

test('selection tokens are cyan and declared once in the shared stylesheet', () => {
  assert.equal(declared('--garage-select-edge'), 'var(--garage-selection)');
  assert.equal(declared('--garage-select-face'), GARAGE_SELECTION.face);
  assert.equal(declared('--garage-select-ink'), GARAGE_SELECTION.ink);
  assert.equal(declared('--garage-select-rail'), 'inset 0 -3px var(--garage-select-edge)');
});

test('core text and state colours meet WCAG contrast on the Garage surfaces', () => {
  assert.ok(contrastRatio(GARAGE_BRAND.ink, GARAGE_BRAND.base) >= 7);
  assert.ok(contrastRatio(GARAGE_BRAND.ink, GARAGE_BRAND.panel) >= 7);
  assert.ok(contrastRatio(GARAGE_BRAND.action, GARAGE_BRAND.base) >= 4.5);
  assert.ok(contrastRatio(GARAGE_BRAND.selection, GARAGE_BRAND.panel) >= 3);
  for (const stop of GARAGE_SELECTION.faceStops) assert.ok(contrastRatio(GARAGE_SELECTION.ink, stop) >= 4.5, stop);
  assert.equal(contrastRatio('#000000', '#ffffff').toFixed(1), '21.0');
});

test('the showroom camera switch marks its pressed state with the same selection treatment', () => {
  for (const file of ['garage-portrait-navigation.css', 'motorsport-reference-finish.css']) {
    for (const [, body] of css(file).matchAll(/#garage-showroom-switch\[aria-pressed="true"\][^{]*\{([^}]*)\}/g))
      assert.match(body, /border-color:\s*var\(--garage-select-edge\)/, file);
  }
});

test('the Garage panel loads the shared token stylesheet', () => {
  assert.match(css('GaragePanel.vue'), /<style src="\.\/garage-design-tokens\.css"><\/style>/);
});

test('Trial Shop, Collection and rim filter chips share the same selected edge and face', () => {
  const shared = css('garage-hud-tab.css');
  const selectors = '.demo-filters > .garage-hud-tab,\n.collection-filters > .garage-hud-tab,';
  assert.ok(shared.includes(selectors));
  const filterRule = shared.slice(shared.indexOf(selectors)).split('}')[0];
  assert.match(filterRule, /--tab-accent: var\(--garage-select-edge\);/);
  assert.match(filterRule, /--tab-selected-face: var\(--garage-select-face\);/);
  assert.match(css('Wave3DemoCollection.vue'), /<nav class="collection-filters"[^]*?<GarageHudTab v-for="state in filters"/);
  assert.match(css('GarageWheelRims.vue'), /\.rim-options button\[aria-pressed="true"\] \{[^}]*var\(--garage-select-edge\)[^}]*var\(--garage-select-face\)/);
});
