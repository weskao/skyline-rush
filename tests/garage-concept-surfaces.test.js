import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { GARAGE_ACTION_BUTTON, GARAGE_BRAND, GARAGE_SURFACE, contrastRatio } from '../src/garage-design-tokens.ts';

const source = name => readFileSync(new URL(`../src/${name}`, import.meta.url), 'utf8');
const tokenCss = source('garage-design-tokens.css');
const declared = name => tokenCss.match(new RegExp(`${name}:\\s*([^;]+);`))?.[1].trim();

test('concept surfaces and the primary action button are shared tokens', () => {
  for (const [key, value] of Object.entries(GARAGE_SURFACE)) assert.equal(declared(`--garage-surface-${key}`), value, key);
  for (const [key, value] of Object.entries(GARAGE_ACTION_BUTTON)) if (key !== 'faceStops') assert.equal(declared(`--garage-action-button-${key}`), value, key);
});

test('primary action ink and edge read clearly on the dark orange face and the panel', () => {
  for (const stop of GARAGE_ACTION_BUTTON.faceStops) assert.ok(contrastRatio(GARAGE_ACTION_BUTTON.ink, stop) >= 7, stop);
  assert.ok(contrastRatio(GARAGE_ACTION_BUTTON.ink, '#f06a2c') >= 4.5, 'pressed face');
  assert.equal(GARAGE_ACTION_BUTTON.edge, GARAGE_BRAND.action);
  assert.ok(contrastRatio(GARAGE_ACTION_BUTTON.edge, GARAGE_BRAND.panel) >= 3);
  assert.ok(contrastRatio(GARAGE_SURFACE.edge, GARAGE_BRAND.base) >= 1.8, 'panel edge stays visible on the base');
});

test('buy and redeem buttons use the orange concept treatment, not the old light cyan fill', () => {
  const button = source('StoreActionButton.vue');
  assert.match(button, /border:\s*1px solid var\(--garage-action-button-edge\)/);
  assert.match(button, /background:\s*var\(--garage-action-button-face\)/);
  assert.match(button, /color:\s*var\(--garage-action-button-ink\)/);
  assert.match(button, /box-shadow:\s*var\(--garage-action-button-glow\)/);
  assert.doesNotMatch(button, /#a6f3fb|#75c8f1/);
});

test('Trial Shop and Collection sit on the brand navy surfaces instead of the old purple blues', () => {
  const legacy = /#223151|#111b31|#0b1224|#111d34|#35476a|#1a2945|#283e68|#091b30|#1a3659|#13304a/i;
  for (const file of ['wave3-demo-store.css', 'Wave3DemoCollection.vue']) {
    const css = source(file);
    assert.doesNotMatch(css, legacy, file);
    assert.match(css, /var\(--garage-surface-panel\)/, file);
    assert.match(css, /var\(--garage-surface-card\)/, file);
    assert.match(css, /var\(--garage-surface-edge\)/, file);
  }
});

test('section titles carry the orange slash from the concept boards', () => {
  assert.match(source('wave3-demo-store.css'), /\.demo-kicker::before\s*\{[^}]*background:\s*var\(--garage-action\)[^}]*transform:\s*skewX/);
  assert.match(source('Wave3DemoCollection.vue'), /\.collection-kicker::before\s*\{[^}]*background:\s*var\(--garage-action\)[^}]*transform:\s*skewX/);
});

test('state pills are the angled tag shape from the card-state board', () => {
  assert.match(source('GarageStatePill.vue'), /\.garage-state-pill\s*\{[^}]*clip-path:\s*polygon\(/);
});

test('the Missions board uses the concept surfaces, a cyan progress fill and the orange claim button', () => {
  const board = source('GarageMissionBoard.vue');
  assert.doesNotMatch(board, /#142742|#0a1525|#12223a|#14253d|#405c85|#385375|#155574/i);
  for (const token of ['surface-panel', 'surface-card', 'surface-edge']) assert.match(board, new RegExp(`var\\(--garage-${token}\\)`));
  assert.match(board, /\.garage-mission-claim\s*\{[^}]*background:\s*var\(--garage-action-button-face\)[^}]*color:\s*var\(--garage-action-button-ink\)/);
  assert.match(board, /progress[^{]*\{[^}]*accent-color:\s*var\(--garage-selection\)/);
  assert.match(board, /\.garage-mission-heading h3::before\s*\{[^}]*background:\s*var\(--garage-action\)/);
  assert.match(board, /<style src="\.\/garage-design-tokens\.css"><\/style>/);
});

test('Garage selection rails and shared HUD light remain visible', () => {
  assert.equal(declared('--garage-select-glow'), '0 0 0 1px #6de6f466, 0 0 14px #6de6f44d');
  const selections = [
    ['garage-studio-redesign.css', /#garage-showroom-switch\[aria-pressed="true"\]\s*\{([^}]+)\}/],
    ['garage-section-layout.css', /\.garage-car-options button\[aria-pressed="true"\]\s*\{([^}]+)\}/],
    ['motorsport-reference-finish.css', /\[data-showroom="true"\] :is\(\s*\.garage-car-options > button\[data-car-preview="true"\],\s*\.garage-car-options:not\(:has\(> button\[data-car-preview="true"\]\)\) > button\[aria-pressed="true"\]\s*\) \{([^}]+)\}/],
    ['GarageWheelRims.vue', /\.rim-options button\[aria-pressed="true"\]\s*\{([^}]+)\}/],
    ['GarageSkinCatalog.vue', /li\.garage-skin-card\[data-preview-active="true"\]\s*\{([^}]+)\}/],
  ];
  for (const [file, selector] of selections) {
    const rule = source(file).match(selector)?.[1] ?? '';
    assert.match(rule, /box-shadow:[^;]*var\(--garage-select-rail\),\s*var\(--garage-select-glow\)/, file);
  }
  const files = readdirSync(new URL('../src/', import.meta.url)).filter(name => /\.(css|vue)$/.test(name));
  for (const file of files) for (const [shadow] of source(file).matchAll(/box-shadow:[^;}]*var\(--garage-select-rail\)[^;}]*/g)) {
    assert.match(shadow, /var\(--garage-select-glow\)/, `${file}: ${shadow}`);
  }
  const tabs = source('garage-hud-tab.css');
  assert.match(tabs, /--tab-accent: #7ce8ff;/);
  assert.match(tabs, /radial-gradient\(ellipse at 50% 108%, #27dcff55, transparent 65%\)/);
  assert.match(tabs, /--tab-rim-lit: linear-gradient\(165deg, #f2ffff 0%, #19d4f8 30%, #007995 72%, #64f7ff 92%, #f2ffff 100%\);/);
  assert.match(tabs, /--tab-underline: linear-gradient\(90deg, transparent, #ffc47d 30%, #fff0c2 51%, #ffc47d 72%, transparent\);/);
  assert.match(tabs, /:is\(\[aria-pressed="true"\], \[aria-current="true"\]\) > \.garage-hud-tab-light::after \{ opacity: 1; \}/);
});

test('the effect card being previewed uses the cyan selection frame, not its category hue', () => {
  const rule = source('GarageSkinCatalog.vue').match(/li\.garage-skin-card\[data-preview-active="true"\]\s*\{([^}]*)\}/)?.[1] ?? '';
  assert.match(rule, /border-color:\s*var\(--garage-select-edge\)/);
  assert.match(rule, /box-shadow:\s*var\(--garage-select-rail\), var\(--garage-select-glow\)/);
  assert.doesNotMatch(rule, /card-hue/);
});
