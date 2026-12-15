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

test('compact art keeps the desktop hue, a transparent upper photo and contrast confined to brief text', () => {
  const mobile = source('track-chooser-mobile.css');
  const desktop = source('motorsport-reference-finish.css') + source('motorsport-surfaces.css');
  const card = mobile.match(/\.track-preview::after\s*\{([^}]+)\}/)?.[1] ?? '';
  assert.match(desktop, /rgb\(var\(--track-art-shade\)\)/, 'the desktop and compact photos share a base hue');
  assert.match(card, /linear-gradient\(to top, rgb\(var\(--track-art-shade\) \/ \.78\),/);
  assert.match(card, /transparent 67%\)/, 'the top third retains fully visible art');
  assert.match(mobile, /\.track-brief-copy::before\s*\{[^}]*pointer-events:\s*none;[^}]*linear-gradient\(90deg,[^}]*transparent\)/s);
  assert.doesNotMatch(source('track-chooser.css') + mobile, /\.track-chooser-footer[^{}]*:has\(#track-choose-art\[src\]\)::before/);
});

test('touch layouts share the desktop poster structure and artwork without changing the modal or fold overlay', () => {
  const policy = source('track-gallery-layout.ts');
  const query = '(pointer: coarse) and (min-width: 320px) and (min-height: 350px) and ((orientation: landscape) or (width > 760px))';
  assert.ok(policy.includes(query));
  assert.match(source('TrackChooser.vue'), /:media="TRACK_POSTER_SHELF"/);
  assert.match(source('race-lobby-ui.ts'), /matchMedia\(TRACK_POSTER_SHELF\)/);
  for (const name of ['motorsport-surfaces.css', 'motorsport-reference-finish.css', 'track-gallery-color.css', 'track-touch-poster-shelf.css'])
    assert.ok(source(name).includes(query), name + ' uses the shared shelf threshold');
  assert.match(source('track-touch-poster-shelf.css'), /@media[^{}]+\{[\s\S]*body:not\(\[data-fold-axis\]\) #track-chooser\[open\]/);
  assert.match(source('track-touch-poster-shelf.css'), /min-inline-size: 44px/);
  assert.match(source('track-touch-poster-shelf.css'), /touch-action: pan-x/);
});
