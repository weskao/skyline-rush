import { mkdirSync, writeFileSync } from 'node:fs';
import { ciTimeout } from './helpers/ci.js';
import { openGarageSection } from './helpers/garage-browser.js';
import { test, expect } from './helpers/test.js';

// Owner-run Garage interaction sample (`make garage-perf`): one cycle through the six tabs and two Trial Shop
// scroll inputs, recording animation frames, main-thread long tasks and the JavaScript heap. It records evidence
// for TODO.md 18-09 and asserts only that the sample ran; frame budgets depend on the host's load.
test.skip(!process.env.GARAGE_PERF, 'owner performance sample only: run `make garage-perf`');
// Low turns the GIF artwork off; the sample needs the device's own tier, as players see it.
test.use({ lowGraphics: false });

const PROFILES = [
  { name: 'desktop', viewport: { width: 1440, height: 900 }, mobile: false, cpu: 1 },
  { name: 'phone', viewport: { width: 412, height: 915 }, mobile: true, cpu: 6 },
];
const TABS = ['cars', 'paints', 'effects', 'missions', 'store', 'collection'];
const percentile = (values, p) => {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil(p * sorted.length) - 1)];
};

for (const profile of PROFILES) {
  test.describe(`${profile.name} Garage interaction`, () => {
    test.use({ viewport: profile.viewport, hasTouch: profile.mobile, isMobile: profile.mobile });

    test(`records frames, long tasks and heap over a tab cycle and Trial Shop scroll (${profile.name})`, async ({ page }, info) => {
      test.setTimeout(ciTimeout(120000));
      await page.addInitScript(() => {
        window.garagePerf = { longTasks: [], frames: [] };
        new PerformanceObserver(list => {
          for (const { startTime, duration } of list.getEntries()) window.garagePerf.longTasks.push({ startTime, duration });
        }).observe({ type: 'longtask', buffered: true });
      });
      await page.goto('/');
      await page.locator('#garage-button').click();
      await expect(page.locator('#garage-preview #world')).toBeVisible();
      const cdp = await page.context().newCDPSession(page);
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: profile.cpu });
      const heapBefore = await page.evaluate(() => performance.memory?.usedJSHeapSize ?? null);
      await page.evaluate(() => {
        const perf = window.garagePerf;
        perf.longTasks.length = 0;
        perf.start = performance.now();
        let last = perf.start;
        const tick = now => { perf.frames.push(now - last); last = now; if (!perf.stop) requestAnimationFrame(tick); };
        requestAnimationFrame(tick);
      });
      for (const tab of TABS) {
        await openGarageSection(page, tab);
        await page.waitForTimeout(600);
      }
      await openGarageSection(page, 'store');
      const scroller = page.locator('#garage-catalog-scroll');
      for (let i = 0; i < 2; i += 1) {
        await scroller.hover();
        await page.mouse.wheel(0, 600);
        await page.waitForTimeout(700);
      }
      const sample = await page.evaluate(() => {
        const perf = window.garagePerf;
        perf.stop = true;
        return { frames: perf.frames.slice(1), longTasks: perf.longTasks.filter(task => task.startTime >= perf.start),
          heapAfter: performance.memory?.usedJSHeapSize ?? null };
      });
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
      const result = {
        profile: profile.name, viewport: profile.viewport, cpuThrottle: profile.cpu,
        frames: sample.frames.length,
        frameP50Ms: Number(percentile(sample.frames, 0.5).toFixed(1)),
        frameP95Ms: Number(percentile(sample.frames, 0.95).toFixed(1)),
        longTasks: sample.longTasks.length,
        longTaskTotalMs: Math.round(sample.longTasks.reduce((sum, task) => sum + task.duration, 0)),
        heapBeforeMB: heapBefore === null ? null : Number((heapBefore / 2 ** 20).toFixed(1)),
        heapAfterMB: sample.heapAfter === null ? null : Number((sample.heapAfter / 2 ** 20).toFixed(1)),
      };
      mkdirSync('test-results', { recursive: true });
      writeFileSync(`test-results/garage-interaction-perf-${profile.name}-${info.repeatEachIndex}.json`, JSON.stringify(result, null, 2));
      await info.attach('garage-interaction-perf', { body: JSON.stringify(result, null, 2), contentType: 'application/json' });
      expect(result.frames).toBeGreaterThan(10);
    });
  });
}
