import { mkdirSync, writeFileSync } from 'node:fs';
import { ciTimeout } from './helpers/ci.js';
import { openGarageSection } from './helpers/garage-browser.js';
import { summarizeGaragePerf } from './helpers/garage-perf-metrics.js';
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
const mb = bytes => bytes === null ? null : Number((bytes / 2 ** 20).toFixed(1));

for (const profile of PROFILES) {
  test.describe(`${profile.name} Garage interaction`, () => {
    test.use({ viewport: profile.viewport, hasTouch: profile.mobile, isMobile: profile.mobile });

    test(`records frames, long tasks and heap over a tab cycle and Trial Shop scroll (${profile.name})`, async ({ page }, info) => {
      test.setTimeout(ciTimeout(120000));
      await page.addInitScript(() => {
        // Music and sound stay off: the offline music loop render is not Garage work.
        for (const [key, value] of [['music', 'off'], ['sound', 'off']]) localStorage.setItem(`skyline-rush-${key}`, value);
        window.garagePerf = { longTasks: [], frames: [], steps: [] };
        new PerformanceObserver(list => {
          for (const { startTime, duration } of list.getEntries()) window.garagePerf.longTasks.push({ startTime, duration });
        }).observe({ type: 'longtask', buffered: true });
      });
      await page.addLocatorHandler(page.locator('#music-prompt'), () => page.locator('#music-no').click());
      await page.goto('/');
      await page.locator('#garage-button').click();
      await expect(page.locator('#garage-preview #world')).toBeVisible();
      const cdp = await page.context().newCDPSession(page);
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: profile.cpu });
      // Heap readings follow a forced collection, so they compare retained memory, not GC timing.
      const heap = async () => {
        await cdp.send('HeapProfiler.collectGarbage');
        return page.evaluate(() => performance.memory?.usedJSHeapSize ?? null);
      };
      const step = name => page.evaluate(label => window.garagePerf.steps.push({ name: label, at: performance.now() }), name);
      await cdp.send('HeapProfiler.enable');
      const heapBefore = await heap();
      await page.evaluate(() => {
        const perf = window.garagePerf;
        perf.longTasks.length = 0;
        perf.start = performance.now();
        let last = perf.start;
        const tick = now => { perf.frames.push(now - last); last = now; if (!perf.stop) requestAnimationFrame(tick); };
        requestAnimationFrame(tick);
      });
      for (const tab of TABS) {
        await step(tab);
        await openGarageSection(page, tab);
        await page.waitForTimeout(600);
      }
      await step('store-return');
      await openGarageSection(page, 'store');
      const scroller = page.locator('#garage-catalog-scroll');
      for (let i = 0; i < 2; i += 1) {
        await step(`store-scroll-${i + 1}`);
        await scroller.hover();
        await page.mouse.wheel(0, 600);
        await page.waitForTimeout(700);
      }
      const sample = await page.evaluate(() => {
        const perf = window.garagePerf;
        perf.stop = true;
        return { frames: perf.frames.slice(1), longTasks: perf.longTasks.filter(task => task.startTime >= perf.start),
          steps: perf.steps, end: performance.now() };
      });
      const heapAfter = await heap();
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
      const result = {
        profile: profile.name, viewport: profile.viewport, cpuThrottle: profile.cpu,
        ...summarizeGaragePerf(sample),
        heapBeforeMB: mb(heapBefore),
        heapAfterMB: mb(heapAfter),
        heapGrowthMB: heapBefore === null || heapAfter === null ? null : mb(heapAfter - heapBefore),
      };
      mkdirSync('test-results', { recursive: true });
      writeFileSync(`test-results/garage-interaction-perf-${profile.name}-${info.repeatEachIndex}.json`, JSON.stringify(result, null, 2));
      await info.attach('garage-interaction-perf', { body: JSON.stringify(result, null, 2), contentType: 'application/json' });
      expect(result.frames).toBeGreaterThan(10);
    });
  });
}
