import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const source = name => readFileSync(new URL(`../src/${name}`, import.meta.url), 'utf8');
const minHeight = (text, selector) => {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const body = text.match(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`))?.[1] ?? '';
  return Number(body.match(/min-height:\s*(\d+)px/)?.[1] ?? 0);
};

test('Garage tabs, dock tabs, shop, collection and rim controls keep 44px touch targets', () => {
  assert.ok(minHeight(source('garage-section-layout.css'), '#garage-screen .garage-section-nav button') >= 44);
  assert.ok(minHeight(source('garage-portrait-navigation.css'), '#garage-screen #garage-portrait-nav .garage-section-nav button') >= 44);
  assert.ok(minHeight(source('wave3-demo-store.css'), 'button') >= 44);
  assert.ok(minHeight(source('Wave3DemoCollection.vue'), 'button') >= 44);
  assert.ok(minHeight(source('GarageWheelRims.vue'), '.wheel-shop button') >= 44);
  assert.match(source('StoreActionButton.vue'), /min-height:\s*44px/);
});

test('Garage motion is opt-in and the shop and collection stop motion under reduced motion', () => {
  assert.match(source('garage-interaction-feedback.css'), /@media \(prefers-reduced-motion: no-preference\)/);
  assert.match(source('garage-section-layout.css'), /@media \(prefers-reduced-motion: reduce\)/);
  for (const file of ['wave3-demo-store.css', 'Wave3DemoCollection.vue'])
    assert.match(source(file), /prefers-reduced-motion: reduce\)\s*\{[^}]*animation: none !important/, file);
});

test('Garage keyboard focus stays visible and distinct from the cyan selection rail', () => {
  assert.match(source('wave3-demo-store.css'), /button:focus-visible\s*\{\s*outline: 3px solid/);
  assert.match(source('Wave3DemoCollection.vue'), /button:focus-visible\s*\{\s*outline: 3px solid/);
  assert.match(source('motorsport-reference-finish.css'), /\.garage-section-nav button:focus-visible\s*\{\s*outline: 2px solid #d6f8ff/);
});
