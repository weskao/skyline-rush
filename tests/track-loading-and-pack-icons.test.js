import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = name => readFileSync(new URL(`../src/${name}`, import.meta.url), 'utf8');

test('confirming a different track shows the full-screen loading hand-off until the first Home frame', () => {
  assert.match(read('App.vue'), /<TrackLoadingScreen \/>/);
  assert.match(read('race-select-ui.ts'), /setupLobbyPickers\(withTrackLoading\(applyTrack,/);
  const ui = read('track-loading-ui.ts');
  assert.match(ui, /if \(id !== current\(\)\) loading\.begin\(id\)/, 'the same track never shows it: no frame event would end it');
  assert.match(ui, /skyline:showcase-frame/);
  assert.match(ui, /GIVE_UP_MS/, 'a frame that never arrives must not hold Home');
  const css = read('track-loading.css');
  assert.match(css, /prefers-reduced-motion/);
  assert.match(css, /forced-colors/);
  assert.match(css, /max-height: 500px/);
});

test('the corner pack icon only hides for a verified-current pack, not while checking or online-only', () => {
  const ui = read('track-pack-ui.ts');
  assert.match(ui, /const hidden = state === 'ready';/);
  assert.match(ui, /const standby = state === 'checking' \|\| state === 'unavailable';/);
  assert.match(read('track-chooser.css'), /\[data-pack-state="checking"\], \[data-pack-state="unavailable"\]\)::before \{ opacity: \.5/);
});
