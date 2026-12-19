import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Grid track cards between phone portrait and the poster shelf get the same
// light read as phone portrait: a gentle dim plus a scrim behind the copy only.
const css = readFileSync(new URL('../src/track-card-shade.css', import.meta.url), 'utf8');
const app = readFileSync(new URL('../src/App.vue', import.meta.url), 'utf8');
const layout = readFileSync(new URL('../src/track-gallery-layout.ts', import.meta.url), 'utf8');
const alphas = text => [...text.matchAll(/\/\s*(\.\d+)\)/g)].map(match => Number(match[1]));

test('the shade stylesheet loads after the layouts it adjusts', () => {
  const order = ['track-chooser.css', 'motorsport-surfaces.css', 'motorsport-reference-finish.css', 'track-card-shade.css']
    .map(file => app.indexOf(`import './${file}';`));
  assert.ok(order.every(index => index >= 0));
  assert.deepEqual([...order].sort((a, b) => a - b), order);
});

test('it skips phone portrait, the poster shelf and fold panes', () => {
  assert.match(css, /not \(\(orientation: portrait\) and \(max-width: 540px\)\)/);
  assert.match(css, /not \(\(min-width: 1200px\) and \(min-height: 701px\)\)/);
  assert.match(css, /not \(\(pointer: coarse\) and \(min-width: 320px\) and \(min-height: 350px\) and \(\(orientation: landscape\) or \(width > 760px\)\)\)/);
  assert.ok(layout.includes("'(min-width: 1200px) and (min-height: 701px), '"), 'shelf query unchanged');
  assert.ok(layout.includes("'(pointer: coarse) and (min-width: 320px) and (min-height: 350px) and ((orientation: landscape) or (width > 760px))'"));
  for (const rule of css.match(/[^{}]+\{[^{}]*\}/g).filter(rule => rule.includes('#track-chooser'))) {
    assert.match(rule, /body:not\(\[data-fold-axis\]\)/);
  }
});

test('the scrim is light and leaves the art visible', () => {
  const scrim = css.match(/\.track-preview::after \{([^}]*)\}/)[1];
  assert.match(scrim, /linear-gradient\(90deg/, 'reads behind left-aligned copy at the top or the foot');
  assert.match(scrim, /linear-gradient\(to top/);
  assert.ok(Math.max(...alphas(scrim)) <= .65, 'never a near-opaque band');
  assert.equal((scrim.match(/transparent/g) ?? []).length, 2, 'each gradient fades fully out');
  const dim = Number(css.match(/\.track-preview img \{\s*filter: brightness\(([\d.]+)\)/)[1]);
  assert.ok(dim >= .8 && dim < 1, 'a gentle dim, like phone portrait');
});

test('the staged and hovered cards lift above the dimmed grid', () => {
  const resting = Number(css.match(/\.track-preview img \{\s*filter: brightness\(([\d.]+)\)/)[1]);
  const staged = Number(css.match(/\[aria-pressed="true"\] \.track-preview img \{\s*filter: brightness\(([\d.]+)\)/)[1]);
  const hovered = Number(css.match(/:hover \.track-preview img \{\s*filter: brightness\(([\d.]+)\)/)[1]);
  assert.ok(staged > resting && hovered > resting);
});

test('it never takes over the compact grid image transition', () => {
  assert.doesNotMatch(css.replace(/\/\*[\s\S]*?\*\//g, ''), /transition/);
});
