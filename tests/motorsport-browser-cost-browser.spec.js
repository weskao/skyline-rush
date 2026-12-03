import { expect, test } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { markStartupSeen, settled, waitForHome, waitForWorldFrame } from './helpers/test.js';

test('measure production startup, chooser navigation and browser costs', async ({ page }) => {
  test.skip(!process.env.MOTORSPORT_BENCH, 'Run in the dedicated three-round performance comparison');
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Performance.enable');
  let gcEvents = 0, gcDurationMs = 0;
  cdp.on('Tracing.dataCollected', ({ value }) => {
    for (const event of value) {
      if (event.ph === 'X' && ['MajorGC', 'MinorGC'].includes(event.name)) {
        gcEvents++;
        gcDurationMs += event.dur / 1000;
      }
    }
  });
  await markStartupSeen(page);
  await page.addInitScript(() => {
    // Measure the returning-player path identically even when only one revision has release notes.
    localStorage.setItem('skyline-rush-whats-new-seen-v1', '999.0.0');
    localStorage.setItem('skyline-rush-music', 'off');
    localStorage.setItem('skyline-rush-target-fps-v1', '60');
    performance.setResourceTimingBufferSize(2000);
    window.benchLongTasks = [];
    new PerformanceObserver(list => {
      for (const entry of list.getEntries()) window.benchLongTasks.push(entry.duration);
    }).observe({ type: 'longtask', buffered: true });
    document.addEventListener('click', event => {
      if (event.target.closest('#lobby-tracks-toggle')) performance.mark('tracks-click');
    }, true);
  });
  await cdp.send('Tracing.start', { categories: 'devtools.timeline', transferMode: 'ReportEvents' });
  await page.goto('/');
  await waitForHome(page);
  await waitForWorldFrame(page);
  const startup = await page.evaluate(() => {
    const navigation = performance.getEntriesByType('navigation')[0];
    const assets = performance.getEntriesByType('resource');
    const canvas = document.querySelector('#world');
    const gl = canvas.getContext('webgl2');
    const renderer = gl?.getExtension('WEBGL_debug_renderer_info');
    const settings = { width: innerWidth, height: innerHeight, dpr: devicePixelRatio,
      quality: document.body.dataset.vfxQuality, track: document.querySelector('[data-track][aria-pressed="true"]')?.dataset.track,
      gpuRenderer: renderer ? gl.getParameter(renderer.UNMASKED_RENDERER_WEBGL) : null };
    return { settings, observedHomeReadyMs: performance.now(), pageLoadMs: navigation.loadEventEnd,
      observedRequests: assets.length, paintRequests: assets.filter(asset => asset.name.includes('/paint-cards/')).length,
      lastAssetResponseMs: Math.max(0, ...assets.map(asset => asset.responseEnd)) };
  });
  await expect(page.locator('#whats-new-screen')).toBeHidden();
  if (await page.locator('#music-prompt').isVisible()) await page.locator('#music-no').click();
  await page.locator('#lobby-tracks-toggle').click();
  await settled(page.locator('#track-chooser'));
  const chooserSettledMs = await page.evaluate(() => performance.measure('chooser-settled', 'tracks-click').duration);
  await page.locator('#track-choose-close').click();
  await expect(page.locator('#track-chooser')).toBeHidden();
  const frames = await page.evaluate(async () => {
    const next = () => new Promise(requestAnimationFrame);
    const intervals = [];
    let previous = await next();
    for (let i = 0; i < 120; i++) {
      const now = await next();
      intervals.push(now - previous);
      previous = now;
    }
    const mean = data => data.reduce((sum, n) => sum + n, 0) / data.length;
    const worst = intervals.sort((a, b) => b - a).slice(0, Math.ceil(intervals.length / 100));
    return { rafAverageFps: 1000 / mean(intervals), rafOnePercentLowFps: 1000 / mean(worst),
      longTaskCount: window.benchLongTasks.length, longTaskMs: window.benchLongTasks.reduce((sum, n) => sum + n, 0) };
  });
  const traceDone = new Promise(resolve => cdp.once('Tracing.tracingComplete', resolve));
  await cdp.send('Tracing.end');
  await traceDone;
  const { metrics } = await cdp.send('Performance.getMetrics');
  const heapUsedBytes = metrics.find(metric => metric.name === 'JSHeapUsedSize').value;
  const { jsEventListeners, nodes } = await cdp.send('Memory.getDOMCounters');
  expect(chooserSettledMs).toBeGreaterThan(0);
  expect(heapUsedBytes).toBeGreaterThan(0);
  const file = test.info().outputPath('browser-cost.json');
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify({ sha: process.env.GITHUB_SHA, ...startup, chooserSettledMs,
    ...frames, tracedMajorMinorGCEvents: gcEvents, tracedMajorMinorGCMs: gcDurationMs, heapUsedBytes, jsEventListeners, nodes }, null, 2));
  await cdp.detach();
});
