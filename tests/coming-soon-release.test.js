import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { UPCOMING_TRACKS, homeTrackStatus, isUpcomingTrack, upcomingReadiness } from '../src/upcoming-tracks.ts';
import { RACE_TRACKS } from '../src/game.js';
import { STAGE2_TRACKS, stage2PreviewRequest } from '../src/stage2-tracks.ts';
import { availableTracks as developmentTracks, isUpcomingEnterable as developmentEnterable } from '../src/access/dev-unlocked.ts';
import { availableTracks as productionTracks, isUpcomingEnterable as productionEnterable } from '../src/access/production.ts';

const IDS = ['dune-tempest', 'monsoon-ruins', 'skyfall-archipelago',
  'volcanic-crown', 'stormline-megacity', 'frostbite-canyon'];

test('all six unreleased courses are cover-only and never in the released race catalog', () => {
  assert.deepEqual(Object.keys(UPCOMING_TRACKS), IDS);
  for (const id of IDS) {
    assert.equal(isUpcomingTrack(id), true);
    assert.equal(Object.hasOwn(RACE_TRACKS, id), false, id);
    assert.equal(homeTrackStatus(id, new Set(IDS)), 'coming-soon', id);
    assert.match(UPCOMING_TRACKS[id].image, /^track-teasers\/[a-z-]+\.jpg$/);
  }
});

// Every Coming Soon id is approved now (user, 2026-11-09); the cover-only gate itself is pinned by 'future-course' below.
test('a Coming Soon id registered in the sprint catalog is listed only by the approved dev build, never production', () => {
  RACE_TRACKS['monsoon-ruins'] = RACE_TRACKS.coast; // Regression: accidentally merged runtime in the sprint catalog
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: key => key === 'skyline-rush-unlocked' ? JSON.stringify(['coast', 'monsoon-ruins']) : null,
      setItem() {} },
  });
  try {
    assert.equal(developmentTracks().includes('monsoon-ruins'), true, 'approved readiness + runtime');
    assert.equal(productionTracks().includes('monsoon-ruins'), false);
    assert.equal(developmentTracks().includes('coast'), true);
  } finally {
    delete RACE_TRACKS['monsoon-ruins'];
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  }
});

test('an approved playable preview with a real runtime is playable in dev-unlocked only', () => {
  // Readiness 'playable' + a resolvable runtime is the only approval; every Coming Soon course is approved for dev access only.
  assert.deepEqual(IDS.filter(id => upcomingReadiness(id) === 'playable'), IDS);
  RACE_TRACKS['future-course'] = RACE_TRACKS.coast; // a merged runtime without readiness approval
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: () => JSON.stringify(['coast', 'future-course', ...IDS]), setItem() {} },
  });
  try {
    for (const id of IDS) {
      assert.equal(developmentEnterable(id), true, id);
      assert.equal(productionEnterable(id), false, `production never enters Coming Soon ${id}`);
      assert.equal(productionTracks().includes(id), false, `production never unlocks Coming Soon ${id}`);
    }
    assert.equal(developmentEnterable('future-course'), false, 'a runtime alone is not approval');
  } finally {
    delete RACE_TRACKS['future-course'];
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  }
});

test('Coming Soon cards share the track chooser and retain route maps and distance', () => {
  const app = readFileSync(new URL('../src/App.vue', import.meta.url), 'utf8');
  const shell = readFileSync(new URL('../src/TrackChooser.vue', import.meta.url), 'utf8');
  assert.match(app, /<TrackChooser :locale="homeWalletLocale" \/>/);
  const select = readFileSync(new URL('../src/race-select-ui.ts', import.meta.url), 'utf8');
  const chooser = readFileSync(new URL('../src/race-lobby-ui.ts', import.meta.url), 'utf8');
  assert.match(shell, /<div v-for="\(track, id\) in UPCOMING_TRACKS"[^>]*class="track-card-shell"><button type="button" class="track-card-select upcoming-track-card"/);
  assert.match(shell, /:data-upcoming-track="id" aria-pressed="false"/);
  assert.match(shell, /class="track-route-map" aria-hidden="true"><\/span><strong>\{\{ track\.names\.en \}\}<\/strong>/);
  assert.doesNotMatch(shell, /upcoming-route-image/);
  assert.match(select, /for \(const button of upcomingButtons\(\)\) \{\s*mountRouteMap\(button\.dataset\.upcomingTrack!\)/);
  assert.match(shell, /<strong>\{\{ track.names.en \}\}<\/strong><span>\{\{ track.length \/ 1000 \}\} KM <small><\/small><\/span>/);
  assert.doesNotMatch(shell, /class="coming-soon-card"/);
  assert.match(shell, /class="track-card-select" :data-track="id"/);
  assert.match(chooser, /querySelectorAll<HTMLButtonElement>\('\.track-card-select'\)/);
  const confirmHandler = chooser.split("confirm.addEventListener('click', async () => {")[1]?.split('return { disconnectPreviews:')[0];
  assert.ok(confirmHandler);
  assert.match(confirmHandler, /const id = trackId\(pending\)[\s\S]*?if \(confirm\.dataset\.previewOnly !== 'true'\) \{[\s\S]*?downloadSelected\(id\)[\s\S]*?lockSelection\(true\)[\s\S]*?const ready = await download[\s\S]*?if \(!ready\) \{[\s\S]*?lockSelection\(false\)[\s\S]*?return;[\s\S]*?trackToApply = id;\s*coverTrack\(id\);\s*leaveChooser\(\)/);
  assert.match(chooser, /const leaveChooser = \(\) => \{[\s\S]*?\(isLocked\(\) && trackToApply === null\)[\s\S]*?navigation\.close\(\)[\s\S]*?navigation\.leave\(/,
    'both exit paths retain the active download lock');
  assert.doesNotMatch(confirmHandler, /applyTrack\(/, 'Home cannot load until the modal closes');
  assert.match(chooser, /const navigation = dialogNavigation\(dialog, undefined, \(\) => \{[\s\S]*?const track = trackToApply;[\s\S]*?if \(track !== null\) applyTrack\(track\)/);
  assert.match(chooser, /'#track-choose-close,[^']*#track-choose-map[^']*'[\s\S]*?for \(const control of lockedControls\) control\.inert = locked/, 'a held transfer makes the nested route control inert');
  assert.match(select, /const previewOnlyTrack = .*isUpcomingTrack\(id\) && !options\.isUpcomingEnterable\(id\) \? id : null;/);
  assert.match(select, /upcomingSelection = previewOnlyTrack\(id\);/);
  assert.match(select, /isUpcomingTrack\(id\) \? options\.isUpcomingEnterable\(id\) : unlockedTracks\.has\(id\)/, 'preview race is forbidden regardless of saved unlock');
});

test('existing locale and navigation hooks describe all six Coming Soon previews', () => {
  const locale = readFileSync(new URL('../src/locales/upcoming-copy.ts', import.meta.url), 'utf8');
  const swipe = readFileSync(new URL('../src/track-swipe-ui.ts', import.meta.url), 'utf8');
  assert.match(locale, /'track.comingSoon': 'COMING SOON'/);
  assert.match(locale, /'track.comingSoon': '即將推出'/);
  assert.match(locale, /'track.previewLength':/);
  assert.match(swipe, /swipeTrackId/);
  assert.match(swipe, /data-upcoming-track/);
});

test('all unlocked Make targets resolve the development-only policy', () => {
  const make = readFileSync(new URL('../Makefile', import.meta.url), 'utf8');
  assert.match(make, /test-unlocked:\s*dev-unlocked/);
  assert.match(make, /dev-unlocked:[\s\S]*?vite\.unlocked\.config\.js/);
  assert.match(make, /phone-unlocked:[\s\S]*?vite\.unlocked\.config\.js/);
  assert.match(make, /dev-feature:[\s\S]*?scripts\/dev-feature\.mjs/);
});

test('direct start and restart paths fail closed for Coming Soon, including Daily mode', async () => {
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  const policy = main.match(/^const isUpcomingBlocked = [^;]+;/m);
  const handlers = main.match(/^(?:async )?function start\(\)[\s\S]*?(?=^function pause\()/m);
  assert.ok(policy && handlers, 'load the real launch handlers and build access predicate');
  const reachedLaunch = new Error('passed the Coming Soon guard');
  const next = () => { throw reachedLaunch; };
  const race = { trackId: 'tokyo' };
  let selectedUpcoming = false, unlocked = false;
  const raceSelect = {
    isUpcomingSelected: () => selectedUpcoming,
    selectedMode: next,
    canRace: () => true,
  };
  const { start, restart } = new Function('race', 'raceSelect', 'isUpcomingTrack', 'isUpcomingEnterable',
    'tutorial', 'world', 'daily', 'contextLost', 'trackLoading',
    policy[0] + '\n' + handlers[0] + '\nreturn { start, restart };')
    (race, raceSelect, id => id === 'frostbite-canyon', () => unlocked,
      null, {}, { id: 'daily' }, false, { get raceCovered() { return next(); } });

  selectedUpcoming = true;
  assert.equal(await start(), undefined, 'a Coming Soon selection blocks a released current track');
  assert.equal(await restart('tokyo', true), undefined, 'Results Retry also checks the selected lock');
  selectedUpcoming = false;
  race.trackId = 'frostbite-canyon';
  assert.equal(await start(), undefined, 'Daily cannot launch the locked current track');
  assert.equal(await restart(), undefined, 'keyboard restart defaults to the current track');
  race.trackId = 'tokyo';
  assert.equal(await restart('frostbite-canyon', true), undefined, 'Retry also checks its explicit target');
  await assert.rejects(start, error => error === reachedLaunch);
  await assert.rejects(() => restart('tokyo', true), error => error === reachedLaunch);
  unlocked = true;
  await assert.rejects(() => restart('frostbite-canyon', true), error => error === reachedLaunch);
});

test('Frostbite home shares Stage 2 metadata and only accepts the explicit showroom URL', () => {
  assert.equal(UPCOMING_TRACKS['frostbite-canyon'], STAGE2_TRACKS['frostbite-canyon']);
  assert.deepEqual(stage2PreviewRequest('?stage2-preview=frostbite-canyon&shot=p02'), { id: 'frostbite-canyon', shot: 'p02' });
  assert.deepEqual(stage2PreviewRequest('?stage2-preview=frostbite-canyon'), { id: 'frostbite-canyon', shot: 'p01' });
  assert.equal(stage2PreviewRequest('?stage2-preview=dune-tempest'), null);
  assert.equal(stage2PreviewRequest('?stage2-preview=unknown&shot=p02'), null);
});

test('a course race browser spec runs only once its course is playable', () => {
  // The Monsoon spec reached develop without its runtime and failed every CI run (42525271964, 42538999660).
  for (const id of IDS) {
    let spec;
    try { spec = readFileSync(new URL(`./${id}-race-browser.spec.js`, import.meta.url), 'utf8'); } catch { continue; }
    if (upcomingReadiness(id) !== 'playable') assert.match(spec, new RegExp(`test\\.skip\\(upcomingReadiness\\('${id}'\\) !== 'playable'`), id);
  }
});
