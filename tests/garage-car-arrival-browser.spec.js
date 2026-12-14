import { test, expect, gotoHome, openGarage } from './helpers/test.js';

for (const [width, height, preference] of [[1440, 900, 'motion'], [390, 844, 'reduced'], [844, 390, 'comfort']]) {
  test.describe(`Garage arrival ${width}×${height} (${preference})`, () => {
    test.use({
      locale: 'zh-TW', viewport: { width, height },
      reducedMotion: preference === 'reduced' ? 'reduce' : 'no-preference', hasTouch: width < 1000,
    });
    test('the loading car keeps its view and yields to its real model', async ({ page }, info) => {
      if (preference !== 'reduced') await page.addInitScript(comfortable => {
        localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'medium', enabled: true, comfortable }));
      }, preference === 'comfort');
      let release;
      const wait = new Promise(resolve => { release = resolve; });
      await page.route(/\/models\/cars\/cyan-widebody-gt\/cyan-widebody-gt(?:-low)?\.glb$/, async route => { await wait; await route.continue(); });
      await gotoHome(page);
      await openGarage(page, width < 1000 ? 'tap' : 'click');
      const garage = page.locator('#garage-screen');
      const world = page.locator('#world');
      const car = garage.locator('[data-car="cyan-widebody-gt"]');
      const view = await garage.getAttribute('data-showroom');
      try {
        await car.click();
        const label = garage.locator('[data-garage-car-arrival="cyan-widebody-gt"]');
        await expect(label).toBeVisible();
        await expect(world).toHaveAttribute('data-garage-car-arrival', 'loading');
        await expect(car).toHaveAttribute('aria-pressed', 'true');
        await expect(garage.locator('[data-car="roadster"]')).toHaveAttribute('aria-pressed', 'false');
        await expect(label).toContainText('正在載入 蒼鋒 GT');
        expect(await garage.getAttribute('data-showroom')).toBe(view);
        const stage = await garage.locator('#garage-preview').boundingBox();
        const text = await label.locator('.garage-car-arrival-loading').boundingBox();
        expect(text.x).toBeGreaterThan(stage.x);
        expect(text.x + text.width).toBeLessThan(stage.x + stage.width);
        expect(text.y + text.height).toBeLessThan(stage.y + stage.height);
        await expect(label).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
        if (process.env.MOTORSPORT_VISUAL) await garage.locator('#garage-preview').screenshot({ path: info.outputPath('cyan-loading.png'), scale: 'css' });
      } finally { release(); }
      await expect(garage.locator('.garage-car-arrival')).toBeHidden();
      await expect(car).toHaveAttribute('aria-pressed', 'true');
      await expect(world).toHaveAttribute('data-garage-model', 'model');
      expect(await garage.getAttribute('data-showroom')).toBe(view);
      if (process.env.MOTORSPORT_VISUAL) await garage.locator('#garage-preview').screenshot({ path: info.outputPath('cyan-ready.png'), scale: 'css' });
    });
  });
}
