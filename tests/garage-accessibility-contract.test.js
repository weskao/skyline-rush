import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const source = name => readFileSync(new URL(`../src/${name}`, import.meta.url), 'utf8');
const minHeight = (text, selector) => {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const body = text.match(new RegExp(`^\\s*${escaped}\\s*\\{([^}]*)\\}`, 'm'))?.[1] ?? '';
  return Number(body.match(/min-(?:height|block-size):\s*(\d+)px/)?.[1] ?? 0);
};

test('Garage tabs, dock tabs, shop, collection and rim controls keep 44px touch targets', () => {
  assert.match(source('garage-hud-tab.css'), /button\.garage-hud-tab \{[^}]*min-inline-size: 44px;[^}]*min-block-size: 44px;/);
  assert.ok(minHeight(source('garage-portrait-navigation.css'), '#garage-screen #garage-portrait-nav .garage-section-nav button') >= 44);
  assert.ok(minHeight(source('wave3-demo-store.css'), 'button') >= 44);
  assert.ok(minHeight(source('Wave3DemoCollection.vue'), 'button') >= 44);
  const rim = source('wheel-rim-showroom.css');
  assert.ok(minHeight(rim, '.rim-card') >= 44, 'rim catalog cards meet the touch minimum');
  assert.ok(minHeight(rim, '.wheel-shop[data-rim-panel="garage"] .rim-card') >= 44, 'compact Garage cards meet the same minimum');
  assert.ok(minHeight(source('GarageEquipButton.vue'), '.garage-skin-action') >= 44);
  assert.match(source('StoreActionButton.vue'), /min-height:\s*44px/);
});

test('Garage motion is opt-in and the shop and collection stop motion under reduced motion', () => {
  assert.match(source('garage-interaction-feedback.css'), /@media \(prefers-reduced-motion: no-preference\)/);
  assert.match(source('garage-section-layout.css'), /@media \(prefers-reduced-motion: reduce\)/);
  for (const file of ['wave3-demo-store.css', 'Wave3DemoCollection.vue'])
    assert.match(source(file), /prefers-reduced-motion: reduce\)\s*\{[^}]*animation: none !important/, file);
});

test('Garage keyboard focus stays visible and distinct from selection', () => {
  for (const file of ['wave3-demo-store.css', 'Wave3DemoCollection.vue'])
    assert.match(source(file), /button:not\(\.garage-hud-tab\):focus-visible\s*\{\s*outline: 3px solid/);
  const tabs = source('garage-hud-tab.css');
  assert.match(tabs, /button\.garage-hud-tab:focus-visible\s*\{\s*outline: 2px solid var\(--tab-focus\)/);
  assert.match(tabs, /button\.garage-hud-tab:focus-visible::after \{[^}]*box-shadow: inset 0 2px var\(--tab-focus\)/);
  assert.match(tabs, /\[aria-current="true"\]\):focus-visible \{ outline-color: HighlightText; \}/);
});

test('wheel purchase and cancellation reuse the accessible Effects action component', () => {
  const wheels = source('GarageWheelRims.vue');
  for (const action of ['data-rim-review', 'data-rim-confirm', '@click="cancel"']) {
    assert.match(wheels, new RegExp('<GarageEquipButton[^>]+\\s' + action));
  }
  assert.match(source('GarageEquipButton.vue'), /\.garage-skin-action:focus-visible\s*\{\s*outline:/);
});
