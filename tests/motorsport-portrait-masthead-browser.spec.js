import { test } from './helpers/gameplay-browser.js';
import { expect, waitForHome } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';

for (const [locale, width, height] of [['en', 390, 844], ['zh-TW', 360, 800], ['zh-TW', 480, 932]]) {
  test.describe(`${locale} ${width}×${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true, isMobile: true });
    // The authored Wave 3 wallet is exposed in the dev fixture, not in the locked production bundle.
    test.beforeEach(async ({ page }) => {
      await page.addInitScript(locale => localStorage.setItem('skyline-rush-locale', locale), locale);
      await page.emulateMedia({ reducedMotion: 'reduce' });
    });
    test('the tall phone masthead, utility controls and briefing stay independent', async ({ gameplayPage: page }, info) => {
      test.setTimeout(ciTimeout(60_000));
      await waitForHome(page);
      await expect(page.locator('html')).toHaveAttribute('lang', locale);
      const wallet = page.locator('#intro .home-resource-strip');
      const briefing = page.locator('#home-mode-preview');
      const hero = page.locator('.lobby-race-heading');
      const brand = page.locator('.topbar .brand');
      const brandType = brand.locator('[lang="en"]');
      const airflow = page.locator('#home-airflow-toggle');
      const settings = page.locator('#settings-button');
      await expect(brand).toBeInViewport({ ratio: 1 });
      await expect(brandType).toHaveCSS('display', 'grid');
      await expect(brandType).toHaveCSS('font-style', 'italic');
      const [brandRect, airflowRect, settingsRect] = await Promise.all([brand, airflow, settings].map(locator => locator.boundingBox()));
      expect(brandRect.height).toBeGreaterThanOrEqual(44);
      expect(brandRect.x + brandRect.width).toBeLessThan(airflowRect.x);
      expect(airflowRect.x + airflowRect.width).toBeLessThan(settingsRect.x);
      expect(settingsRect.x + settingsRect.width).toBeLessThanOrEqual(width);
      await expect(wallet).toBeInViewport({ ratio: 1 });
      await expect(briefing).toBeVisible();
      const [walletRect, briefingRect, heroRect] = await Promise.all([wallet.boundingBox(), briefing.boundingBox(), hero.boundingBox()]);
      expect(briefingRect.y, 'briefing starts below the last masthead chip').toBeGreaterThanOrEqual(walletRect.y + walletRect.height + 4);
      expect(briefingRect.y + briefingRect.height, 'briefing stays above the race setup').toBeLessThan(heroRect.y);
      await expect(page.locator('#start-button')).toBeInViewport({ ratio: 1 });
      expect(brandRect.y + brandRect.height).toBeLessThanOrEqual(walletRect.y);
      await page.screenshot({path: info.outputPath('portrait-masthead.png'), scale: 'css'});
      await settings.tap();
      await expect(page.locator('#settings-panel')).toBeVisible();
      await page.locator('#settings-close').tap();
      await expect(page.locator('#settings-panel')).toBeHidden();
      await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' });
      await expect(brandType).toHaveCSS('display', 'flex');
      await page.emulateMedia({ forcedColors: 'none', reducedMotion: 'reduce' });
      await page.setViewportSize({ width: height, height: width });
      await expect(brandType).not.toHaveCSS('display', 'grid');
    });
  });
}
