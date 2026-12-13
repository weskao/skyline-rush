import { expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { execFileSync } from 'node:child_process';
import { test } from './helpers/gameplay-browser.js';
import { countLifecycleHandles } from './helpers/lifecycle-handles.js';
import { ciTimeout } from './helpers/ci.js';
import { openGarage, settled, waitForHome, waitForWorldFrame } from './helpers/test.js';

// Opt-in: a full real-app soak is deliberately not added to every software-WebGL CI run.
// MOTORSPORT_SOAK=1 pnpm exec playwright test tests/motorsport-lifecycle-soak-browser.spec.js --workers=1
test.skip(!process.env.MOTORSPORT_SOAK, 'run with MOTORSPORT_SOAK=1 for release evidence');
test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, gameplaySearch: '?perf=deep&seed=12345' });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(countLifecycleHandles);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => {
    localStorage.setItem('skyline-rush-unlocked', '["coast","neon"]');
    localStorage.setItem('skyline-rush-locale', 'en');
    localStorage.setItem('skyline-rush-music', 'off');
    localStorage.setItem('skyline-rush-sound', 'off');
    localStorage.setItem('skyline-rush-target-fps-v1', '60');
  });
});

const phase = (page, value) => expect(page.locator('body')).toHaveAttribute('data-phase', value, { timeout: ciTimeout(60_000) });
const frames = page => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));

async function windowListeners(cdp) {
  const group = 'motorsport-soak';
  const { result } = await cdp.send('Runtime.evaluate', { expression: 'window', objectGroup: group });
  try {
    const { listeners } = await cdp.send('DOMDebugger.getEventListeners', { objectId: result.objectId });
    return Object.fromEntries(['popstate', 'resize', 'foldablelayoutchange'].map(type =>
      [type, listeners.filter(listener => listener.type === type).length]));
  } finally { await cdp.send('Runtime.releaseObjectGroup', { objectGroup: group }); }
}

async function sample(page, cdp, visit, track) {
  await frames(page);
  // Deliberate explicit GC for comparable heap observations, never part of the game runtime.
  await cdp.send('HeapProfiler.collectGarbage');
  const { metrics } = await cdp.send('Performance.getMetrics');
  const heap = metrics.find(metric => metric.name === 'JSHeapUsedSize')?.value ?? null;
  const dom = await cdp.send('Memory.getDOMCounters');
  const observers = {};
  const objectGroup = 'motorsport-observers';
  try {
    for (const kind of ['ResizeObserver', 'MutationObserver', 'IntersectionObserver']) {
      const { result } = await cdp.send('Runtime.evaluate', { expression: kind + '.prototype', objectGroup });
      const { objects } = await cdp.send('Runtime.queryObjects', { prototypeObjectId: result.objectId, objectGroup });
      const length = await cdp.send('Runtime.callFunctionOn', { objectId: objects.objectId, functionDeclaration: 'function() { return this.length; }', returnByValue: true });
      observers[kind] = length.result.value;
    }
  } finally { await cdp.send('Runtime.releaseObjectGroup', { objectGroup }); }
  const browser = await page.evaluate(() => {
    const { renderer } = window.gameScene, { memory, programs, render } = renderer.info;
    return {
      handles: window.lifecycleHandles(), phase: document.body.dataset.phase, track: window.gameplay.race.trackId,
      locale: document.documentElement.lang, quality: document.body.dataset.vfxQuality,
      viewport: { width: innerWidth, height: innerHeight, dpr: devicePixelRatio },
      geometries: memory.geometries, textures: memory.textures, programs: programs.length,
      latestFrame: { calls: render.calls, triangles: render.triangles },
      worldCount: document.querySelectorAll('#world').length,
      sameRendererCanvas: renderer.domElement === document.getElementById('world'),
      openDialogs: document.querySelectorAll('dialog[open]').length,
      previewChildren: document.querySelector('#route-map-preview .route-preview-map').childElementCount,
    };
  });
  return { visit, selectedTrack: track, heapBytes: heap, dom, observers, listeners: await windowListeners(cdp), ...browser };
}

async function inspectRoute(page, trigger) {
  const preview = page.locator('#route-map-preview');
  const depth = () => page.evaluate(() => history.state?.skylineRushDialog?.length ?? 0);
  const before = await depth();
  await trigger.click();
  await settled(preview);
  await expect(preview.locator('svg.route-overview')).toBeVisible();
  await preview.locator('button.close-button').click();
  await expect(preview).toBeHidden();
  await expect.poll(depth).toBe(before); // native history.back completes after immediate close
  await expect(preview.locator('.route-preview-map > *')).toHaveCount(0);
  await expect(trigger).toBeFocused();
}

async function verifyPausedIdle(page) {
  const frame = () => page.evaluate(() => window.gameScene.renderer.info.render.frame);
  const idleDelta = () => page.evaluate(async () => {
    const info = window.gameScene.renderer.info.render;
    const before = info.frame;
    for (let i = 0; i < 12; i++) await new Promise(requestAnimationFrame);
    return info.frame - before;
  });
  await expect.poll(idleDelta, { timeout: ciTimeout(60_000), message: 'settled pause must stop submitting WebGL frames' }).toBe(0);
  const before = await frame();
  const delta = await idleDelta();
  expect(delta).toBe(0);
  return { before, delta, sampledAnimationFrames: 12 };
}

async function visit(page, track, measureIdle) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('#settings-button').click();
  await settled(page.locator('#settings-panel'));
  await page.setViewportSize({ width: 844, height: 390 });
  await page.locator('#settings-close').click();
  await expect(page.locator('#settings-panel')).toBeHidden();
  const chooser = page.locator('#track-chooser');
  await page.locator('#lobby-tracks-toggle').click();
  await settled(chooser);
  const card = chooser.locator('[data-track="' + track + '"]');
  await card.click();
  await expect(card).toHaveAttribute('aria-pressed', 'true');
  await inspectRoute(page, chooser.locator('#track-choose-map'));
  await page.locator('#track-choose-confirm').click();
  await expect(chooser).toBeHidden({ timeout: ciTimeout(120_000) });
  await expect(page.locator('#intro')).toHaveAttribute('data-lobby-track', track);
  await waitForWorldFrame(page);

  await openGarage(page);
  await page.locator('#garage-studio-open').click();
  await expect(page.locator('#garage-screen')).toHaveAttribute('data-page', 'studio');
  await page.locator('#garage-studio-back').click();
  await expect(page.locator('#garage-screen')).toHaveAttribute('data-page', 'home');
  await page.locator('#garage-close').click();
  await expect(page.locator('#garage-screen')).toBeHidden();
  await inspectRoute(page, page.locator('#lobby-hero-map'));

  await page.locator('#start-button').click();
  await phase(page, 'countdown');
  await page.evaluate(() => { window.gameplay.race.countdown = .01; });
  await phase(page, 'racing');
  await page.locator('#pause-button').click();
  await phase(page, 'paused');
  await settled(page.locator('.overlay-content'));
  await inspectRoute(page, page.locator('#pause-route-map'));
  const idle = measureIdle ? await verifyPausedIdle(page) : null;
  await page.locator('#resume-button').click();
  await phase(page, 'racing');
  if (idle) await expect.poll(() => page.evaluate(() => window.gameScene.renderer.info.render.frame)).toBeGreaterThan(idle.before);
  // Seed the finish only to exercise UI/settlement ownership; not a continuous-driving benchmark.
  await page.evaluate(() => {
    const race = window.gameplay.race;
    race.elapsed = 80;
    Object.assign(race.player, { distance: race.length - 10, speed: 60 });
  });
  await phase(page, 'finished');
  await settled(page.locator('.overlay-content'));
  await page.locator('#again-button').click();
  await page.waitForFunction(() => ['countdown', 'racing'].includes(document.body.dataset.phase));
  await page.evaluate(() => { window.gameplay.race.countdown = .01; });
  await phase(page, 'racing');
  // Drive the Page Visibility event path deterministically in headless Chromium.
  for (const hidden of [true, false]) {
    await page.evaluate(hidden => {
      if (hidden) {
        Object.defineProperty(document, 'hidden', { configurable: true, value: true });
        Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
      } else {
        delete document.hidden;
        delete document.visibilityState;
      }
      document.dispatchEvent(new Event('visibilitychange'));
    }, hidden);
    await phase(page, 'paused');
  }
  await page.locator('#pause-leave').click();
  await settled(page.locator('#leave-screen'));
  await page.locator('#leave-end').click();
  await waitForHome(page);
  await waitForWorldFrame(page);
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  return idle;
}

test('twenty repeated motorsport UI visits release modal ownership and record resource counts', async ({ gameplayPage: page }, info) => {
  test.setTimeout(ciTimeout(20 * 60_000));
  await waitForHome(page);
  await waitForWorldFrame(page);
  const cdp = await page.context().newCDPSession(page);
  const rows = [], baseline = new Map(), measuredResources = new Map(), errors = [];
  const onError = error => errors.push(error.message);
  page.on('pageerror', onError);
  await cdp.send('Performance.enable');
  const sha = process.env.GITHUB_SHA ?? execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  const browserVersion = page.context().browser()?.version() ?? null;
  const path = info.outputPath('render-performance-motorsport-lifecycle.json');
  const checkpoint = (status) => {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, JSON.stringify({ sha, browserVersion, source: 'unclassified-browser-webgl',
      harness: 'actual-app-ui-lifecycle-seeded-finish', status, warmupVisits: 2, requestedVisits: 20,
      completedVisits: rows.filter(row => row.visit >= 0).length, rows, errors,
      caveat: 'Heap and renderer counts are observations, not a physical GPU/power or matched frame-time pass.' }, null, 2));
  };
  let passed = false;
  try {
    checkpoint('running');
    // Warm both real tracks and the dialogs once before measuring 20 visits.
    for (let i = -2; i < 20; i++) {
      const track = i % 2 === 0 ? 'coast' : 'neon';
      const idle = await visit(page, track, i === 0 || i === 1);
      const row = { ...await sample(page, cdp, i, track), idle };
      rows.push(row);
      expect(row).toMatchObject({ phase: 'ready', track, worldCount: 1, sameRendererCanvas: true, openDialogs: 0, previewChildren: 0 });
      if (i < 0) baseline.set(track, row.listeners);
      else {
        await expect.poll(() => windowListeners(cdp), { message: 'Home window listeners after visit ' + i }).toEqual(baseline.get(track));
        // Both tracks have warmed before the first measured visit. A later visit must not retain extra renderer resources.
        const counts = { geometries: row.geometries, textures: row.textures, programs: row.programs };
        if (!measuredResources.has(track)) measuredResources.set(track, counts);
        for (const [key, count] of Object.entries(counts)) {
          expect(count, 'renderer ' + key + ' after visit ' + i).toBeLessThanOrEqual(measuredResources.get(track)[key]);
        }
      }
      checkpoint('running');
    }
    expect(rows.filter(row => row.visit >= 0)).toHaveLength(20);
    expect(rows.filter(row => row.idle?.delta === 0)).toHaveLength(2);
    expect(errors).toEqual([]);
    passed = true;
  } finally {
    checkpoint(passed ? 'passed' : 'failed');
    page.off('pageerror', onError);
    await cdp.detach();
  }
});
