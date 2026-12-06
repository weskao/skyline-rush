import { test, expect, waitForHome, waitForWorldFrame } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';

for (const viewport of [{ width: 1024, height: 768 }, { width: 1180, height: 820 }]) {
  test.describe(`landscape tablet ${viewport.width}×${viewport.height}`, () => {
    test.use({ viewport, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    test('the live landscape UI keeps race controls readable and away from the driving line', async ({ page }, info) => {
      test.setTimeout(ciTimeout(65_000));
      await page.addInitScript(locale => {
        localStorage.setItem('skyline-rush-locale', locale);
        localStorage.setItem('skyline-rush-music', 'off');
        localStorage.setItem('skyline-rush-auto', 'off');
        localStorage.setItem('skyline-rush-controls', JSON.stringify({ version: 1, mode: 'buttons', hand: 'right', size: 'M' }));
        localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'low' }));
      }, viewport.width === 1024 ? 'zh-TW' : 'en');
      await page.goto('/');
      await waitForHome(page);
      await waitForWorldFrame(page);
      const start = page.locator('#start-button');
      await expect(start).toBeInViewport({ ratio: 1 });
      expect((await start.boundingBox()).height).toBeGreaterThanOrEqual(44);
      await page.screenshot({ path: info.outputPath(`landscape-tablet-home-${viewport.width}.png`), animations: 'disabled', scale: 'css' });
      await start.tap();
      await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing', { timeout: ciTimeout(20_000) });
      await expect(page.locator('#countdown')).toBeHidden();
      const road = { left: viewport.width * .4, right: viewport.width * .6, top: viewport.height * .3, bottom: viewport.height * .66 };
      const rects = await page.locator('#touch-controls button[data-control]:visible').evaluateAll(nodes => nodes.map(node => {
        const { left, top, right, bottom, width, height } = node.getBoundingClientRect();
        return { id: node.dataset.control, left, top, right, bottom, width, height };
      }));
      expect(rects.length).toBeGreaterThanOrEqual(4);
      for (const { id, left, top, right, bottom, width, height } of rects) {
        expect(width, id).toBeGreaterThanOrEqual(44);
        expect(height, id).toBeGreaterThanOrEqual(44);
        expect(left, id).toBeGreaterThanOrEqual(-1);
        expect(right, id).toBeLessThanOrEqual(viewport.width + 1);
        expect(bottom, id).toBeLessThanOrEqual(viewport.height + 1);
        expect(left < road.right && right > road.left && top < road.bottom && bottom > road.top, id).toBe(false);
      }
      await expect(page.locator('#speed')).toHaveText(/^\d+$/);
      const map = page.locator('#race-route-map');
      const speedometer = page.locator('.speedometer');
      const progress = page.locator('#landscape-race-progress');
      await expect(map).toBeInViewport();
      await expect(map).toHaveAttribute('data-reference-dock', 'right');
      await expect(progress).toBeVisible();
      await expect(progress.locator('output')).toHaveText(/^\d+%$/);
      await expect(page.locator('#race-clock')).toBeInViewport();
      const [brand, routeHeading, progressBox] = await Promise.all(['.topbar .brand', '.topbar .route-heading', '#landscape-race-progress'].map(selector => page.locator(selector).boundingBox()));
      expect(brand.y + brand.height).toBeLessThanOrEqual(routeHeading.y);
      expect(routeHeading.x + routeHeading.width).toBeLessThanOrEqual(progressBox.x);
      const [mapBox, speedBox, clockBox] = await Promise.all([map, speedometer, page.locator('#race-clock')].map(x => x.boundingBox()));
      expect(mapBox.x).toBeGreaterThan(viewport.width * .65);
      expect(mapBox.y + mapBox.height).toBeLessThanOrEqual(speedBox.y);
      expect(speedBox.x).toBeGreaterThan(viewport.width * .6);
      expect(clockBox.y + clockBox.height).toBeLessThanOrEqual(speedBox.y);
      await expect(speedometer).toHaveCSS('display', 'grid');
      const flightBox = await page.locator('.flight-telemetry').boundingBox();
      expect(flightBox.x, 'live ability readout stays beside the right gauge').toBeGreaterThan(viewport.width * .6);
      expect(flightBox.y).toBeGreaterThanOrEqual(speedBox.y + speedBox.height);
      const spills = await page.locator('.flight-telemetry :is(.altitude-stat, .fuel-stat, .fuel-heading)').evaluateAll(nodes => nodes.some(node =>
        node.getBoundingClientRect().right > innerWidth - 2 || node.clientWidth + 1 < node.scrollWidth));
      expect(spills, 'all real ability readouts fit inside the tablet rail').toBe(false);
      if (viewport.width === 1024) {
        // Typical font metrics vary across Linux, Android and iOS. Exercise the
        // same rail with a taller live instrument instead of hard-coding its height.
        await speedometer.evaluate(node => { node.style.minBlockSize = '138px'; });
        try {
          const [expanded, abilities] = await Promise.all([speedometer.boundingBox(), page.locator('.flight-telemetry').boundingBox()]);
          expect(abilities.y - expanded.y - expanded.height, 'instruments keep a gap when the gauge gets taller').toBeGreaterThanOrEqual(6);
        } finally {
          await speedometer.evaluate(node => { node.style.minBlockSize = ''; });
        }
      }
      await page.screenshot({ path: info.outputPath(`landscape-tablet-race-${viewport.width}.png`), animations: 'disabled', scale: 'css' });
      await page.keyboard.press('v');
      const airflow = page.locator('#airflow-hud');
      await expect(airflow).toHaveAttribute('aria-hidden', 'false');
      const [visibleAirflow, visibleMap] = await Promise.all([airflow.boundingBox(), map.boundingBox()]);
      expect(visibleAirflow.x < visibleMap.x + visibleMap.width && visibleAirflow.x + visibleAirflow.width > visibleMap.x &&
        visibleAirflow.y < visibleMap.y + visibleMap.height && visibleAirflow.y + visibleAirflow.height > visibleMap.y).toBe(false);
      await page.keyboard.press('v');
      await expect(airflow).toHaveAttribute('aria-hidden', 'true');
      await expect(map).toHaveAttribute('data-reference-dock', 'right');
      await page.locator('#pause-button').tap();
      const resume = page.locator('#resume-button');
      await expect(resume).toBeInViewport({ ratio: 1 });
      await page.screenshot({ path: info.outputPath(`landscape-tablet-pause-${viewport.width}.png`), animations: 'disabled', scale: 'css' });
      await resume.tap();
      await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing');
    });
  });
}
