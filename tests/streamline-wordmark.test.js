import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('startup is pre-Vue and both real Home links use the common lettering, not a central duplicate', () => {
  const shell = read('index.html');
  const app = read('src/App.vue');
  assert.match(shell, /<h1 id="startup-title" lang="en" aria-label="Skyline Rush">[\s\S]*%BASE_URL%feature-assets\/brand\/skyline-rush-stacked\.svg/);
  assert.match(app, /class="brand" href="#intro"[\s\S]{0,500}<BrandWordmark\s*\/>/);
  assert.match(app, /class="intro-wordmark" href="#intro"[\s\S]{0,500}<BrandWordmark surface="lobby"\s*\/>/);
  assert.equal((app.match(/<BrandWordmark\b/g) ?? []).length, 2);
});

test('the original letter paths stay self-contained and never sweep or depend on a font', () => {
  for (const variant of ['wide', 'stacked']) {
    const art = read(`public/feature-assets/brand/skyline-rush-${variant}.svg`);
    assert.match(art, /<linearGradient id="silver"/);
    assert.match(art, /<linearGradient id="ember"/);
    assert.match(art, /<path d=/);
    assert.doesNotMatch(art, /<(?:script|text|image|animate|animateTransform)\b|\b(?:href|src)="(?!#)/);
  }
});
