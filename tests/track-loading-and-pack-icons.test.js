import { test } from 'node:test';
import { setupTrackLoading } from '../src/track-loading-ui.ts';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { RACE_TRACKS } from '../src/race-tracks.ts';
import { UPCOMING_TRACKS } from '../src/upcoming-tracks.ts';

const read = name => readFileSync(new URL(`../src/${name}`, import.meta.url), 'utf8');

test('one track-loading overlay observes the shared Home route and respects display fallbacks', () => {
  assert.match(read('App.vue'), /<TrackLoadingScreen \/>/);
  assert.match(read('race-select-ui.ts'), /trackLoading\.observe\(upcomingSelection \?\? race\.trackId, race\.phase === 'ready'/);
  const css = read('track-loading.css');
  assert.match(css, /prefers-reduced-motion/);
  assert.match(css, /forced-colors/);
  assert.match(css, /max-height: 500px/);
});

test('quick, initial and same-map loads never flash the overlay; slow routes use their own metadata', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const text = new Map();
  const root = {
    hidden: true, dataset: {}, style: { setProperty: (key, value) => text.set(key, value) },
    querySelector(selector) {
      if (!text.has(selector)) text.set(selector, { style: {} });
      return text.get(selector);
    },
    setAttribute() {}, removeAttribute() {}, focus() {},
  };
  const canvas = new EventTarget();
  const remember = (key, value) => {
    const original = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
    t.after(() => original ? Object.defineProperty(globalThis, key, original) : delete globalThis[key]);
  };
  remember('document', { querySelector: selector => ({ '#track-loading': root, '#world': canvas, '#startup[hidden]': {} })[selector] });
  remember('HTMLElement', class {});
  remember('matchMedia', () => ({ matches: true }));
  remember('getComputedStyle', () => ({ transform: 'matrix(.6, 0, 0, 1, 0, 0)' }));
  const loading = setupTrackLoading();
  const paint = id => canvas.dispatchEvent(new CustomEvent('skyline:showcase-frame', { detail: id }));

  loading.observe('coast', true);
  t.mock.timers.tick(500);
  assert.equal(root.hidden, true, 'initial Home uses the startup screen');
  loading.observe('neon', true);
  t.mock.timers.tick(100);
  paint('neon');
  t.mock.timers.tick(700);
  loading.observe('neon', true);
  t.mock.timers.tick(700);
  assert.equal(root.hidden, true, 'fast and unchanged routes do not flash');

  loading.observe('canyon', true);
  paint('neon');
  t.mock.timers.tick(141);
  assert.equal(root.hidden, false, 'the old frame cannot end the new load');
  assert.match(text.get('.track-loading-name').textContent, /Canyon|峽谷/);
  assert.match(text.get('--track-loading-art'), /canyon\.jpg/);
  paint('canyon');
  t.mock.timers.tick(1000);
  t.mock.timers.tick(250);
  assert.equal(root.hidden, true);

  loading.observe('harbor-circuit', true);
  t.mock.timers.tick(141);
  assert.equal(root.hidden, false);
  assert.match(text.get('.track-loading-meta').textContent, / KM$/);
  assert.equal(text.get('--track-loading-art'), 'none', 'no broken or unrelated Circuit poster');
  t.mock.timers.tick(5200);
  t.mock.timers.tick(700);
  t.mock.timers.tick(250);
  assert.equal(root.hidden, true, 'a missing frame never holds Home forever');
  assert.notEqual(text.get('.track-loading-status').textContent, 'Ready', 'timeout does not report success');

  for (const [id, info] of Object.entries({ ...RACE_TRACKS, ...UPCOMING_TRACKS })) {
    const asset = info.image ?? `track-teasers/${id}.jpg`;
    loading.observe(id, true);
    t.mock.timers.tick(141);
    assert.equal(root.hidden, false, id);
    assert.ok(text.get('.track-loading-name').textContent.trim(), id + ' has a localized title');
    assert.equal(text.get('.track-loading-meta').textContent, `${info.length / 1000} KM`, id);
    assert.equal(text.get('--track-loading-art'), `url("/${asset}")`, id);
    assert.ok(existsSync(new URL(`../public/${asset}`, import.meta.url)), id + ' has its own teaser');
    paint(id);
  }
  loading.observe('coast', true, { complete: true, naturalWidth: 10 });
  t.mock.timers.tick(1000);
  assert.equal(root.hidden, true, 'an already decoded poster is an instant hand-off');

  loading.cover('canyon');
  assert.equal(root.hidden, false, 'a confirmed chooser pick covers Home at once, before the chooser leaves');
  loading.observe('canyon', true);
  t.mock.timers.tick(1000);
  assert.equal(root.hidden, false, 'the cover stays until the new route paints');
  paint('canyon');
  t.mock.timers.tick(700);
  t.mock.timers.tick(250);
  assert.equal(root.hidden, true);
  loading.cover('neon');
  loading.observe('canyon', true);
  t.mock.timers.tick(700);
  t.mock.timers.tick(250);
  assert.equal(root.hidden, true, 'a cover the route did not follow is released');
  loading.cover('canyon');
  assert.equal(root.hidden, true, 'confirming the current map never covers');
});

test('the corner pack icon only hides for a verified-current pack, not while checking or online-only', () => {
  const ui = read('track-pack-ui.ts');
  assert.match(ui, /const hidden = state === 'ready';/);
  assert.match(ui, /const standby = state === 'checking' \|\| state === 'unavailable';/);
  assert.match(read('track-chooser.css'), /\[data-pack-state="checking"\], \[data-pack-state="unavailable"\]\)::before \{ opacity: \.5/);
});
