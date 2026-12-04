import { ciTimeout } from './helpers/ci.js';
import { expect, waitForHome } from './helpers/test.js';
import { dressedAs, HERO_MODEL, test } from './helpers/gameplay-browser.js';

for (const {locale,viewport,reducedMotion} of [
  {locale:'en-US',viewport:{width:1440,height:900},reducedMotion:'reduce'},
  {locale:'zh-TW',viewport:{width:1366,height:820},reducedMotion:'no-preference'},
]) {
  test.describe(locale, () => {
    test.use({ viewport, locale, reducedMotion });
    test('paints a readable stacked desktop showroom wordmark without merging controls', async ({ gameplayPage: page }, info) => {
      test.setTimeout(ciTimeout(120_000));
      await waitForHome(page);
      await expect(page.locator('#world')).toHaveAttribute('data-home-showroom','desktop', { timeout: ciTimeout(45_000) });
      await expect.poll(() => dressedAs(page), { timeout: ciTimeout(30_000) }).toBe(HERO_MODEL);
      await page.evaluate(() => document.fonts.ready);
      const brand = page.locator('#intro .intro-wordmark');
      await expect(brand).toBeVisible();
      await expect(page.locator('.topbar .brand')).toBeHidden();
      await expect(brand.locator(':scope > span')).toHaveCSS('display','grid',{ timeout: ciTimeout(5_000) });
      await expect(brand.locator('b')).toHaveCSS('color','rgb(255, 158, 95)');
      await expect(brand).toHaveAttribute('href','#intro');
      await expect(brand).toBeInViewport({ ratio:1 });
      const brandBox = await brand.boundingBox();
      expect(brandBox.height).toBeGreaterThanOrEqual(44);
      const trackBox = await page.locator('.lobby-race-heading').boundingBox();
      expect(trackBox.y - brandBox.y - brandBox.height).toBeGreaterThanOrEqual(12);
      const cloudBox = await page.locator('#cloud-open').boundingBox();
      expect(cloudBox.x - brandBox.x - brandBox.width).toBeGreaterThanOrEqual(12);
      for (const id of ['settings-button','home-airflow-toggle','start-button']) {
        const action = page.locator('#'+id);
        await expect(action).toBeInViewport({ ratio:1 });
        await expect(action).toBeEnabled();
        const box = await action.boundingBox();
        expect(box.x >= brandBox.x + brandBox.width || box.y >= brandBox.y + brandBox.height).toBe(true);
      }
      await page.keyboard.press('Tab');
      await brand.focus();
      await expect(brand).toBeFocused();
      await expect(brand).toHaveCSS('outline-style','solid');
      const before = page.url();
      await brand.press('Enter');
      expect(page.url()).toBe(before);
      await expect(page.locator('body')).toHaveAttribute('data-phase','ready');
      await expect(page.locator('#leave-screen')).toBeHidden();
      await page.screenshot({ path:info.outputPath('desktop-home-masthead.png'),scale:'css',animations:'disabled' });
      await page.emulateMedia({ forcedColors:'active' });
      await expect(brand.locator(':scope > span')).not.toHaveCSS('display','grid',{ timeout: ciTimeout(5_000) });
      await expect(brand).toBeInViewport({ ratio:1 });
    });
  });
}
