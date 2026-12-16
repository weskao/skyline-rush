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
  const canvas = Object.assign(new EventTarget(), { attrs: new Set(), hasAttribute(name) { return this.attrs.has(name); } });
  const remember = (key, value) => {
    const original = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
    t.after(() => original ? Object.defineProperty(globalThis, key, original) : delete globalThis[key]);
  };
  remember('document', { querySelector: selector => ({ '#track-loading': root, '#world': canvas, '#startup[hidden]': {} })[selector] });
  remember('HTMLElement', class {});
  const motion = { matches: false };
  const fill = root.querySelector('.track-loading-fill');
  let running;
  fill.animate = frames => running = {
    frames, scale: Number(frames[0].transform.slice(7, -1)),
    cancel() { if (running === this) running = undefined; },
  };
  const scale = () => running?.scale ?? Number((fill.style.transform || 'scaleX(.06)').slice(7, -1));
  remember('matchMedia', () => motion);
  remember('getComputedStyle', () => ({ transform: `matrix(${scale()}, 0, 0, 1, 0, 0)` }));
  const loading = setupTrackLoading();
  const paint = id => canvas.dispatchEvent(new CustomEvent('skyline:showcase-frame', { detail: id }));

  const grid = id => canvas.dispatchEvent(new CustomEvent('skyline:race-grid-frame', { detail: id }));
  const wait = (phase = 'countdown', allowCover = true) => loading.observeRaceGrid({ trackId: 'coast', phase },
    { raceGridPending: () => true, raceFramePending: () => true }, allowCover);

  loading.observe('coast', true);
  t.mock.timers.tick(500);
  assert.equal(root.hidden, true, 'initial Home uses the startup screen');

  // Starting on the Home track can still wait on the exact race grid (e.g. racing shaders).
  wait();
  assert.equal(loading.raceCovered, false, 'no fullscreen UI in the grace window');
  t.mock.timers.tick(100);
  grid('coast');
  t.mock.timers.tick(700);
  assert.equal(root.hidden, true, 'a fast first grid frame must not flash');
  assert.equal(loading.raceCovered, false);

  wait();
  t.mock.timers.tick(100);
  wait();
  paint('coast');
  t.mock.timers.tick(41);
  assert.equal(root.hidden, false, 'repeated frame ticks and Home paint do not postpone a slow race cover');
  assert.equal(loading.raceCovered, true);
  assert.match(text.get('--track-loading-art'), /coast\.jpg/);
  grid('neon');
  t.mock.timers.tick(1000);
  assert.equal(loading.raceCovered, true, 'another map cannot release the race cover');
  grid('coast');
  t.mock.timers.tick(1000);
  assert.equal(scale(), 1);
  t.mock.timers.tick(250);
  assert.equal(root.hidden, true);
  assert.equal(loading.raceCovered, false);

  assert.equal(wait('ready'), false);
  assert.equal(wait('countdown', false), true, 'tutorial keeps its HUD countdown without taking over the screen');
  t.mock.timers.tick(1000);
  assert.equal(root.hidden, true, 'Home and tutorial do not take a race cover');
  assert.equal(wait('racing'), false, 'free-drive starts can wait for scenery without a numeric countdown');
  loading.releaseRaceCover();
  t.mock.timers.tick(1000);
  assert.equal(root.hidden, true, 'a cancelled race cannot leave its old show timer active');

  // A waiting race frame hides the canvas behind a bare still (a plain gradient until its teaser decodes).
  // The cover replaces it in that same task: a long scene-attach or shader-warmup frame can starve any timer.
  const viewWaits = () => { canvas.attrs.add('data-frame-loading'); canvas.dispatchEvent(new Event('skyline:frame-wait')); };
  const viewShows = () => canvas.attrs.delete('data-frame-loading');
  const settle = () => { t.mock.timers.tick(700); t.mock.timers.tick(250); };
  wait();
  viewWaits();
  assert.equal(root.hidden, false, 'the race view never gives way to a bare still');
  assert.equal(loading.raceCovered, true);
  assert.match(text.get('.track-loading-name').textContent, /Coast|海岸/);
  grid('coast'); viewShows(); settle();
  assert.equal(root.hidden, true);
  viewWaits();
  wait();
  assert.equal(root.hidden, false, 'a race that starts while Home is still loading is covered at once');
  grid('coast'); viewShows(); settle();
  wait('countdown', false);
  viewWaits();
  viewShows();
  viewWaits();
  t.mock.timers.tick(1000);
  assert.equal(root.hidden, true, 'tutorial, Home and post-grid waits do not take the race cover');
  viewShows();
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
  assert.equal(scale(), 1, 'the full fill is in place when the successful cover starts fading');
  t.mock.timers.tick(250);
  assert.equal(root.hidden, true);

  loading.cover('neon');
  running.scale = .75;
  loading.cover('harbor-circuit');
  assert.ok(scale() >= .75, 'reusing a visible cover must keep the rendered fill');
  motion.matches = true;
  loading.cover('coast');
  assert.ok(scale() >= .75, 'enabling reduced motion must keep the rendered fill');
  assert.equal(running, undefined, 'reduced motion holds the fill without animation');
  paint('harbor-circuit');
  t.mock.timers.tick(1000);
  assert.ok(scale() < 1, 'the superseded frame cannot finish the visible fill');
  paint('coast');
  t.mock.timers.tick(700);
  assert.equal(scale(), 1, 'the matching frame completes the fill');
  t.mock.timers.tick(250);
  assert.equal(root.hidden, true);

  motion.matches = false;
  loading.observe('harbor-circuit', true);
  t.mock.timers.tick(141);
  assert.equal(root.hidden, false);
  assert.match(text.get('.track-loading-meta').textContent, / KM$/);
  assert.equal(text.get('--track-loading-art'), 'none', 'no broken or unrelated Circuit poster');
  running.scale = .7;
  t.mock.timers.tick(5200);
  t.mock.timers.tick(700);
  assert.equal(scale(), .7, 'a timeout retains the visible fill while the cover fades');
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
  t.mock.timers.tick(700);
  t.mock.timers.tick(250);
  assert.equal(root.hidden, true);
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
