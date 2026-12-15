import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Owner, 2026-12-15: a selected tab widens to show its label and folds back when deselected.
// expandOnSelect is opt-in (default false) so every other HUD tab keeps its fixed footprint.
const read = path => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8');

test('expandOnSelect defaults to false and only the Effects category tabs opt in', () => {
  const tab = read('GarageHudTab.vue');
  assert.match(tab, /withDefaults\(defineProps<\{ expandOnSelect\?: boolean \}>\(\), \{ expandOnSelect: false \}\)/);
  assert.match(tab, /:data-expand-on-select="expandOnSelect \|\| undefined"/, 'no attribute unless opted in');
  assert.match(read('GarageSkinCatalog.vue'), /<GarageHudTab v-for="category in displayCategories" :key="category" expand-on-select/);
  for (const host of ['GaragePanel.vue', 'GarageSourceArtGallery.vue', 'Wave3DemoStore.vue', 'Wave3DemoCollection.vue'])
    assert.doesNotMatch(read(host), /expand-on-select|expandOnSelect/, host);
});

test('the label opens by its grid track, animated only when motion is allowed', () => {
  const css = read('garage-hud-tab.css');
  assert.match(css, /\[data-expand-on-select\] > \.garage-hud-tab-label \{ grid-template-columns: var\(--tab-label-idle, 0fr\); \}/);
  assert.match(css, /\[data-expand-on-select\]:is\(\[aria-pressed="true"\], \[aria-current="true"\]\) > \.garage-hud-tab-label \{\s*grid-template-columns: var\(--tab-label-selected, 1fr\);/);
  assert.match(css, /\.garage-hud-tab-label-text \{ min-inline-size: 0; overflow: hidden;/, 'a folded label takes no width');
  const motion = css.slice(css.indexOf('@media (prefers-reduced-motion: no-preference)'));
  assert.match(motion, /\[data-expand-on-select\] > \.garage-hud-tab-label \{\s*transition: grid-template-columns var\(--tab-duration\) var\(--tab-ease\);/);
});
