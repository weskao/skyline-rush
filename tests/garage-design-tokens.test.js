import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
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

test('every selected Garage tab uses the shared cyan selection tokens, never a warm action edge', () => {
  const files = readdirSync(new URL('../src/', import.meta.url)).filter(name => name.endsWith('.css'));
  const offenders = [];
  let rules = 0;
  for (const file of files) {
    for (const [, selector, body] of css(file).matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      if (!/\.garage-section-nav[^,{]*(?<!:not\()\[aria-pressed="true"\]/.test(selector)) continue;
      if (/Highlight|^\s*$/.test(body) || !/(background|border-color|box-shadow|color)\s*:/.test(body)) continue;
      rules += 1;
      const paint = body.match(/(?:background|border-color|box-shadow|(?<!-)color)\s*:[^;]+/g) ?? [];
      for (const declaration of paint)
        if (!/var\(--garage-select-|var\(--garage-tab-top-edge/.test(declaration)) offenders.push(`${file}: ${declaration.trim()}`);
    }
  }
  assert.ok(rules >= 5, `found ${rules} selected-tab rules`);
  assert.deepEqual(offenders, []);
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
  const sources = {
    'wave3-demo-store.css': /\.demo-filters button\[aria-pressed="true"\]/,
    'Wave3DemoCollection.vue': /\.collection-filters button\[aria-pressed="true"\]/,
    'GarageWheelRims.vue': /\.rim-options button\[aria-pressed="true"\]/,
  };
  for (const [file, pattern] of Object.entries(sources)) {
    const bodies = [...css(file).matchAll(/([^{}]+)\{([^{}]*)\}/g)]
      .filter(([, selector, body]) => pattern.test(selector) && !/Highlight/.test(body)).map(([, , body]) => body);
    assert.ok(bodies.length > 0, file);
    for (const body of bodies) {
      for (const declaration of body.match(/(?:background(?:-color)?|border-color|box-shadow)\s*:[^;]+/g) ?? [])
        assert.match(declaration, /var\(--garage-select-/, `${file}: ${declaration}`);
    }
  }
});
