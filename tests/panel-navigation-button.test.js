import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = name => readFileSync(new URL('../src/' + name, import.meta.url), 'utf8');

test('Back and Close share one native button while callers keep their navigation hooks', () => {
  const control = source('PanelNavButton.vue');
  assert.equal([...control.matchAll(/<button\b/g)].length, 1);
  assert.match(control, /<button type="button"[\s\S]*:aria-label="label"/);
  assert.match(control, /name="back" fallback="←"/);
  assert.match(control, /name="close" fallback="×"/);
  assert.match(source('CloseButton.vue'), /<PanelNavButton class="close-button"/);
  for (const [name, id] of [
    ['ModeGalleryHeading.vue', 'mode-gallery-back'],
    ['GaragePanel.vue', 'garage-studio-back'],
    ['PhotoStudio.vue', 'photo-close'],
  ]) {
    assert.match(source(name), new RegExp('<PanelNavButton[^>]*id="' + id + '"[^>]*kind="back"'));
  }
  const trial = source('Wave3DemoEntry.vue');
  assert.equal([...trial.matchAll(/<PanelNavButton[^>]*kind="back"/g)].length, 2);
  assert.match(control, /\.panel-nav-button\[hidden\]\s*\{\s*display:\s*none;\s*\}/);
  const track = source('TrackChooser.vue');
  assert.match(track, /<CloseButton id="track-choose-close" adaptive /);
  assert.equal([...track.matchAll(/id="track-choose-close"/g)].length, 1);
  assert.doesNotMatch(track, /track-close-(?:cross|back|mobile-art)/);
});
