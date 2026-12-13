import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const store = readFileSync(new URL('../src/wave3-demo-store.css', import.meta.url), 'utf8');
const after = (marker, from = 0) => store.slice(store.indexOf(marker, from));

test('wide Trial Shop categories read as one divided list with a full cyan plate for the selection', () => {
  const wide = after('@container (min-width: 730px) {\n  .demo-showroom { grid-template-columns: minmax(110px, 16%)');
  assert.match(wide, /\.demo-filters \{[^}]*gap: 0;/);
  assert.match(wide, /\.demo-filters button \{[^}]*border-color: transparent;[^}]*border-block-end-color: #2f5a7066;[^}]*border-radius: 2px 8px 2px 8px;/);
  assert.match(wide, /\.demo-filters button\[aria-pressed="true"\] \{[^}]*border-color: var\(--garage-select-edge\);[^}]*box-shadow: var\(--garage-select-rail\), var\(--garage-select-glow\);/);
  assert.doesNotMatch(wide.slice(0, wide.indexOf('}\n@media')), /box-shadow: inset 3px 0 var\(--garage-select-edge\)/, 'no thin left rail only');
});

test('landscape phones put the categories in a side column so the offers keep the short screen height', () => {
  const landscape = after('@media (max-height: 500px) and (orientation: landscape) {\n  .demo-checkout, .demo-filters { position: static; }');
  const block = landscape.slice(0, landscape.indexOf('\n}\n') + 3);
  assert.match(block, /@container \(min-width: 560px\) \{[^@]*grid-template-columns: minmax\(118px, 22%\) minmax\(0, 1fr\) minmax\(148px, 30%\);/);
  assert.match(block, /grid-template-areas: 'filters catalog checkout';/);
  assert.match(block, /@container \(min-width: 560px\) \{[^@]*\.demo-filters \{[^}]*grid-template-columns: minmax\(0, 1fr\);[^}]*gap: 0;/);
  assert.match(block, /@container \(min-width: 560px\) \{[^@]*\.demo-filters button \{[^}]*min-height: 44px;[^}]*text-align: start;/);
  // Narrower landscape storefronts keep the existing two-row category grid above the offers.
  assert.match(block, /@container \(min-width: 410px\) and \(max-width: 559\.98px\)/);
});

test('the stacked-icon rule for the landscape category row does not reach the side column', () => {
  assert.match(store, /@media \(orientation: landscape\) and \(max-height: 500px\) \{\s*@container \(max-width: 559\.98px\) \{\s*\.demo-filters button > \.collectible-icon \{ display: block; margin: 0 auto 1px; \}/);
});

test('the wheel-rim shelf sits beside the landscape category column, not under it', () => {
  assert.match(store, /@media \(max-height: 500px\) and \(orientation: landscape\) \{\s*@container \(min-width: 560px\) \{\s*\.demo-showroom\[data-rim-store\] \{ grid-template-columns: minmax\(118px, 22%\) minmax\(0, 1fr\); grid-template-areas: 'filters checkout'; \}/);
});

test('portrait phones follow the concept: category column on the left, offers as rows beside it', () => {
  const portrait = store.slice(store.indexOf('/* Concept board (portrait phone)'));
  assert.ok(portrait.length > 40, 'portrait concept block exists');
  assert.match(portrait, /@media \(max-width: 600px\) and \(orientation: portrait\) \{\s*@container \(min-width: 280px\) \{/);
  assert.match(portrait, /\.demo-showroom \{ grid-template-columns: minmax\(88px, 30%\) minmax\(0, 1fr\); grid-template-areas: 'checkout checkout' 'filters catalog';/);
  assert.match(portrait, /\.demo-showroom\[data-rim-store\] \{[^}]*grid-template-areas: 'filters checkout';/);
  assert.match(portrait, /\.demo-filters:has\(> \[data-rim-open-store\]\) \{ grid-template-columns: minmax\(0, 1fr\);/, 'beats the two-row rim grid');
  assert.match(portrait, /\.demo-filters:has\(> \[data-rim-open-store\]\) > button \{[^}]*min-height: 44px;/);
  assert.match(portrait, /\.demo-catalog \{ grid-template-columns: minmax\(0, 1fr\);/);
  assert.match(portrait, /\.demo-item-preview \{[^}]*grid-template-areas: 'art name' 'art state' 'art price';/);
  assert.match(portrait, /:deep\(\.garage-vfx-art\) \{ grid-area: art; width: 64px; height: 64px;/);
});
