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
const disclosure = read('src/GarageVfxTrialDisclosure.vue');
const redesign = read('src/garage-studio-redesign.css');
const studioStore = read('src/garage-studio-store.css');
const demoStore = read('src/wave3-demo-store.css');

const rule = (css, selector) => {
  const at = css.indexOf(`${selector} {`);
  assert.notEqual(at, -1, `missing rule ${selector}`);
  return css.slice(at, css.indexOf('}', at) + 1);
};

test('the Effects category bar stays fixed at the top of the catalog without shrinking its controls', () => {
  assert.match(catalogTemplate, /<div class="garage-vfx-toolbar">\s*<nav class="garage-vfx-index"/);
  const bar = rule(catalogStyle, '.garage-vfx-toolbar');
  assert.match(bar, /position: sticky;/);
  assert.match(bar, /top: 0;/);
  assert.match(bar, /z-index: \d;/);
  assert.match(bar, /background:/, 'cards scroll underneath an opaque bar');
  const nav = rule(catalogStyle, '.garage-vfx-index');
  assert.match(nav, /display: flex;/);
  assert.match(nav, /overflow-x: auto;/, 'wide catalogs retain a single rail as a fallback');
  const chip = rule(catalogStyle, '.garage-vfx-index button');
  assert.match(chip, /white-space: nowrap;/, 'a label never breaks as "甩尾痕 / 跡"');
  assert.match(chip, /flex: 1 0 auto;/);
  assert.doesNotMatch(catalogStyle, /grid-template-columns: repeat\(3, minmax\(0, 1fr\)\)/, 'no wrapped chip grid on short screens');
});

test('the Effects page drops text that the cards already explain and keeps the terms behind an info button', () => {
  assert.match(catalogTemplate, /<h3 id="garage-vfx-catalog-heading" class="garage-visually-hidden">/);
  assert.match(catalogTemplate, /<span id="garage-vfx-index-label" class="garage-visually-hidden">/);
  assert.match(catalogTemplate, /<GarageVfxTrialDisclosure /);
  assert.match(disclosure, /<button id="garage-vfx-info" type="button"[^>]*:aria-expanded="termsOpen"[^>]*aria-controls="garage-vfx-terms"/);
  assert.match(disclosure, /<div id="garage-vfx-terms" :data-open="termsOpen"/);
  assert.match(disclosure, /:aria-hidden="!termsOpen" :inert="!termsOpen"/);
  const terms = disclosure.slice(disclosure.indexOf('id="garage-vfx-terms"'));
  assert.match(terms.slice(0, terms.indexOf('</div>')), /不代表永久擁有|免費試用/, 'the trial terms stay one tap away');
  assert.equal((disclosure.match(/特效僅改變外觀/g) ?? []).length, 1, 'the cosmetic note appears once, in the terms');
  assert.ok(rule(disclosure, '.garage-vfx-info').includes('44px'), 'the info button keeps a 44px target');
  const effects = panel.slice(panel.indexOf(`<section v-show="section === 'effects'">`), panel.indexOf(`<section v-show="section === 'missions'">`));
  assert.doesNotMatch(effects, /garage-cosmetic/, 'the catalog terms carry the performance note');
  assert.match(effects, /<p v-if="GARAGE_RELEASE_MODE === 'coming-soon'" class="garage-coming">/);
});

test('effect cards and the current loadout share one dense grid that adds columns with width', () => {
  assert.doesNotMatch(catalogStyle, /\.garage-vfx-category ul:has\(> li:nth-child\(4\):last-child\)/,
    'four-item categories are not all forced into a 2×2 block');
  const sprint = rule(catalogStyle, '.garage-vfx-category:is([data-vfx-category="thruster"], [data-vfx-category="airflow"]) > ul:has(> li:nth-child(4):last-child)');
  assert.match(sprint, /grid-template-columns: repeat\(2, minmax\(0, 1fr\)\);/);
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

const controlsCss = read('src/garage-preview-controls.css');
const containerBodies = (css, query) => {
  const bodies = [];
  for (let at = css.indexOf('@container'); at !== -1; at = css.indexOf('@container', at + 1)) {
    const open = css.indexOf('{', at);
    if (!query.test(css.slice(at, open))) continue;
    let depth = 0, end = open;
    for (; end < css.length; end++) {
      if (css[end] === '{') depth++;
      else if (css[end] === '}' && --depth === 0) break;
    }
    bodies.push(css.slice(open + 1, end));
  }
  return bodies.join('\n');
};

test('Inspect folds the secondary view switches into one View options button', () => {
  const options = read('src/GarageViewOptions.vue');
  const toggle = options.match(/<button v-show="inspect" id="garage-view-options-toggle"[^>]*>/)?.[0] ?? '';
  assert.match(toggle, /:aria-expanded="viewOptionsOpen"/);
  assert.match(toggle, /aria-controls="garage-view-options"/);
  assert.match(options, /<div id="garage-view-options" ref="root" class="garage-view-options" role="group"[^>]*@keydown\.esc="viewOptionsOpen = false">\s*<slot \/>/);
  assert.match(options, /addEventListener\('pointerdown', closeOutside, true\)/, 'a press outside the panel closes it');
  assert.match(options, /onUnmounted\(\(\) => document\.removeEventListener\('pointerdown', closeOutside, true\)\)/);
  assert.match(options, /watch\(\(\) => props\.inspect, inspect => \{ if \(!inspect\) viewOptionsOpen\.value = false; \}\)/, 'leaving Inspect closes the panel');
  const group = panel.slice(panel.indexOf('<GarageViewOptions :label="copy.viewOptions" :inspect="isInspect">'), panel.indexOf('</GarageViewOptions>'));
  assert.doesNotMatch(group, /<GarageDoorToggle/, 'the Doors switch must remain visible before opening View options');
  assert.match(panel, /<GarageDoorToggle v-if="canPreviewDoors"[\s\S]*?\/>\s*<GarageViewOptions/, 'a single supported-car switch stays in the main row');
  for (const part of ['id="garage-wing"', '<GarageLightingToggle', 'id="garage-auto-rotate"', 'id="garage-reset"'])
    assert.ok(group.includes(part), `${part} lives in View options`);
  const actions = panel.slice(panel.indexOf('<div class="garage-camera-actions">'), panel.indexOf('<div class="garage-camera-angles"'));
  assert.deepEqual([...actions.matchAll(/id="([^"]+)"/g)].map(match => match[1]), ['garage-zoom-out', 'garage-zoom-in'],
    'the camera row keeps zoom beside the angle stepper');
});

test('wide stages show every switch inline and narrow Inspect stages use the panel', () => {
  assert.match(rule(controlsCss, '#garage-screen #garage-view-options-toggle'), /display: none;/);
  assert.match(rule(controlsCss, '#garage-screen .garage-view-options'), /display: contents;/);
  const narrow = containerBodies(controlsCss, /\(width < 440px\)/);
  assert.match(narrow, /\[data-page="studio"\] \.garage-visual #garage-view-options-toggle \{[^}]*display: inline-flex;/);
  assert.match(narrow, /\[data-page="studio"\] \.garage-visual \.garage-view-options \{[^}]*display: none;/);
  assert.match(narrow, /\[data-page="studio"\] \.garage-visual \.garage-view-options\[data-open="true"\] \{[^}]*display: flex;[^}]*position: absolute;/);
  assert.match(narrow, /\[data-page="studio"\] \.garage-visual \.garage-hint \{ display: none; \}/, 'drag and pinch are learnt by doing');
  assert.match(narrow, /\[data-page="studio"\] \.garage-visual \.garage-camera-actions \{ display: contents; \}/);
  assert.match(narrow, /#garage-zoom-out \{ order: -1; \}/);
  assert.match(narrow, /#garage-zoom-in \{ order: 1; \}/, 'zoom brackets the angle: − ‹ angle › +');
  assert.match(narrow, /\.garage-camera-actions button \{ flex: 0 0 44px; inline-size: 44px;/, 'zoom keeps a 44px square');
  // Outranks the tall-phone rule in garage-studio-redesign.css that squeezes the name to 55px for the old crowded row.
  assert.match(narrow, /\.garage-visual \.garage-camera-controls \.garage-angle-stepper > #garage-angle-name \{ inline-size: auto; min-inline-size: 4\.5em; white-space: nowrap; \}/,
    'the angle name never wraps');
  assert.match(narrow, /\.garage-mode-controls \{[^}]*inline-size: 100%;/, 'the panel spans the stage width');
});

test('a narrow Effects bar keeps the current category named and the others as icons', () => {
  const catalog = read('src/GarageSkinCatalog.vue');
  assert.match(catalog, /<span class="garage-vfx-chip-label">\{\{ categoryNames\[category\]/, 'each chip label is its own span');
  assert.match(catalog, /:aria-label="categoryNames\[category\]\[locale === 'zh-TW' \? 'zh-TW' : 'en'\]" @click="jumpToCategory/, 'an icon tab keeps its name');
  assert.match(catalog, /\.garage-vfx-catalog \{[^}]*container: garage-vfx \/ inline-size;/);
  const narrow = catalog.slice(catalog.indexOf('@container garage-vfx (width < 520px)'));
  assert.ok(narrow.length > 0, 'a container query for narrow panels');
  assert.match(narrow, /\.garage-vfx-index button \{ flex: 1 0 44px; min-inline-size: 44px;/);
  assert.doesNotMatch(narrow, /flex-wrap: wrap/, 'category targets never make an extra row');
  assert.match(narrow, /\.garage-vfx-index \{[^}]*--tab-label-idle: 0fr; --tab-label-selected: 0fr;/,
    'unselected narrow catalogs show every icon without waiting for an active category');
  assert.match(narrow, /@container garage-vfx \(360px <= width < 520px\) \{\s*\.garage-vfx-index \{ --tab-label-selected: 1fr; \}/,
    'keep the current category named when the panel has room');
  assert.match(rule(catalogStyle, '.garage-vfx-toolbar'), /grid-template-columns: minmax\(0, 1fr\) auto;/,
    'Info stays in a fixed column while only the category rail can scroll');
  assert.doesNotMatch(catalog, /garage-vfx-chip-label \{ display: none/);
});
