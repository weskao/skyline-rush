import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GARAGE_BRAND, GARAGE_HOVER } from '../src/garage-design-tokens.ts';

const source = file => readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8');
const tokensCss = source('garage-design-tokens.css');
const feedback = source('garage-interaction-feedback.css');
const hoverGate = '@media (hover: hover) and (pointer: fine)';

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(c => c <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4);
  return .2126 * r + .7152 * g + .0722 * b;
}
const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m); return (x + .05) / (y + .05); };
const blend = (hex, over) => {
  const alpha = parseInt(hex.slice(7, 9) || 'ff', 16) / 255;
  return '#' + [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * alpha +
    parseInt(over.slice(i, i + 2), 16) * (1 - alpha)).toString(16).padStart(2, '0')).join('');
};

test('Garage hover tokens are mirrored in CSS and stay readable but weaker than selection', () => {
  for (const [key, value] of Object.entries(GARAGE_HOVER))
    assert.ok(tokensCss.includes(`--garage-hover-${key}: ${value};`), key);
  assert.ok(contrast(GARAGE_HOVER.ink, GARAGE_HOVER.fill) >= 7, 'hover text');
  assert.ok(contrast(blend(GARAGE_HOVER.edge, GARAGE_BRAND.base), GARAGE_BRAND.base) >= 3, 'hover edge');
  assert.ok(parseInt(GARAGE_HOVER.edge.slice(7, 9), 16) < 255, 'hover edge is translucent, selection is solid cyan');
  assert.match(GARAGE_HOVER.edge, /^#6de6f4/i, 'hover previews the selection colour');
});

test('Garage controls and HUD tabs share their respective hover treatments on precise pointers', () => {
  const block = feedback.slice(feedback.indexOf(hoverGate));
  assert.ok(feedback.includes(hoverGate));
  assert.match(block, /#garage-screen \{/);
  assert.match(block, /:is\(button, \[role="tab"\]\):not\(:disabled, \[aria-pressed="true"\], \[aria-selected="true"\], \.garage-hud-tab, \.store-action-button, \.garage-mission-claim, \.garage-skin-preview-hitarea, \.garage-skin-action, \.demo-item-preview, \.rim-card, \[data-car\]\):hover \{[^}]*border-color: var\(--garage-hover-edge\)[^}]*background-color: var\(--garage-hover-fill\)[^}]*color: var\(--garage-hover-ink\)[^}]*box-shadow: var\(--garage-hover-glow\)/);
  assert.match(block, /\[aria-pressed="true"\]:not\(:disabled, \.garage-hud-tab, \.demo-item-preview, \.rim-card, \[data-car\]\):hover \{[^}]*filter: brightness\(1\.1\)/);
  assert.match(source('garage-hud-tab.css'), /@media \(hover: hover\) and \(pointer: fine\) and \(forced-colors: none\) \{\s*button\.garage-hud-tab:hover:not\(:disabled\)/);
  assert.match(block, /\.garage-skin-card:not\(\[data-preview-active="true"\]\):has\(> \.garage-skin-preview-hitarea:hover\) \{[^}]*var\(--garage-hover-edge\)/);
  assert.match(block, /\.collection-item:not\(:disabled, \[aria-pressed="true"\]\):hover[^{]*\{[^}]*var\(--garage-hover-glow\)/);
  assert.match(source('garage-studio-store.css'), /\.demo-item:hover:has\(\.demo-item-preview\) \{[^}]*border-color:[^}]*box-shadow:/);
  assert.match(block, /--desktop-hover-rim: var\(--garage-hover-edge\)/, 'the shared desktop gap-fill rim turns cyan in the Garage');
  assert.match(block, /\.garage-mission-claim \{ --desktop-hover-rim: #ffc2a2/, 'the orange claim keeps a warm rim');
  assert.match(block, /button:disabled:hover \{[^}]*cursor: not-allowed/);
  assert.doesNotMatch(feedback.slice(0, feedback.indexOf(hoverGate)), /:hover/, 'no hover outside the pointer gate');
});

test('legacy purple and per-hue hover colours are gone from Garage hover rules', () => {
  const entry = source('garage-store-entry.css');
  for (const legacy of ['#b37ac9', '#fff2ff', '#693280', '#334a83', '#e4b2ff', '#76519d'])
    assert.ok(!entry.includes(legacy), `store entry ${legacy}`);
  assert.match(entry, /var\(--garage-surface-edge\)/);
  const catalog = source('GarageSkinCatalog.vue');
  assert.doesNotMatch(catalog, /li\.garage-skin-card:hover \{[^}]*card-hue/);
  assert.doesNotMatch(catalog, /\.garage-vfx-index button:hover \{ border-color: #e2a46d/);
});
