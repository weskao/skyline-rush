import { expect, gotoHome, openGarage } from './helpers/test.js';
import { test } from './helpers/gameplay-browser.js';
import { ciTimeout } from './helpers/ci.js';

test.use({ gameplayViteConfig: { define: { __SOLAR_VORTEX_GT_ENABLED__: 'true' } } });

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

for (const device of ['desktop', 'touch']) {
  test.describe(`Solar Vortex GT arrival and cached return on ${device}`, () => {
    const touch = device === 'touch';
    test.use({
      viewport: touch ? { width: 390, height: 844 } : { width: 1280, height: 720 },
      hasTouch: touch, reducedMotion: touch ? 'reduce' : 'no-preference',
    });
    test('shows its cold loading state, then revisits the exact presented model without another load', async ({ page, gameplayURL }, info) => {
      test.setTimeout(ciTimeout(90000));
      let release, solarRequests = 0;
      const wait = new Promise(resolve => { release = resolve; });
      await page.route(/\/models\/cars\/solar-vortex-gt\/solar-vortex-gt(?:-low)?\.glb$/, async route => {
        solarRequests++;
        await wait;
        await route.continue();
      });
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      const modelWarnings = [];
      page.on('console', message => { if (message.type() === 'warning' && message.text().startsWith('[model-probe]')) modelWarnings.push(message.text()); });
      await page.goto(gameplayURL);
      await expect(page.locator('body')).toHaveAttribute('data-phase', 'ready', { timeout: ciTimeout(30_000) });
      if (await page.locator('#music-prompt').isVisible()) await page.locator('#music-no').click();
      await openGarage(page, touch ? 'tap' : 'click');
      const garage = page.locator('#garage-screen');
      const world = page.locator('#world');
      const select = id => garage.locator(`[data-car="${id}"]`)[touch ? 'tap' : 'click']();
      const instance = async () => Object.values(JSON.parse((await world.getAttribute('data-garage-model-instances')) ?? '{}'))[0];
      try {
        await select('solar-vortex-gt');
        await expect(garage.locator('[data-garage-car-arrival="solar-vortex-gt"]')).toBeVisible();
        await expect(world).toHaveAttribute('data-garage-car-arrival', 'loading');
      } finally { release(); }
      await expect(world, JSON.stringify(modelWarnings)).toHaveAttribute('data-garage-model', 'model', { timeout: ciTimeout(20_000) });
      await expect(garage.locator('.garage-car-arrival')).toBeHidden({ timeout: ciTimeout(20_000) });
      const solar = await instance();
      expect(solar).toBeTruthy();
      await select('cyan-widebody-gt');
      await expect.poll(async () => {
        const key = await instance();
        return !!key && key !== solar;
      }).toBe(true);
      await expect(garage.locator('.garage-car-arrival')).toBeHidden();
      await world.evaluate(canvas => {
        window.garageReturns = [];
        new MutationObserver(records => {
          for (const { attributeName, oldValue } of records)
            if (attributeName === 'data-garage-car-arrival') window.garageReturns.push(oldValue ?? canvas.getAttribute(attributeName));
        }).observe(canvas, { attributeFilter: ['data-garage-car-arrival'], attributeOldValue: true });
      });
      await select('solar-vortex-gt');
      await expect.poll(instance).toBe(solar);
      await expect(garage.locator('.garage-car-arrival')).toBeHidden();
      expect(await page.evaluate(() => window.garageReturns)).toEqual([]);
      if (process.env.MOTORSPORT_VISUAL) await garage.locator('#garage-preview').screenshot({ path: info.outputPath('solar-warm-return.png'), scale: 'css' });
      expect(solarRequests).toBe(1);
      expect(modelWarnings).toEqual([]);
      expect(errors).toEqual([]);
    });
  });
}
