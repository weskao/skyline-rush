import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const source = name => readFileSync(new URL('../src/' + name, import.meta.url), 'utf8');

test('Track selection is an edge-to-edge screen while preserving its native modal boundary', () => {
  assert.match(source('TrackChooser.vue'), /<dialog id="track-chooser"[^>]*aria-labelledby="track-chooser-title"/);
  const layout = source('track-chooser.css');
  assert.match(layout, /#track-chooser\.track-chooser\s*\{[^}]*position:\s*fixed;[^}]*inset:\s*0;[^}]*height:\s*100dvh;[^}]*border:\s*0;[^}]*border-radius:\s*0;[^}]*box-shadow:\s*none;/s);
  assert.match(layout, /body\[data-fold-axis\] #track-chooser\.track-chooser\s*\{[^}]*width:\s*var\(--fold-scene-width\);[^}]*height:\s*var\(--fold-scene-height\);/s);
  assert.match(layout, /#app:has\(> #track-chooser\[open\]\)[\s\S]*visibility:\s*hidden !important;/);
  const layoutOverrides = source('motorsport-surfaces.css') + source('motorsport-reference-finish.css');
  const rootOverrides = [...layoutOverrides.matchAll(/#track-chooser\[open\]\s*\{([^{}]*)/g)];
  for (const [, declarations] of rootOverrides) {
    assert.doesNotMatch(declarations, /\b(?:inset|max-width|max-height|width|height|border-radius|box-shadow):/);
  }
});

test('compact artwork has a text backing, not a lower-half poster or full-brief mask', () => {
  const mobile = source('track-chooser-mobile.css');
  assert.match(mobile, /\.track-preview::after\s*\{\s*content:\s*none;/);
  assert.match(mobile, /\.track-brief-copy\s*\{[^}]*background:\s*rgb\(7 16 28 \/ \.78\);/s);
  assert.doesNotMatch(source('track-chooser.css') + mobile, /\.track-chooser-footer[^{}]*:has\(#track-choose-art\[src\]\)::before/);
});
