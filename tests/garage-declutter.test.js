import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Wes, 2026-12-15: fewer words and buttons on the Garage pages, a fixed Effects category bar,
// denser effect cards and a narrower Trial Shop category rail, modelled on racing-game garages.
const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const panel = read('src/GaragePanel.vue');
const catalog = read('src/GarageSkinCatalog.vue');
const catalogStyle = catalog.slice(catalog.indexOf('<style scoped>'));
const catalogTemplate = catalog.slice(catalog.indexOf('<template>'), catalog.indexOf('<style scoped>'));
const redesign = read('src/garage-studio-redesign.css');
const studioStore = read('src/garage-studio-store.css');
const demoStore = read('src/wave3-demo-store.css');

const rule = (css, selector) => {
  const at = css.indexOf(`${selector} {`);
  assert.notEqual(at, -1, `missing rule ${selector}`);
  return css.slice(at, css.indexOf('}', at) + 1);
};

test('the Effects category bar stays fixed at the top of the catalog on one row', () => {
  assert.match(catalogTemplate, /<div class="garage-vfx-toolbar">\s*<nav class="garage-vfx-index"/);
  const bar = rule(catalogStyle, '.garage-vfx-toolbar');
  assert.match(bar, /position: sticky;/);
  assert.match(bar, /top: 0;/);
  assert.match(bar, /z-index: \d;/);
  assert.match(bar, /background:/, 'cards scroll underneath an opaque bar');
  const nav = rule(catalogStyle, '.garage-vfx-index');
  assert.match(nav, /display: flex;/);
  assert.match(nav, /overflow-x: auto;/, 'a phone scrolls the chips sideways instead of wrapping them');
  const chip = rule(catalogStyle, '.garage-vfx-index button');
  assert.match(chip, /white-space: nowrap;/, 'a label never breaks as "甩尾痕 / 跡"');
  assert.match(chip, /flex: 1 0 auto;/);
  assert.doesNotMatch(catalogStyle, /grid-template-columns: repeat\(3, minmax\(0, 1fr\)\)/, 'no wrapped chip grid on short screens');
});

test('the Effects page drops text that the cards already explain and keeps the terms behind an info button', () => {
  assert.match(catalogTemplate, /<h3 id="garage-vfx-catalog-heading" class="garage-visually-hidden">/);
  assert.match(catalogTemplate, /<span id="garage-vfx-index-label" class="garage-visually-hidden">/);
  assert.match(catalogTemplate, /<button id="garage-vfx-info" type="button"[^>]*:aria-expanded="termsOpen"[^>]*aria-controls="garage-vfx-terms"/);
  assert.match(catalogTemplate, /<div v-show="termsOpen" id="garage-vfx-terms"/);
  const terms = catalogTemplate.slice(catalogTemplate.indexOf('id="garage-vfx-terms"'));
  assert.match(terms.slice(0, terms.indexOf('</div>')), /不代表永久擁有|免費試用/, 'the trial terms stay one tap away');
  assert.equal((catalogTemplate.match(/特效僅改變外觀/g) ?? []).length, 1, 'the cosmetic note appears once, in the terms');
  assert.ok(rule(catalogStyle, '.garage-vfx-info').includes('44px'), 'the info button keeps a 44px target');
  const effects = panel.slice(panel.indexOf(`<section v-show="section === 'effects'">`), panel.indexOf(`<section v-show="section === 'missions'">`));
  assert.doesNotMatch(effects, /garage-cosmetic/, 'the catalog terms carry the performance note');
  assert.match(effects, /<p v-if="GARAGE_RELEASE_MODE === 'coming-soon'" class="garage-coming">/);
});

test('effect cards and the current loadout share one dense grid that adds columns with width', () => {
  assert.doesNotMatch(catalogStyle, /:has\(> li:nth-child\(4\):last-child\)/, 'four cards are not blown up to a 2x2 block');
  const cards = rule(catalogStyle, '.garage-vfx-category ul');
  const loadout = rule(catalogStyle, '.garage-vfx-loadout-grid');
  for (const grid of [cards, loadout]) assert.match(grid, /grid-template-columns: repeat\(auto-fill, minmax\(min\(100%, var\(--garage-vfx-card-min\)\), 1fr\)\);/);
  assert.match(rule(catalogStyle, '.garage-vfx-catalog'), /--garage-vfx-card-min: 112px;/);
  assert.match(catalogStyle, /--garage-vfx-card-min: 96px;/, 'narrow screens fit three columns');
});

test('a category jump lands its heading below the fixed bar', () => {
  const jump = catalog.slice(catalog.indexOf('function jumpToCategory'), catalog.indexOf('const isPreviewActive'));
  assert.match(jump, /\.garage-vfx-toolbar/);
  assert.match(jump, /offsetHeight/);
});

test('the Studio heading is one compact line without the marketing sentence', () => {
  assert.match(rule(redesign, '.garage-studio-heading p'), /display: none;/);
  const heading = rule(redesign, '.garage-studio-heading');
  assert.match(heading, /display: flex;/);
  assert.match(heading, /align-items: baseline;/);
  assert.match(rule(redesign, '.garage-studio-heading h3'), /font-size: clamp\(24px, 2\.6vw, 38px\);/);
});

test('the Trial Shop category rail is narrow with centred labels', () => {
  assert.match(studioStore, /grid-template: 'filters catalog checkout' \/ minmax\(112px, 148px\) minmax\(0, 1fr\) minmax\(240px, 27%\);/);
  assert.doesNotMatch(studioStore, /minmax\(135px, 17%\)/);
  assert.match(studioStore, /\.demo-filters button \{[^}]*justify-content: center;[^}]*text-align: center;[^}]*padding-inline: 8px;/);
  assert.doesNotMatch(demoStore, /\.demo-filters button \{[^}]*text-align: start;/, 'every vertical rail centres its labels');
  assert.match(demoStore, /grid-template-columns: minmax\(104px, 132px\) minmax\(0, 1fr\) minmax\(196px, 27%\);/);
});
